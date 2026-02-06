import asyncio
import uuid
from collections import defaultdict

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from connections.models import Connection, ConnectionRequest
from users.models import Profile

from .models import Block, Conversation, ConversationMember, Message
from .services import get_other_participant, mark_conversation_read, serialize_message


class ChatConsumer(AsyncJsonWebsocketConsumer):
    active_connections = defaultdict(lambda: defaultdict(int))
    active_lock = asyncio.Lock()

    async def connect(self):
        user = self.scope.get("user")
        if not user or not user.is_authenticated:
            await self.close(code=4401)
            return

        self.profile = await self.get_profile(user.id)
        if not self.profile:
            await self.close(code=4401)
            return

        self.conversation_id = self.scope["url_route"]["kwargs"]["conversation_id"]
        conversation, other_id = await self.get_valid_conversation(
            self.conversation_id,
            self.profile.id,
        )
        if not conversation:
            await self.close(code=4403)
            return

        self.other_profile_id = other_id
        self.group_name = f"chat_{self.conversation_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        await self.add_presence(self.conversation_id, self.profile.id)
        delivered_messages = await self.mark_pending_delivered(
            self.conversation_id,
            self.profile.id,
        )
        for message_payload in delivered_messages:
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "chat.message",
                    "message": message_payload,
                },
            )

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)
        if hasattr(self, "conversation_id") and hasattr(self, "profile"):
            await self.remove_presence(self.conversation_id, self.profile.id)

    async def receive_json(self, content, **kwargs):
        event = content.get("event")
        if event == "message.new":
            await self.handle_message_new(content)
            return
        if event in {"typing.start", "typing.stop"}:
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "chat.typing",
                    "event": event,
                    "user_id": self.profile.id,
                },
            )
            return
        if event == "message.read":
            await self.handle_message_read(content)
            return
        await self.send_json({"event": "error", "detail": "Unsupported event."})

    async def handle_message_new(self, content):
        body = (content.get("body") or "").strip()
        if not body:
            await self.send_json({"event": "error", "detail": "Message body is required."})
            return
        if len(body) > 4000:
            await self.send_json({"event": "error", "detail": "Message body too long."})
            return

        client_msg_id = content.get("client_msg_id")
        try:
            parsed_client_id = uuid.UUID(client_msg_id)
        except Exception:
            await self.send_json({"event": "error", "detail": "Invalid client_msg_id."})
            return

        recipient_online = await self.is_user_online(self.conversation_id, self.other_profile_id)
        message_payload, created = await self.create_or_get_message(
            self.conversation_id,
            self.profile.id,
            parsed_client_id,
            body,
            recipient_online,
        )
        if not message_payload:
            await self.send_json({"event": "error", "detail": "Cannot send this message."})
            return

        if created:
            await self.channel_layer.group_send(
                self.group_name,
                {
                    "type": "chat.message",
                    "message": message_payload,
                },
            )

        await self.send_json(
            {
                "event": "message.ack",
                "client_msg_id": client_msg_id,
                "message": message_payload,
            }
        )

    async def handle_message_read(self, content):
        message_id = content.get("message_id")
        if not isinstance(message_id, int):
            await self.send_json({"event": "error", "detail": "message_id must be an integer."})
            return

        payload = await self.mark_read(self.conversation_id, self.profile.id, message_id)
        if not payload:
            await self.send_json({"event": "error", "detail": "Unable to mark message as read."})
            return
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "chat.read",
                **payload,
            },
        )

    async def chat_message(self, event):
        await self.send_json({"event": "message.new", "message": event["message"]})

    async def chat_typing(self, event):
        await self.send_json(
            {
                "event": event["event"],
                "user_id": event["user_id"],
            }
        )

    async def chat_read(self, event):
        await self.send_json(
            {
                "event": "message.read",
                "conversation_id": event["conversation_id"],
                "reader_id": event["reader_id"],
                "message_id": event["message_id"],
                "read_at": event["read_at"],
            }
        )

    async def add_presence(self, conversation_id, profile_id):
        async with self.active_lock:
            self.active_connections[str(conversation_id)][profile_id] += 1

    async def remove_presence(self, conversation_id, profile_id):
        async with self.active_lock:
            entry = self.active_connections.get(str(conversation_id), {})
            if profile_id not in entry:
                return
            entry[profile_id] -= 1
            if entry[profile_id] <= 0:
                del entry[profile_id]
            if not entry:
                del self.active_connections[str(conversation_id)]

    async def is_user_online(self, conversation_id, profile_id):
        async with self.active_lock:
            return self.active_connections.get(str(conversation_id), {}).get(profile_id, 0) > 0

    @database_sync_to_async
    def get_profile(self, user_id):
        return Profile.objects.filter(user_id=user_id).first()

    @database_sync_to_async
    def get_valid_conversation(self, conversation_id, profile_id):
        conversation = (
            Conversation.objects.select_related("user_low__user", "user_high__user")
            .filter(id=conversation_id)
            .first()
        )
        if not conversation:
            return None, None
        if profile_id not in {conversation.user_low_id, conversation.user_high_id}:
            return None, None
        other = get_other_participant(conversation, profile_id)
        is_connected = Connection.objects.filter(
            profile_a_id=min(profile_id, other.id),
            profile_b_id=max(profile_id, other.id),
            is_active=True,
        ).exists() or ConnectionRequest.objects.filter(
            Q(from_profile_id=profile_id, to_profile_id=other.id)
            | Q(from_profile_id=other.id, to_profile_id=profile_id),
            status=ConnectionRequest.Status.ACCEPTED,
        ).exists()
        if not is_connected:
            return None, None
        is_blocked = Block.objects.filter(
            Q(blocker_id=profile_id, blocked_id=other.id)
            | Q(blocker_id=other.id, blocked_id=profile_id)
        ).exists()
        if is_blocked:
            return None, None
        ConversationMember.objects.get_or_create(conversation=conversation, user_id=profile_id)
        ConversationMember.objects.get_or_create(conversation=conversation, user_id=other.id)
        return conversation, other.id

    @database_sync_to_async
    def create_or_get_message(
        self,
        conversation_id,
        sender_id,
        client_msg_id,
        body,
        recipient_online,
    ):
        with transaction.atomic():
            conversation = (
                Conversation.objects.select_related("user_low", "user_high")
                .filter(id=conversation_id)
                .first()
            )
            if not conversation:
                return None, False
            if sender_id not in {conversation.user_low_id, conversation.user_high_id}:
                return None, False
            recipient = get_other_participant(conversation, sender_id)
            is_connected = Connection.objects.filter(
                profile_a_id=min(sender_id, recipient.id),
                profile_b_id=max(sender_id, recipient.id),
                is_active=True,
            ).exists() or ConnectionRequest.objects.filter(
                Q(from_profile_id=sender_id, to_profile_id=recipient.id)
                | Q(from_profile_id=recipient.id, to_profile_id=sender_id),
                status=ConnectionRequest.Status.ACCEPTED,
            ).exists()
            if not is_connected:
                return None, False
            blocked = Block.objects.filter(
                Q(blocker_id=sender_id, blocked_id=recipient.id)
                | Q(blocker_id=recipient.id, blocked_id=sender_id)
            ).exists()
            if blocked:
                return None, False

            existing = Message.objects.filter(
                conversation=conversation,
                sender_id=sender_id,
                client_msg_id=client_msg_id,
            ).first()
            if existing:
                return serialize_message(existing), False

            status_value = Message.Status.DELIVERED if recipient_online else Message.Status.SENT
            now = timezone.now()
            message = Message.objects.create(
                conversation=conversation,
                sender_id=sender_id,
                body=body,
                client_msg_id=client_msg_id,
                status=status_value,
                delivered_at=now if recipient_online else None,
            )
            Conversation.objects.filter(id=conversation.id).update(updated_at=now)
            return serialize_message(message), True

    @database_sync_to_async
    def mark_read(self, conversation_id, profile_id, message_id):
        conversation = (
            Conversation.objects.select_related("user_low", "user_high")
            .filter(id=conversation_id)
            .first()
        )
        if not conversation:
            return None
        if profile_id not in {conversation.user_low_id, conversation.user_high_id}:
            return None
        message = mark_conversation_read(conversation, Profile.objects.get(id=profile_id), message_id)
        if not message:
            return None
        return {
            "conversation_id": str(conversation.id),
            "reader_id": profile_id,
            "message_id": message.id,
            "read_at": timezone.now().isoformat(),
        }

    @database_sync_to_async
    def mark_pending_delivered(self, conversation_id, profile_id):
        conversation = (
            Conversation.objects.select_related("user_low", "user_high")
            .filter(id=conversation_id)
            .first()
        )
        if not conversation:
            return []
        if profile_id not in {conversation.user_low_id, conversation.user_high_id}:
            return []
        other_profile = get_other_participant(conversation, profile_id)
        messages = list(
            Message.objects.filter(
                conversation=conversation,
                sender_id=other_profile.id,
                status=Message.Status.SENT,
                deleted_at__isnull=True,
            ).order_by("id")
        )
        if not messages:
            return []
        now = timezone.now()
        for message in messages:
            message.status = Message.Status.DELIVERED
            message.delivered_at = now
            message.save(update_fields=["status", "delivered_at", "updated_at"])
        return [serialize_message(message) for message in messages]
