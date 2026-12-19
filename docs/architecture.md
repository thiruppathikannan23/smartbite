# SmartBite System Architecture

SmartBite is structured as three coordinated services sharing a campus rhythm configuration (`config/campus.json`) and SQLite operational store (`backend/data/smartbite.db`).

```mermaid
flowchart LR
    U["Student / Staff / Admin Browser"] -->|HTTP + JWT| FE["React + Vite Frontend :5173"]
    FE -->|REST /api/*| BE["Express + TypeScript API :4000"]
    FE <-->|SSE /api/orders/stream| BE
    BE -->|better-sqlite3| DB[("SQLite DB\n60d History + Live Orders")]
    BE -->|REST /wait /forecast /slots /retrain| AI["FastAPI Python AI :8000\nscikit-learn + statsmodels"]
    AI -->|Read / Write ai_metrics| DB
    BE -.->|Fallback if AI offline| TS["TypeScript AI Fallback Engine"]
    BE -.->|Optional NL parsing| GEM["Gemini API (or Rule Parser)"]
```

## Key Architectural Highlights

1. **Signature `<Queue />` rAF Engine (`frontend/src/components/Queue.tsx`)**:
   - Single `requestAnimationFrame` loop driving both discrete timed advances (Motion A: 33ms delay, 780ms `cubic-bezier(.75,0,.3,.95)` glide, outgoing blurred ghost behind ramp, 75ms slot 2+ pop, 230ms slot 1 grow) and continuous pointer/wheel physics (Motion B: 1 notch = 1 look, 6px drag threshold, 100ms flick velocity capped at ±2, critically damped spring `ω = 8.5/s`, 280ms takeover blend).
   - Offscreen per-hero canvas backing (`min(1, naturalH * min(DPR, 2) / cropH)`) with edge-connected background alpha cutout and `erasePatches` hook.
2. **Real-Time SSE Hub (`backend/src/services/sse.ts`)**:
   - Broadcasts `order:created`, `order:status`, and `outlet:updated` to connected Student, Staff, and Admin clients with zero polling.
3. **Graceful AI Resilience**:
   - `backend/src/routes/ai.ts` queries the Python FastAPI service (`1.6s` timeout) and automatically falls back to `backend/src/ai-fallback/engine.ts` if Python is unavailable.
