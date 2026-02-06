from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from connections.models import Connection, ConnectionRequest
from users.models import Profile

from .models import Block, Conversation, ConversationMember, Message


def serialize_profile(profile):
    full_name = f"{profile.user.first_name} {profile.user.last_name}".strip()
    return {
        "id": profile.id,
        "username": profile.user.get_username(),
        "display_name": full_name or profile.user.get_username(),
        "avatar_url": profile.profile_picture_url,
        "program": profile.program,
        "current_occupation": profile.current_occupation,
    }


def serialize_message(message):
    return {
        "id": message.id,
        "conversation_id": str(message.conversation_id),
        "sender_id": message.sender_id,
        "body": message.body,
        "client_msg_id": str(message.client_msg_id) if message.client_msg_id else None,
        "status": message.status,
        "delivered_at": message.delivered_at.isoformat()
        if message.delivered_at
        else None,
        "read_at": message.read_at.isoformat() if message.read_at else None,
        "deleted_at": message.deleted_at.isoformat() if message.deleted_at else None,
        "created_at": message.created_at.isoformat(),
    }


def ordered_pair(profile_a, profile_b):
    if profile_a.id < profile_b.id:
        return profile_a, profile_b
    return profile_b, profile_a


def is_blocked_pair(profile_a_id, profile_b_id):
    return Block.objects.filter(
        Q(blocker_id=profile_a_id, blocked_id=profile_b_id)
        | Q(blocker_id=profile_b_id, blocked_id=profile_a_id)
    ).exists()


def is_connected_pair(profile_a, profile_b):
    low, high = ordered_pair(profile_a, profile_b)
    if Connection.objects.filter(
        profile_a=low,
        profile_b=high,
        is_active=True,
    ).exists():
        return True
    return ConnectionRequest.objects.filter(
        Q(from_profile=profile_a, to_profile=profile_b)
        | Q(from_profile=profile_b, to_profile=profile_a),
        status=ConnectionRequest.Status.ACCEPTED,
    ).exists()


def ensure_connection_pair(profile_a, profile_b, request_obj=None):
    low, high = ordered_pair(profile_a, profile_b)
    defaults = {
        "is_active": True,
        "disconnected_at": None,
    }
    if request_obj:
        defaults["request"] = request_obj
    connection, _ = Connection.objects.update_or_create(
        profile_a=low,
        profile_b=high,
        defaults=defaults,
    )
    return connection


def find_or_create_conversation(profile_a, profile_b):
    low, high = ordered_pair(profile_a, profile_b)
    conversation, _ = Conversation.objects.get_or_create(
        user_low=low,
        user_high=high,
    )
    ConversationMember.objects.get_or_create(conversation=conversation, user=low)
    ConversationMember.objects.get_or_create(conversation=conversation, user=high)
    return conversation


def get_other_participant(conversation, profile_id):
    if conversation.user_low_id == profile_id:
        return conversation.user_high
    return conversation.user_low


def unread_count_for_member(conversation, member, profile_id):
    queryset = Message.objects.filter(
        conversation=conversation,
        deleted_at__isnull=True,
    ).exclude(sender_id=profile_id)
    if member.last_read_message_id:
        queryset = queryset.filter(id__gt=member.last_read_message_id)
    return queryset.count()


@transaction.atomic
def mark_conversation_read(conversation, profile, message_id):
    message = (
        Message.objects.filter(
            conversation=conversation,
            id=message_id,
            deleted_at__isnull=True,
        )
        .order_by("-id")
        .first()
    )
    if not message:
        return None
    member, _ = ConversationMember.objects.get_or_create(
        conversation=conversation,
        user=profile,
    )
    member.last_read_message = message
    member.last_read_at = timezone.now()
    member.save(update_fields=["last_read_message", "last_read_at"])

    Message.objects.filter(
        conversation=conversation,
        sender_id=get_other_participant(conversation, profile.id).id,
        id__lte=message.id,
        deleted_at__isnull=True,
    ).exclude(status=Message.Status.READ).update(
        status=Message.Status.READ,
        read_at=timezone.now(),
    )
    return message

