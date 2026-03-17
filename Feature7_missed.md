# Feature #7 Missed Pieces

Feature #7 is mostly implemented, but these pieces are still missing to consider it fully complete.

## 1) Dashboard settings are not enforced in app behavior

- The dashboard saves privacy/notification settings to `UserSettings` via `account/settings/`.
- Existing visibility and privacy enforcement across profile/directory flows still uses `Profile` fields (`directory_visibility`, `allow_messages`, etc.).
- `allow_connection_requests` is stored but not checked when creating connection requests.

## 2) Activity log misses CSR actions from current CSR flows

- Current CSR participation flows write to `CsrParticipation`.
- Dashboard activity log CSR section still reads legacy `CsrDonation` and `CsrVolunteerSignup`, so newer CSR actions may not appear in activity log.

## Done criteria to close Feature #7

1. Wire `UserSettings` fields to actual privacy/notification enforcement paths (or unify with `Profile` settings model).
2. Read CSR activity log entries from `CsrParticipation` (with legacy fallback only if needed).
