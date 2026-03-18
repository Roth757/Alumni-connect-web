# Feature #8 Missing Piece

The core missing requirement is:

- **Alumni-exclusive access is not enforced at the API level**:
  the Events and Discounts endpoints currently allow any **approved** profile role,
  not strictly alumni members.

## Done criteria to close Feature #8

1. Enforce alumni-only access rules for attendee benefit flows (view/register/favorite/redeem), while preserving staff/admin/moderator management permissions where needed.
2. Add backend tests proving non-alumni approved roles cannot access alumni-only benefit endpoints.
