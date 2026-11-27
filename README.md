# GrowthPilot AI

## Production deployment

GrowthPilot uses a separate frontend and backend deployment:

- Deploy `frontend/` on Vercel.
- Deploy `backend/` on Render.
- Provision a Render PostgreSQL database and set `DATABASE_URL` to its connection string.
- Set `VITE_API_URL` on Vercel to `<render-api-url>/api`.
- Set `CORS_ORIGINS` on Render to the exact Vercel frontend origin.
- Set `JWT_SECRET_KEY`, `OPENAI_API_KEY`, and Razorpay variables in the Render dashboard rather than in source files.

The backend blueprint is in `backend/render.yaml`, and the Vite SPA routing configuration is in `frontend/vercel.json`.

A full-stack AI-powered business growth SaaS application. This repository starts with a working project foundation: React/Vite/Tailwind frontend, FastAPI/SQLAlchemy backend, JWT authentication, and business onboarding.

## Prerequisites

- Node.js 20+
- Python 3.11+
- PostgreSQL 15+ (optional for local SQLite development)

## Backend setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload
```

The backend is available at `http://localhost:8000`; Swagger is at `http://localhost:8000/docs`.

For PostgreSQL, set `DATABASE_URL` in `backend/.env`, for example:

```text
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/growthpilot
```

### Subscription billing setup

The plan catalog and feature limits are defined centrally in `backend/app/billing/catalog.py` and seeded into the database when the API starts. Current plan prices are ₹499/month or ₹4,990/year for Pro and ₹1,499/month or ₹14,990/year for Business. Annual pricing is the confirmed two-months-free rate. Free, Pro, and Business monthly AI operation limits are 10, 250, and 1,000; Business supports up to five profiles.

For development, use Razorpay **test-mode** credentials only. In the Razorpay dashboard, create monthly and yearly recurring plans with these amounts:

| Plan | Monthly | Annual |
| --- | ---: | ---: |
| Pro | ₹499 | ₹4,990 |
| Business | ₹1,499 | ₹14,990 |

Set the returned provider plan IDs and test credentials in `backend/.env` using the `RAZORPAY_*` variables from `.env.example`. The backend verifies provider plan amount, currency, and interval before creating checkout subscriptions. Do not put secret keys in frontend environment variables. Razorpay subscriptions are created for 100 billing cycles; create a replacement subscription before that provider limit is reached.

Configure a Razorpay webhook to call `https://<your-api-host>/api/payments/webhook`, set a separate webhook signing secret, and subscribe to `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `subscription.expired`, `subscription.updated`, `subscription.resumed`, `subscription.paused`, `payment.failed`, and `invoice.paid`. Webhook signatures are verified against the raw request body; duplicate and out-of-order events are recorded and safely handled.

To grant admin billing access, set `ADMIN_EMAILS` to a comma-separated allowlist of administrator email addresses. Admin access is enforced by the API and cannot be granted by changing frontend state.

## Frontend setup

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## API testing

1. Register with `POST /api/auth/register`.
2. Open `/docs` and authorize with the returned bearer token.
3. Create or update the business profile at `POST/PATCH /api/business`.
   `GET /api/business` returns `null` until the user creates a profile.

## Database migrations

Create the PostgreSQL database, set `DATABASE_URL`, and run:

```powershell
cd backend
alembic upgrade head
```

Without PostgreSQL, local development defaults to `sqlite:///./growthpilot.db`. Existing installations must run `alembic upgrade head` before starting the updated backend; `create_all` does not apply schema changes to existing databases.

For an existing local database created by the application before Alembic tracking was enabled, verify that it already contains the `users` table before marking the initial revision, then apply pending migrations:

```powershell
cd backend
python -m alembic stamp 20261124_001
python -m alembic upgrade head
```

The migrations add optional business platform and brand-profile fields, subscription and billing records, usage counters, webhook ordering fields, and support for multiple business profiles. Existing business profiles remain valid.

## Billing tests

Run the focused billing and entitlement tests with:

```powershell
cd backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

End-to-end Razorpay checkout and webhook delivery require configured Razorpay test credentials and provider plan IDs. Without those credentials, the plans API and local entitlement tests remain usable, while checkout correctly returns a configuration error.

The Business plan includes team-collaboration and detailed-report entitlement flags. The existing app does not yet include team invitations/shared-workspace membership or a dedicated detailed-report export workflow; those features require product UI and permissions beyond the current billing integration.
