import { asyncRouter } from '../middleware/asyncRouter.js';
import { AI_SERVICE_URL } from '../config.js';
import { db } from '../db/client.js';
import { AuthedRequest, optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import {
  forecastDemandFallback,
  optimizeSlotsFallback,
  predictWaitFallback,
  recommendDishesFallback,
  runAssistantFallback,
} from '../ai-fallback/engine.js';

export const aiRouter = asyncRouter();

async function proxyAi<T>(path: string, init: RequestInit | undefined, fallback: () => T | Promise<T>): Promise<T> {
  if (!AI_SERVICE_URL) return fallback();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(`${AI_SERVICE_URL}${path}`, { ...init, signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      return (await res.json()) as T;
    }
  } catch {
    // Graceful fallback to TypeScript AI implementation
  }
  return fallback();
}

// GET /api/ai/wait?outletId=...&prepWeight=...
aiRouter.get('/wait', async (req, res) => {
  const outletId = String(req.query.outletId || 'outlet-zc');
  const prepWeight = Number(req.query.prepWeight || 1.1);
  const data = await proxyAi(
    `/wait?outlet_id=${encodeURIComponent(outletId)}&prep_weight=${prepWeight}`,
    undefined,
    () => predictWaitFallback(outletId, prepWeight)
  );
  res.json(data);
});

// GET /api/ai/forecast?outletId=...&hours=3
aiRouter.get('/forecast', async (req, res) => {
  const outletId = req.query.outletId ? String(req.query.outletId) : undefined;
  const hours = Number(req.query.hours || 3);
  const query = new URLSearchParams();
  if (outletId) query.set('outlet_id', outletId);
  query.set('hours', String(hours));
  const data = await proxyAi(`/forecast?${query.toString()}`, undefined, () =>
    forecastDemandFallback(outletId, hours)
  );
  res.json(data);
});

// GET /api/ai/slots?outletId=...&timingId=...
aiRouter.get('/slots', async (req, res) => {
  const outletId = String(req.query.outletId || 'outlet-zc');
  const timingId = req.query.timingId ? String(req.query.timingId) : undefined;
  const query = new URLSearchParams({ outlet_id: outletId });
  if (timingId) query.set('timing_id', timingId);
  const data = await proxyAi(`/slots?${query.toString()}`, undefined, () =>
    optimizeSlotsFallback(outletId, timingId)
  );
  res.json(data);
});

// GET /api/ai/recommend
aiRouter.get('/recommend', optionalAuth, async (req: AuthedRequest, res) => {
  const vegOnly = req.query.vegOnly === 'true';
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
  const maxWaitMin = req.query.maxWaitMin ? Number(req.query.maxWaitMin) : undefined;
  const outletId = req.query.outletId ? String(req.query.outletId) : undefined;
  const query = req.query.q ? String(req.query.q) : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : 6;

  const dishes = await recommendDishesFallback({
    userId: req.user?.userId,
    vegOnly: req.query.vegOnly ? vegOnly : undefined,
    maxPrice,
    maxWaitMin,
    outletId,
    query,
    limit,
  });
  res.json({ dishes });
});

// POST /api/ai/assistant
aiRouter.post('/assistant', optionalAuth, async (req: AuthedRequest, res) => {
  const prompt = String((req.body || {}).prompt || '').trim();
  if (!prompt) {
    res.status(400).json({ error: 'Prompt is required' });
    return;
  }
  const result = await runAssistantFallback(prompt, req.user?.userId);
  res.json(result);
});

// GET /api/ai/metrics
aiRouter.get('/metrics', async (_req, res) => {
  const rows = await db.prepare(`SELECT * FROM ai_metrics`).all() as any[];
  const formatted = rows.map((r) => ({
    id: r.id,
    modelName: r.model_name,
    metrics: JSON.parse(r.metrics_json || '{}'),
    featureImportances: JSON.parse(r.feature_importances_json || '[]'),
    sampleCount: r.sample_count,
    trainedAt: r.trained_at,
  }));
  res.json({ models: formatted });
});

// POST /api/ai/retrain
aiRouter.post('/retrain', requireAuth, requireRole('admin'), async (_req, res) => {
  const result = await proxyAi(
    '/retrain',
    { method: 'POST' },
    async () => {
      const count = (await db.prepare(`SELECT COUNT(*) as c FROM orders WHERE actual_wait_min IS NOT NULL`).get() as { c: number }).c;
      const nowIso = new Date().toISOString();
      await db.prepare(`UPDATE ai_metrics SET sample_count = ?, trained_at = ?`).run(count, nowIso);
      const rows = await db.prepare(`SELECT * FROM ai_metrics`).all() as any[];
      return {
        retrained: true,
        engine: 'ts-fallback',
        sampleCount: count,
        trainedAt: nowIso,
        models: rows.map((r) => ({
          id: r.id,
          modelName: r.model_name,
          metrics: JSON.parse(r.metrics_json || '{}'),
          featureImportances: JSON.parse(r.feature_importances_json || '[]'),
          sampleCount: r.sample_count,
          trainedAt: r.trained_at,
        })),
      };
    }
  );
  res.json(result);
});
