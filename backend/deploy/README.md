# Deployment

Start with the [local setup](../../README.md) to verify the app and install dependencies. For a hosted installation, configure the backend and frontend for your own domains before starting either service.

## Django and realtime chat

1. In the backend environment set a unique `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=false`, and your backend hostname in `DJANGO_ALLOWED_HOSTS`. Set `DJANGO_CORS_ALLOWED_ORIGINS` and `DJANGO_CSRF_TRUSTED_ORIGINS` to the appropriate HTTPS origins.
2. Configure the database and media storage. Use persistent storage for profile uploads and an S3-compatible bucket for feed attachments. Configure Redis for chat across multiple backend processes using the [Redis requirements](../requirements-redis.txt).
3. From `backend/`, run `python manage.py check --deploy`, review the results for your HTTPS and proxy configuration, then run `python manage.py migrate` and `python manage.py collectstatic --noinput`. Create your first admin with `python manage.py createsuperuser`.
4. Run `daphne -b 127.0.0.1 -p 8000 config.asgi:application` behind an HTTPS reverse proxy. Configure the proxy to forward WebSocket upgrades for `/ws/` and serve collected static assets.

## Next.js

Set `NEXT_PUBLIC_BACKEND_ORIGIN` to the backend origin reachable from the Next.js server. Set `NEXT_PUBLIC_CHAT_WS_URL` to the public `wss://` endpoint ending in `/ws/chat`. From `frontend/`, run `npm ci`, `npm run build`, and `npm start`. Set public environment variables before building.

## Raspberry Pi

The [systemd unit](alumni-daphne.service), [Nginx configuration](nginx-alumni-connect), and shell scripts are examples from the original Pi installation. Adapt the service user, checkout and virtual environment paths, hostname, and media paths to your host. Prepare the backend environment file yourself before using the setup script. The script installs packages, enables the firewall, and replaces the default Nginx site. Review those changes before running it.

Check service status with `systemctl status alumni-daphne` and logs with `journalctl -u alumni-daphne`. Verify the public API at `/api/v1/health/`, then sign in through the frontend and test a chat connection.
