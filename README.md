# SmartBite — AI-Powered Campus Food Ordering & Queue Intelligence

SmartBite connects campus students with four campus outlets (**Z Cafe**, **ChatSpot**, **College Cafe Day**, and **Seyon Foods**) through an editorial TARROW-inspired Queue stage, scheduled pickup slots, live order tracking, and explainable ML queue intelligence.

## Quick Start

```bash
# 1. Install Node dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. (Optional) Initialize Python FastAPI AI environment
python3 -m venv ai-service/.venv
ai-service/.venv/bin/pip install -r ai-service/requirements.txt

# 3. Seed 60 days of synthetic campus history + demo accounts
npm run seed

# 4. Start Frontend (:5173), Backend (:4000), and Python AI Service (:8000)
npm run dev
```

Open **http://localhost:5173** in your browser.

> **Zero-break fallback**: If `ai-service/.venv` is not installed or offline, the Express backend automatically runs its deterministic TypeScript fallback algorithms (`GradientBoosting` mirror, Holt-Winters seasonal baseline, slot optimiser, and recommender). Similarly, if `GEMINI_API_KEY` is omitted from `.env`, the AI Assistant uses a deterministic constraint parser.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts Backend (`4000`), Python AI Service (`8000` if `.venv` exists), and Vite Frontend (`5173`). |
| `npm run build` | Typechecks and builds both `backend` and `frontend`. |
| `npm run seed` | Creates the tables and, if the database is empty, adds the outlets, menus, demo accounts and 60 days of sample orders. Uses Supabase when `DATABASE_URL` is set. |
| `npm run reset` | Deletes everything and re-seeds. Refuses to run on a hosted database unless you add `-- --delete-hosted-data` to the backend script. |
| `npm run test` | Runs backend & AI integration tests (`backend/tests/api.test.ts`). |

## Environment Variables (`.env`)

Copy `.env.example` to `.env`:
- `PORT=4000`
- `JWT_SECRET=` private random value, 32+ characters. Required on the public site, optional locally.
- `AI_SERVICE_URL=` *(optional; the Python service still reads the old SQLite file, so leave this empty until it is moved to Postgres)*
- `GEMINI_API_KEY=` *(optional; enables Gemini constraint parsing in AI Assistant)*
- `DATABASE_URL=` Supabase connection string (transaction pooler, port 6543). Leave empty for a local embedded Postgres in `backend/data/postgres`. `POSTGRES_URL` also works.
- `DATABASE_CA_CERT=` *(optional; Supabase CA certificate, to verify the server)*

## Demo Credentials (Password: `demo1234`)

On the public site only the student demo works. Set the real admin password with `npm --prefix backend run admin:password` (it reads the new password from standard input).

- **Student**: Roll `21CS042` (`Arun K`, rich 60-day history & usuals) — or click **Try the demo**
- **Z Cafe Staff**: `staff.zc@smartbite.campus`
- **ChatSpot Staff**: `staff.ct@smartbite.campus`
- **College Cafe Day Staff**: `staff.ccd@smartbite.campus`
- **Seyon Foods Staff**: `staff.sf@smartbite.campus`
- **Campus Admin**: `admin@smartbite.campus`

## Documentation

- [Architecture Diagram](docs/architecture.md)
- [Entity-Relationship Diagram](docs/er-diagram.md)
- [AI Model Report](docs/ai-model-report.md)
- [5-Minute Viva Demo Script](docs/viva-demo-script.md)
- [Test Plan & Verification Checklist](docs/test-plan.md)
