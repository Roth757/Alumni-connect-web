# Alumni Connect - Backend Setup

## Prerequisites

- Python 3.10+
- pip

## Quick Start

### 1. Clone the repository

```bash
git clone <repository-url>
cd Alumni-connect-web/backend
```

### 2. Create and activate virtual environment

```bash
python -m venv myenv

# Windows
.\myenv\Scripts\Activate.ps1

# macOS/Linux
source myenv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure database

Copy the example environment file:

```bash
cp .env.example .env
```

Edit `.env` with the database credentials (get these from a team member):

```env
DJANGO_DB_ENGINE=django.db.backends.postgresql
DJANGO_DB_NAME=postgres
DJANGO_DB_USER=postgres.tkdwhqrduqsjiwfuullz
DJANGO_DB_PASSWORD=<ask team for password>
DJANGO_DB_HOST=aws-1-ap-southeast-2.pooler.supabase.com
DJANGO_DB_PORT=5432
```

> **Note:** Never commit the `.env` file - it contains sensitive credentials.

### 5. Run migrations

```bash
python manage.py migrate
```

### 6. Start the server

```bash
python manage.py runserver
```

The API will be available at `http://localhost:8000`

---

## Database Info

We use **Supabase** (PostgreSQL) as our shared cloud database. All team members connect to the same database instance.

- **Dashboard:** https://supabase.com/dashboard (ask for access)
- **Connection type:** Session Pooler (better connectivity)

## Creating a Superuser

To access the Django admin panel:

```bash
python manage.py createsuperuser
```

Then visit `http://localhost:8000/admin`

## Troubleshooting

### Connection errors

1. Check your internet connection
2. Verify `.env` credentials are correct
3. Make sure you're using the **Session Pooler** host (contains `pooler.supabase.com`)

### Migrations out of sync

If you get migration errors after pulling new code:

```bash
python manage.py migrate
```
