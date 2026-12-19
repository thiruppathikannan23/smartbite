import { Router } from 'express';
import { db } from '../db/client.js';
import { campusConfig } from '../config.js';
import { AuthedRequest, requireAuth } from '../middleware/auth.js';
import { generateDailyToken } from '../services/tokenGenerator.js';
import { broadcastEvent } from '../services/sse.js';
import { predictWaitFallback } from '../ai-fallback/engine.js';
import { computeLiveOutletState } from './outlets.js';

export const ordersRouter = Router();

function hydrateOrder(row: any) {
  const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(row.id) as any[];
  const outlet = db.prepare(`SELECT id, code, name, slug FROM outlets WHERE id = ?`).get(row.outlet_id) as any;
  const student = db.prepare(`SELECT name, roll_no FROM users WHERE id = ?`).get(row.user_id) as any;
  const waitInfo = predictWaitFallback(row.outlet_id, row.order_prep_weight);

  return {
    id: row.id,
    userId: row.user_id,
    studentName: student?.name ?? 'Student',
    studentRollNo: student?.roll_no ?? null,
    outletId: row.outlet_id,
    outletCode: outlet?.code ?? '',
    outletName: outlet?.name ?? '',
    token: row.token,
    status: row.status,
    paymentMethod: row.payment_method,
    totalAmount: row.total_amount,
    pickupAt: row.pickup_at,
    isScheduled: Boolean(row.is_scheduled),
    timingWindowId: row.timing_window_id || 'pickup_now',
    timingLabel: row.timing_label || 'Express Pickup',
    isBreakWindow: ['morning_break', 'lunch', 'afternoon_break'].includes(row.timing_window_id || ''),
    placedAt: row.placed_at,
    preparingAt: row.preparing_at,
    readyAt: row.ready_at,
    collectedAt: row.collected_at,
    predictedWaitMin: row.predicted_wait_min,
    actualWaitMin: row.actual_wait_min,
    liveEtaRange: waitInfo.range,
    whyReasons: waitInfo.reasons,
    rating: row.rating,
    notes: row.notes,
    items: items.map((it) => ({
      id: it.id,
      menuItemId: it.menu_item_id,
      name: it.name,
      quantity: it.quantity,
      unitPrice: it.unit_price,
      customisation: JSON.parse(it.customisation_json || '{}'),
    })),
  };
}

// POST /api/orders — supports multi-outlet cart by splitting into one order/token per outlet
ordersRouter.post('/', requireAuth, (req: AuthedRequest, res) => {
  const {
    items,
    paymentMethod = 'UPI',
    pickupAt,
    isScheduled = false,
    timingWindowId = 'pickup_now',
    timingLabel,
    notes = '',
  } = req.body as {
    items?: Array<{
      menuItemId: string;
      quantity: number;
      unitPrice?: number;
      customisation?: Record<string, unknown>;
    }>;
    paymentMethod?: string;
    pickupAt?: string;
    isScheduled?: boolean;
    timingWindowId?: string;
    timingLabel?: string;
    notes?: string;
  };

  const matchedTiming = campusConfig.timings.find((t) => t.id === timingWindowId);
  const resolvedTimingId = matchedTiming ? matchedTiming.id : timingWindowId || 'pickup_now';
  const resolvedTimingLabel =
    timingLabel ||
    (matchedTiming ? `${matchedTiming.label} (${matchedTiming.windowText})` : 'Express Pickup');

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Order must contain at least one item' });
    return;
  }

  // Group items by outlet_id
  const byOutlet = new Map<string, Array<{ menuRow: any; quantity: number; unitPrice: number; customisation: any }>>();
  for (const reqItem of items) {
    const menuRow = db.prepare(`SELECT * FROM menu_items WHERE id = ?`).get(reqItem.menuItemId) as any;
    if (!menuRow) {
      res.status(400).json({ error: `Menu item not found: ${reqItem.menuItemId}` });
      return;
    }
    const qty = Math.max(1, Math.min(20, Number(reqItem.quantity) || 1));
    const unitPrice = typeof reqItem.unitPrice === 'number' && reqItem.unitPrice >= menuRow.price
      ? reqItem.unitPrice
      : menuRow.price;
    const list = byOutlet.get(menuRow.outlet_id) || [];
    list.push({ menuRow, quantity: qty, unitPrice, customisation: reqItem.customisation || {} });
    byOutlet.set(menuRow.outlet_id, list);
  }

  const createdOrders: any[] = [];
  const now = new Date();

  const tx = db.transaction(() => {
    for (const [outletId, groupItems] of byOutlet) {
      const outlet = db.prepare(`SELECT * FROM outlets WHERE id = ?`).get(outletId) as any;
      if (!outlet) continue;

      const orderPrepWeight = Number(
        groupItems.reduce((sum, gi) => sum + gi.menuRow.prep_weight * gi.quantity, 0).toFixed(2)
      );
      const totalAmount = groupItems.reduce((sum, gi) => sum + gi.unitPrice * gi.quantity, 0);
      const waitPred = predictWaitFallback(outletId, orderPrepWeight, now);
      const token = generateDailyToken(outletId, outlet.code);
      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const resolvedPickup = pickupAt
        ? pickupAt
        : new Date(now.getTime() + waitPred.predictedMin * 60_000).toISOString();

      db.prepare(
        `INSERT INTO orders (
          id, user_id, outlet_id, token, status, payment_method, total_amount,
          pickup_at, is_scheduled, timing_window_id, timing_label, placed_at, predicted_wait_min,
          queue_length_at_order, prep_weight_ahead, order_prep_weight,
          active_staff_at_order, rush_mode_at_order, notes, is_synthetic
        ) VALUES (?, ?, ?, ?, 'received', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      ).run(
        orderId,
        req.user!.userId,
        outletId,
        token,
        paymentMethod,
        totalAmount,
        resolvedPickup,
        isScheduled || resolvedTimingId !== 'pickup_now' ? 1 : 0,
        resolvedTimingId,
        resolvedTimingLabel,
        now.toISOString(),
        waitPred.predictedMin,
        waitPred.queueLength,
        waitPred.prepWeightAhead,
        orderPrepWeight,
        outlet.active_staff,
        outlet.rush_mode,
        notes
      );

      groupItems.forEach((gi, idx) => {
        db.prepare(
          `INSERT INTO order_items (id, order_id, menu_item_id, name, quantity, unit_price, customisation_json)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(
          `oi-${orderId}-${idx}`,
          orderId,
          gi.menuRow.id,
          gi.menuRow.name,
          gi.quantity,
          gi.unitPrice,
          JSON.stringify(gi.customisation)
        );
      });

      const orderRow = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
      createdOrders.push(hydrateOrder(orderRow));
    }
  });

  tx();

  for (const ord of createdOrders) {
    broadcastEvent('order:created', ord);
    const outletRow = db.prepare(`SELECT * FROM outlets WHERE id = ?`).get(ord.outletId);
    if (outletRow) {
      broadcastEvent('outlet:updated', computeLiveOutletState(outletRow));
    }
  }

  res.status(201).json({ orders: createdOrders });
});

// GET /api/orders — student's orders, or outlet orders for staff, or live orders for admin
ordersRouter.get('/', requireAuth, (req: AuthedRequest, res) => {
  const { outletId, limit = '30' } = req.query as { outletId?: string; limit?: string };
  const lim = Math.max(1, Math.min(100, Number(limit) || 30));

  let rows: any[];
  if (req.user!.role === 'staff') {
    const targetOutlet = outletId || req.user!.outletId;
    rows = db
      .prepare(
        `SELECT * FROM orders WHERE outlet_id = ? AND is_synthetic = 0
         ORDER BY placed_at DESC LIMIT ?`
      )
      .all(targetOutlet, lim);
  } else if (req.user!.role === 'admin' && outletId) {
    rows = db
      .prepare(
        `SELECT * FROM orders WHERE outlet_id = ? AND is_synthetic = 0
         ORDER BY placed_at DESC LIMIT ?`
      )
      .all(outletId, lim);
  } else if (req.user!.role === 'admin' && req.query.scope === 'all') {
    rows = db
      .prepare(`SELECT * FROM orders WHERE is_synthetic = 0 ORDER BY placed_at DESC LIMIT ?`)
      .all(lim);
  } else {
    rows = db
      .prepare(
        `SELECT * FROM orders WHERE user_id = ? AND status != 'cancelled'
         ORDER BY placed_at DESC LIMIT ?`
      )
      .all(req.user!.userId, lim);
  }

  res.json({ orders: rows.map(hydrateOrder) });
});

// GET /api/orders/:id
ordersRouter.get('/:id', requireAuth, (req: AuthedRequest, res) => {
  const row = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(req.params.id) as any;
  if (!row) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  if (req.user!.role === 'student' && row.user_id !== req.user!.userId) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  res.json({ order: hydrateOrder(row) });
});

// PATCH /api/orders/:id/status
ordersRouter.patch('/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const { status } = req.body as { status?: string };
  const valid = ['received', 'preparing', 'ready', 'collected', 'cancelled'];
  if (!status || !valid.includes(status)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }

  const row = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(req.params.id) as any;
  if (!row) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  // Students can only cancel their own order before preparation starts
  if (req.user!.role === 'student') {
    if (row.user_id !== req.user!.userId || status !== 'cancelled' || row.status !== 'received') {
      res.status(403).json({ error: 'Students can only cancel an order before preparation begins' });
      return;
    }
  }

  const nowIso = new Date().toISOString();
  let actualWaitMin = row.actual_wait_min;
  if (status === 'ready') {
    const placedMs = new Date(row.placed_at).getTime();
    actualWaitMin = Number(Math.max(1, (Date.now() - placedMs) / 60_000).toFixed(1));
  }

  db.prepare(
    `UPDATE orders SET
      status = ?,
      preparing_at = CASE WHEN ? = 'preparing' AND preparing_at IS NULL THEN ? ELSE preparing_at END,
      ready_at = CASE WHEN ? = 'ready' AND ready_at IS NULL THEN ? ELSE ready_at END,
      collected_at = CASE WHEN ? = 'collected' AND collected_at IS NULL THEN ? ELSE collected_at END,
      actual_wait_min = ?
     WHERE id = ?`
  ).run(status, status, nowIso, status, nowIso, status, nowIso, actualWaitMin, row.id);

  const updated = hydrateOrder(db.prepare(`SELECT * FROM orders WHERE id = ?`).get(row.id));
  broadcastEvent('order:status', updated);

  const outletRow = db.prepare(`SELECT * FROM outlets WHERE id = ?`).get(row.outlet_id);
  if (outletRow) {
    broadcastEvent('outlet:updated', computeLiveOutletState(outletRow));
  }

  res.json({ order: updated });
});

// POST /api/orders/:id/rating
ordersRouter.post('/:id/rating', requireAuth, (req: AuthedRequest, res) => {
  const { rating } = req.body as { rating?: number };
  const score = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  const row = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(req.params.id) as any;
  if (!row || row.user_id !== req.user!.userId) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  db.prepare(`UPDATE orders SET rating = ? WHERE id = ?`).run(score, row.id);
  res.json({ ok: true, rating: score });
});
