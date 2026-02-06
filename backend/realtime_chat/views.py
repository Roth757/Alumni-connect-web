import base64
import json
from datetime import datetime

from asgiref.sync import async_to_sync
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from connections.models import Connection, ConnectionRequest
from users.models import Profile

from .models import Block, Conversation, ConversationMember, Message, MessageReport
from .serializers import (
    BlockSerializer,
    LoginSerializer,
    MessageReportSerializer,
    ReadConversationSerializer,
    RegisterSerializer,
    SendConnectionRequestSerializer,
    StartConversationSerializer,
    ensure_profile_for_user,
)
from .services import (
    find_or_create_conversation,
    get_other_participant,
    is_blocked_pair,
    is_connected_pair,
    mark_conversation_read,
    serialize_message,
    serialize_profile,
    unread_count_for_member,
)


def get_profile(request):
    return ensure_profile_for_user(request.user)


def auth_payload(user):
    profile = ensure_profile_for_user(user)
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": {
            "id": user.id,
            "username": user.get_username(),
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
        },
        "profile": serialize_profile(profile),
    }


def encode_cursor(message):
    payload = {
        "created_at": message.created_at.isoformat(),
        "id": message.id,
    }
    raw = json.dumps(payload).encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("utf-8")


def decode_cursor(cursor):
    raw = base64.urlsafe_b64decode(cursor.encode("utf-8")).decode("utf-8")
    data = json.loads(raw)
    created_at = datetime.fromisoformat(data["created_at"])
    return created_at, int(data["id"])


def serialize_conversation(conversation, profile):
    other = get_other_participant(conversation, profile.id)
    member, _ = ConversationMember.objects.get_or_create(
        conversation=conversation,
        user=profile,
    )
    last_message = (
        Message.objects.filter(
            conversation=conversation,
            deleted_at__isnull=True,
        )
        .order_by("-created_at", "-id")
        .first()
    )
    unread_count = unread_count_for_member(conversation, member, profile.id)
    last_message_payload = serialize_message(last_message) if last_message else None
    return {
        "id": str(conversation.id),
        "other_user": serialize_profile(other),
        "last_message": last_message_payload,
        "unread_count": unread_count,
        "updated_at": conversation.updated_at.isoformat(),
        "created_at": conversation.created_at.isoformat(),
    }


def is_staff_moderator(profile):
    return profile.role in {Profile.Role.ADMIN, Profile.Role.MODERATOR}


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        with transaction.atomic():
            user = User.objects.create_user(
                username=validated["username"],
                email=validated["email"],
                password=validated["password"],
                first_name=validated.get("first_name", ""),
                last_name=validated.get("last_name", ""),
            )
            profile = ensure_profile_for_user(user)
            profile.contact_email = user.email
            profile.approval_status = Profile.ApprovalStatus.APPROVED
            profile.save(update_fields=["contact_email", "approval_status"])

        return Response(auth_payload(user), status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payload = serializer.validated_data
        username = payload.get("username")
        if not username and payload.get("email"):
            user_obj = User.objects.filter(email__iexact=payload["email"]).first()
            username = user_obj.get_username() if user_obj else None
        user = authenticate(request, username=username, password=payload["password"])
        if not user:
            return Response(
                {"detail": "Invalid credentials."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return Response(auth_payload(user))


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_profile(request)
        return Response(
            {
                "user": {
                    "id": request.user.id,
                    "username": request.user.get_username(),
                    "email": request.user.email,
                    "first_name": request.user.first_name,
                    "last_name": request.user.last_name,
                },
                "profile": serialize_profile(profile),
            }
        )


class ConnectionsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_profile(request)
        connections = (
            Connection.objects.select_related(
                "profile_a__user",
                "profile_b__user",
            )
            .filter(Q(profile_a=profile) | Q(profile_b=profile), is_active=True)
            .order_by("-connected_at")
        )
        payload = []
        for connection in connections:
            other = connection.profile_b if connection.profile_a_id == profile.id else connection.profile_a
            if is_blocked_pair(profile.id, other.id):
                continue
            payload.append(
                {
                    "connection_id": connection.id,
                    "connected_at": connection.connected_at.isoformat(),
                    "user": serialize_profile(other),
                }
            )
        return Response(payload)


class ConnectionRequestCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = get_profile(request)
        serializer = SendConnectionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target = get_object_or_404(Profile.objects.select_related("user"), id=serializer.validated_data["user_id"])
        if target.id == profile.id:
            return Response(
                {"detail": "Cannot connect with yourself."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if is_blocked_pair(profile.id, target.id):
            return Response(
                {"detail": "Connection request denied due to block."},
                status=status.HTTP_403_FORBIDDEN,
            )

        existing_connection = Connection.objects.filter(
            Q(profile_a=profile, profile_b=target)
            | Q(profile_a=target, profile_b=profile),
            is_active=True,
        ).first()
        if existing_connection:
            return Response(
                {"detail": "Users are already connected."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        outgoing = ConnectionRequest.objects.filter(
            from_profile=profile,
            to_profile=target,
        ).first()
        if outgoing and outgoing.status == ConnectionRequest.Status.PENDING:
            return Response(
                {"id": outgoing.id, "status": outgoing.status},
                status=status.HTTP_200_OK,
            )
        if outgoing:
            outgoing.status = ConnectionRequest.Status.PENDING
            outgoing.message = serializer.validated_data.get("message", "")
            outgoing.save(update_fields=["status", "message", "updated_at"])
            return Response({"id": outgoing.id, "status": outgoing.status})

        incoming_pending = ConnectionRequest.objects.filter(
            from_profile=target,
            to_profile=profile,
            status=ConnectionRequest.Status.PENDING,
        ).first()
        if incoming_pending:
            return Response(
                {"detail": "Incoming connection request already exists."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        request_obj = ConnectionRequest.objects.create(
            from_profile=profile,
            to_profile=target,
            message=serializer.validated_data.get("message", ""),
            status=ConnectionRequest.Status.PENDING,
        )
        return Response(
            {"id": request_obj.id, "status": request_obj.status},
            status=status.HTTP_201_CREATED,
        )


class ConnectionAcceptView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, request_id):
        profile = get_profile(request)
        request_obj = get_object_or_404(
            ConnectionRequest.objects.select_related("from_profile", "to_profile"),
            id=request_id,
            to_profile=profile,
            status=ConnectionRequest.Status.PENDING,
        )
        if is_blocked_pair(request_obj.from_profile_id, request_obj.to_profile_id):
            return Response(
                {"detail": "Connection request denied due to block."},
                status=status.HTTP_403_FORBIDDEN,
            )
        with transaction.atomic():
            request_obj.status = ConnectionRequest.Status.ACCEPTED
            request_obj.save(update_fields=["status", "updated_at"])
            low, high = (
                (request_obj.from_profile, request_obj.to_profile)
                if request_obj.from_profile_id < request_obj.to_profile_id
                else (request_obj.to_profile, request_obj.from_profile)
            )
            connection, _ = Connection.objects.update_or_create(
                profile_a=low,
                profile_b=high,
                defaults={
                    "request": request_obj,
                    "is_active": True,
                    "disconnected_at": None,
                },
            )
        return Response(
            {
                "request_id": request_obj.id,
                "status": request_obj.status,
                "connection_id": connection.id,
            }
        )


class ConversationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = get_profile(request)
        conversations = (
            Conversation.objects.select_related(
                "user_low__user",
                "user_high__user",
            )
            .filter(Q(user_low=profile) | Q(user_high=profile))
            .order_by("-updated_at")
        )
        payload = []
        for conversation in conversations:
            other = get_other_participant(conversation, profile.id)
            if is_blocked_pair(profile.id, other.id):
                continue
            if not is_connected_pair(profile, other):
                continue
            payload.append(serialize_conversation(conversation, profile))
        return Response(payload)


class ConversationStartView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = get_profile(request)
        serializer = StartConversationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target = get_object_or_404(Profile.objects.select_related("user"), id=serializer.validated_data["user_id"])
        if target.id == profile.id:
            return Response(
                {"detail": "Cannot start a conversation with yourself."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if is_blocked_pair(profile.id, target.id):
            return Response(
                {"detail": "Conversation denied due to block."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not is_connected_pair(profile, target):
            return Response(
                {"detail": "Users must be connected first."},
                status=status.HTTP_403_FORBIDDEN,
            )
        conversation = find_or_create_conversation(profile, target)
        return Response(serialize_conversation(conversation, profile))


class ConversationMessagesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, conversation_id):
        profile = get_profile(request)
        conversation = get_object_or_404(
            Conversation.objects.select_related("user_low__user", "user_high__user"),
            id=conversation_id,
        )
        if profile.id not in {conversation.user_low_id, conversation.user_high_id}:
            return Response(
                {"detail": "Not a conversation participant."},
                status=status.HTTP_403_FORBIDDEN,
            )
        other = get_other_participant(conversation, profile.id)
        if is_blocked_pair(profile.id, other.id):
            return Response(
                {"detail": "Conversation denied due to block."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not is_connected_pair(profile, other):
            return Response(
                {"detail": "Users must be connected first."},
                status=status.HTTP_403_FORBIDDEN,
            )

        page_size = min(max(int(request.query_params.get("limit", 20)), 1), 50)
        cursor = request.query_params.get("cursor")
        queryset = Message.objects.filter(
            conversation=conversation,
            deleted_at__isnull=True,
        ).order_by("-created_at", "-id")
        if cursor:
            try:
                cursor_created_at, cursor_id = decode_cursor(cursor)
                queryset = queryset.filter(
                    Q(created_at__lt=cursor_created_at)
                    | Q(created_at=cursor_created_at, id__lt=cursor_id)
                )
            except Exception:
                return Response(
                    {"detail": "Invalid cursor."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        items = list(queryset[: page_size + 1])
        has_more = len(items) > page_size
        page_items = items[:page_size]
        next_cursor = encode_cursor(page_items[-1]) if has_more and page_items else None
        return Response(
            {
                "results": [serialize_message(message) for message in page_items],
                "next_cursor": next_cursor,
            }
        )


class ConversationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, conversation_id):
        profile = get_profile(request)
        serializer = ReadConversationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        conversation = get_object_or_404(
            Conversation.objects.select_related("user_low__user", "user_high__user"),
            id=conversation_id,
        )
        if profile.id not in {conversation.user_low_id, conversation.user_high_id}:
            return Response(
                {"detail": "Not a conversation participant."},
                status=status.HTTP_403_FORBIDDEN,
            )
        other = get_other_participant(conversation, profile.id)
        if is_blocked_pair(profile.id, other.id):
            return Response(
                {"detail": "Conversation denied due to block."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not is_connected_pair(profile, other):
            return Response(
                {"detail": "Users must be connected first."},
                status=status.HTTP_403_FORBIDDEN,
            )

        message = mark_conversation_read(
            conversation,
            profile,
            serializer.validated_data["message_id"],
        )
        if not message:
            return Response(
                {"detail": "Message not found in conversation."},
                status=status.HTTP_404_NOT_FOUND,
            )
        member = ConversationMember.objects.get(conversation=conversation, user=profile)
        payload = {
            "conversation_id": str(conversation.id),
            "reader_id": profile.id,
            "message_id": message.id,
            "unread_count": unread_count_for_member(conversation, member, profile.id),
            "read_at": timezone.now().isoformat(),
        }
        from channels.layers import get_channel_layer

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"chat_{conversation.id}",
            {
                "type": "chat.read",
                **payload,
            },
        )
        return Response(payload)


class ReportMessageView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = get_profile(request)
        serializer = MessageReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        message = get_object_or_404(
            Message.objects.select_related("conversation", "sender"),
            id=serializer.validated_data["message_id"],
        )
        if profile.id not in {message.conversation.user_low_id, message.conversation.user_high_id}:
            return Response(
                {"detail": "Cannot report messages outside your conversations."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if message.sender_id == profile.id:
            return Response(
                {"detail": "Cannot report your own message."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        report, _ = MessageReport.objects.update_or_create(
            message=message,
            reporter=profile,
            defaults={
                "reason": serializer.validated_data["reason"],
                "details": serializer.validated_data.get("details", ""),
                "status": MessageReport.Status.PENDING,
                "reviewed_by": None,
                "reviewed_at": None,
            },
        )
        return Response(
            {
                "id": report.id,
                "message_id": report.message_id,
                "status": report.status,
                "reason": report.reason,
                "details": report.details,
                "created_at": report.created_at.isoformat(),
            },
            status=status.HTTP_201_CREATED,
        )


class BlockView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        profile = get_profile(request)
        serializer = BlockSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        target = get_object_or_404(Profile, id=serializer.validated_data["user_id"])
        if target.id == profile.id:
            return Response(
                {"detail": "Cannot block yourself."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        block, _ = Block.objects.get_or_create(blocker=profile, blocked=target)
        return Response(
            {
                "id": block.id,
                "blocker_id": block.blocker_id,
                "blocked_id": block.blocked_id,
                "created_at": block.created_at.isoformat(),
            },
            status=status.HTTP_201_CREATED,
        )


class BlockDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, user_id):
        profile = get_profile(request)
        deleted, _ = Block.objects.filter(
            blocker=profile,
            blocked_id=user_id,
        ).delete()
        if not deleted:
            return Response(
                {"detail": "Block not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class SoftDeleteMessageView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, message_id):
        profile = get_profile(request)
        if not is_staff_moderator(profile):
            return Response(
                {"detail": "Only moderators can soft-delete messages."},
                status=status.HTTP_403_FORBIDDEN,
            )
        message = get_object_or_404(Message, id=message_id)
        if message.deleted_at:
            return Response({"detail": "Message already deleted."})
        message.deleted_at = timezone.now()
        message.body = ""
        message.save(update_fields=["deleted_at", "body", "updated_at"])
        return Response(
            {
                "id": message.id,
                "deleted_at": message.deleted_at.isoformat(),
            }
        )
