from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from connections.models import Connection, ConnectionRequest
from users.models import Profile

from realtime_chat.models import Conversation, ConversationMember, Message
from realtime_chat.services import find_or_create_conversation


class Command(BaseCommand):
    help = "Seed local SQLite data for realtime chat."

    @transaction.atomic
    def handle(self, *args, **options):
        alice_user, _ = User.objects.get_or_create(
            username="chat_alice",
            defaults={
                "email": "alice@example.com",
                "first_name": "Alice",
                "last_name": "Anderson",
            },
        )
        alice_user.set_password("Pass1234!")
        alice_user.save()

        bob_user, _ = User.objects.get_or_create(
            username="chat_bob",
            defaults={
                "email": "bob@example.com",
                "first_name": "Bob",
                "last_name": "Bennett",
            },
        )
        bob_user.set_password("Pass1234!")
        bob_user.save()

        alice_profile, _ = Profile.objects.get_or_create(
            user=alice_user,
            defaults={
                "role": Profile.Role.ALUMNI,
                "approval_status": Profile.ApprovalStatus.APPROVED,
                "contact_email": alice_user.email,
                "current_occupation": "Product Manager",
                "program": "Business",
            },
        )
        bob_profile, _ = Profile.objects.get_or_create(
            user=bob_user,
            defaults={
                "role": Profile.Role.ALUMNI,
                "approval_status": Profile.ApprovalStatus.APPROVED,
                "contact_email": bob_user.email,
                "current_occupation": "Software Engineer",
                "program": "Computer Science",
            },
        )
        if alice_profile.approval_status != Profile.ApprovalStatus.APPROVED:
            alice_profile.approval_status = Profile.ApprovalStatus.APPROVED
            alice_profile.save(update_fields=["approval_status"])
        if bob_profile.approval_status != Profile.ApprovalStatus.APPROVED:
            bob_profile.approval_status = Profile.ApprovalStatus.APPROVED
            bob_profile.save(update_fields=["approval_status"])

        request_obj, _ = ConnectionRequest.objects.get_or_create(
            from_profile=alice_profile,
            to_profile=bob_profile,
            defaults={
                "message": "Let's connect",
                "status": ConnectionRequest.Status.ACCEPTED,
            },
        )
        if request_obj.status != ConnectionRequest.Status.ACCEPTED:
            request_obj.status = ConnectionRequest.Status.ACCEPTED
            request_obj.save(update_fields=["status", "updated_at"])

        low, high = (
            (alice_profile, bob_profile)
            if alice_profile.id < bob_profile.id
            else (bob_profile, alice_profile)
        )
        Connection.objects.update_or_create(
            profile_a=low,
            profile_b=high,
            defaults={
                "request": request_obj,
                "is_active": True,
                "disconnected_at": None,
            },
        )

        conversation = find_or_create_conversation(alice_profile, bob_profile)
        ConversationMember.objects.get_or_create(conversation=conversation, user=alice_profile)
        ConversationMember.objects.get_or_create(conversation=conversation, user=bob_profile)

        if not Message.objects.filter(conversation=conversation).exists():
            now = timezone.now()
            Message.objects.create(
                conversation=conversation,
                sender=alice_profile,
                body="Hi Bob, welcome to Alumni Connect chat!",
                status=Message.Status.READ,
                delivered_at=now,
                read_at=now,
            )
            Message.objects.create(
                conversation=conversation,
                sender=bob_profile,
                body="Thanks Alice, this realtime chat looks great.",
                status=Message.Status.READ,
                delivered_at=now,
                read_at=now,
            )
            Message.objects.create(
                conversation=conversation,
                sender=alice_profile,
                body="Try sending from both browser tabs to test read receipts.",
                status=Message.Status.DELIVERED,
                delivered_at=now,
            )
            Conversation.objects.filter(id=conversation.id).update(updated_at=now)

        self.stdout.write(self.style.SUCCESS("Seeded chat data."))
        self.stdout.write("User 1: chat_alice / Pass1234!")
        self.stdout.write("User 2: chat_bob / Pass1234!")
        self.stdout.write(f"Conversation ID: {conversation.id}")
