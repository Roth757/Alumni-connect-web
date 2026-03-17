from __future__ import annotations

import hmac
import json
import secrets
import time
from dataclasses import dataclass
from hashlib import sha256
from typing import Any
from urllib.parse import urlencode

from django.conf import settings


class PaymentProviderError(Exception):
    pass


@dataclass(frozen=True)
class PaymentSession:
    provider: str
    session_id: str
    checkout_url: str
    verification_token: str | None = None


@dataclass(frozen=True)
class PaymentVerification:
    session_id: str
    is_successful: bool
    status: str
    transaction_reference: str
    raw_payload: dict[str, Any]


class BaseCsrPaymentProvider:
    provider_name = ""

    def create_payment_session(self, *, participation, request):
        raise NotImplementedError

    def verify_payment(self, *, participation, payload):
        raise NotImplementedError

    def handle_webhook(self, *, headers, payload):
        return []


class StubCsrPaymentProvider(BaseCsrPaymentProvider):
    provider_name = "stub"

    def __init__(self):
        self.secret = (
            str(getattr(settings, "CSR_PAYMENT_STUB_SECRET", "") or settings.SECRET_KEY)
        ).encode("utf-8")
        self.webhook_secret = (
            str(getattr(settings, "CSR_PAYMENT_WEBHOOK_SECRET", "") or settings.SECRET_KEY)
        ).encode("utf-8")
        self.checkout_path = str(
            getattr(settings, "CSR_PAYMENT_STUB_CHECKOUT_PATH", "/csr/checkout")
        ).strip() or "/csr/checkout"
        self.token_ttl_seconds = int(
            getattr(settings, "CSR_PAYMENT_STUB_TOKEN_TTL_SECONDS", 1_800)
        )
        self.allow_simulation = bool(
            getattr(settings, "CSR_PAYMENT_ALLOW_SIMULATION", False)
        )

    def _sign(self, value: str) -> str:
        return hmac.new(self.secret, value.encode("utf-8"), sha256).hexdigest()

    def _sign_webhook(self, payload: bytes) -> str:
        return hmac.new(self.webhook_secret, payload, sha256).hexdigest()

    def _build_checkout_url(self, *, request, session_id: str, verification_token: str):
        query = urlencode({"session_id": session_id, "token": verification_token})
        separator = "&" if "?" in self.checkout_path else "?"
        target = f"{self.checkout_path}{separator}{query}"
        if target.startswith("http://") or target.startswith("https://"):
            return target
        if request:
            return request.build_absolute_uri(target)
        return target

    def create_payment_session(self, *, participation, request):
        if not self.allow_simulation:
            raise PaymentProviderError(
                "No live CSR payment provider is configured for this environment."
            )

        session_id = secrets.token_urlsafe(24)
        timestamp = int(time.time())
        signature = self._sign(f"{session_id}:{participation.id}:{timestamp}")
        verification_token = f"{timestamp}.{signature}"
        checkout_url = self._build_checkout_url(
            request=request,
            session_id=session_id,
            verification_token=verification_token,
        )

        return PaymentSession(
            provider=self.provider_name,
            session_id=session_id,
            checkout_url=checkout_url,
            verification_token=verification_token,
        )

    def _is_valid_token(self, *, session_id: str, participation_id: int, token: str):
        try:
            timestamp_raw, signature = token.split(".", 1)
            timestamp = int(timestamp_raw)
        except (ValueError, TypeError):
            return False
        if timestamp <= 0:
            return False

        now = int(time.time())
        if now - timestamp > self.token_ttl_seconds:
            return False

        expected = self._sign(f"{session_id}:{participation_id}:{timestamp}")
        return hmac.compare_digest(signature, expected)

    def verify_payment(self, *, participation, payload):
        session_id = str(payload.get("session_id") or "").strip()
        token = str(payload.get("verification_token") or "").strip()
        status = str(payload.get("status") or "success").strip().lower()
        if not session_id:
            raise PaymentProviderError("session_id is required.")
        if not token:
            raise PaymentProviderError("verification_token is required.")
        if (
            participation.payment_session_id
            and participation.payment_session_id != session_id
        ):
            raise PaymentProviderError("Session does not match participation record.")

        if status in {"cancelled", "canceled", "failed"}:
            return PaymentVerification(
                session_id=session_id,
                is_successful=False,
                status="failed",
                transaction_reference="",
                raw_payload=dict(payload),
            )

        if not self.allow_simulation:
            return PaymentVerification(
                session_id=session_id,
                is_successful=False,
                status="failed",
                transaction_reference="",
                raw_payload=dict(payload),
            )

        if not self._is_valid_token(
            session_id=session_id,
            participation_id=participation.id,
            token=token,
        ):
            return PaymentVerification(
                session_id=session_id,
                is_successful=False,
                status="failed",
                transaction_reference="",
                raw_payload=dict(payload),
            )

        transaction_reference = str(
            payload.get("transaction_reference") or f"stub-{session_id}"
        )
        return PaymentVerification(
            session_id=session_id,
            is_successful=True,
            status="success",
            transaction_reference=transaction_reference,
            raw_payload=dict(payload),
        )

    def handle_webhook(self, *, headers, payload):
        payload_bytes = (
            payload
            if isinstance(payload, (bytes, bytearray))
            else str(payload or "").encode("utf-8")
        )
        signature = (
            headers.get("X-CSR-Webhook-Signature")
            or headers.get("x-csr-webhook-signature")
            or ""
        )
        expected = self._sign_webhook(payload_bytes)
        if not signature or not hmac.compare_digest(str(signature), expected):
            raise PaymentProviderError("Invalid webhook signature.")

        try:
            data = json.loads(payload_bytes.decode("utf-8") or "{}")
        except json.JSONDecodeError as error:
            raise PaymentProviderError("Invalid webhook payload.") from error

        event_items = data.get("events") if isinstance(data, dict) else None
        if not isinstance(event_items, list):
            event_items = [data]

        verifications: list[PaymentVerification] = []
        for event in event_items:
            if not isinstance(event, dict):
                continue
            session_id = str(event.get("session_id") or "").strip()
            if not session_id:
                continue
            status = str(event.get("status") or "").strip().lower()
            is_successful = status in {"success", "paid", "completed"}
            transaction_reference = str(
                event.get("transaction_reference") or f"webhook-{session_id}"
            )
            verifications.append(
                PaymentVerification(
                    session_id=session_id,
                    is_successful=is_successful,
                    status=status or ("success" if is_successful else "failed"),
                    transaction_reference=transaction_reference if is_successful else "",
                    raw_payload=event,
                )
            )
        return verifications


def get_csr_payment_provider(provider_name: str | None = None):
    resolved_name = str(
        provider_name or getattr(settings, "CSR_PAYMENT_PROVIDER", "stub")
    ).strip().lower()
    if resolved_name == "stub":
        return StubCsrPaymentProvider()
    raise PaymentProviderError(f"Unsupported CSR payment provider '{resolved_name}'.")
