from datetime import datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth.models import User
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from jobs.models import Company
from partners.models import DiscountOffer
from users.models import Profile


def create_user(
    username: str,
    *,
    role: str = Profile.Role.ALUMNI,
) -> User:
    user = User.objects.create_user(
        username=username,
        email=f"{username}@example.com",
        password="pass1234",
    )
    Profile.objects.create(
        user=user,
        role=role,
        approval_status=Profile.ApprovalStatus.APPROVED,
        contact_email=user.email,
    )
    return user


class DiscountOfferCompanyTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_admin_can_create_discount_offer_from_partner_company(self):
        moderator = create_user("discount_mod", role=Profile.Role.MODERATOR)
        company_owner = create_user("discount_company_owner")
        company = Company.objects.create(
            name="Partner Systems",
            website="https://partners.example.com",
            contact_email="jobs@partners.example.com",
            is_partner=True,
            status=Company.Status.APPROVED,
            created_by=company_owner.profile,
            reviewed_by=moderator.profile,
            reviewed_at=timezone.now(),
        )

        self.client.force_authenticate(user=moderator)
        response = self.client.post(
            "/api/v1/discounts/offers/",
            {
                "company": company.id,
                "title": "15% off annual membership",
                "description": "Exclusive alumni rate.",
                "terms": "Valid for approved alumni.",
                "discount_type": "percentage",
                "discount_percentage": 15,
                "discount_currency": "USD",
                "valid_to": (timezone.localdate() + timedelta(days=30)).isoformat(),
                "is_active": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["partner_detail"]["name"], company.name)
        self.assertEqual(
            response.data["partner_detail"]["website_url"],
            company.website,
        )

        offer = DiscountOffer.objects.get(id=response.data["id"])
        self.assertEqual(offer.partner.name, company.name)
        self.assertEqual(offer.partner.website_url, company.website)

    def test_public_discount_list_hides_offer_when_company_is_no_longer_partner(self):
        moderator = create_user("discount_admin", role=Profile.Role.MODERATOR)
        company_owner = create_user("discount_owner")
        alumni = create_user("discount_viewer")
        company = Company.objects.create(
            name="AUPP Partner Co",
            website="https://aupp-partner.example.com",
            contact_email="hello@aupp-partner.example.com",
            is_partner=True,
            status=Company.Status.APPROVED,
            created_by=company_owner.profile,
            reviewed_by=moderator.profile,
            reviewed_at=timezone.now(),
        )

        self.client.force_authenticate(user=moderator)
        create_response = self.client.post(
            "/api/v1/discounts/offers/",
            {
                "company": company.id,
                "title": "Free consultation",
                "description": "Available for alumni.",
                "terms": "",
                "discount_type": "offer",
                "discount_currency": "USD",
                "is_active": True,
            },
            format="json",
        )
        self.assertEqual(create_response.status_code, status.HTTP_201_CREATED)
        offer_id = create_response.data["id"]

        self.client.force_authenticate(user=alumni)
        list_response = self.client.get("/api/v1/discounts/offers/")
        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        self.assertIn(offer_id, [item["id"] for item in list_response.data])

        self.client.force_authenticate(user=moderator)
        reject_response = self.client.post(
            f"/api/v1/companies/{company.id}/reject/",
            {"review_feedback": "Partnership ended."},
            format="json",
        )
        self.assertEqual(reject_response.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=alumni)
        hidden_response = self.client.get("/api/v1/discounts/offers/")
        self.assertEqual(hidden_response.status_code, status.HTTP_200_OK)
        self.assertNotIn(offer_id, [item["id"] for item in hidden_response.data])

    @override_settings(BENEFITS_TIME_ZONE="Asia/Phnom_Penh")
    def test_public_discount_list_respects_phnom_penh_start_date(self):
        moderator = create_user("discount_timezone_admin", role=Profile.Role.MODERATOR)
        company_owner = create_user("discount_timezone_owner")
        alumni = create_user("discount_timezone_viewer")
        company = Company.objects.create(
            name="Timezone Partner Co",
            website="https://timezone-partner.example.com",
            contact_email="hello@timezone-partner.example.com",
            is_partner=True,
            status=Company.Status.APPROVED,
            created_by=company_owner.profile,
            reviewed_by=moderator.profile,
            reviewed_at=timezone.now(),
        )

        phnom_penh_now = datetime(2026, 4, 10, 0, 30, tzinfo=ZoneInfo("Asia/Phnom_Penh"))
        utc_now = phnom_penh_now.astimezone(ZoneInfo("UTC"))

        self.client.force_authenticate(user=moderator)
        create_response = self.client.post(
            "/api/v1/discounts/offers/",
            {
                "company": company.id,
                "title": "Breakfast special",
                "description": "Valid from the local start of day.",
                "terms": "",
                "discount_type": "offer",
                "discount_currency": "USD",
                "valid_from": phnom_penh_now.date().isoformat(),
                "valid_to": (phnom_penh_now.date() + timedelta(days=7)).isoformat(),
                "is_active": True,
            },
            format="json",
        )
        self.assertEqual(create_response.status_code, status.HTTP_201_CREATED)
        offer_id = create_response.data["id"]

        self.client.force_authenticate(user=moderator)
        admin_response = self.client.get("/api/v1/discounts/offers/")
        self.assertEqual(admin_response.status_code, status.HTTP_200_OK)
        self.assertIn(offer_id, [item["id"] for item in admin_response.data])

        with patch("partners.availability.timezone.now", return_value=utc_now):
            self.client.force_authenticate(user=alumni)
            list_response = self.client.get("/api/v1/discounts/offers/")

        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        self.assertIn(offer_id, [item["id"] for item in list_response.data])
