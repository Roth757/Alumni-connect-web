# Demo Video Recording Guide

## 1. Demo Goal
- Prove that Alumni Connect solves a real campus problem: alumni engagement, networking, opportunities, and communication are currently scattered across separate channels.
- Prove that the product already supports the main user journeys for students, alumni, and admin reviewers instead of showing only static screens.
- Prove that role-based access and approval workflows are built into the product, not added as a slide-only concept.
- Prove that the strongest features are practical: directory search, connections, jobs, events, mentorship, discounts, CSR participation, and admin moderation.
- Prove that the system is technically credible through modular architecture, tested backend flows, JWT auth, and admin auditability.

## 2. What to Prepare Before Recording
- Prepare 4 accounts:
  - `student_demo` or `approved_student` with an approved profile, completed personal info, and at least one empty job application target.
  - `alumni_demo` or `approved_alumni` with a mentor profile, visible directory profile, and ideally one pending connection request to accept.
  - `admin_demo` with the `admin` role.
  - `pending_demo` with a pending registration so the admin queue is not empty.
- Prepare seed data:
  - 8 to 12 approved profiles across different programs and graduation years for the directory.
  - 1 mentor profile with expertise, availability, and bio.
  - 1 approved job post that accepts applications.
  - 1 pending job post in the admin approval queue.
  - 1 live future event with capacity.
  - 1 registration already available or be ready to create one live.
  - 1 active partner and at least 2 active discount offers.
  - 1 published CSR volunteer initiative.
  - 1 flagged post report or message report in the moderation queue.
  - 1 published news item.
- Prepare demo files:
  - 1 clean PDF resume for the job application flow.
  - Optional: 1 profile image if you want to show profile editing.
- Preload these pages in tabs before recording:
  - `/`
  - `/register`
  - `/login`
  - `/dashboard`
  - `/directory`
  - `/network`
  - `/mentorship`
  - `/news`
  - `/jobs`
  - `/events`
  - `/events/registrations`
  - `/discounts`
  - `/csr`
  - `/admin`
  - `/admin/users/approvals`
  - `/admin/jobs/approvals`
  - `/admin/moderation/flagged`
  - `/admin/audit-log`
- Use a clean browser profile with hidden bookmarks and notifications turned off.
- Use either `1440x900` or `1920x1080` at `100%` zoom.
- If you want to show connection acceptance or messaging live, open a second browser profile for the alumni account before recording.
- If Google OAuth is not configured in the environment, use email/password login only.
- Fallback plan:
  - If networking with two accounts is too slow, show a pre-accepted connection in `/network`.
  - If messaging is not fully pretested, skip it.
  - If CSR checkout is not pretested, show volunteer registration and CSR history only.
  - If an event registration call fails, show the prepared confirmation list instead of retrying on camera.

## 3. Feature Audit Summary
| Feature | Status | Evidence from code | Should Record? (Yes/No) | Notes |
| --- | --- | --- | --- | --- |
| Account registration, approval, and login | Fully implemented | `frontend/src/app/register/page.tsx`, `frontend/src/app/login/page.tsx`, `backend/realtime_chat/views.py`, `frontend/src/app/admin/users/approvals/page.tsx`, `backend/admin_panel/views.py` | Yes | Self-registration supports `student` and `alumni`; login is blocked until approval. |
| User dashboard and settings | Fully implemented | `frontend/src/app/dashboard/page.tsx`, `frontend/src/app/settings/page.tsx`, `backend/users/dashboard_views.py`, `backend/users/dashboard_services.py` | Yes | Strong early proof of personalization, metrics, and privacy controls. |
| Alumni directory | Fully implemented | `frontend/src/app/directory/page.tsx`, `backend/users/viewsets.py`, `backend/api/tests/test_directory.py` | Yes | Search, filters, pagination, and connection actions are present. |
| Networking hub: discover, requests, connections | Fully implemented | `frontend/src/app/network/page.tsx`, `backend/connections/views.py`, `backend/api/tests/test_connections.py` | Yes | Best shown with two prepared accounts. |
| Direct messaging and realtime chat | Fully implemented | `frontend/src/components/messaging/MessagingPage.tsx`, `backend/realtime_chat/consumers.py`, `backend/api/tests/test_messaging_and_moderation.py`, `backend/realtime_chat/tests.py` | No | Real feature, but only record it if two-browser setup is already tested. |
| News and events feed | Fully implemented | `frontend/src/app/news/page.tsx`, `backend/news/views.py`, `backend/events/views.py` | Yes | Good community-engagement screen because it mixes content and event items. |
| Home social feed and post composer | Partially implemented | `frontend/src/components/feed/feed-page.tsx`, `frontend/src/components/feed/right-panel.tsx`, `backend/posts/views.py` | No | Core post flow is real, but the right rail still has fallback or sample suggestion states. |
| Job and internship board | Fully implemented | `frontend/src/app/jobs/page.tsx`, `frontend/src/app/jobs/new/page.tsx`, `frontend/src/app/jobs/employer/page.tsx`, `frontend/src/app/jobs/[id]/applications/page.tsx`, `backend/jobs/views.py`, `backend/jobs/tests.py` | Yes | One of the strongest practical flows. |
| Mentorship matching | Fully implemented | `frontend/src/app/mentorship/page.tsx`, `backend/mentorship/views.py`, `backend/api/tests/test_mentorship.py` | Yes | Search, request, schedule, complete, feedback, and chat handoff are all present. |
| CSR initiatives, volunteer flow, and history | Partially implemented | `frontend/src/app/csr/page.tsx`, `frontend/src/app/csr/[initiativeId]/page.tsx`, `backend/csr/views.py`, `backend/api/tests/test_csr.py` | Yes | Show browse, history, and volunteer flow. |
| CSR payment checkout | Partially implemented | `frontend/src/app/csr/checkout/page.tsx`, `backend/csr/payments.py` | No | Payment provider is a stub unless a live provider is configured. |
| Event registration, confirmation, and check-in | Fully implemented | `frontend/src/app/events/page.tsx`, `frontend/src/app/events/registrations/page.tsx`, `frontend/src/app/events/registrations/[registrationId]/confirmation/page.tsx`, `backend/events/views.py` | Yes | Very visual and easy for judges to understand. |
| Discounts and partner offers | Fully implemented | `frontend/src/app/discounts/page.tsx`, `frontend/src/app/admin/events-discounts/page.tsx`, `backend/partners/views.py` | Yes | Fast to demo and clearly useful. |
| Admin panel, moderation, reports, and audit log | Fully implemented | `frontend/src/app/admin/page.tsx`, `frontend/src/app/admin/*`, `backend/admin_panel/views.py`, `backend/admin_panel/models.py` | Yes | Critical for RBAC, governance, and review quality. |
| API-first integration readiness | Partially implemented | `backend/config/urls.py`, `backend/api/urls.py`, `frontend/src/lib/api.ts` | No | Versioned REST APIs exist, but no OpenAPI or Swagger docs were found. |

## 4. Recommended Demo Flow
1. Step title: Open with the problem and target users
   What to show on screen: The landing page at `/`.
   What to click/type: No typing. Scroll from the hero section to the feature cards.
   What to say: "Alumni Connect solves a simple problem for AUPP. Alumni, students, staff, and administrators usually use separate channels for networking, jobs, events, and verification. This platform brings those workflows into one system."
   Why this matters to judges: It frames the problem, value, and audience before features appear.
   Estimated duration: 30 seconds

2. Step title: Show registration and approval, then log in with a prepared approved account
   What to show on screen: `/register`, then `/verification`, then `/login`.
   What to click/type: Briefly point to role selection, program, graduation year, and Terms/Privacy acceptance. Do not complete a full live registration unless the queue is ready. Then log in with the approved student account.
   What to say: "New users can register with profile details and consent to the Terms and Privacy Policy. Their account stays pending until the alumni office approves it. For the live demo, I’ll use an approved student account so we can focus on the working product."
   Why this matters to judges: It proves there is a gate for identity, trust, and role control.
   Estimated duration: 45 seconds

3. Step title: Show the personalized dashboard and privacy-aware settings
   What to show on screen: `/dashboard`, then a quick cut to `/settings`.
   What to click/type: Scroll through dashboard metrics, recent activity, and profile summary. In settings, point to visibility and consent fields.
   What to say: "After login, each user lands on a dashboard with activity, events, job applications, mentorship, and CSR summaries. Settings also expose profile visibility, contact sharing, and notification preferences."
   Why this matters to judges: It shows user experience quality, practical personalization, and privacy controls.
   Estimated duration: 50 seconds

4. Step title: Demonstrate the alumni directory and networking flow
   What to show on screen: `/directory`, then `/network`.
   What to click/type: Search by name or program, filter by graduation year, open a visible profile, and send a connection request. If you prepared a second alumni window, switch to it and accept from `/network?tab=requests`.
   What to say: "This is the alumni directory. Users can search by name, program, year, or occupation. From here they can connect directly, and the request appears in the networking hub for acceptance."
   Why this matters to judges: It proves the directory is not static and that networking outcomes are actionable.
   Estimated duration: 1 minute 10 seconds

5. Step title: Show mentorship as the next step after networking
   What to show on screen: `/mentorship`.
   What to click/type: Search for a mentor by keyword, field of study, or industry. Send a mentorship request, or if you have prepared data, show an approved or scheduled mentorship card.
   What to say: "The platform goes beyond basic networking. Students can find mentors, send requests, and the mentorship lifecycle can continue into scheduling, feedback, and chat."
   Why this matters to judges: It shows practical value for current students, not only alumni discovery.
   Estimated duration: 50 seconds

6. Step title: Show the community feed with news and event content
   What to show on screen: `/news`.
   What to click/type: Open a published news item, like it, and add a short comment. Point to the event items inside the same feed.
   What to say: "This page combines official news and event-related content in one feed. Users can browse updates, interact with posts, and stay engaged with the alumni community."
   Why this matters to judges: It shows communication, engagement, and day-to-day product usefulness.
   Estimated duration: 50 seconds

7. Step title: Show the job board and a real application flow
   What to show on screen: `/jobs`.
   What to click/type: Filter by keyword or job type, open one approved job, attach the prepared PDF resume, and submit an application. If you have time, cut to `/jobs/hiring` or `/jobs/[id]/applications` with a prepared employer/alumni account.
   What to say: "The jobs module supports both discovery and action. Students can search and apply, while job posters can manage listings and applications in a separate hiring dashboard."
   Why this matters to judges: It is one of the clearest practicality and employability features in the product.
   Estimated duration: 1 minute 10 seconds

8. Step title: Show event registration and alumni discounts
   What to show on screen: `/events`, then `/events/registrations`, then `/discounts`.
   What to click/type: Register for a live event, open the confirmation card with the confirmation code and QR token, then go to the discounts page and save or redeem one offer.
   What to say: "Events and discounts make the platform useful even after graduation. Members can register for events, keep a confirmation for check-in, and use partner offers as a continuing alumni benefit."
   Why this matters to judges: It makes the product feel practical, visible, and easy to understand on camera.
   Estimated duration: 1 minute 15 seconds

9. Step title: Show CSR without overselling the payment flow
   What to show on screen: `/csr`, then one initiative detail page.
   What to click/type: Open a published volunteer initiative, show the user contribution history, and register as a volunteer if prepared. Do not present checkout as a live external payment gateway unless it has already been tested in this environment.
   What to say: "CSR is part of the platform, not a separate idea. Users can discover initiatives, track their own history, and volunteer directly. Donation checkout exists, but in this environment I’m focusing on the core participation flow."
   Why this matters to judges: It shows social impact while staying honest about the current implementation state.
   Estimated duration: 45 seconds

10. Step title: End with the admin and moderation story
   What to show on screen: `/admin`, `/admin/users/approvals`, `/admin/jobs/approvals`, `/admin/moderation/flagged`, then `/admin/audit-log`.
   What to click/type: Approve the prepared pending user, approve or request revision on a prepared job, show one flagged moderation item, and point to the audit log.
   What to say: "This is where the platform becomes operational. Admins can approve new users, moderate jobs and flagged content, and keep a record of sensitive actions in the audit log."
   Why this matters to judges: It directly supports the scoring areas for functionality, scalability, governance, and code review readiness.
   Estimated duration: 1 minute 20 seconds

## 5. Suggested Video Script
Use this as the speaking track. Keep the tone calm and direct.

"Alumni Connect is an AUPP platform for alumni, students, staff, and admin reviewers. Instead of using separate tools for networking, jobs, events, mentorship, and approvals, the goal is to manage those flows in one place."

"The public landing page explains the value clearly. Users can join the network, browse the directory, and understand the main feature areas before they sign in."

"When a new user registers, they provide profile details and accept the Terms and Privacy Policy. Their account is not active immediately. It stays pending until the alumni office reviews it."

"For the live demo, I’m signing in with an approved student account so I can show the main product flows."

"The dashboard gives one summary view of the account. It pulls together connection activity, job applications, events, mentorship, and CSR history. The settings screen also shows privacy and visibility controls."

"Next is the alumni directory. Users can search by name, program, graduation year, and occupation. From here they can open profiles and send connection requests."

"The networking hub shows requests, accepted connections, and discovery suggestions. This makes the directory useful, because the relationship can continue after the search."

"Mentorship is built on top of that network. A student can search mentors, send a request, and continue into scheduling, feedback, and conversation once the mentorship is active."

"For community updates, the news page combines published content and event-related items. Users can like and comment, which makes it a live engagement surface and not only a notice board."

"The jobs board is one of the most practical parts of the product. Users can filter jobs, open a posting, and submit an application directly. On the employer side, postings and applications can be managed in a separate hiring dashboard."

"Events and discounts give members an immediate reason to return. Users can register for events, keep a confirmation code and QR token for check-in, and save or redeem partner discounts."

"CSR is also included. Users can browse initiatives, review their own participation history, and volunteer for active programs. In this demo, I’m focusing on the participation flow rather than presenting payment checkout as a live gateway."

"Finally, the admin panel shows how the system is governed. Admins can approve registrations, review job postings, handle flagged content, and see an audit log of sensitive actions."

"Technically, this project uses a Next.js frontend with a Django REST backend, JWT-based authentication, role-based permissions, realtime chat support, and test coverage around the main APIs. The goal is to be practical for users and manageable for the university team."

## 6. Technical Points to Mention Briefly
- Architecture: "The frontend is built with Next.js App Router, React Query, and Tailwind. The backend is split into Django apps for users, connections, messaging, news, events, jobs, mentorship, CSR, partners, and admin."
- Authentication: "Login uses JWT with refresh handling on the frontend. Google OAuth is also supported when the environment is configured."
- RBAC and admin controls: "Protected APIs use approval and role checks such as `IsApprovedProfile`, `IsAdminOrModerator`, and staff/admin/moderator content permissions."
- Scalability: "The backend uses versioned API routes under `/api/v1`, modular domain apps, Postgres/Supabase support, S3-style media storage for posts, and optional Redis-backed channel layers for WebSockets."
- Security and compliance: "The system stores Terms and Privacy acceptance timestamps, supports visibility controls, validates uploads, and records admin actions in an audit log."
- API readiness: "The frontend talks to the backend entirely through API clients and query hooks, which makes the web UI separate from the core service layer."
- Responsive design: "The layout uses mobile-aware sidebars, responsive grids, and dedicated media-query handling in messaging."
- Maintainability: "Core backend features are covered by tests. In this workspace, a focused backend slice passed 65 tests on local SQLite, and the frontend test suite passed 19 tests."

## 7. What Not to Show
- Do not show `frontend/src/app/blank/page.tsx`. It is an empty placeholder route.
- Do not use the legacy `/messages` routes. Use `/messaging`, because `/messages` only redirects.
- Do not stay on the Home feed right rail if it falls back to "Suggestions coming soon" or sample connections.
- Do not present the landing page statistics as live production metrics. They are marketing content, not API-driven counts.
- Do not call CSR checkout a live production payment integration unless you have already configured and tested a real provider.
- Do not demo realtime chat without two prepared browser sessions and a pretested conversation path.
- Do not show empty admin queues. Seed at least one pending user, one pending job, and one flagged item first.
- Do not spend time logging in and out on camera if you can avoid it. Use separate browser profiles for student, alumni, and admin.
- Do not open raw developer logs, terminal windows, or setup screens during the video.

## 8. Recording Tips
- Keep the full demo between 6 and 8 minutes.
- Move the cursor slowly and click only once per action.
- Use hard cuts between accounts instead of narrating long login waits.
- Keep one sentence per action. Do not explain every field in every form.
- Zoom the browser only if text is genuinely hard to read. Otherwise keep `100%` zoom for a cleaner recording.
- Close personal tabs, notifications, browser extensions, and chat popups before recording.
- Preload long pages in background tabs so they feel instant on camera.
- If a live action fails once, do not retry repeatedly. Jump to the prepared fallback state and continue.
- If you want one responsive-design proof point, add a 5 to 10 second mobile viewport shot near the end instead of switching devices repeatedly.

## 9. Final 60-Second Version
1. Show `/` for 8 seconds.
   Say: "Alumni Connect brings alumni networking, jobs, events, mentorship, and admin review into one AUPP platform."
2. Show `/dashboard` for 8 seconds.
   Say: "After login, each user gets a personalized dashboard with activity, events, and opportunities."
3. Show `/directory` and `/network` for 10 seconds.
   Say: "The directory supports search and filters, and users can turn profile discovery into real connection requests."
4. Show `/jobs` for 10 seconds.
   Say: "Students can find opportunities and apply directly inside the platform."
5. Show `/events/registrations` or the event confirmation page for 10 seconds.
   Say: "Event registration produces a confirmation code and QR token for check-in."
6. Show `/discounts` for 6 seconds.
   Say: "Members also get ongoing value through partner discounts."
7. Show `/admin` and one approval queue for 8 seconds.
   Say: "Admins can approve users, review jobs, moderate flagged content, and audit sensitive actions."

## 10. Honest Gap Notes
- CSR payment is not a proven live gateway in this codebase. `backend/csr/payments.py` uses a stub provider by default. If judges ask, say the payment session and verification flow are built, but the production gateway integration is the next step.
- Staff and admin roles exist, but self-registration only supports `student` and `alumni`. If judges ask, say operational roles are intentionally controlled through admin assignment rather than open sign-up.
- Versioned APIs exist, but no public OpenAPI or Swagger documentation was found. If judges ask, say the service layer is already API-based and formal API documentation is a planned packaging step.
- Privacy controls are present, but full GDPR operations such as self-service data export or deletion requests were not visible in the product. If judges ask, say the current build focuses on consent capture, profile visibility, and admin auditability first.
- The Home feed has a partial recommendation state. `frontend/src/components/feed/feed-page.tsx` can fall back to sample suggestions and `frontend/src/components/feed/right-panel.tsx` still shows a "coming soon" empty state. If judges ask, say the core directory and network APIs are live and recommendation tuning is still being refined.
- Realtime messaging is implemented, but it is demo-sensitive because it needs two active sessions. If judges ask, say the feature is ready in code, but you chose a lower-risk recording path.
- "Authorized personnel" is handled through `staff`, `admin`, and `moderator` permissions rather than one standalone user label. If judges ask, explain that the permission model already exists even if the label is broader in the requirement document.
