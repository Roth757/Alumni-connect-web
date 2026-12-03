# Alumni Connect

Alumni Connect is a web app for alumni and students to find each other, exchange messages, share posts, and discover events, jobs, and mentorship opportunities. A Next.js frontend talks to a Django REST API. Django Channels handles realtime chat.

## Project team

| Collaborator | Role |
| --- | --- |
| Piseth Dararith | Frontend development and UI/UX design |
| Te Chipbong | Frontend development and UI/UX design |
| Kou Sok Panha | Backend development and database management |
| Nguon Yeanchea | Quality assurance |
| Sarchea Tesroth | Project lead |

Dr. Sophea Prum mentored the team.

## Run locally

Use Python 3.11 and Node.js 22 or 24 with npm. A fresh checkout uses SQLite and an in-memory chat layer. You can register, approve users, and try the app locally without a Supabase account.

```sh
git clone https://github.com/Roth757/Alumni-connect-web.git
cd Alumni-connect-web
```

1. Follow the [backend setup guide](backend/README.md) to configure the database, create an admin, and start the API.
2. In a second terminal, follow the [frontend setup guide](frontend/README.md) to start the website and approve your first registration.

## Optional services

| Feature | Configuration |
| --- | --- |
| PostgreSQL or Supabase | Fill in the six database settings in `backend/.env`. For Supabase, copy the Session pooler details from your own project and use the database password. Run `python manage.py migrate` against the selected database. |
| Feed attachments | Configure an S3-compatible bucket in `backend/.env`. Supply a public media base URL for public reads or enable signed URLs for private reads. Profile media uses Django’s media directory. |
| Google sign-in | Set the Google OAuth client ID in both environment files and the client secret on the backend if required by your OAuth flow. |
| Multi-process chat | Install `backend/requirements-redis.txt` in the backend environment. Set `USE_REDIS=true`, `REDIS_HOST`, and `REDIS_PORT` to use your Redis server. |

The [backend template](backend/.env.example) and [frontend template](frontend/.env.local.example) contain the configuration names. Restart the relevant process after editing its environment file.

## Development checks

In `backend/`, activate the virtual environment and run `python manage.py check` and `python manage.py test`. Use the local SQLite configuration for tests. In `frontend/`, run `npm test` and `npm run build`.

For hosting and Raspberry Pi service configuration, see the [deployment guide](backend/deploy/README.md).
