# Feature #1 Implementation Notes: Alumni Directory

Date: February 22, 2026  
Project: Alumni Connect Web

## 1. Feature Goal
Implement the Alumni Directory flow so alumni/students can:
- register a profile
- be approved by authorized personnel
- appear in a searchable directory
- send/receive/accept/reject/cancel connection requests
- access contact details only after connection approval

## 2. Requirement-by-Requirement Delivery

1. Alumni self-register with profile information  
Implemented in registration flow with profile fields:
- name (`first_name`, `last_name`)
- program
- graduation year
- current occupation
- contact info (`contact_email`, `contact_phone`)

Backend endpoint:
- `POST /api/v1/auth/register/`

Frontend screen:
- `frontend/src/app/register/page.tsx`

2. Authorized personnel approve/reject alumni registration  
Implemented with admin/moderator-controlled profile approval updates.

Backend:
- `PATCH /api/v1/profiles/{id}/` (admin/moderator only for approval fields)

Frontend:
- `frontend/src/app/admin/page.tsx`
- “Approve” and “Reject” actions for pending profiles

3. Once approved, profiles appear in searchable directory  
Implemented by filtering profile queryset to approved profiles for non-admin viewers.

Backend:
- `backend/users/viewsets.py` (`ProfileViewSet`)

Frontend:
- `frontend/src/app/directory/page.tsx` now shows real directory list (previous redirect removed)

4. Search by name, program, graduation year, occupation  
Implemented with explicit field filters and existing free-text support.

Backend filters:
- `name`
- `program`
- `graduation_year`
- `occupation`
- plus existing `q` fallback

Frontend directory form:
- Name
- Program
- Graduation Year
- Occupation

5. View public profile information (name, program, grad year, occupation)  
Implemented in directory profile cards and profile views.

6. Users can send connection requests  
Implemented via connection request create endpoint.

Backend:
- `POST /api/v1/connections/`

Frontend:
- Directory “Connect” button
- Network and profile pages also support this

7. Requested contact must approve before connection is established  
Implemented with status transition and connection record creation on accept only.

Backend:
- `PATCH /api/v1/connections/{request_id}/` with `status=accepted`

8. Once approved, both users can access each other’s contact details  
Implemented in serializer privacy logic:
- contact fields are hidden unless viewer is:
  - self
  - admin/moderator
  - connected (`accepted`)

Backend:
- `backend/users/serializers.py` (`ProfileSerializer.to_representation`)

9. Users can accept or reject incoming connection requests  
Implemented via connection status patch actions.

10. Users can view pending connection requests (sent and received)  
Implemented in connection listing + frontend request sections.

Backend:
- `GET /api/v1/connections/?status=pending&direction=sent|received`

Frontend:
- Directory request summary
- Full request management in Network tab

11. Users can cancel sent connection requests before acceptance  
Implemented with sender-only cancellation rule while request is pending.

Backend:
- only requester can set `status=canceled`
- only while current status is `pending`

## 3. New Changes Added to Fully Complete Feature #1

## Backend
- Extended profile directory filtering in:
  - `backend/users/viewsets.py`
- Added support for query params:
  - `name`, `program`, `graduation_year`, `occupation`

## Backend tests
- Updated and extended:
  - `backend/api/tests/test_directory.py`
- Added:
  - `test_directory_supports_field_filters`

## Frontend
- Replaced redirect-only directory page with full implementation:
  - `frontend/src/app/directory/page.tsx`
- New directory page includes:
  - search form (all 4 required search fields)
  - verified alumni result list
  - connect/request action buttons (`Connect`, `Accept`, `Decline`, `Cancel`)
  - request summary sidebar
  - linked profile navigation

## 4. Validation and Test Evidence

Backend tests executed (SQLite override for local run):
- `python manage.py test api.tests.test_directory api.tests.test_connections`
- Result: all tests passed (`12/12`)

Frontend checks executed:
- `npm run type-check` passed
- `npm run lint` passed (with pre-existing unrelated warnings in `src/lib/api.ts` and `src/lib/chat-api.ts`)

## 5. API Reference (Feature #1 Scope)

Registration and profile:
- `POST /api/v1/auth/register/`
- `GET /api/v1/profiles/` with optional filters:
  - `name`
  - `program`
  - `graduation_year`
  - `occupation`
  - `q`

Approval and admin:
- `PATCH /api/v1/profiles/{id}/` (approval updates by admin/moderator)

Connections:
- `GET /api/v1/connections/`
- `POST /api/v1/connections/`
- `PATCH /api/v1/connections/{id}/` (`accepted`, `declined`, `canceled`)
- `GET /api/v1/connections/status/{profile_id}/`

## 6. Demo Script for Mentor

1. Register two accounts:
- Account A (alumni) with program/year/occupation/contact fields
- Account B (alumni) with different values

2. Login as admin:
- open Admin page
- approve both pending alumni accounts

3. Open Directory page:
- verify profiles appear
- search by:
  - Name
  - Program
  - Graduation Year
  - Occupation

4. From Account A:
- send connection request to Account B from Directory

5. From Account B:
- accept request from Directory or Network

6. Verify privacy rule:
- before acceptance, contact info is hidden
- after acceptance, both users can view each other’s contact details

7. Verify cancel flow:
- send a new request
- cancel while pending
- confirm request state updates correctly

## 7. Summary
Feature #1 is fully implemented across backend + frontend, including approval workflow, searchable verified directory, full connection-request lifecycle, and contact visibility protection based on accepted connections.
