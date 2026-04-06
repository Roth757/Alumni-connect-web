from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import F, Q, Sum
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsApprovedProfile, IsStaffOrAdminOrModerator
from api.viewsets_base import ApprovedModelViewSet, is_content_manager
from users.models import ensure_superuser_profile

from .models import CsrInitiative, CsrParticipation
from .payments import PaymentProviderError, PaymentVerification, get_csr_payment_provider
from .serializers import (
    CsrInitiativeSerializer,
    CsrParticipationSerializer,
    CsrPaymentSessionRequestSerializer,
    CsrPaymentVerificationSerializer,
)


def is_authorized_personnel(profile):
    if not profile:
        return False
    if profile.user.is_superuser or profile.user.is_staff:
        return True
    return is_content_manager(profile)


def _apply_payment_verification(participation, verification: PaymentVerification):
    with transaction.atomic():
        locked = (
            CsrParticipation.objects.select_for_update()
            .select_related("initiative")
            .get(id=participation.id)
        )
        if locked.payment_status == CsrParticipation.PaymentStatus.SUCCESS:
            return locked

        if verification.is_successful:
            locked.payment_status = CsrParticipation.PaymentStatus.SUCCESS
            locked.transaction_reference = verification.transaction_reference
            locked.save(
                update_fields=[
                    "payment_status",
                    "transaction_reference",
                    "updated_at",
                ]
            )
            if locked.amount and locked.amount > Decimal("0"):
                CsrInitiative.objects.filter(id=locked.initiative_id).update(
                    amount_raised=F("amount_raised") + locked.amount,
                    updated_at=timezone.now(),
                )
            return locked

        if verification.status in {"cancelled", "canceled"}:
            next_status = CsrParticipation.PaymentStatus.CANCELLED
        else:
            next_status = CsrParticipation.PaymentStatus.FAILED
        locked.payment_status = next_status
        locked.save(update_fields=["payment_status", "updated_at"])
        return locked


class CsrInitiativeViewSet(ApprovedModelViewSet):
    serializer_class = CsrInitiativeSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = CsrInitiative.objects.select_related(
            "created_by__user"
        ).prefetch_related("participations")
        if not is_authorized_personnel(profile):
            queryset = queryset.filter(
                status__in={
                    CsrInitiative.Status.PUBLISHED,
                    CsrInitiative.Status.CLOSED,
                    CsrInitiative.Status.COMPLETED,
                }
            )

        category = self.request.query_params.get("category", "").strip()
        if category and category in CsrInitiative.Category.values:
            queryset = queryset.filter(category=category)

        status_filter = self.request.query_params.get("status", "").strip()
        if status_filter:
            requested_statuses = [
                item.strip()
                for item in status_filter.split(",")
                if item.strip() in CsrInitiative.Status.values
            ]
            if requested_statuses:
                queryset = queryset.filter(status__in=requested_statuses)

        query = self.request.query_params.get("q", "").strip()
        if query:
            queryset = queryset.filter(
                Q(title__icontains=query)
                | Q(description__icontains=query)
                | Q(objective__icontains=query)
                | Q(location__icontains=query)
            )

        return queryset.order_by("-start_date", "-created_at")

    def get_permissions(self):
        if self.action in {
            "create",
            "update",
            "partial_update",
            "destroy",
            "publish",
            "unpublish",
            "close",
            "complete",
            "cancel",
            "participants",
        }:
            return [IsAuthenticated(), IsApprovedProfile(), IsStaffOrAdminOrModerator()]
        return super().get_permissions()

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(created_by=profile)

    def perform_update(self, serializer):
        requested_status = serializer.validated_data.get("status")
        if requested_status and requested_status != serializer.instance.status:
            raise ValidationError(
                {"status": "Use publish/unpublish/close/complete/cancel actions to change status."}
            )
        serializer.save()

    def _transition_status(self, *, initiative, next_status, allowed_current):
        if initiative.status not in allowed_current:
            raise ValidationError(
                {"status": f"Cannot change status from {initiative.status} to {next_status}."}
            )
        initiative.status = next_status
        initiative.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(initiative).data)

    def _ensure_open_for_participation(self, initiative):
        if not initiative.is_open_for_participation():
            raise ValidationError(
                {"error": "This initiative is not accepting participation right now."}
            )

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        initiative = self.get_object()
        return self._transition_status(
            initiative=initiative,
            next_status=CsrInitiative.Status.PUBLISHED,
            allowed_current={
                CsrInitiative.Status.DRAFT,
                CsrInitiative.Status.CLOSED,
            },
        )

    @action(detail=True, methods=["post"])
    def unpublish(self, request, pk=None):
        initiative = self.get_object()
        return self._transition_status(
            initiative=initiative,
            next_status=CsrInitiative.Status.DRAFT,
            allowed_current={CsrInitiative.Status.PUBLISHED},
        )

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        initiative = self.get_object()
        return self._transition_status(
            initiative=initiative,
            next_status=CsrInitiative.Status.CLOSED,
            allowed_current={CsrInitiative.Status.PUBLISHED},
        )

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        initiative = self.get_object()
        return self._transition_status(
            initiative=initiative,
            next_status=CsrInitiative.Status.COMPLETED,
            allowed_current={
                CsrInitiative.Status.PUBLISHED,
                CsrInitiative.Status.CLOSED,
            },
        )

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        initiative = self.get_object()
        return self._transition_status(
            initiative=initiative,
            next_status=CsrInitiative.Status.CANCELLED,
            allowed_current={
                CsrInitiative.Status.DRAFT,
                CsrInitiative.Status.PUBLISHED,
                CsrInitiative.Status.CLOSED,
            },
        )

    @action(detail=True, methods=["post"], url_path="register-volunteer")
    def register_volunteer(self, request, pk=None):
        initiative = self.get_object()
        profile = self.get_profile()

        if initiative.category != CsrInitiative.Category.VOLUNTEER:
            raise ValidationError(
                {"error": "Volunteer registration is only available for volunteer initiatives."}
            )
        self._ensure_open_for_participation(initiative)

        existing = CsrParticipation.objects.filter(
            initiative=initiative,
            user=profile,
            participation_type=CsrParticipation.ParticipationType.VOLUNTEER,
        ).first()

        active_count = initiative.active_volunteer_count()
        if initiative.max_participants is not None and active_count >= initiative.max_participants:
            if not existing or (
                existing.volunteer_status
                == CsrParticipation.VolunteerStatus.WITHDRAWN
            ):
                raise ValidationError(
                    {"error": "This volunteer program has reached max participants."}
                )

        notes = str(request.data.get("notes", "")).strip()
        if existing:
            if (
                existing.volunteer_status
                and existing.volunteer_status
                != CsrParticipation.VolunteerStatus.WITHDRAWN
            ):
                raise ValidationError(
                    {"error": "You are already registered for this volunteer initiative."}
                )
            existing.volunteer_status = CsrParticipation.VolunteerStatus.REGISTERED
            existing.attendance_status = CsrParticipation.AttendanceStatus.NOT_MARKED
            if notes:
                existing.notes = notes
            existing.save(
                update_fields=["volunteer_status", "attendance_status", "notes", "updated_at"]
            )
            return Response(
                CsrParticipationSerializer(
                    existing, context={"request": request}
                ).data,
                status=status.HTTP_200_OK,
            )

        try:
            participation = CsrParticipation.objects.create(
                initiative=initiative,
                user=profile,
                participation_type=CsrParticipation.ParticipationType.VOLUNTEER,
                volunteer_status=CsrParticipation.VolunteerStatus.REGISTERED,
                attendance_status=CsrParticipation.AttendanceStatus.NOT_MARKED,
                notes=notes,
            )
        except IntegrityError as error:
            raise ValidationError(
                {"error": "You are already registered for this volunteer initiative."}
            ) from error

        return Response(
            CsrParticipationSerializer(
                participation, context={"request": request}
            ).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="withdraw-volunteer")
    def withdraw_volunteer(self, request, pk=None):
        initiative = self.get_object()
        profile = self.get_profile()
        participation = CsrParticipation.objects.filter(
            initiative=initiative,
            user=profile,
            participation_type=CsrParticipation.ParticipationType.VOLUNTEER,
        ).first()
        if not participation:
            raise ValidationError(
                {"error": "You are not currently registered for this volunteer initiative."}
            )
        if participation.volunteer_status != CsrParticipation.VolunteerStatus.WITHDRAWN:
            participation.volunteer_status = CsrParticipation.VolunteerStatus.WITHDRAWN
            participation.save(update_fields=["volunteer_status", "updated_at"])
        return Response(
            CsrParticipationSerializer(
                participation, context={"request": request}
            ).data
        )

    @action(detail=True, methods=["post"], url_path="payment-session")
    def create_payment_session(self, request, pk=None):
        initiative = self.get_object()
        profile = self.get_profile()
        serializer = CsrPaymentSessionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if initiative.category not in {
            CsrInitiative.Category.DONATION,
            CsrInitiative.Category.FUNDRAISING,
        }:
            raise ValidationError(
                {"error": "Payment sessions are only available for donation/fundraising initiatives."}
            )
        self._ensure_open_for_participation(initiative)

        amount = serializer.validated_data["amount"]
        notes = serializer.validated_data.get("notes", "")
        participation = CsrParticipation.objects.create(
            initiative=initiative,
            user=profile,
            participation_type=initiative.category,
            amount=amount,
            payment_status=CsrParticipation.PaymentStatus.INITIATED,
            notes=notes,
        )

        provider = get_csr_payment_provider()
        try:
            session = provider.create_payment_session(
                participation=participation,
                request=request,
            )
        except PaymentProviderError as error:
            participation.payment_status = CsrParticipation.PaymentStatus.FAILED
            participation.save(update_fields=["payment_status", "updated_at"])
            raise ValidationError({"payment": str(error)}) from error

        participation.payment_provider = session.provider
        participation.payment_session_id = session.session_id
        participation.payment_status = CsrParticipation.PaymentStatus.PENDING
        participation.save(
            update_fields=[
                "payment_provider",
                "payment_session_id",
                "payment_status",
                "updated_at",
            ]
        )

        return Response(
            {
                "session_id": session.session_id,
                "checkout_url": session.checkout_url,
                "verification_token": session.verification_token,
                "participation": CsrParticipationSerializer(
                    participation, context={"request": request}
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["get"])
    def participants(self, request, pk=None):
        initiative = self.get_object()
        participation_type = request.query_params.get("participation_type", "").strip()
        queryset = initiative.participations.select_related(
            "initiative",
            "user__user",
        )
        if participation_type in CsrParticipation.ParticipationType.values:
            queryset = queryset.filter(participation_type=participation_type)
        serializer = CsrParticipationSerializer(
            queryset.order_by("-created_at"),
            many=True,
            context={"request": request},
        )
        return Response(serializer.data)


class CsrParticipationViewSet(ApprovedModelViewSet):
    serializer_class = CsrParticipationSerializer
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = CsrParticipation.objects.select_related(
            "initiative",
            "initiative__created_by__user",
            "user__user",
        )
        if not is_authorized_personnel(profile):
            queryset = queryset.filter(user=profile)

        initiative_id = self.request.query_params.get("initiative", "").strip()
        if initiative_id.isdigit():
            queryset = queryset.filter(initiative_id=int(initiative_id))

        participation_type = self.request.query_params.get(
            "participation_type", ""
        ).strip()
        if participation_type in CsrParticipation.ParticipationType.values:
            queryset = queryset.filter(participation_type=participation_type)

        payment_status = self.request.query_params.get("payment_status", "").strip()
        if payment_status in CsrParticipation.PaymentStatus.values:
            queryset = queryset.filter(payment_status=payment_status)

        return queryset.order_by("-created_at")

    def get_permissions(self):
        if self.action in {"update", "partial_update"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsStaffOrAdminOrModerator()]
        return super().get_permissions()

    def perform_update(self, serializer):
        if (
            serializer.validated_data.get("payment_status")
            == CsrParticipation.PaymentStatus.SUCCESS
        ):
            raise ValidationError(
                {
                    "payment_status": "Successful payments must come from verified payment confirmation."
                }
            )
        serializer.save()

    @action(detail=False, methods=["get"])
    def history(self, request):
        profile = self.get_profile()
        queryset = CsrParticipation.objects.select_related("initiative").filter(
            user=profile
        )
        paid_queryset = queryset.filter(
            participation_type__in={
                CsrParticipation.ParticipationType.DONATION,
                CsrParticipation.ParticipationType.FUNDRAISING,
            },
            payment_status=CsrParticipation.PaymentStatus.SUCCESS,
        )
        total_amount = paid_queryset.aggregate(total=Sum("amount"))["total"] or Decimal(
            "0.00"
        )

        summary = {
            "total_amount_contributed": total_amount,
            "donation_count": paid_queryset.filter(
                participation_type=CsrParticipation.ParticipationType.DONATION
            ).count(),
            "fundraising_count": paid_queryset.filter(
                participation_type=CsrParticipation.ParticipationType.FUNDRAISING
            ).count(),
            "volunteer_count": queryset.filter(
                participation_type=CsrParticipation.ParticipationType.VOLUNTEER
            )
            .exclude(volunteer_status=CsrParticipation.VolunteerStatus.WITHDRAWN)
            .count(),
            "total_records": queryset.count(),
        }
        serializer = CsrParticipationSerializer(
            queryset.order_by("-created_at"),
            many=True,
            context={"request": request},
        )
        return Response({"summary": summary, "results": serializer.data})


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def verify_csr_payment(request):
    serializer = CsrPaymentVerificationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    session_id = serializer.validated_data["session_id"]
    participation = (
        CsrParticipation.objects.select_related("initiative", "user__user")
        .filter(payment_session_id=session_id)
        .first()
    )
    if not participation:
        raise ValidationError({"session_id": "Payment session not found."})

    profile = ensure_superuser_profile(request.user)
    if not profile:
        raise PermissionDenied("Profile required.")
    if participation.user_id != profile.id and not is_authorized_personnel(profile):
        raise PermissionDenied("Cannot verify payment for this participation.")

    provider = get_csr_payment_provider(participation.payment_provider or None)
    try:
        verification = provider.verify_payment(
            participation=participation,
            payload=serializer.validated_data,
        )
    except PaymentProviderError as error:
        raise ValidationError({"payment": str(error)}) from error

    participation = _apply_payment_verification(participation, verification)
    response_status = (
        status.HTTP_200_OK
        if verification.is_successful
        else status.HTTP_400_BAD_REQUEST
    )
    return Response(
        {
            "verified": verification.is_successful,
            "participation": CsrParticipationSerializer(
                participation, context={"request": request}
            ).data,
        },
        status=response_status,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def csr_payment_webhook(request):
    provider_name = request.query_params.get("provider")
    provider = get_csr_payment_provider(provider_name)
    try:
        verifications = provider.handle_webhook(
            headers=request.headers,
            payload=request.body,
        )
    except PaymentProviderError as error:
        return Response(
            {"detail": str(error)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    processed = 0
    ignored = 0
    for verification in verifications:
        participation = CsrParticipation.objects.filter(
            payment_session_id=verification.session_id
        ).first()
        if not participation:
            ignored += 1
            continue
        _apply_payment_verification(participation, verification)
        processed += 1

    return Response({"processed": processed, "ignored": ignored})
