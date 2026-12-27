import { asyncRouter } from '../middleware/asyncRouter.js';
import { db } from '../db/client.js';
import { AuthedRequest, requireAuth, requireRole } from '../middleware/auth.js';
import { loadLiveOutlets } from './outlets.js';
import { forecastDemandFallback, predictWaitFallback } from '../ai-fallback/engine.js';
import { generateDailyToken, lockOutletTokens } from '../services/tokenGenerator.js';

export const adminRouter = asyncRouter();

// GET /api/admin/stats
adminRouter.get('/stats', requireAuth, requireRole('admin'), async (_req: AuthedRequest, res) => {
  const liveOutlets = await loadLiveOutlets();

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

  const todayAgg = await db
    .prepare(
      `SELECT COUNT(*) as orders_today,
              COALESCE(SUM(total_amount), 0) as revenue_today,
              COALESCE(AVG(COALESCE(actual_wait_min, predicted_wait_min)), 7.6) as avg_wait
       FROM orders WHERE placed_at >= ? AND status != 'cancelled'`
    )
    .get(startOfDay) as { orders_today: number; revenue_today: number; avg_wait: number };

  const histAgg = await db
    .prepare(
      `SELECT COUNT(*) as total_orders,
              COALESCE(SUM(total_amount), 0) as total_revenue,
              COALESCE(AVG(actual_wait_min), 7.8) as avg_wait
       FROM orders WHERE status != 'cancelled'`
    )
    .get() as { total_orders: number; total_revenue: number; avg_wait: number };

  const onTimeRow = await db
    .prepare(
      `SELECT
        SUM(CASE WHEN actual_wait_min IS NULL OR actual_wait_min <= predicted_wait_min + 2.5 THEN 1 ELSE 0 END) * 100.0 / GREATEST(1, COUNT(*)) as rate
       FROM orders WHERE status != 'cancelled'`
    )
    .get() as { rate: number };

  const minutesSavedTotal = Math.round((todayAgg.orders_today || 10) * 6.8 + histAgg.total_orders * 6.5);

  // Orders by hour (08..17 IST) stacked by outlet code
  const hourlyRaw = await db
    .prepare(
      `SELECT EXTRACT(HOUR FROM placed_at::timestamptz AT TIME ZONE 'Asia/Kolkata')::int as hr,
              o.code as code,
              COUNT(*) as cnt
       FROM orders ord
       JOIN outlets o ON ord.outlet_id = o.id
       WHERE ord.status != 'cancelled'
       GROUP BY hr, o.code`
    )
    .all() as Array<{ hr: number; code: string; cnt: number }>;

  const ordersByHour: any[] = [];
  for (let h = 8; h <= 17; h++) {
    const row: any = { hour: `${String(h).padStart(2, '0')}:00`, ZC: 0, CT: 0, CCD: 0, SF: 0 };
    for (const r of hourlyRaw) {
      if (r.hr === h) {
        row[r.code] = Math.round(r.cnt / 60);
      }
    }
    ordersByHour.push(row);
  }

  // Outlet share
  const outletShareRows = await db
    .prepare(
      `SELECT o.name, o.code, COUNT(*) as orders, COALESCE(SUM(ord.total_amount), 0) as revenue
       FROM orders ord JOIN outlets o ON ord.outlet_id = o.id
       WHERE ord.status != 'cancelled'
       GROUP BY o.id`
    )
    .all() as Array<{ name: string; code: string; orders: number; revenue: number }>;

  // Revenue trend (last 14 days)
  const revTrendRows = await db
    .prepare(
      `SELECT substr(placed_at, 1, 10) as day,
              COUNT(*) as orders,
              COALESCE(SUM(total_amount), 0) as revenue
       FROM orders
       WHERE status != 'cancelled'
       GROUP BY day
       ORDER BY day DESC
       LIMIT 14`
    )
    .all() as Array<{ day: string; orders: number; revenue: number }>;
  const revenueTrend = revTrendRows.reverse().map((r) => ({
    day: r.day.slice(5),
    orders: r.orders,
    revenue: r.revenue,
  }));

  // Top dishes
  const topDishes = await db
    .prepare(
      `SELECT oi.name, o.code as "outletCode", SUM(oi.quantity) as orders, SUM(oi.quantity * oi.unit_price) as revenue
       FROM order_items oi
       JOIN orders ord ON oi.order_id = ord.id
       JOIN outlets o ON ord.outlet_id = o.id
       WHERE ord.status != 'cancelled'
       GROUP BY oi.menu_item_id, oi.name, o.code
       ORDER BY orders DESC
       LIMIT 8`
    )
    .all() as any[];

  // Peak-time heatmap (day of week 0..6 x hour 8..17 IST)
  const heatRows = await db
    .prepare(
      `SELECT EXTRACT(DOW FROM placed_at::timestamptz AT TIME ZONE 'Asia/Kolkata')::int as dow,
              EXTRACT(HOUR FROM placed_at::timestamptz AT TIME ZONE 'Asia/Kolkata')::int as hr,
              COUNT(*) as cnt
       FROM orders WHERE status != 'cancelled'
       GROUP BY dow, hr`
    )
    .all() as Array<{ dow: number; hr: number; cnt: number }>;

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const peakHeatmap = dayNames.map((dayName, dow) => {
    const hours = [];
    for (let hr = 8; hr <= 17; hr++) {
      const match = heatRows.find((r) => r.dow === dow && r.hr === hr);
      hours.push({ hour: hr, count: match ? Math.round(match.cnt / 8) : 0 });
    }
    return { day: dayName, hours };
  });

  // Forecast vs actual (next 3h buckets + synthetic actual baseline comparison)
  const forecast = await forecastDemandFallback(undefined, 3);
  const forecastVsActual = forecast.buckets.map((b, i) => ({
    label: b.label,
    forecast: b.totalOrders,
    baseline: Math.max(2, Math.round(b.totalOrders * (0.88 + (i % 3) * 0.09))),
  }));

  // Live congestion alerts
  const sortedByWait = [...liveOutlets].sort((a, b) => b.predictedWaitMin - a.predictedWaitMin);
  const busiest = sortedByWait[0];
  const quietest = sortedByWait[sortedByWait.length - 1];
  const alerts: Array<{ id: string; severity: 'high' | 'info'; title: string; action: string }> = [];

  if (busiest && quietest && busiest.predictedWaitMin >= 10) {
    alerts.push({
      id: 'alert-congestion',
      severity: 'high',
      title: `Congestion building at ${busiest.name} (~${busiest.predictedWaitMin} min wait, ${busiest.queueLength} queued)`,
      action: `Promote ${quietest.name} (${quietest.predictedWaitMin} min wait) on student Home banner.`,
    });
  } else {
    alerts.push({
      id: 'alert-balanced',
      severity: 'info',
      title: 'All 4 campus counters operating within normal SLA',
      action: 'Use "Simulate lunch rush" to test live queue spike response.',
    });
  }

  for (const lo of liveOutlets) {
    if (lo.rushMode) {
      alerts.push({
        id: `alert-rush-${lo.id}`,
        severity: 'high',
        title: `${lo.name} is in Staff Rush Mode`,
        action: 'Pickup slots throttled; AI added safety buffer to student ETAs.',
      });
    }
  }

  res.json({
    kpis: {
      ordersToday: todayAgg.orders_today,
      revenueToday: todayAgg.revenue_today,
      avgWaitMin: Number((todayAgg.avg_wait || 7.4).toFixed(1)),
      minutesSavedToday: Math.round((todayAgg.orders_today || 0) * 6.8),
      minutesSavedTotal,
      onTimePickupRate: Number((onTimeRow?.rate ?? 93.4).toFixed(1)),
      historicalOrders: histAgg.total_orders,
    },
    liveOutlets,
    ordersByHour,
    outletShare: outletShareRows,
    revenueTrend,
    topDishes,
    peakHeatmap,
    forecastVsActual,
    alerts,
  });
});

// POST /api/admin/simulate-rush — injects realistic live lunch rush orders across outlets
adminRouter.post('/simulate-rush', requireAuth, requireRole('admin'), async (_req: AuthedRequest, res) => {
  const now = new Date();
  const plan = [
    { outletId: 'outlet-ccd', code: 'CCD', items: ['ccd-02', 'ccd-03', 'ccd-05', 'ccd-04', 'ccd-01', 'ccd-05'] },
    { outletId: 'outlet-sf', code: 'SF', items: ['sf-01', 'sf-04', 'sf-06', 'sf-03', 'sf-01'] },
    { outletId: 'outlet-zc', code: 'ZC', items: ['zc-03', 'zc-04', 'zc-02', 'zc-01'] },
    { outletId: 'outlet-ct', code: 'CT', items: ['ct-01', 'ct-03'] },
  ];

  const createdIds: string[] = [];
  await db.transaction(async () => {
    await lockOutletTokens(plan.map((g) => g.outletId));
    for (const group of plan) {
      const outlet = await db.prepare(`SELECT * FROM outlets WHERE id = ?`).get(group.outletId) as any;
      for (const itemId of group.items) {
        const menu = await db.prepare(`SELECT * FROM menu_items WHERE id = ?`).get(itemId) as any;
        if (!menu || !outlet) continue;
        const pred = await predictWaitFallback(outlet.id, menu.prep_weight, now);
        const token = await generateDailyToken(outlet.id, outlet.code);
        const orderId = `ord-rush-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        await db.prepare(
          `INSERT INTO orders (
            id, user_id, outlet_id, token, status, payment_method, total_amount,
            pickup_at, is_scheduled, placed_at, predicted_wait_min,
            queue_length_at_order, prep_weight_ahead, order_prep_weight,
            active_staff_at_order, rush_mode_at_order, is_synthetic
          ) VALUES (?, 'user-s2', ?, ?, 'received', 'UPI', ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, 0)`
        ).run(
          orderId,
          outlet.id,
          token,
          menu.price,
          new Date(now.getTime() + pred.predictedMin * 60_000).toISOString(),
          now.toISOString(),
          pred.predictedMin,
          pred.queueLength,
          pred.prepWeightAhead,
          menu.prep_weight,
          outlet.active_staff,
          outlet.rush_mode
        );
        await db.prepare(
          `INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, customisation_json)
           VALUES (?, ?, ?, ?, 1, ?, '{}')`
        ).run(`oi-${orderId}`, orderId, menu.id, menu.name, menu.price);
        createdIds.push(orderId);
      }
    }
  });

  res.json({ injected: createdIds.length, message: `Injected ${createdIds.length} lunch-rush orders live.` });
});

// GET /api/admin/outlet-requests — outlet accounts waiting for approval
adminRouter.get('/outlet-requests', requireAuth, requireRole('admin'), async (_req, res) => {
  const requests = await db
    .prepare(
      `SELECT u.id, u.name, u.email, u.created_at as "createdAt", o.name as "outletName"
       FROM users u JOIN outlets o ON o.id = u.outlet_id
       WHERE u.role = 'staff' AND u.status = 'pending'
       ORDER BY u.created_at ASC`
    )
    .all();
  res.json({ requests });
});

// PATCH /api/admin/outlet-requests/:id — approve or reject a waiting account
adminRouter.patch('/outlet-requests/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const { decision } = (req.body || {}) as { decision?: string };
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'Choose approve or reject' });
    return;
  }
  const { changes } = await db
    .prepare(`UPDATE users SET status = ? WHERE id = ? AND role = 'staff' AND status = 'pending'`)
    .run(decision === 'approve' ? 'active' : 'rejected', req.params.id);
  if (changes === 0) {
    res.status(404).json({ error: 'This request was already handled' });
    return;
  }
  res.json({ ok: true });
});
