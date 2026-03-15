from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from api.models import Connection, ConnectionRequest
from users.models import Profile


def create_user(
    username,
    email,
    graduation_year=2020,
    first_name="",
    last_name="",
    program="",
    current_occupation="",
):
    user = User.objects.create_user(
        username=username,
        email=email,
        password="pass1234",
        first_name=first_name,
        last_name=last_name,
    )
    Profile.objects.create(
        user=user,
        role=Profile.Role.ALUMNI,
        approval_status=Profile.ApprovalStatus.APPROVED,
        program=program,
        graduation_year=graduation_year,
        current_occupation=current_occupation,
        contact_email=email,
        contact_phone="123456789",
    )
    return user


class DirectoryTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_directory_search_includes_graduation_year(self):
        viewer = create_user("viewer", "viewer@example.com", graduation_year=2018)
        target = create_user("target", "target@example.com", graduation_year=2022)
        self.client.force_authenticate(user=viewer)

        response = self.client.get("/api/v1/profiles/", {"q": "2022"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)

    def test_contact_details_visible_only_when_connected(self):
        viewer = create_user("viewer2", "viewer2@example.com")
        target = create_user("target2", "target2@example.com")
        self.client.force_authenticate(user=viewer)

        response = self.client.get("/api/v1/profiles/")
        self.assertEqual(response.status_code, 200)
        target_data = next(item for item in response.data if item["id"] == target.profile.id)
        self.assertEqual(target_data["contact_email"], "")
        self.assertEqual(target_data["contact_phone"], "")

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=target.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )
        response = self.client.get("/api/v1/profiles/")
        target_data = next(item for item in response.data if item["id"] == target.profile.id)
        self.assertEqual(target_data["contact_email"], target.profile.contact_email)
        self.assertEqual(target_data["contact_phone"], target.profile.contact_phone)

    def test_directory_supports_field_filters(self):
        viewer = create_user("viewer_filters", "viewer_filters@example.com")
        target = create_user(
            "anna_chea",
            "anna_chea@example.com",
            graduation_year=2022,
            first_name="Anna",
            last_name="Chea",
            program="Computer Science",
            current_occupation="Software Engineer",
        )
        other = create_user(
            "ben_ly",
            "ben_ly@example.com",
            graduation_year=2019,
            first_name="Ben",
            last_name="Ly",
            program="Business",
            current_occupation="Operations Analyst",
        )
        self.client.force_authenticate(user=viewer)

        response = self.client.get("/api/v1/profiles/", {"name": "Anna"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(other.profile.id, ids)

        response = self.client.get("/api/v1/profiles/", {"program": "computer science"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(other.profile.id, ids)

        response = self.client.get("/api/v1/profiles/", {"graduation_year": "2022"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(other.profile.id, ids)

        response = self.client.get("/api/v1/profiles/", {"occupation": "engineer"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(other.profile.id, ids)

    def test_directory_program_filter_uses_case_insensitive_exact_matching(self):
        viewer = create_user("viewer_program_exact", "viewer_program_exact@example.com")
        target = create_user(
            "exact_program_target",
            "exact_program_target@example.com",
            program="Computer Science",
        )
        similar = create_user(
            "exact_program_similar",
            "exact_program_similar@example.com",
            program="Computer Science and Engineering",
        )
        self.client.force_authenticate(user=viewer)

        response = self.client.get("/api/v1/profiles/", {"program": "computer science"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(similar.profile.id, ids)

    def test_directory_program_filter_ignores_empty_program_value(self):
        viewer = create_user("viewer_program_all", "viewer_program_all@example.com")
        first = create_user(
            "all_programs_first",
            "all_programs_first@example.com",
            program="Computer Science",
        )
        second = create_user(
            "all_programs_second",
            "all_programs_second@example.com",
            program="Business Administration",
        )
        self.client.force_authenticate(user=viewer)

        unfiltered_response = self.client.get("/api/v1/profiles/")
        self.assertEqual(unfiltered_response.status_code, 200)
        unfiltered_ids = {item["id"] for item in unfiltered_response.data}

        empty_program_response = self.client.get("/api/v1/profiles/", {"program": ""})
        self.assertEqual(empty_program_response.status_code, 200)
        empty_program_ids = {item["id"] for item in empty_program_response.data}

        self.assertEqual(empty_program_ids, unfiltered_ids)
        self.assertIn(first.profile.id, empty_program_ids)
        self.assertIn(second.profile.id, empty_program_ids)

    def test_directory_name_search_normalizes_and_matches_tokens(self):
        viewer = create_user("viewer_name", "viewer_name@example.com")
        target = create_user(
            "nha_kayo_user",
            "nha_kayo_user@example.com",
            first_name="Nha",
            last_name="Kayo",
        )
        prefix_match = create_user(
            "nha_kayoung_user",
            "nha_kayoung_user@example.com",
            first_name="Nha",
            last_name="Kayoung",
        )
        short_exact_match = create_user(
            "na_ka_user",
            "na_ka_user@example.com",
            first_name="Na",
            last_name="Ka",
        )
        decoy = create_user(
            "nadine_kara_user",
            "nadine_kara_user@example.com",
            first_name="Nadine",
            last_name="Kara",
        )
        self.client.force_authenticate(user=viewer)

        positive_queries = [
            "nha kayo",
            "Nha Kayo",
            "nha kay",
            "kayo nha",
            "  nha   kayo  ",
            '  "Nha,   Kayo" ',
        ]
        for query in positive_queries:
            with self.subTest(query=query):
                response = self.client.get("/api/v1/profiles/", {"name": query})
                self.assertEqual(response.status_code, 200)
                ids = {item["id"] for item in response.data}
                self.assertIn(target.profile.id, ids, msg=f"query={query!r}")

        response = self.client.get("/api/v1/profiles/", {"name": "nha kayo"})
        self.assertEqual(response.status_code, 200)
        ids_in_order = [item["id"] for item in response.data]
        self.assertEqual(ids_in_order[0], target.profile.id)
        self.assertIn(prefix_match.profile.id, ids_in_order)

        response = self.client.get("/api/v1/profiles/", {"name": "na ka"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(short_exact_match.profile.id, ids)
        self.assertNotIn(target.profile.id, ids)
        self.assertNotIn(prefix_match.profile.id, ids)
        self.assertNotIn(decoy.profile.id, ids)

    def test_verified_directory_endpoint_returns_pagination_metadata(self):
        viewer = create_user("viewer_verified_page", "viewer_verified_page@example.com")
        for index in range(1, 13):
            create_user(
                f"verified_{index}",
                f"verified_{index}@example.com",
                first_name=f"Alumni{index}",
                last_name=f"Member{index}",
            )

        pending = create_user("pending_verified", "pending_verified@example.com")
        pending.profile.approval_status = Profile.ApprovalStatus.PENDING
        pending.profile.save(update_fields=["approval_status"])

        hidden = create_user("hidden_verified", "hidden_verified@example.com")
        hidden.profile.directory_visibility = Profile.DirectoryVisibility.PRIVATE
        hidden.profile.save(update_fields=["directory_visibility"])

        self.client.force_authenticate(user=viewer)
        response = self.client.get(
            "/api/v1/profiles/verified/",
            {"page": 1, "page_size": 1},
        )
        self.assertEqual(response.status_code, 200)

        payload = response.data
        self.assertIsInstance(payload.get("results"), list)
        pagination = payload.get("pagination") or {}
        self.assertEqual(pagination.get("page"), 1)
        self.assertEqual(pagination.get("page_size"), 5)
        self.assertEqual(pagination.get("total"), 13)
        self.assertEqual(pagination.get("total_pages"), 3)
        self.assertTrue(pagination.get("has_next"))
        self.assertFalse(pagination.get("has_prev"))
        self.assertEqual(len(payload["results"]), 5)

    def test_verified_directory_page_out_of_range_returns_empty_results(self):
        viewer = create_user("viewer_verified_bounds", "viewer_verified_bounds@example.com")
        for index in range(1, 8):
            create_user(
                f"bounds_{index}",
                f"bounds_{index}@example.com",
                first_name=f"Bound{index}",
                last_name=f"User{index}",
            )

        self.client.force_authenticate(user=viewer)
        response = self.client.get(
            "/api/v1/profiles/verified/",
            {"page": 9, "page_size": 5},
        )
        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data["results"], [])
        pagination = response.data["pagination"]
        self.assertEqual(pagination["page"], 9)
        self.assertEqual(pagination["page_size"], 5)
        self.assertEqual(pagination["total"], 8)
        self.assertEqual(pagination["total_pages"], 2)
        self.assertFalse(pagination["has_next"])
        self.assertTrue(pagination["has_prev"])

    def test_verified_directory_filters_and_pagination_work_together(self):
        viewer = create_user("viewer_verified_filters", "viewer_verified_filters@example.com")
        for index in range(1, 8):
            create_user(
                f"filter_match_{index}",
                f"filter_match_{index}@example.com",
                first_name=f"Match{index}",
                last_name="Filter",
                program="Computer Science",
                graduation_year=2022,
                current_occupation="Software Engineer",
            )
        for index in range(1, 4):
            create_user(
                f"filter_other_{index}",
                f"filter_other_{index}@example.com",
                first_name=f"Other{index}",
                last_name="Filter",
                program="Business",
                graduation_year=2019,
                current_occupation="Operations Analyst",
            )

        self.client.force_authenticate(user=viewer)
        response = self.client.get(
            "/api/v1/profiles/verified/",
            {
                "program": "computer",
                "occupation": "engineer",
                "year": "2022",
                "page": 2,
                "page_size": 5,
            },
        )
        self.assertEqual(response.status_code, 200)

        pagination = response.data["pagination"]
        self.assertEqual(pagination["page"], 2)
        self.assertEqual(pagination["page_size"], 5)
        self.assertEqual(pagination["total"], 7)
        self.assertEqual(pagination["total_pages"], 2)
        self.assertFalse(pagination["has_next"])
        self.assertTrue(pagination["has_prev"])
        self.assertEqual(len(response.data["results"]), 2)
        for item in response.data["results"]:
            self.assertEqual(item["program"], "Computer Science")
            self.assertEqual(item["graduation_year"], 2022)
            self.assertEqual(item["current_occupation"], "Software Engineer")


class ProfileSuggestionsTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def _suggestions_for(self, user, limit=20):
        self.client.force_authenticate(user=user)
        response = self.client.get(
            "/api/v1/profiles/suggestions/",
            {"limit": limit},
        )
        self.assertEqual(response.status_code, 200)
        return response

    def test_accepted_connections_never_appear_in_suggestions(self):
        viewer = create_user("viewer_suggestion", "viewer_suggestion@example.com")
        nha = create_user("nha_suggestion", "nha_suggestion@example.com")
        other = create_user("other_suggestion", "other_suggestion@example.com")

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=nha.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )

        response = self._suggestions_for(viewer)
        ids = {item["id"] for item in response.data}
        self.assertNotIn(viewer.profile.id, ids)
        self.assertNotIn(nha.profile.id, ids)
        self.assertIn(other.profile.id, ids)

        response = self._suggestions_for(nha)
        ids = {item["id"] for item in response.data}
        self.assertNotIn(viewer.profile.id, ids)

    def test_pending_requests_are_excluded_in_both_directions(self):
        viewer = create_user("viewer_pending", "viewer_pending@example.com")
        pending_sent = create_user("pending_sent", "pending_sent@example.com")
        pending_received = create_user("pending_received", "pending_received@example.com")
        available = create_user("available_pending", "available_pending@example.com")

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=pending_sent.profile,
            status=ConnectionRequest.Status.PENDING,
        )
        ConnectionRequest.objects.create(
            from_profile=pending_received.profile,
            to_profile=viewer.profile,
            status=ConnectionRequest.Status.PENDING,
        )

        response = self._suggestions_for(viewer)
        ids = {item["id"] for item in response.data}
        self.assertNotIn(pending_sent.profile.id, ids)
        self.assertNotIn(pending_received.profile.id, ids)
        self.assertIn(available.profile.id, ids)

    def test_declined_or_canceled_can_appear_again(self):
        viewer = create_user("viewer_declined", "viewer_declined@example.com")
        declined = create_user("declined_user", "declined_user@example.com")
        canceled = create_user("canceled_user", "canceled_user@example.com")

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=declined.profile,
            status=ConnectionRequest.Status.DECLINED,
        )
        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=canceled.profile,
            status=ConnectionRequest.Status.CANCELED,
        )

        response = self._suggestions_for(viewer)
        ids = {item["id"] for item in response.data}
        self.assertIn(declined.profile.id, ids)
        self.assertIn(canceled.profile.id, ids)

    def test_regression_nha_connected_record_not_suggested(self):
        viewer = create_user("u_nha_case", "u_nha_case@example.com")
        nha = create_user("nha", "nha_regression@example.com")
        other = create_user("other_nha_case", "other_nha_case@example.com")

        profile_a_id = min(viewer.profile.id, nha.profile.id)
        profile_b_id = max(viewer.profile.id, nha.profile.id)
        Connection.objects.create(
            profile_a_id=profile_a_id,
            profile_b_id=profile_b_id,
            is_active=True,
        )

        response = self._suggestions_for(viewer)
        ids = {item["id"] for item in response.data}
        self.assertNotIn(nha.profile.id, ids)
        self.assertIn(other.profile.id, ids)

    def test_more_mutual_friends_increases_suggestion_rank(self):
        viewer = create_user("viewer_mutual_rank", "viewer_mutual_rank@example.com")
        mutual_one = create_user("mutual_one", "mutual_one@example.com")
        mutual_two = create_user("mutual_two", "mutual_two@example.com")
        strong_match = create_user("candidate_strong", "candidate_strong@example.com")
        medium_match = create_user("candidate_medium", "candidate_medium@example.com")
        no_mutual = create_user("candidate_none", "candidate_none@example.com")

        def connect(user_a, user_b):
            profile_a_id = min(user_a.profile.id, user_b.profile.id)
            profile_b_id = max(user_a.profile.id, user_b.profile.id)
            Connection.objects.create(
                profile_a_id=profile_a_id,
                profile_b_id=profile_b_id,
                is_active=True,
            )

        connect(viewer, mutual_one)
        connect(viewer, mutual_two)

        connect(strong_match, mutual_one)
        connect(strong_match, mutual_two)
        connect(medium_match, mutual_one)

        response = self._suggestions_for(viewer)
        ordered_ids = [item["id"] for item in response.data]

        self.assertLess(
            ordered_ids.index(strong_match.profile.id),
            ordered_ids.index(medium_match.profile.id),
        )
        self.assertLess(
            ordered_ids.index(medium_match.profile.id),
            ordered_ids.index(no_mutual.profile.id),
        )
