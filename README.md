# Alumni Connect

Alumni Connect is a web app for alumni and students to find each other, exchange messages, share posts, and discover events, jobs, and mentorship opportunities. A Next.js frontend talks to a Django REST API. Django Channels handles realtime chat.

## Run locally

Use Python 3.11 and Node.js 22 or 24 with npm. A fresh checkout uses SQLite and an in-memory chat layer. You can register, approve users, and try the app locally without a Supabase account.

```sh
git clone https://github.com/Roth757/Alumni-connect-web.git
cd Alumni-connect-web
```

### 1. Start the backend

Run these commands in your first terminal. On Windows PowerShell, use `py -3.11 -m venv .venv`, activate with `.\.venv\Scripts\Activate.ps1`, and use `Copy-Item` for the example file. If you already have an environment file, keep your existing settings.

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp -n .env.example .env
python manage.py migrate
python manage.py createsuperuser
daphne -b 127.0.0.1 -p 8000 config.asgi:application
```

Keep this terminal running. Check the [API health endpoint](http://127.0.0.1:8000/api/v1/health/). Save the superuser credentials for approving registrations.

### 2. Start the frontend

Open a second terminal at the repository root. On PowerShell, use `Copy-Item .env.local.example .env.local` on a fresh checkout.

```sh
cd frontend
cp -n .env.local.example .env.local
npm ci
npm run dev
```

Open [Alumni Connect](http://localhost:3000). Next.js downloads the Space Grotesk font during compilation, so the first run and production build need internet access.

### 3. Approve a registration

Register a student or alumni account. Sign in with your superuser username and password, open [Registration approvals](http://localhost:3000/admin/users/approvals), and click **Approve** beside the new account. Sign out to log in as that user.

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
