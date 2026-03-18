from django.urls import path

from . import views


urlpatterns = [
    path("admin/dashboard/overview/", views.dashboard_overview, name="admin-dashboard-overview"),
    path("admin/users/", views.admin_users, name="admin-users"),
    path("admin/users/suspended/", views.suspended_users, name="admin-users-suspended"),
    path("admin/users/<int:profile_id>/", views.admin_user_detail, name="admin-user-detail"),
    path("admin/users/<int:profile_id>/suspend/", views.suspend_user, name="admin-user-suspend"),
    path("admin/users/<int:profile_id>/unsuspend/", views.unsuspend_user, name="admin-user-unsuspend"),
    path("admin/registrations/", views.registration_queue, name="admin-registration-queue"),
    path(
        "admin/registrations/<int:profile_id>/approve/",
        views.approve_registration,
        name="admin-registration-approve",
    ),
    path(
        "admin/registrations/<int:profile_id>/reject/",
        views.reject_registration,
        name="admin-registration-reject",
    ),
    path("admin/roles/moderators/", views.moderators, name="admin-moderators"),
    path("admin/roles/moderators/assign/", views.assign_moderator, name="admin-moderator-assign"),
    path(
        "admin/roles/moderators/<int:profile_id>/revoke/",
        views.revoke_moderator,
        name="admin-moderator-revoke",
    ),
    path("admin/moderation/flagged/", views.flagged_content_queue, name="admin-flagged-content"),
    path(
        "admin/moderation/flagged/<str:item_id>/",
        views.flagged_content_detail,
        name="admin-flagged-content-detail",
    ),
    path(
        "admin/moderation/flagged/<str:item_id>/resolve/",
        views.resolve_flagged_content,
        name="admin-flagged-content-resolve",
    ),
    path("admin/jobs/approvals/", views.job_approval_queue, name="admin-job-approval-queue"),
    path("admin/jobs/<int:job_id>/approve/", views.approve_job, name="admin-job-approve"),
    path("admin/jobs/<int:job_id>/reject/", views.reject_job, name="admin-job-reject"),
    path(
        "admin/jobs/<int:job_id>/request-revision/",
        views.request_job_revision,
        name="admin-job-request-revision",
    ),
    path("admin/news/", views.admin_news, name="admin-news"),
    path("admin/news/<int:post_id>/", views.admin_news_detail, name="admin-news-detail"),
    path("admin/news/<int:post_id>/publish/", views.publish_news, name="admin-news-publish"),
    path("admin/events/", views.admin_events, name="admin-events"),
    path("admin/events/<int:event_id>/", views.admin_event_detail, name="admin-event-detail"),
    path("admin/events/<int:event_id>/publish/", views.publish_event, name="admin-event-publish"),
    path("admin/reports/overview/", views.reports_overview, name="admin-reports-overview"),
    path("admin/reports/csr/", views.reports_csr, name="admin-reports-csr"),
    path("admin/settings/", views.system_settings, name="admin-system-settings"),
    path(
        "admin/settings/<str:key>/",
        views.system_setting_detail,
        name="admin-system-setting-detail",
    ),
    path("admin/audit-logs/", views.audit_logs, name="admin-audit-logs"),
]
