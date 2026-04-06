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

## Feed Media Storage (Object Storage)

Feed post uploads (`POST /api/v1/uploads/`) now store binaries in S3-compatible
object storage instead of local `MEDIA_ROOT`.

Set these environment variables in `backend/.env`:

```env
POST_MEDIA_STORAGE_BACKEND=s3
POST_MEDIA_BUCKET=<bucket-name>
POST_MEDIA_REGION=<region-or-auto>
POST_MEDIA_ENDPOINT_URL=<optional-s3-compatible-endpoint>
POST_MEDIA_ACCESS_KEY_ID=<access-key>
POST_MEDIA_SECRET_ACCESS_KEY=<secret-key>
POST_MEDIA_PUBLIC_BASE_URL=<public-or-cdn-base-url>
POST_MEDIA_KEY_PREFIX=posts
POST_MEDIA_MAX_MB=15
POST_MEDIA_USE_SIGNED_URLS=false
POST_MEDIA_SIGNED_URL_TTL=900
```

Notes:
- `POST_MEDIA_PUBLIC_BASE_URL` should point to your public bucket/CDN domain.
- `POST_MEDIA_USE_SIGNED_URLS=true` makes API responses return signed read URLs.
- Existing local-media posts continue to render; new feed uploads use object storage.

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
