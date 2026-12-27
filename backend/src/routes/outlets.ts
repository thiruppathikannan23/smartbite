import { asyncRouter } from '../middleware/asyncRouter.js';
import { db } from '../db/client.js';
import { campusConfig } from '../config.js';
import { AuthedRequest, requireAuth, requireOwnOutlet, requireRole } from '../middleware/auth.js';
import { forecastDemandFallback } from '../ai-fallback/engine.js';

export const outletsRouter = asyncRouter();

const LIVE_OUTLETS_SQL = `
  SELECT o.*, q.queue_len, q.prep_ahead
  FROM outlets o
  CROSS JOIN LATERAL (
    SELECT COUNT(*) as queue_len, COALESCE(SUM(order_prep_weight), 0) as prep_ahead
    FROM orders WHERE outlet_id = o.id AND status IN ('received', 'preparing')
  ) q`;

export async function loadLiveOutlets() {
  const rows = await db.prepare(`${LIVE_OUTLETS_SQL} ORDER BY o.sort_order ASC`).all();
  return rows.map(formatLiveOutlet);
}

function formatLiveOutlet(outlet: any) {
  const now = new Date();
  const minute = now.getHours() * 60 + now.getMinutes();
  const isBreak = campusConfig.breaks.some((b) => {
    const [sh, sm] = b.start.split(':').map(Number);
    const [eh, em] = b.end.split(':').map(Number);
    return minute >= sh * 60 + sm - 10 && minute <= eh * 60 + em + 10;
  });

  const queueLen = outlet.queue_len;
  const prepAhead = outlet.prep_ahead;
  const staff = Math.max(1, outlet.active_staff || 3);
  const rushPenalty = outlet.rush_mode ? 3.5 : 0;
  const breakPenalty = isBreak ? 2.0 : 0;

  const predictedWait = Math.max(
    3,
    Math.round(2.5 + (prepAhead * 2.1) / (staff * 0.75) + queueLen * 0.6 + rushPenalty + breakPenalty)
  );
  const crowdLevel = predictedWait <= 6 ? 'Quiet' : predictedWait <= 11 ? 'Moderate' : 'Busy';

  return {
    id: outlet.id,
    code: outlet.code,
    slug: outlet.slug,
    name: outlet.name,
    tagline: outlet.tagline,
    description: outlet.description,
    openTime: outlet.open_time,
    closeTime: outlet.close_time,
    activeStaff: outlet.active_staff,
    rushMode: Boolean(outlet.rush_mode),
    slotCapacity: outlet.slot_capacity,
    queueLength: queueLen,
    prepWeightAhead: Number(prepAhead.toFixed(1)),
    predictedWaitMin: predictedWait,
    waitRange: [Math.max(2, predictedWait - 1), predictedWait + 2],
    crowdLevel,
  };
}

// GET /api/outlets
outletsRouter.get('/', async (_req, res) => {
  const [outlets, menuRows] = await Promise.all([
    loadLiveOutlets(),
    db.prepare(`SELECT * FROM menu_items ORDER BY sort_order ASC`).all(),
  ]);

  const menuByOutlet = new Map<string, any[]>();
  for (const m of menuRows) {
    const list = menuByOutlet.get(m.outlet_id) || [];
    list.push({
      id: m.id,
      outletId: m.outlet_id,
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
    });
    menuByOutlet.set(m.outlet_id, list);
  }

  const enriched = outlets.map((o) => ({ ...o, menu: menuByOutlet.get(o.id) || [] }));

  res.json({ outlets: enriched, campus: campusConfig });
});

// GET /api/outlets/:id/menu
outletsRouter.get('/:id/menu', async (req, res) => {
  const items = await db
    .prepare(`SELECT * FROM menu_items WHERE outlet_id = ? ORDER BY sort_order ASC`)
    .all(req.params.id) as any[];

  res.json({
    items: items.map((m) => ({
      id: m.id,
      outletId: m.outlet_id,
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
    })),
  });
});

// GET /api/outlets/student/usuals — most ordered dishes for the logged-in student
outletsRouter.get('/student/usuals', requireAuth, async (req: AuthedRequest, res) => {
  const rows = await db
    .prepare(
      `SELECT mi.id, mi.outlet_id, mi.name, mi.description, mi.category, mi.price, mi.is_veg,
              mi.spice_level, mi.prep_weight, mi.available, mi.options_json, mi.packshot_key,
              o.name as outlet_name, o.code as outlet_code,
              SUM(oi.quantity) as order_count
       FROM order_items oi
       JOIN orders ord ON oi.order_id = ord.id
       JOIN menu_items mi ON oi.menu_item_id = mi.id
       JOIN outlets o ON mi.outlet_id = o.id
       WHERE ord.user_id = ? AND ord.status != 'cancelled'
       GROUP BY mi.id, o.id
       ORDER BY order_count DESC, mi.id
       LIMIT 6`
    )
    .all(req.user!.userId) as any[];

  res.json({
    usuals: rows.map((r) => ({
      id: r.id,
      outletId: r.outlet_id,
      outletName: r.outlet_name,
      outletCode: r.outlet_code,
      name: r.name,
      description: r.description,
      category: r.category,
      price: r.price,
      isVeg: Boolean(r.is_veg),
      spiceLevel: r.spice_level,
      prepWeight: r.prep_weight,
      available: Boolean(r.available),
      options: JSON.parse(r.options_json || '{}'),
      packshotKey: r.packshot_key,
      orderCount: r.order_count,
    })),
  });
});

// GET /api/outlets/student/stats — AI-estimated minutes saved, order count, favourite outlet
outletsRouter.get('/student/stats', requireAuth, async (req: AuthedRequest, res) => {
  const agg = await db
    .prepare(
      `SELECT COUNT(*) as total_orders,
              COALESCE(SUM(total_amount), 0) as total_spent,
              COALESCE(AVG(actual_wait_min), 7.5) as avg_wait
       FROM orders
       WHERE user_id = ? AND status != 'cancelled'`
    )
    .get(req.user!.userId) as { total_orders: number; total_spent: number; avg_wait: number };

  const fav = await db
    .prepare(
      `SELECT o.name, COUNT(*) as c
       FROM orders ord JOIN outlets o ON ord.outlet_id = o.id
       WHERE ord.user_id = ? AND ord.status != 'cancelled'
       GROUP BY o.id ORDER BY c DESC LIMIT 1`
    )
    .get(req.user!.userId) as { name: string; c: number } | undefined;

  // Average unscheduled walk-up queue wait ~14.5 min vs SmartBite predicted pickup ~7 min => ~7 min saved per order
  const minutesSaved = Math.max(0, Math.round((agg.total_orders || 0) * Math.max(4.5, 14.5 - (agg.avg_wait || 7))));

  res.json({
    totalOrders: agg.total_orders || 0,
    totalSpent: agg.total_spent || 0,
    minutesSaved,
    favouriteOutlet: fav?.name || 'Seyon Foods',
  });
});

// PATCH /api/outlets/:id/ops — staff/admin updates rush mode, slot capacity, staff count, hours
outletsRouter.patch('/:id/ops', requireAuth, requireRole('staff', 'admin'), requireOwnOutlet, async (req: AuthedRequest, res) => {
  const outlet = await db.prepare(`SELECT * FROM outlets WHERE id = ?`).get(req.params.id) as any;
  if (!outlet) {
    res.status(404).json({ error: 'Outlet not found' });
    return;
  }
  const { rushMode, slotCapacity, activeStaff, openTime, closeTime, tagline } = req.body as {
    rushMode?: boolean;
    slotCapacity?: number;
    activeStaff?: number;
    openTime?: string;
    closeTime?: string;
    tagline?: string;
  };

  await db.prepare(
    `UPDATE outlets SET
      rush_mode = ?,
      slot_capacity = ?,
      active_staff = ?,
      open_time = ?,
      close_time = ?,
      tagline = ?
     WHERE id = ?`
  ).run(
    rushMode !== undefined ? (rushMode ? 1 : 0) : outlet.rush_mode,
    slotCapacity !== undefined ? Math.max(4, Math.min(40, Number(slotCapacity))) : outlet.slot_capacity,
    activeStaff !== undefined ? Math.max(1, Math.min(12, Number(activeStaff))) : outlet.active_staff,
    openTime ?? outlet.open_time,
    closeTime ?? outlet.close_time,
    tagline ?? outlet.tagline,
    outlet.id
  );

  const live = formatLiveOutlet(await db.prepare(`${LIVE_OUTLETS_SQL} WHERE o.id = ?`).get(outlet.id));
  res.json({ outlet: live });
});

// PATCH /api/outlets/:id/menu/:itemId — toggle availability or edit prep weight / price
outletsRouter.patch(
  '/:id/menu/:itemId',
  requireAuth,
  requireRole('staff', 'admin'), requireOwnOutlet,
  async (req: AuthedRequest, res) => {
    const item = await db
      .prepare(`SELECT * FROM menu_items WHERE id = ? AND outlet_id = ?`)
      .get(req.params.itemId, req.params.id) as any;
    if (!item) {
      res.status(404).json({ error: 'Menu item not found' });
      return;
    }

    const { available, prepWeight, price, name, description } = req.body as {
      available?: boolean;
      prepWeight?: number;
      price?: number;
      name?: string;
      description?: string;
    };

    await db.prepare(
      `UPDATE menu_items SET
        available = ?,
        prep_weight = ?,
        price = ?,
        name = ?,
        description = ?
       WHERE id = ?`
    ).run(
      available !== undefined ? (available ? 1 : 0) : item.available,
      prepWeight !== undefined ? Math.max(0.2, Math.min(4, Number(prepWeight))) : item.prep_weight,
      price !== undefined ? Math.max(10, Number(price)) : item.price,
      name ?? item.name,
      description ?? item.description,
      item.id
    );

    const updated = await db.prepare(`SELECT * FROM menu_items WHERE id = ?`).get(item.id) as any;
    res.json({
      item: {
        id: updated.id,
        outletId: updated.outlet_id,
        name: updated.name,
        description: updated.description,
        category: updated.category,
        price: updated.price,
        isVeg: Boolean(updated.is_veg),
        spiceLevel: updated.spice_level,
        prepWeight: updated.prep_weight,
        available: Boolean(updated.available),
        options: JSON.parse(updated.options_json || '{}'),
        packshotKey: updated.packshot_key,
      },
    });
  }
);

// GET /api/outlets/:id/staff-summary — 2h schedule timeline, AI prep suggestions, EOD stats
outletsRouter.get('/:id/staff-summary', requireAuth, requireRole('staff', 'admin'), requireOwnOutlet, async (req, res) => {
  const outlet = await db.prepare(`SELECT * FROM outlets WHERE id = ?`).get(req.params.id) as any;
  if (!outlet) {
    res.status(404).json({ error: 'Outlet not found' });
    return;
  }

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

  const eod = await db
    .prepare(
      `SELECT COUNT(*) as total_orders,
              COALESCE(SUM(total_amount), 0) as revenue,
              COALESCE(AVG(actual_wait_min), 0) as avg_actual_wait,
              COALESCE(AVG(predicted_wait_min), 0) as avg_predicted_wait
       FROM orders WHERE outlet_id = ? AND placed_at >= ? AND status != 'cancelled'`
    )
    .get(outlet.id, startOfDay) as any;

  // 2-hour 5-min scheduled slot timeline (24 slots)
  const startMs = Math.floor(now.getTime() / (5 * 60_000)) * (5 * 60_000);
  const slotRows = (await db
    .prepare(
      `SELECT pickup_at FROM orders
       WHERE outlet_id = ? AND status IN ('received', 'preparing', 'ready')
       AND pickup_at BETWEEN ? AND ?`
    )
    .all(
      outlet.id,
      new Date(startMs - 2.5 * 60_000).toISOString(),
      new Date(startMs + 77.5 * 60_000).toISOString()
    )) as Array<{ pickup_at: string }>;
  const timeline = [];
  for (let i = 0; i < 16; i++) {
    const slotDt = new Date(startMs + i * 5 * 60_000);
    const w0 = new Date(slotDt.getTime() - 2.5 * 60_000).toISOString();
    const w1 = new Date(slotDt.getTime() + 2.5 * 60_000).toISOString();
    const c = slotRows.filter((r) => r.pickup_at >= w0 && r.pickup_at <= w1).length;
    timeline.push({
      label: slotDt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }),
      orders: c,
      capacity: outlet.slot_capacity,
    });
  }

  const forecast = await forecastDemandFallback(outlet.id, 2);
  const nextHourOrders = forecast.buckets.slice(0, 4).reduce((s, b) => s + (b.byOutlet[outlet.code] || 0), 0);

  const topItem = await db
    .prepare(
      `SELECT mi.name, COUNT(*) as cnt FROM order_items oi
       JOIN menu_items mi ON oi.menu_item_id = mi.id
       WHERE mi.outlet_id = ? GROUP BY mi.id ORDER BY cnt DESC LIMIT 1`
    )
    .get(outlet.id) as { name: string; cnt: number } | undefined;

  const prepSuggestions = [
    `Expected ~${Math.max(8, nextHourOrders)} orders in the next 60 min at ${outlet.name}.`,
    topItem
      ? `Top demand driver: ${topItem.name}. Keep prep station stocked 15 min ahead of break spikes.`
      : 'Keep espresso & tawa stations warmed ahead of campus break.',
  ];
  if (outlet.rush_mode) {
    prepSuggestions.unshift('Rush mode enabled: predicted wait buffer +3 min active and slots throttled.');
  }

  const timingCounts = await db
    .prepare(
      `SELECT timing_window_id, COUNT(*) as cnt
       FROM orders
       WHERE outlet_id = ? AND status IN ('received', 'preparing', 'ready')
       GROUP BY timing_window_id`
    )
    .all(outlet.id) as Array<{ timing_window_id: string; cnt: number }>;

  const timingMap = new Map(timingCounts.map((r) => [r.timing_window_id, r.cnt]));
  const timingBreakdown = [
    { id: 'pickup_now', label: 'Express Now', windowText: 'Immediate', count: timingMap.get('pickup_now') || 0 },
    ...campusConfig.timings.map((t) => ({
      id: t.id,
      label: t.label,
      windowText: t.windowText,
      isBreak: t.isBreak,
      count: timingMap.get(t.id) || 0,
    })),
  ];

  res.json({
    eod: {
      totalOrders: eod.total_orders || 0,
      revenue: eod.revenue || 0,
      avgActualWaitMin: Number((eod.avg_actual_wait || 7.2).toFixed(1)),
      avgPredictedWaitMin: Number((eod.avg_predicted_wait || 7.4).toFixed(1)),
    },
    timeline,
    prepSuggestions,
    timingBreakdown,
  });
});
