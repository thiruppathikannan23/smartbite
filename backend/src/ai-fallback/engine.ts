import { db } from '../db/client.js';
import { campusConfig, GEMINI_API_KEY } from '../config.js';

export interface WaitPrediction {
  outletId: string;
  predictedMin: number;
  range: [number, number];
  reasons: string[];
  crowdLevel: 'Quiet' | 'Moderate' | 'Busy';
  queueLength: number;
  prepWeightAhead: number;
  engine: string;
}

export interface SlotSuggestion {
  timeIso: string;
  label: string;
  dayLabel: 'Today' | 'Tomorrow';
  bookedCount: number;
  predictedLoad: number;
  capacity: number;
  status: 'Quiet' | 'Moderate' | 'Busy' | 'Full';
  isBest: boolean;
  minutesSaved: number;
}

function getBreakContext(date: Date) {
  const minute = date.getHours() * 60 + date.getMinutes();
  for (const br of campusConfig.breaks) {
    const [sh, sm] = br.start.split(':').map(Number);
    const [eh, em] = br.end.split(':').map(Number);
    if (minute >= sh * 60 + sm - 10 && minute <= eh * 60 + em + 10) {
      return { inBreak: true, label: br.label, mult: br.demandMultiplier };
    }
  }
  return { inBreak: false, label: null as string | null, mult: 1.0 };
}

/**
 * TypeScript fallback / mirror of the Python GradientBoostingRegressor wait-time predictor.
 */
export interface WaitContext {
  outlet: any;
  queueLength: number;
  prepWeight: number;
  scheduledCount: number;
}

export async function loadWaitContext(outletId: string, atDate = new Date()): Promise<WaitContext> {
  const row = await db
    .prepare(
      `SELECT o.*, q.qlen, q.pweight, q.scount
       FROM outlets o
       CROSS JOIN LATERAL (
         SELECT COUNT(*) as qlen,
                COALESCE(SUM(order_prep_weight), 0) as pweight,
                COUNT(*) FILTER (WHERE is_scheduled = 1 AND pickup_at BETWEEN ? AND ?) as scount
         FROM orders WHERE outlet_id = o.id AND status IN ('received', 'preparing')
       ) q
       WHERE o.id = ?`
    )
    .get(
      new Date(atDate.getTime() - 10 * 60_000).toISOString(),
      new Date(atDate.getTime() + 15 * 60_000).toISOString(),
      outletId
    );
  return {
    outlet: row ?? null,
    queueLength: row?.qlen ?? 0,
    prepWeight: row?.pweight ?? 0,
    scheduledCount: row?.scount ?? 0,
  };
}

export async function predictWaitFallback(
  outletId: string,
  orderPrepWeight = 1.1,
  atDate = new Date()
): Promise<WaitPrediction> {
  return predictWaitFrom(await loadWaitContext(outletId, atDate), outletId, orderPrepWeight, atDate);
}

export function predictWaitFrom(
  ctx: WaitContext,
  outletId: string,
  orderPrepWeight = 1.1,
  atDate = new Date()
): WaitPrediction {
  const { outlet } = ctx;
  if (!outlet) {
    return {
      outletId,
      predictedMin: 8,
      range: [6, 10],
      reasons: ['Standard prep time'],
      crowdLevel: 'Moderate',
      queueLength: 0,
      prepWeightAhead: 0,
      engine: 'ts-fallback',
    };
  }

  const queueLength = ctx.queueLength;
  const prepWeightAhead = Number(ctx.prepWeight.toFixed(2));
  const staff = Math.max(1, outlet.active_staff || 3);
  const rushMode = Boolean(outlet.rush_mode);
  const brk = getBreakContext(atDate);

  const raw =
    2.2 +
    (prepWeightAhead * 1.85) / (staff * 0.75) +
    orderPrepWeight * 2.4 +
    queueLength * 0.48 +
    ctx.scheduledCount * 0.35 +
    (brk.inBreak ? 1.8 : 0) +
    (rushMode ? 2.8 : 0);

  const predictedMin = Math.max(3, Math.round(raw));
  const low = Math.max(2, Math.floor(raw - 1.2));
  const high = Math.max(low + 1, Math.ceil(raw + 1.5));

  const reasons: string[] = [];
  if (rushMode) reasons.push('Rush mode active at counter');
  if (queueLength > 0) reasons.push(`${queueLength} order${queueLength > 1 ? 's' : ''} ahead`);
  if (brk.inBreak && brk.label) reasons.push(`${brk.label} window`);
  if (prepWeightAhead >= 3.5) reasons.push('Heavy grill/tawa load');
  if (reasons.length === 0) reasons.push('Counter is moving fast', `${staff} staff active`);

  const crowdLevel = predictedMin <= 6 ? 'Quiet' : predictedMin <= 11 ? 'Moderate' : 'Busy';

  return {
    outletId,
    predictedMin,
    range: [low, high],
    reasons: reasons.slice(0, 2),
    crowdLevel,
    queueLength,
    prepWeightAhead,
    engine: 'ts-fallback',
  };
}

/**
 * TypeScript fallback / mirror of Holt-Winters + seasonal-naive demand forecaster in 15-min buckets.
 */
export async function forecastDemandFallback(outletId?: string, horizonHours = 3) {
  const outlets = outletId
    ? (await db.prepare(`SELECT * FROM outlets WHERE id = ?`).all(outletId) as any[])
    : (await db.prepare(`SELECT * FROM outlets ORDER BY sort_order ASC`).all() as any[]);

  const now = new Date();
  const buckets: any[] = [];
  const steps = Math.max(4, Math.min(16, Math.round((horizonHours * 60) / 15)));

  // Historical average by 15-min slot of day across last 60 days
  const histRows = await db
    .prepare(
      `SELECT outlet_id,
              EXTRACT(HOUR FROM placed_at::timestamptz AT TIME ZONE 'Asia/Kolkata')::int as hh,
              EXTRACT(MINUTE FROM placed_at::timestamptz AT TIME ZONE 'Asia/Kolkata')::int / 15 as qtr,
              COUNT(*) * 1.0 / 60.0 as avg_orders
       FROM orders
       WHERE is_synthetic = 1
       GROUP BY outlet_id, hh, qtr`
    )
    .all() as Array<{ outlet_id: string; hh: number; qtr: number; avg_orders: number }>;

  const histMap = new Map<string, number>();
  for (const r of histRows) {
    histMap.set(`${r.outlet_id}:${r.hh}:${r.qtr}`, r.avg_orders);
  }

  for (let s = 0; s < steps; s++) {
    const slotTime = new Date(now.getTime() + s * 15 * 60_000);
    const hh = slotTime.getHours();
    const qtr = Math.floor(slotTime.getMinutes() / 15);
    const label = slotTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
    const brk = getBreakContext(slotTime);

    const perOutlet: Record<string, number> = {};
    let total = 0;

    for (const o of outlets) {
      const seasonal = histMap.get(`${o.id}:${hh}:${qtr}`) ?? 1.8;
      // Blend seasonal baseline with live rush modulation
      const rushFactor = o.rush_mode ? 1.25 : 1.0;
      const val = Math.max(1, Math.round(seasonal * (brk.inBreak ? 1.15 : 1.0) * rushFactor));
      perOutlet[o.code] = val;
      total += val;
    }

    buckets.push({
      timeIso: slotTime.toISOString(),
      label,
      totalOrders: total,
      isBreak: brk.inBreak,
      breakLabel: brk.label,
      byOutlet: perOutlet,
    });
  }

  return { buckets, engine: 'ts-holtwinters-fallback' };
}

/**
 * 5-minute pickup slot optimizer comparing scheduled + predicted load against slot_capacity.
 * Supports filtering to a specific campus timing window (morning, morning_break, lunch, afternoon_break, evening).
 */
export async function optimizeSlotsFallback(outletId: string, timingId?: string): Promise<{
  slots: SlotSuggestion[];
  bestSlot: SlotSuggestion | null;
  immediateWaitMin: number;
  timing: typeof campusConfig.timings[number] | null;
}> {
  const outlet = await db.prepare(`SELECT * FROM outlets WHERE id = ?`).get(outletId) as any;
  const capacity = outlet?.slot_capacity ?? 14;
  const immediate = await predictWaitFallback(outletId, 1.1);
  const now = new Date();

  const chosenTiming = timingId
    ? campusConfig.timings.find((t) => t.id === timingId) || null
    : null;

  const slotDates: Array<{ date: Date; dayLabel: 'Today' | 'Tomorrow' }> = [];

  if (chosenTiming) {
    const [sh, sm] = chosenTiming.start.split(':').map(Number);
    const [eh, em] = chosenTiming.end.split(':').map(Number);

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), sh, sm, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), eh, em, 0, 0);

    // If window already ended today, target tomorrow's window
    const useTomorrow = now.getTime() > todayEnd.getTime() - 5 * 60_000;
    const baseStart = useTomorrow ? new Date(todayStart.getTime() + 86_400_000) : todayStart;
    const baseEnd = useTomorrow ? new Date(todayEnd.getTime() + 86_400_000) : todayEnd;
    const dayLabel: 'Today' | 'Tomorrow' = useTomorrow ? 'Tomorrow' : 'Today';

    const minStartMs = useTomorrow
      ? baseStart.getTime()
      : Math.max(
          baseStart.getTime(),
          Math.ceil((now.getTime() + 5 * 60_000) / (5 * 60_000)) * (5 * 60_000)
        );

    const stepMs = 5 * 60_000;
    for (let t = minStartMs; t <= baseEnd.getTime() && slotDates.length < 24; t += stepMs) {
      slotDates.push({ date: new Date(t), dayLabel });
    }
  } else {
    // Round up to next 5-minute mark + 10 min minimum prep buffer
    const startMs = Math.ceil((now.getTime() + 10 * 60_000) / (5 * 60_000)) * (5 * 60_000);
    for (let i = 0; i < 12; i++) {
      slotDates.push({ date: new Date(startMs + i * 5 * 60_000), dayLabel: 'Today' });
    }
  }

  const halfStep = 2.5 * 60_000;
  const pickups = slotDates.length
    ? ((await db
        .prepare(
          `SELECT pickup_at FROM orders
           WHERE outlet_id = ? AND status IN ('received', 'preparing')
           AND pickup_at BETWEEN ? AND ?`
        )
        .all(
          outletId,
          new Date(slotDates[0].date.getTime() - halfStep).toISOString(),
          new Date(slotDates[slotDates.length - 1].date.getTime() + halfStep).toISOString()
        )) as Array<{ pickup_at: string }>)
    : [];

  const slots: SlotSuggestion[] = [];
  for (const { date: slotDate, dayLabel } of slotDates) {
    const slotIso = slotDate.toISOString();
    const windowStart = new Date(slotDate.getTime() - 2.5 * 60_000).toISOString();
    const windowEnd = new Date(slotDate.getTime() + 2.5 * 60_000).toISOString();

    const booked = pickups.filter((p) => p.pickup_at >= windowStart && p.pickup_at <= windowEnd).length;

    const brk = getBreakContext(slotDate);
    const baselineNoise = brk.inBreak ? Math.round(capacity * 0.52) : Math.round(capacity * 0.2);
    const predictedLoad = Math.min(capacity, booked + baselineNoise + (outlet?.rush_mode ? 3 : 0));
    const ratio = predictedLoad / Math.max(1, capacity);

    let status: SlotSuggestion['status'] = 'Quiet';
    if (predictedLoad >= capacity) status = 'Full';
    else if (ratio >= 0.72) status = 'Busy';
    else if (ratio >= 0.45) status = 'Moderate';

    const slotWaitEstimate = Math.max(2, Math.round(2 + ratio * 6));
    const minutesSaved = Math.max(0, immediate.predictedMin - slotWaitEstimate);

    slots.push({
      timeIso: slotIso,
      label: slotDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }),
      dayLabel,
      bookedCount: booked,
      predictedLoad,
      capacity,
      status,
      isBest: false,
      minutesSaved,
    });
  }

  // Pick the earliest non-full Quiet slot (or lowest load slot)
  const candidates = slots.filter((s) => s.status !== 'Full');
  candidates.sort((a, b) => a.predictedLoad - b.predictedLoad);
  const bestSlot = candidates[0] || null;
  if (bestSlot) {
    bestSlot.isBest = true;
  }

  return { slots, bestSlot, immediateWaitMin: immediate.predictedMin, timing: chosenTiming };
}

/**
 * Transparent multi-factor dish recommender with explanation chips.
 */
export async function recommendDishesFallback(params: {
  userId?: string;
  vegOnly?: boolean;
  maxPrice?: number;
  maxWaitMin?: number;
  spice?: string;
  outletId?: string;
  query?: string;
  limit?: number;
}) {
  const user = params.userId
    ? (await db.prepare(`SELECT * FROM users WHERE id = ?`).get(params.userId) as any)
    : null;
  const prefs = user ? JSON.parse(user.prefs_json || '{}') : {};

  const budget = params.maxPrice ?? prefs.dailyBudget ?? 200;
  const wantVeg = params.vegOnly ?? (prefs.diet === 'veg');

  const outlets = await db.prepare(`SELECT * FROM outlets`).all() as any[];
  const waitByOutlet = new Map<string, WaitPrediction>();
  await Promise.all(
    outlets.map(async (o) => {
      waitByOutlet.set(o.id, await predictWaitFallback(o.id, 1.0));
    })
  );

  // Popularity counts from orders
  const popRows = await db
    .prepare(
      `SELECT menu_item_id, COUNT(*) as cnt FROM order_items GROUP BY menu_item_id`
    )
    .all() as Array<{ menu_item_id: string; cnt: number }>;
  const popMap = new Map<string, number>();
  let maxPop = 1;
  for (const p of popRows) {
    popMap.set(p.menu_item_id, p.cnt);
    if (p.cnt > maxPop) maxPop = p.cnt;
  }

  // User affinity
  const userItemCounts = new Map<string, number>();
  if (params.userId) {
    const uRows = await db
      .prepare(
        `SELECT oi.menu_item_id, SUM(oi.quantity) as c
         FROM order_items oi JOIN orders ord ON oi.order_id = ord.id
         WHERE ord.user_id = ? GROUP BY oi.menu_item_id`
      )
      .all(params.userId) as Array<{ menu_item_id: string; c: number }>;
    for (const r of uRows) userItemCounts.set(r.menu_item_id, r.c);
  }

  const items = await db.prepare(`SELECT * FROM menu_items WHERE available = 1`).all() as any[];
  const outletMap = new Map(outlets.map((o) => [o.id, o]));
  const qLower = (params.query || '').toLowerCase();
  const hour = new Date().getHours();

  const scored = items
    .filter((m) => {
      if (params.outletId && m.outlet_id !== params.outletId) return false;
      if (wantVeg && !m.is_veg) return false;
      if (params.maxPrice && m.price > params.maxPrice) return false;
      const ow = waitByOutlet.get(m.outlet_id)!;
      const dishWait = Math.round(ow.predictedMin * 0.65 + m.prep_weight * 2.2);
      if (params.maxWaitMin && dishWait > params.maxWaitMin) return false;
      if (params.spice && params.spice === 'hot' && m.spice_level !== 'hot' && m.spice_level !== 'medium') return false;
      return true;
    })
    .map((m) => {
      const outlet = outletMap.get(m.outlet_id)!;
      const ow = waitByOutlet.get(m.outlet_id)!;
      const dishWait = Math.max(3, Math.round(ow.predictedMin * 0.65 + m.prep_weight * 2.2));

      let score = 0;
      const reasons: string[] = [];

      // 1. Diet & budget fit
      if (m.is_veg && wantVeg) {
        score += 18;
        reasons.push('Veg');
      }
      if (m.price <= budget) {
        score += 20;
        reasons.push(`Under ₹${budget}`);
      }

      // 2. Wait penalty / speed bonus
      score += Math.max(0, 24 - dishWait * 1.6);
      if (dishWait <= 7) reasons.push(`${dishWait} min wait`);

      // 3. Time-of-day affinity
      const cat = (m.category || '').toLowerCase();
      if (hour < 11 && (cat.includes('coffee') || cat.includes('dosa') || cat.includes('meals'))) {
        score += 14;
        reasons.push('Morning favourite');
      } else if (hour >= 11 && hour < 15 && (cat.includes('meals') || cat.includes('biryani') || cat.includes('pasta') || cat.includes('burger'))) {
        score += 14;
      } else if (hour >= 15 && (cat.includes('chaat') || cat.includes('shakes') || cat.includes('coffee') || cat.includes('fries'))) {
        score += 14;
        reasons.push('Break snack pick');
      }

      // 4. Query match boost
      if (qLower) {
        const hay = `${m.name} ${m.description} ${m.category} ${outlet.name}`.toLowerCase();
        const tokens = qLower.split(/\s+/).filter((t) => t.length > 2);
        for (const t of tokens) {
          if (hay.includes(t)) score += 22;
        }
      }

      // 5. Popularity & personal affinity
      const popScore = ((popMap.get(m.id) || 0) / maxPop) * 16;
      const personalBoost = Math.min(18, (userItemCounts.get(m.id) || 0) * 1.5);
      score += popScore + personalBoost;

      if (reasons.length < 2) {
        reasons.push(`${dishWait} min ready`, outlet.name);
      }

      return {
        id: m.id,
        outletId: m.outlet_id,
        outletName: outlet.name,
        outletCode: outlet.code,
        name: m.name,
        description: m.description,
        category: m.category,
        price: m.price,
        isVeg: Boolean(m.is_veg),
        spiceLevel: m.spice_level,
        prepWeight: m.prep_weight,
        available: Boolean(m.available),
        options: JSON.parse(m.options_json || '{}'),
        packshotKey: m.packshot_key,
        estimatedWaitMin: dishWait,
        score: Number(score.toFixed(1)),
        reasonChip: reasons.slice(0, 3).join(' · '),
      };
    })
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, params.limit ?? 5);
}

/**
 * Natural-language ordering assistant: uses Gemini API if GEMINI_API_KEY is present,
 * otherwise uses deterministic constraint parser + recommender.
 */
export async function runAssistantFallback(prompt: string, userId?: string) {
  const lower = prompt.toLowerCase();
  let constraints: {
    vegOnly?: boolean;
    maxPrice?: number;
    maxWaitMin?: number;
    spice?: string;
    outletId?: string;
    summary?: string;
  } = {};
  let mode: 'gemini' | 'rule-based' = 'rule-based';

  if (GEMINI_API_KEY) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Extract food ordering filters from this campus student query as strict JSON with optional keys: vegOnly (boolean), maxPrice (number in INR), maxWaitMin (number in minutes), spice ("hot"|"medium"|"mild"), outletName ("Z Cafe"|"ChatSpot"|"College Cafe Day"|"Seyon Foods"), summary (short 1-sentence friendly reply). Query: ${JSON.stringify(prompt)}`,
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );
      if (resp.ok) {
        const json = (await resp.json()) as any;
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text);
          const outlets = await db.prepare(`SELECT id, name FROM outlets`).all() as any[];
          const matchedOutlet = parsed.outletName
            ? outlets.find((o) => o.name.toLowerCase().includes(String(parsed.outletName).toLowerCase()))
            : undefined;
          constraints = {
            vegOnly: parsed.vegOnly,
            maxPrice: parsed.maxPrice,
            maxWaitMin: parsed.maxWaitMin,
            spice: parsed.spice,
            outletId: matchedOutlet?.id,
            summary: parsed.summary,
          };
          mode = 'gemini';
        }
      }
    } catch {
      // fall through cleanly to rule-based parser
    }
  }

  if (mode === 'rule-based') {
    const priceMatch = lower.match(/(?:under|below|max|less than|<=|₹|rs\.?)\s*(\d{2,4})/);
    const waitMatch = lower.match(/(?:in|within|under|ready in)\s*(\d{1,2})\s*(?:min|mins|minutes)/);
    constraints = {
      vegOnly: /\bveg\b|vegetarian|no meat/.test(lower) ? true : undefined,
      maxPrice: priceMatch ? Number(priceMatch[1]) : undefined,
      maxWaitMin: waitMatch ? Number(waitMatch[1]) : undefined,
      spice: /spicy|hot|teekha|fiery|chilli/.test(lower) ? 'hot' : undefined,
      outletId: lower.includes('z cafe')
        ? 'outlet-zc'
        : lower.includes('chatspot') || lower.includes('chaat')
        ? 'outlet-ct'
        : lower.includes('ccd') || lower.includes('college cafe')
        ? 'outlet-ccd'
        : lower.includes('seyon') || lower.includes('dosa') || lower.includes('biryani')
        ? 'outlet-sf'
        : undefined,
    };
  }

  let dishes = await recommendDishesFallback({
    userId,
    ...constraints,
    query: prompt,
    limit: 4,
  });

  // Relax strict filters if 0 dishes matched
  if (dishes.length === 0) {
    dishes = await recommendDishesFallback({
      userId,
      vegOnly: constraints.vegOnly,
      maxPrice: constraints.maxPrice,
      query: prompt,
      limit: 4,
    });
  }

  const parts: string[] = [];
  if (constraints.vegOnly) parts.push('vegetarian');
  if (constraints.spice === 'hot') parts.push('spicy');
  if (constraints.maxPrice) parts.push(`under ₹${constraints.maxPrice}`);
  if (constraints.maxWaitMin) parts.push(`ready within ${constraints.maxWaitMin} min`);

  const reply =
    constraints.summary ||
    (dishes.length > 0
      ? `Here are ${dishes.length} campus picks${parts.length ? ` (${parts.join(', ')})` : ''} ranked by prep time and live queue:`
      : 'No exact match found right now — try widening your price or time budget.');

  return { mode, constraints, reply, dishes };
}
