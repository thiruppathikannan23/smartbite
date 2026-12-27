import { db } from '../db/client.js';

/**
 * Takes a lock per outlet until the transaction ends, so two orders placed at the same
 * moment cannot get the same token. Sorted, so overlapping carts cannot deadlock.
 */
export async function lockOutletTokens(outletIds: string[]): Promise<void> {
  for (const id of [...new Set(outletIds)].sort()) {
    await db.prepare(`SELECT pg_advisory_xact_lock(hashtext(?))`).get(id);
  }
}

/** Call inside a transaction, after lockOutletTokens. */
export async function generateDailyToken(outletId: string, outletCode: string): Promise<string> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const row = await db
    .prepare(
      `SELECT COUNT(*) as c FROM orders WHERE outlet_id = ? AND placed_at >= ?`
    )
    .get(outletId, startOfDay.toISOString()) as { c: number };

  const nextNum = (row?.c ?? 0) + 1;
  return `${outletCode}-${String(nextNum).padStart(3, '0')}`;
}
