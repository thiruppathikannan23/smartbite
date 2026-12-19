import { db } from '../db/client.js';

export function generateDailyToken(outletId: string, outletCode: string): string {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const row = db
    .prepare(
      `SELECT COUNT(*) as c FROM orders WHERE outlet_id = ? AND placed_at >= ?`
    )
    .get(outletId, startOfDay.toISOString()) as { c: number };

  const nextNum = (row?.c ?? 0) + 1;
  return `${outletCode}-${String(nextNum).padStart(3, '0')}`;
}
