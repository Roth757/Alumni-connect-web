# Frontend setup

The Next.js frontend connects to Django for accounts, posts, and chat. Start the [backend](../backend/README.md) first. Open a second terminal in the `frontend/` directory with Node.js 22 or 24 and npm installed.

## First-time setup

Copy the [environment template](.env.local.example) to `.env.local`. On macOS or Linux:

```sh
cp -n .env.local.example .env.local
```

On Windows PowerShell:

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.local.example .env.local }
```

The template directs API and chat traffic to the local backend on port 8000. Restart Next.js after editing these values. Install the locked dependencies and start the development server:

```sh
npm ci
npm run dev
```

Open [Alumni Connect](http://localhost:3000). For subsequent sessions, run `npm run dev` with the backend running.

## Try registration and approval

1. Register a student or alumni account through the website.
2. Open the [login page](http://localhost:3000/login) and sign in with the superuser credentials you created during backend setup.
3. Open [Registration approvals](http://localhost:3000/admin/users/approvals) and click **Approve** beside the new account.
4. Sign out and log in with the approved account.

## Tests and production build

Run `npm test` for the frontend tests. Run `npm run build` to compile for production, then `npm start` to serve the build. Compilation needs network access to download the Space Grotesk font. For hosting configuration, see the [deployment guide](../backend/deploy/README.md).
