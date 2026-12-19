# SmartBite — AI-Powered Campus Food Ordering & Queue Intelligence

SmartBite connects campus students with four campus outlets (**Z Cafe**, **ChatSpot**, **College Cafe Day**, and **Seyon Foods**) through an editorial TARROW-inspired Queue stage, scheduled pickup slots, real-time Server-Sent Events (SSE) tracking, and explainable ML queue intelligence.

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
| `npm run seed` | Seeds SQLite (`backend/data/smartbite.db`) if empty with 4 outlets, 32 dishes, and 60 days of orders. |
| `npm run reset` | Clears and re-seeds the SQLite database from scratch. |
| `npm run test` | Runs backend & AI integration tests (`backend/tests/api.test.ts`). |

## Environment Variables (`.env`)

Copy `.env.example` to `.env`:
- `PORT=4000`
- `JWT_SECRET=smartbite-campus-dev-secret`
- `AI_SERVICE_URL=http://localhost:8000`
- `GEMINI_API_KEY=` *(optional; enables Gemini constraint parsing in AI Assistant)*
- `DB_PATH=./backend/data/smartbite.db`

## Demo Credentials (Password: `demo1234`)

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
