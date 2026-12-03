# Backend setup

The Django backend serves the REST API and WebSocket chat. Use Python 3.11 and run the commands below from the `backend/` directory.

## First-time setup

On macOS or Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
cp -n .env.example .env
```

On Windows PowerShell:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

The [environment template](.env.example) uses SQLite for local development. To use Supabase, fill in the six PostgreSQL settings in your own `.env` before migrating. Use the host, port, and full username from your project's Session pooler settings, along with the project database password.

With the virtual environment active, install dependencies, create the database tables, and create an administrator for the website:

```sh
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
```

## Start the server

```sh
daphne -b 127.0.0.1 -p 8000 config.asgi:application
```

Open the [API health endpoint](http://127.0.0.1:8000/api/v1/health/). Keep Daphne running while you complete the [frontend setup](../frontend/README.md). On subsequent runs, activate the virtual environment and start Daphne again. Run migrations after pulling changes that add migrations.

## Checks and deployment

With local SQLite configured, run `python manage.py check` and `python manage.py test`. For hosted deployments, including multi-process chat with Redis, see the [deployment guide](deploy/README.md).
