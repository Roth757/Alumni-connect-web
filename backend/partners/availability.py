from __future__ import annotations

from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
from django.utils import timezone


def benefits_today():
    timezone_name = getattr(
        settings,
        "BENEFITS_TIME_ZONE",
        "Asia/Phnom_Penh",
    )
    try:
        benefit_timezone = ZoneInfo(timezone_name)
    except ZoneInfoNotFoundError:
        return timezone.localdate()
    return timezone.now().astimezone(benefit_timezone).date()
