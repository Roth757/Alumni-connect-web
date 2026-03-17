from __future__ import annotations

import logging
from typing import Any

from .models import UserActivityLog


logger = logging.getLogger(__name__)


def record_activity(
    *,
    user,
    activity_type: str,
    description: str,
    metadata: dict[str, Any] | None = None,
):
    if not user or not getattr(user, "id", None):
        return
    try:
        UserActivityLog.objects.create(
            user=user,
            activity_type=activity_type,
            description=(description or "").strip()[:255],
            metadata=metadata or None,
        )
    except Exception:  # pragma: no cover - best effort logging only
        logger.exception("Failed to record user activity for user_id=%s", user.id)
