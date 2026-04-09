from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from connections.models import Connection, ConnectionRequest
from mentorship.models import MentorProfile, MentorshipFeedback, MentorshipRequest
from realtime_chat.models import Conversation
from users.models import Profile


def create_user(username, email, role=Profile.Role.STUDENT):
    user = User.objects.create_user(
        username=username,
        email=email,
        password="pass1234",
        first_name=username.capitalize(),
        last_name="User",
    )
    Profile.objects.create(
        user=user,
        role=role,
        approval_status=Profile.ApprovalStatus.APPROVED,
        program="Computer Science" if role == Profile.Role.STUDENT else "Engineering",
        current_occupation="Software Engineer" if role == Profile.Role.ALUMNI else "Student",
    )
    return user


def create_mentor_profile(user, expertise="Software engineering", availability="Weekdays"):
    return MentorProfile.objects.create(
        profile=user.profile,
        expertise=expertise,
        bio="Experienced alumni mentor",
        availability=availability,
        is_active=True,
    )


class MentorshipFeatureTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_student_cannot_create_mentor_profile(self):
        student = create_user(
            "student_mentor_blocked",
            "student_mentor_blocked@example.com",
            role=Profile.Role.STUDENT,
        )
        self.client.force_authenticate(user=student)

        response = self.client.post(
            "/api/v1/mentors/",
            {
                "expertise": "Backend engineering",
                "bio": "I want to mentor.",
                "availability": "Weekends",
                "is_active": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(
            response.data["detail"],
            "Only alumni, admins, and moderators can create mentor profiles.",
        )
        self.assertFalse(MentorProfile.objects.filter(profile=student.profile).exists())

    def test_admin_can_create_mentor_profile(self):
        admin = create_user(
            "admin_mentor_create",
            "admin_mentor_create@example.com",
            role=Profile.Role.ADMIN,
        )
        self.client.force_authenticate(user=admin)

        response = self.client.post(
            "/api/v1/mentors/",
            {
                "expertise": "Leadership",
                "bio": "I support cross-functional career growth.",
                "availability": "Fridays",
                "is_active": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["profile"], admin.profile.id)
        self.assertTrue(MentorProfile.objects.filter(profile=admin.profile).exists())

    def test_student_can_create_mentorship_request_with_message(self):
        student = create_user("student_req", "student_req@example.com", role=Profile.Role.STUDENT)
        mentor = create_user("mentor_req", "mentor_req@example.com", role=Profile.Role.ALUMNI)
        mentor_profile = create_mentor_profile(mentor)
        self.client.force_authenticate(user=student)

        response = self.client.post(
            "/api/v1/mentorship-requests/",
            {"mentor": mentor_profile.id, "message": "I need guidance on backend architecture."},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["status"], MentorshipRequest.Status.PENDING)
        self.assertEqual(response.data["message"], "I need guidance on backend architecture.")
        self.assertEqual(response.data["mentee"], student.profile.id)

    def test_only_students_can_create_mentorship_requests(self):
        alumni_requester = create_user(
            "alumni_req",
            "alumni_req@example.com",
            role=Profile.Role.ALUMNI,
        )
        mentor = create_user("mentor_only", "mentor_only@example.com", role=Profile.Role.ALUMNI)
        mentor_profile = create_mentor_profile(mentor)
        self.client.force_authenticate(user=alumni_requester)

        response = self.client.post(
            "/api/v1/mentorship-requests/",
            {"mentor": mentor_profile.id, "message": "Request"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_mentor_approval_creates_connection_and_chat_handoff(self):
        student = create_user("student_chat", "student_chat@example.com", role=Profile.Role.STUDENT)
        mentor = create_user("mentor_chat", "mentor_chat@example.com", role=Profile.Role.ALUMNI)
        mentor_profile = create_mentor_profile(mentor)
        mentorship = MentorshipRequest.objects.create(
            mentor=mentor_profile,
            mentee=student.profile,
            message="Can we discuss interview prep?",
        )

        self.client.force_authenticate(user=mentor)
        response = self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/approve/",
            {},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        mentorship.refresh_from_db()
        self.assertEqual(mentorship.status, MentorshipRequest.Status.APPROVED)
        self.assertIsNotNone(mentorship.connection_id)
        self.assertIsNotNone(mentorship.conversation_id)

        self.assertTrue(
            ConnectionRequest.objects.filter(
                from_profile=student.profile,
                to_profile=mentor.profile,
                status=ConnectionRequest.Status.ACCEPTED,
            ).exists()
        )
        self.assertTrue(
            Connection.objects.filter(
                id=mentorship.connection_id,
                is_active=True,
            ).exists()
        )
        self.assertTrue(Conversation.objects.filter(id=mentorship.conversation_id).exists())

        self.client.force_authenticate(user=student)
        open_chat_response = self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/open-chat/",
            {},
            format="json",
        )
        self.assertEqual(open_chat_response.status_code, 200)
        self.assertEqual(
            open_chat_response.data["conversation_id"],
            str(mentorship.conversation_id),
        )
        self.assertTrue(open_chat_response.data["messaging_url"].startswith("/messaging/"))

    def test_only_assigned_mentor_can_approve_or_decline(self):
        student = create_user("student_perm", "student_perm@example.com", role=Profile.Role.STUDENT)
        mentor = create_user("mentor_perm", "mentor_perm@example.com", role=Profile.Role.ALUMNI)
        mentor_profile = create_mentor_profile(mentor)
        mentorship = MentorshipRequest.objects.create(
            mentor=mentor_profile,
            mentee=student.profile,
            message="Please mentor me",
        )

        self.client.force_authenticate(user=student)
        response = self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/approve/",
            {},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(user=mentor)
        response = self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/decline/",
            {},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        mentorship.refresh_from_db()
        self.assertEqual(mentorship.status, MentorshipRequest.Status.DECLINED)

    def test_scheduling_requires_approved_state_and_session_metadata(self):
        student = create_user(
            "student_schedule",
            "student_schedule@example.com",
            role=Profile.Role.STUDENT,
        )
        mentor = create_user(
            "mentor_schedule",
            "mentor_schedule@example.com",
            role=Profile.Role.ALUMNI,
        )
        mentor_profile = create_mentor_profile(mentor)
        mentorship = MentorshipRequest.objects.create(
            mentor=mentor_profile,
            mentee=student.profile,
            message="Scheduling flow",
            status=MentorshipRequest.Status.PENDING,
        )

        self.client.force_authenticate(user=mentor)
        invalid_response = self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/schedule/",
            {
                "scheduled_at": (timezone.now() + timedelta(days=2)).isoformat(),
                "scheduled_timezone": "Asia/Phnom_Penh",
            },
            format="json",
        )
        self.assertEqual(invalid_response.status_code, 400)

        self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/approve/",
            {},
            format="json",
        )
        schedule_at = timezone.now() + timedelta(days=3)
        valid_response = self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/schedule/",
            {
                "scheduled_at": schedule_at.isoformat(),
                "scheduled_timezone": "Asia/Phnom_Penh",
                "scheduled_location": "Google Meet",
                "session_duration_minutes": 60,
                "schedule_note": "Bring your resume draft.",
            },
            format="json",
        )
        self.assertEqual(valid_response.status_code, 200)
        mentorship.refresh_from_db()
        self.assertEqual(mentorship.status, MentorshipRequest.Status.SCHEDULED)
        self.assertEqual(mentorship.scheduled_timezone, "Asia/Phnom_Penh")
        self.assertEqual(mentorship.scheduled_location, "Google Meet")
        self.assertEqual(mentorship.session_duration_minutes, 60)
        self.assertEqual(mentorship.schedule_note, "Bring your resume draft.")
        self.assertIsNotNone(mentorship.conversation_id)

    def test_complete_and_rating_flow_for_both_participants(self):
        student = create_user("student_rate", "student_rate@example.com", role=Profile.Role.STUDENT)
        mentor = create_user("mentor_rate", "mentor_rate@example.com", role=Profile.Role.ALUMNI)
        mentor_profile = create_mentor_profile(mentor)
        mentorship = MentorshipRequest.objects.create(
            mentor=mentor_profile,
            mentee=student.profile,
            message="Complete and rate",
        )

        self.client.force_authenticate(user=mentor)
        self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/approve/",
            {},
            format="json",
        )
        self.client.post(
            f"/api/v1/mentorship-requests/{mentorship.id}/complete/",
            {},
            format="json",
        )
        mentorship.refresh_from_db()
        self.assertEqual(mentorship.status, MentorshipRequest.Status.COMPLETED)
        self.assertEqual(mentorship.completed_by_id, mentor.profile.id)

        self.client.force_authenticate(user=student)
        student_feedback = self.client.post(
            "/api/v1/mentorship-feedback/",
            {"mentorship": mentorship.id, "rating": 5, "notes": "Very helpful session."},
            format="json",
        )
        self.assertEqual(student_feedback.status_code, 201)
        self.assertEqual(student_feedback.data["author"], student.profile.id)

        duplicate_feedback = self.client.post(
            "/api/v1/mentorship-feedback/",
            {"mentorship": mentorship.id, "rating": 4, "notes": "Duplicate"},
            format="json",
        )
        self.assertEqual(duplicate_feedback.status_code, 400)

        self.client.force_authenticate(user=mentor)
        mentor_feedback = self.client.post(
            "/api/v1/mentorship-feedback/",
            {"mentorship": mentorship.id, "rating": 4, "notes": "Great mentee."},
            format="json",
        )
        self.assertEqual(mentor_feedback.status_code, 201)
        self.assertEqual(mentor_feedback.data["author"], mentor.profile.id)
        self.assertEqual(
            MentorshipFeedback.objects.filter(mentorship=mentorship).count(),
            2,
        )

    def test_dashboard_returns_active_and_upcoming_mentorships(self):
        student = create_user(
            "student_dash",
            "student_dash@example.com",
            role=Profile.Role.STUDENT,
        )
        mentor_a = create_user("mentor_dash_a", "mentor_dash_a@example.com", role=Profile.Role.ALUMNI)
        mentor_b = create_user("mentor_dash_b", "mentor_dash_b@example.com", role=Profile.Role.ALUMNI)
        mentor_profile_a = create_mentor_profile(mentor_a, expertise="Career growth")
        mentor_profile_b = create_mentor_profile(mentor_b, expertise="Data science")

        MentorshipRequest.objects.create(
            mentor=mentor_profile_a,
            mentee=student.profile,
            status=MentorshipRequest.Status.APPROVED,
        )
        MentorshipRequest.objects.create(
            mentor=mentor_profile_b,
            mentee=student.profile,
            status=MentorshipRequest.Status.SCHEDULED,
            scheduled_at=timezone.now() + timedelta(days=1),
        )

        self.client.force_authenticate(user=student)
        response = self.client.get("/api/v1/mentorship-requests/dashboard/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["stats"]["active_total"], 2)
        self.assertEqual(response.data["stats"]["active_as_mentee"], 2)
        self.assertEqual(len(response.data["active_mentorships"]), 2)
        self.assertEqual(len(response.data["upcoming_sessions"]), 1)

    def test_student_can_search_mentors_by_field_of_study_or_industry(self):
        student = create_user(
            "student_search",
            "student_search@example.com",
            role=Profile.Role.STUDENT,
        )
        mentor_product = create_user(
            "mentor_product",
            "mentor_product@example.com",
            role=Profile.Role.ALUMNI,
        )
        mentor_marketing = create_user(
            "mentor_marketing",
            "mentor_marketing@example.com",
            role=Profile.Role.ALUMNI,
        )
        mentor_product.profile.program = "Computer Science"
        mentor_product.profile.current_occupation = "Product Manager"
        mentor_product.profile.save(update_fields=["program", "current_occupation"])
        mentor_marketing.profile.program = "Business"
        mentor_marketing.profile.current_occupation = "Marketing Lead"
        mentor_marketing.profile.save(update_fields=["program", "current_occupation"])

        create_mentor_profile(mentor_product, expertise="Product strategy")
        create_mentor_profile(mentor_marketing, expertise="Growth marketing")

        self.client.force_authenticate(user=student)
        by_program = self.client.get("/api/v1/mentors/", {"field_of_study": "computer"})
        self.assertEqual(by_program.status_code, 200)
        self.assertEqual(len(by_program.data), 1)
        self.assertEqual(
            by_program.data[0]["profile_detail"]["user"]["username"],
            "mentor_product",
        )

        by_industry = self.client.get("/api/v1/mentors/", {"industry": "marketing"})
        self.assertEqual(by_industry.status_code, 200)
        self.assertEqual(len(by_industry.data), 1)
        self.assertEqual(
            by_industry.data[0]["profile_detail"]["user"]["username"],
            "mentor_marketing",
        )
