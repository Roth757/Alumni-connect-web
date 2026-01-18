from django.contrib.auth.models import User
from django.db import models


class Profile(models.Model):
    class Role(models.TextChoices):
        ALUMNI = "alumni", "Alumni"
        STUDENT = "student", "Student"
        STAFF = "staff", "Faculty/Staff"
        ADMIN = "admin", "Admin"
        MODERATOR = "moderator", "Moderator"
        EMPLOYER = "employer", "Employer"

    class ApprovalStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    class DirectoryVisibility(models.TextChoices):
        PUBLIC = "public", "Public"
        ALUMNI = "alumni", "Alumni only"
        PRIVATE = "private", "Private"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.STUDENT)
    approval_status = models.CharField(
        max_length=20, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING
    )
    program = models.CharField(max_length=120, blank=True)
    graduation_year = models.PositiveSmallIntegerField(null=True, blank=True)
    current_occupation = models.CharField(max_length=120, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=40, blank=True)
    bio = models.TextField(blank=True)
    directory_visibility = models.CharField(
        max_length=20,
        choices=DirectoryVisibility.choices,
        default=DirectoryVisibility.ALUMNI,
    )
    share_email = models.BooleanField(default=False)
    share_phone = models.BooleanField(default=False)
    allow_messages = models.BooleanField(default=True)
    notify_email = models.BooleanField(default=True)
    notify_sms = models.BooleanField(default=False)
    notify_in_app = models.BooleanField(default=True)
    terms_accepted_at = models.DateTimeField(null=True, blank=True)
    privacy_policy_accepted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"{self.user.get_username()} ({self.role})"


class ConnectionRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"
        CANCELED = "canceled", "Canceled"

    from_profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="sent_connection_requests"
    )
    to_profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="received_connection_requests"
    )
    message = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["from_profile", "to_profile"],
                name="unique_connection_request",
            )
        ]


class Conversation(models.Model):
    participants = models.ManyToManyField(Profile, related_name="conversations")
    created_at = models.DateTimeField(auto_now_add=True)


class Message(models.Model):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="messages_sent"
    )
    body = models.TextField()
    is_flagged = models.BooleanField(default=False)
    flag_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class NewsPost(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"
        ARCHIVED = "archived", "Archived"

    author = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="news_posts"
    )
    title = models.CharField(max_length=200)
    body = models.TextField()
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    published_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class NewsComment(models.Model):
    post = models.ForeignKey(
        NewsPost, on_delete=models.CASCADE, related_name="comments"
    )
    author = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="news_comments"
    )
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class NewsLike(models.Model):
    post = models.ForeignKey(
        NewsPost, on_delete=models.CASCADE, related_name="likes"
    )
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="news_likes"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["post", "profile"],
                name="unique_news_like",
            )
        ]


class Event(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        LIVE = "live", "Live"
        COMPLETED = "completed", "Completed"
        CANCELED = "canceled", "Canceled"

    created_by = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="events_created"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    location = models.CharField(max_length=200, blank=True)
    start_at = models.DateTimeField()
    end_at = models.DateTimeField(blank=True, null=True)
    capacity = models.PositiveIntegerField(blank=True, null=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class EventRegistration(models.Model):
    class Status(models.TextChoices):
        REGISTERED = "registered", "Registered"
        CANCELED = "canceled", "Canceled"
        ATTENDED = "attended", "Attended"
        WAITLISTED = "waitlisted", "Waitlisted"

    event = models.ForeignKey(
        Event, on_delete=models.CASCADE, related_name="registrations"
    )
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="event_registrations"
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.REGISTERED
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["event", "profile"],
                name="unique_event_registration",
            )
        ]


class JobPost(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        CLOSED = "closed", "Closed"

    employer = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="job_posts"
    )
    title = models.CharField(max_length=200)
    company = models.CharField(max_length=200)
    location = models.CharField(max_length=200, blank=True)
    description = models.TextField()
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    expires_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class JobApplication(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        WITHDRAWN = "withdrawn", "Withdrawn"
        REVIEWING = "reviewing", "Reviewing"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"

    job = models.ForeignKey(
        JobPost, on_delete=models.CASCADE, related_name="applications"
    )
    applicant = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="job_applications"
    )
    resume = models.FileField(upload_to="resumes/%Y/%m/")
    cover_letter = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.SUBMITTED
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["job", "applicant"],
                name="unique_job_application",
            )
        ]


class MentorProfile(models.Model):
    profile = models.OneToOneField(
        Profile, on_delete=models.CASCADE, related_name="mentor_profile"
    )
    expertise = models.CharField(max_length=200, blank=True)
    bio = models.TextField(blank=True)
    availability = models.CharField(max_length=200, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class MentorshipRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        DECLINED = "declined", "Declined"
        SCHEDULED = "scheduled", "Scheduled"
        COMPLETED = "completed", "Completed"

    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, related_name="requests"
    )
    mentee = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="mentorship_requests"
    )
    message = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    scheduled_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class MentorshipFeedback(models.Model):
    mentorship = models.OneToOneField(
        MentorshipRequest, on_delete=models.CASCADE, related_name="feedback"
    )
    rating = models.PositiveSmallIntegerField()
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class CsrInitiative(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        CANCELED = "canceled", "Canceled"

    created_by = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="csr_initiatives"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    goal_amount = models.DecimalField(
        max_digits=12, decimal_places=2, blank=True, null=True
    )
    starts_on = models.DateField(blank=True, null=True)
    ends_on = models.DateField(blank=True, null=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class CsrDonation(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        REFUNDED = "refunded", "Refunded"

    initiative = models.ForeignKey(
        CsrInitiative, on_delete=models.CASCADE, related_name="donations"
    )
    donor = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="csr_donations"
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)


class CsrVolunteerSignup(models.Model):
    class Status(models.TextChoices):
        SIGNED_UP = "signed_up", "Signed Up"
        CANCELED = "canceled", "Canceled"
        ATTENDED = "attended", "Attended"

    initiative = models.ForeignKey(
        CsrInitiative, on_delete=models.CASCADE, related_name="volunteer_signups"
    )
    volunteer = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="csr_volunteer_signups"
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.SIGNED_UP
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["initiative", "volunteer"],
                name="unique_csr_volunteer_signup",
            )
        ]


class Partner(models.Model):
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    website_url = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class DiscountOffer(models.Model):
    partner = models.ForeignKey(
        Partner, on_delete=models.CASCADE, related_name="offers"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    terms = models.TextField(blank=True)
    code = models.CharField(max_length=60, blank=True)
    valid_from = models.DateField(blank=True, null=True)
    valid_to = models.DateField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class OfferFavorite(models.Model):
    offer = models.ForeignKey(
        DiscountOffer, on_delete=models.CASCADE, related_name="favorites"
    )
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="favorite_offers"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["offer", "profile"],
                name="unique_offer_favorite",
            )
        ]


class OfferRedemption(models.Model):
    offer = models.ForeignKey(
        DiscountOffer, on_delete=models.CASCADE, related_name="redemptions"
    )
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="offer_redemptions"
    )
    redeemed_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["offer", "profile"],
                name="unique_offer_redemption",
            )
        ]
