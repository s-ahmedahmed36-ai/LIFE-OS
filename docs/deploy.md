# Deploying LIFE OS

One web service serves both the API and the built interface. No separate frontend host, no CORS.

## 1. Database

Create a free Postgres project (Supabase or Neon). Copy the connection string, which looks like:

```
postgresql://user:password@host:5432/dbname
```

The app accepts `postgres://` or `postgresql://` and adds the driver name itself. Tables are created on first start; there is no migration step to run by hand for a fresh database.

## 2. Service

Create a web service from this repository on Render (or Railway, Fly, any host that runs Python).

- **Build command**: `pip install -r backend/requirements.txt`
- **Start command**: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`

The interface is served from `frontend/dist`, so it has to exist in the deployed copy. Either commit it (remove `dist/` from `.gitignore`) or add a build step:

- **Full build command**: `pip install -r backend/requirements.txt && cd frontend && npm ci && npm run build`

## 3. Environment variables

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | the Postgres connection string |
| `JWT_SECRET` | a long random string: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `ENVIRONMENT` | `production` |
| `COOKIE_SECURE` | `true` (the site is on HTTPS) |
| `CORS_ORIGINS` | not needed in production: the interface is served by the same app |

The app refuses to start in production if `JWT_SECRET` is still the development default.

## 4. After the first deploy

1. Open the URL, create an account, and confirm the dashboard loads.
2. Create a second account in a private window and confirm it sees none of the first account's data. That is the check that matters most.
3. Confirm the cookie is `Secure` and `HttpOnly` in the browser's application tab.

## What is not set up yet

- No custom domain.
- No automated backups on a free Postgres tier; check the provider's policy before putting real data in it.
- No error tracking or uptime monitoring.
