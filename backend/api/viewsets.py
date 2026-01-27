from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from user.models import Profile

from .models import (
    ConnectionRequest,
    Conversation,
    CsrDonation,
    CsrInitiative,
    CsrVolunteerSignup,
    DiscountOffer,
    Event,
    EventRegistration,
    JobApplication,
    JobPost,
    MentorProfile,
    MentorshipFeedback,
    MentorshipRequest,
    Message,
    NewsComment,
    NewsLike,
    NewsPost,
    Notification,
    OfferFavorite,
    OfferRedemption,
    Partner,
)
from .permissions import IsAdminOrModerator, IsApprovedProfile, IsStaffOrAdminOrModerator
from .serializers import (
    ConnectionRequestSerializer,
    ConversationSerializer,
    CsrDonationSerializer,
    CsrInitiativeSerializer,
    CsrVolunteerSignupSerializer,
    DiscountOfferSerializer,
    EventRegistrationSerializer,
    EventSerializer,
    JobApplicationSerializer,
    JobPostSerializer,
    MentorProfileSerializer,
    MentorshipFeedbackSerializer,
    MentorshipRequestSerializer,
    MessageSerializer,
    NewsCommentSerializer,
    NewsLikeSerializer,
    NewsPostSerializer,
    NotificationSerializer,
    OfferFavoriteSerializer,
    OfferRedemptionSerializer,
    PartnerSerializer,
    ProfileAdminSerializer,
    ProfileSerializer,
)


def is_admin_or_moderator(profile):
    return profile and profile.role in {Profile.Role.ADMIN, Profile.Role.MODERATOR}


def is_content_manager(profile):
    return profile and profile.role in {
        Profile.Role.STAFF,
        Profile.Role.ADMIN,
        Profile.Role.MODERATOR,
    }


def is_connected(profile, other):
    if not profile or not other:
        return False
    if profile.id == other.id:
        return True
    return ConnectionRequest.objects.filter(
        Q(from_profile=profile, to_profile=other)
        | Q(from_profile=other, to_profile=profile),
        status=ConnectionRequest.Status.ACCEPTED,
    ).exists()


def notify_event_change(event, notification_type):
    title = (
        f"New event: {event.title}"
        if notification_type == Notification.Type.EVENT_CREATED
        else f"Event updated: {event.title}"
    )
    body = event.description or "View the event details for more information."
    profiles = Profile.objects.filter(
        approval_status=Profile.ApprovalStatus.APPROVED
    ).exclude(id=event.created_by_id)
    notifications = [
        Notification(
            profile=profile,
            event=event,
            type=notification_type,
            title=title,
            body=body,
        )
        for profile in profiles
    ]
    Notification.objects.bulk_create(notifications)


class ApprovedModelViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsApprovedProfile]

    def get_profile(self):
        return getattr(self.request.user, "profile", None)


class ProfileViewSet(ApprovedModelViewSet):
    serializer_class = ProfileSerializer
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Profile.objects.none()
        queryset = Profile.objects.select_related("user").order_by(
            "user__last_name", "user__first_name"
        )
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(
                approval_status=Profile.ApprovalStatus.APPROVED
            ).exclude(directory_visibility=Profile.DirectoryVisibility.PRIVATE)
        else:
            approval_status = self.request.query_params.get("approval_status")
            if approval_status in Profile.ApprovalStatus.values:
                queryset = queryset.filter(approval_status=approval_status)
        query = self.request.query_params.get("q")
        if query:
            filters = (
                Q(user__username__icontains=query)
                | Q(user__first_name__icontains=query)
                | Q(user__last_name__icontains=query)
                | Q(program__icontains=query)
                | Q(current_occupation__icontains=query)
            )
            if query.strip().isdigit():
                filters = filters | Q(graduation_year=int(query.strip()))
            queryset = queryset.filter(filters)
        return queryset

    def get_permissions(self):
        if self.action in {"partial_update"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()

    def get_serializer_class(self):
        if self.action in {"partial_update"} and is_admin_or_moderator(
            self.get_profile()
        ):
            return ProfileAdminSerializer
        return self.serializer_class


class ConnectionRequestViewSet(ApprovedModelViewSet):
    serializer_class = ConnectionRequestSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return ConnectionRequest.objects.none()
        return (
            ConnectionRequest.objects.select_related(
                "from_profile__user", "to_profile__user"
            )
            .filter(Q(from_profile=profile) | Q(to_profile=profile))
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        profile = self.get_profile()
        to_profile = serializer.validated_data.get("to_profile")
        if not to_profile:
            raise ValidationError("Recipient profile is required.")
        if to_profile == profile:
            raise ValidationError("Cannot connect with yourself.")
        serializer.save(from_profile=profile)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        profile = self.get_profile()
        next_status = request.data.get("status")
        if not next_status:
            raise ValidationError({"status": "Status is required."})
        allowed = {
            ConnectionRequest.Status.ACCEPTED,
            ConnectionRequest.Status.DECLINED,
            ConnectionRequest.Status.CANCELED,
        }
        if next_status not in allowed:
            raise ValidationError({"status": "Invalid status update."})
        if next_status == ConnectionRequest.Status.CANCELED:
            if instance.from_profile != profile:
                raise PermissionDenied("Only the requester can cancel.")
        elif instance.to_profile != profile:
            raise PermissionDenied("Only the recipient can update status.")
        serializer = self.get_serializer(instance, data={"status": next_status}, partial=True)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.from_profile != profile and instance.to_profile != profile:
            raise PermissionDenied("Not allowed to delete this request.")
        instance.delete()


class ConversationViewSet(ApprovedModelViewSet):
    serializer_class = ConversationSerializer
    http_method_names = ["get", "post"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Conversation.objects.none()
        return (
            Conversation.objects.prefetch_related("participants__user")
            .filter(participants=profile)
            .distinct()
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        profile = self.get_profile()
        participants = serializer.validated_data.get("participants", [])
        participant_ids = {participant.id for participant in participants}
        if profile:
            participant_ids.add(profile.id)
        if len(participant_ids) < 2:
            raise ValidationError("A conversation requires at least two participants.")
        if profile:
            for participant in participants:
                if not is_connected(profile, participant):
                    raise ValidationError(
                        "You can only start conversations with your connections."
                    )
        conversation = serializer.save()
        conversation.participants.set(participant_ids)


class MessageViewSet(ApprovedModelViewSet):
    serializer_class = MessageSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Message.objects.none()
        queryset = Message.objects.select_related(
            "sender__user", "conversation"
        ).filter(conversation__participants=profile)
        conversation_id = self.request.query_params.get("conversation")
        if conversation_id:
            queryset = queryset.filter(conversation_id=conversation_id)
        return queryset.distinct().order_by("created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        conversation = serializer.validated_data.get("conversation")
        if not conversation:
            raise ValidationError("Conversation is required.")
        if profile not in conversation.participants.all():
            raise PermissionDenied("You are not in this conversation.")
        if profile and not is_admin_or_moderator(profile):
            other_participants = conversation.participants.exclude(id=profile.id)
            for participant in other_participants:
                if not is_connected(profile, participant):
                    raise PermissionDenied("You can only message your connections.")
        serializer.save(sender=profile)

    def get_permissions(self):
        if self.action in {"partial_update", "update"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.sender != profile and not is_admin_or_moderator(profile):
            raise PermissionDenied("Only the sender can delete this message.")
        instance.delete()


class NewsPostViewSet(ApprovedModelViewSet):
    serializer_class = NewsPostSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = NewsPost.objects.select_related("author__user").prefetch_related(
            "likes", "comments"
        )
        if not is_content_manager(profile):
            queryset = queryset.filter(status=NewsPost.Status.PUBLISHED)
        return queryset.order_by("-published_at", "-created_at")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [
                IsAuthenticated(),
                IsApprovedProfile(),
                IsStaffOrAdminOrModerator(),
            ]
        return super().get_permissions()

    def perform_create(self, serializer):
        profile = self.get_profile()
        published_at = None
        status_value = serializer.validated_data.get("status")
        if status_value == NewsPost.Status.PUBLISHED:
            published_at = timezone.now()
        serializer.save(author=profile, published_at=published_at)

    def perform_update(self, serializer):
        published_at = serializer.instance.published_at
        status_value = serializer.validated_data.get("status")
        if status_value == NewsPost.Status.PUBLISHED and not published_at:
            published_at = timezone.now()
        serializer.save(published_at=published_at)


class NewsCommentViewSet(ApprovedModelViewSet):
    serializer_class = NewsCommentSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        queryset = NewsComment.objects.select_related("author__user", "post")
        profile = self.get_profile()
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(post__status=NewsPost.Status.PUBLISHED)
        post_id = self.request.query_params.get("post")
        if post_id:
            queryset = queryset.filter(post_id=post_id)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        post = serializer.validated_data.get("post")
        if post and post.status != NewsPost.Status.PUBLISHED and not is_admin_or_moderator(
            profile
        ):
            raise PermissionDenied("Cannot comment on unpublished posts.")
        serializer.save(author=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if serializer.instance.author != profile and not is_admin_or_moderator(profile):
            raise PermissionDenied("Cannot update this comment.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.author != profile and not is_admin_or_moderator(profile):
            raise PermissionDenied("Cannot delete this comment.")
        instance.delete()


class NewsLikeViewSet(ApprovedModelViewSet):
    serializer_class = NewsLikeSerializer
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return NewsLike.objects.none()
        queryset = NewsLike.objects.select_related("post").filter(profile=profile)
        post_id = self.request.query_params.get("post")
        if post_id:
            queryset = queryset.filter(post_id=post_id)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(profile=profile)


class EventViewSet(ApprovedModelViewSet):
    serializer_class = EventSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = Event.objects.select_related("created_by__user").prefetch_related(
            "registrations"
        )
        if not is_content_manager(profile):
            queryset = queryset.filter(
                status__in={Event.Status.LIVE, Event.Status.COMPLETED}
            )
        return queryset.order_by("start_at")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [
                IsAuthenticated(),
                IsApprovedProfile(),
                IsStaffOrAdminOrModerator(),
            ]
        return super().get_permissions()

    def perform_create(self, serializer):
        profile = self.get_profile()
        event = serializer.save(created_by=profile)
        notify_event_change(event, Notification.Type.EVENT_CREATED)

    def perform_update(self, serializer):
        event = serializer.save()
        notify_event_change(event, Notification.Type.EVENT_UPDATED)


class EventRegistrationViewSet(ApprovedModelViewSet):
    serializer_class = EventRegistrationSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = EventRegistration.objects.select_related(
            "event", "profile__user"
        )
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(profile=profile)
        event_id = self.request.query_params.get("event")
        if event_id:
            queryset = queryset.filter(event_id=event_id)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(profile=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and serializer.instance.profile != profile:
            raise PermissionDenied("Cannot update this registration.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.profile != profile:
            raise PermissionDenied("Cannot delete this registration.")
        instance.delete()


class JobPostViewSet(ApprovedModelViewSet):
    serializer_class = JobPostSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = JobPost.objects.select_related("employer__user").prefetch_related(
            "applications"
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile and profile.role in {Profile.Role.ALUMNI, Profile.Role.STAFF}:
            return queryset.filter(
                Q(employer=profile) | Q(status=JobPost.Status.APPROVED)
            ).order_by("-created_at")
        return queryset.filter(status=JobPost.Status.APPROVED).order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        if not profile or profile.role not in {
            Profile.Role.ALUMNI,
            Profile.Role.STAFF,
            Profile.Role.ADMIN,
            Profile.Role.MODERATOR,
        }:
            raise PermissionDenied("Only alumni or staff can submit jobs.")
        status_value = serializer.validated_data.get(
            "status", JobPost.Status.PENDING
        )
        if not is_admin_or_moderator(profile):
            status_value = JobPost.Status.PENDING
        serializer.save(employer=profile, status=status_value)

    def perform_update(self, serializer):
        profile = self.get_profile()
        job = serializer.instance
        if is_admin_or_moderator(profile):
            serializer.save()
            return
        if job.employer != profile:
            raise PermissionDenied("Cannot update this job.")
        serializer.save(status=job.status)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.employer != profile:
            raise PermissionDenied("Cannot delete this job.")
        instance.delete()


class JobApplicationViewSet(ApprovedModelViewSet):
    serializer_class = JobApplicationSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = JobApplication.objects.select_related(
            "job", "applicant__user", "job__employer__user"
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(
                Q(applicant=profile) | Q(job__employer=profile)
            ).order_by("-created_at")
        return JobApplication.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        job = serializer.validated_data.get("job")
        if not job:
            raise ValidationError("Job is required.")
        if job.status != JobPost.Status.APPROVED:
            raise PermissionDenied("Job is not open for applications.")
        serializer.save(applicant=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        application = serializer.instance
        if is_admin_or_moderator(profile) or application.job.employer == profile:
            serializer.save()
            return
        if application.applicant == profile:
            next_status = serializer.validated_data.get("status")
            if next_status == JobApplication.Status.WITHDRAWN:
                serializer.save()
                return
        raise PermissionDenied("Cannot update this application.")

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.applicant != profile:
            raise PermissionDenied("Cannot delete this application.")
        instance.delete()


class MentorProfileViewSet(ApprovedModelViewSet):
    serializer_class = MentorProfileSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = MentorProfile.objects.select_related("profile__user")
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(Q(is_active=True) | Q(profile=profile)).order_by(
                "-created_at"
            )
        return MentorProfile.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        if MentorProfile.objects.filter(profile=profile).exists():
            raise ValidationError("Mentor profile already exists.")
        serializer.save(profile=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and serializer.instance.profile != profile:
            raise PermissionDenied("Cannot update this mentor profile.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.profile != profile:
            raise PermissionDenied("Cannot delete this mentor profile.")
        instance.delete()


class MentorshipRequestViewSet(ApprovedModelViewSet):
    serializer_class = MentorshipRequestSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = MentorshipRequest.objects.select_related(
            "mentor__profile__user", "mentee__user"
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(
                Q(mentee=profile) | Q(mentor__profile=profile)
            ).order_by("-created_at")
        return MentorshipRequest.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        mentor = serializer.validated_data.get("mentor")
        if mentor and not mentor.is_active:
            raise ValidationError("Mentor is not active.")
        serializer.save(mentee=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        mentorship = serializer.instance
        if is_admin_or_moderator(profile) or mentorship.mentor.profile == profile:
            serializer.save()
            return
        raise PermissionDenied("Cannot update this mentorship request.")

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if is_admin_or_moderator(profile):
            instance.delete()
            return
        if instance.mentee == profile and instance.status == MentorshipRequest.Status.PENDING:
            instance.delete()
            return
        raise PermissionDenied("Cannot delete this mentorship request.")


class MentorshipFeedbackViewSet(ApprovedModelViewSet):
    serializer_class = MentorshipFeedbackSerializer
    http_method_names = ["get", "post"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = MentorshipFeedback.objects.select_related(
            "mentorship__mentor__profile__user", "mentorship__mentee__user"
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(mentorship__mentee=profile).order_by("-created_at")
        return MentorshipFeedback.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        mentorship = serializer.validated_data.get("mentorship")
        if not mentorship:
            raise ValidationError("Mentorship request is required.")
        if mentorship.mentee != profile:
            raise PermissionDenied("Only the mentee can leave feedback.")
        if mentorship.status != MentorshipRequest.Status.COMPLETED:
            raise ValidationError("Feedback requires a completed mentorship.")
        serializer.save()


class CsrInitiativeViewSet(ApprovedModelViewSet):
    serializer_class = CsrInitiativeSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = CsrInitiative.objects.select_related(
            "created_by__user"
        ).prefetch_related("donations", "volunteer_signups")
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(status=CsrInitiative.Status.ACTIVE)
        return queryset.order_by("-created_at")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(created_by=profile)


class CsrDonationViewSet(ApprovedModelViewSet):
    serializer_class = CsrDonationSerializer
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = CsrDonation.objects.select_related(
            "initiative", "donor__user"
        )
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(donor=profile)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        initiative = serializer.validated_data.get("initiative")
        if not initiative:
            raise ValidationError("Initiative is required.")
        if initiative.status != CsrInitiative.Status.ACTIVE:
            raise PermissionDenied("Initiative is not active.")
        serializer.save(donor=profile)


class CsrVolunteerSignupViewSet(ApprovedModelViewSet):
    serializer_class = CsrVolunteerSignupSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = CsrVolunteerSignup.objects.select_related(
            "initiative", "volunteer__user"
        )
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(volunteer=profile)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        initiative = serializer.validated_data.get("initiative")
        if not initiative:
            raise ValidationError("Initiative is required.")
        if initiative.status != CsrInitiative.Status.ACTIVE:
            raise PermissionDenied("Initiative is not active.")
        serializer.save(volunteer=profile)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.volunteer != profile:
            raise PermissionDenied("Cannot delete this signup.")
        instance.delete()


class PartnerViewSet(ApprovedModelViewSet):
    serializer_class = PartnerSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return Partner.objects.all().order_by("name")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()


class DiscountOfferViewSet(ApprovedModelViewSet):
    serializer_class = DiscountOfferSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = DiscountOffer.objects.select_related("partner").prefetch_related(
            "favorites", "redemptions"
        )
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(is_active=True)
        return queryset.order_by("-created_at")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()


class OfferFavoriteViewSet(ApprovedModelViewSet):
    serializer_class = OfferFavoriteSerializer
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return OfferFavorite.objects.none()
        return OfferFavorite.objects.select_related("offer__partner").filter(
            profile=profile
        ).order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(profile=profile)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.profile != profile:
            raise PermissionDenied("Cannot delete this favorite.")
        instance.delete()


class OfferRedemptionViewSet(ApprovedModelViewSet):
    serializer_class = OfferRedemptionSerializer
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return OfferRedemption.objects.none()
        return OfferRedemption.objects.select_related("offer__partner").filter(
            profile=profile
        ).order_by("-redeemed_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(profile=profile)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.profile != profile:
            raise PermissionDenied("Cannot delete this redemption.")
        instance.delete()


class NotificationViewSet(ApprovedModelViewSet):
    serializer_class = NotificationSerializer
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Notification.objects.none()
        return Notification.objects.filter(profile=profile).order_by("-created_at")

    def perform_update(self, serializer):
        profile = self.get_profile()
        if serializer.instance.profile != profile:
            raise PermissionDenied("Cannot update this notification.")
        serializer.save()
