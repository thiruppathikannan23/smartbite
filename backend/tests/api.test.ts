import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmpDir = mkdtempSync(join(tmpdir(), 'smartbite-test-'));
process.env.DB_PATH = join(tmpDir, 'test.db');

const { createApp } = await import('../src/app.js');
const { db } = await import('../src/db/client.js');

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;
let studentToken = '';
let staffToken = '';
let adminToken = '';

before(async () => {
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  db.close();
  rmSync(tmpDir, { recursive: true, force: true });
});

async function req(path: string, init: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const body = await res.json();
  return { status: res.status, body };
}

describe('SmartBite API & AI Integration', () => {
  it('health endpoint responds ok', async () => {
    const { status, body } = await req('/api/health');
    assert.equal(status, 200);
    assert.equal(body.ok, true);
  });

  it('authenticates demo student, staff, and admin', async () => {
    const stu = await req('/api/auth/demo', { method: 'POST', body: JSON.stringify({ role: 'student' }) });
    assert.equal(stu.status, 200);
    assert.equal(stu.body.user.rollNo, '21CS042');
    studentToken = stu.body.token;

    const stf = await req('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role: 'staff', outletCode: 'ZC' }),
    });
    assert.equal(stf.status, 200);
    assert.equal(stf.body.user.role, 'staff');
    staffToken = stf.body.token;

    const adm = await req('/api/auth/demo', { method: 'POST', body: JSON.stringify({ role: 'admin' }) });
    assert.equal(adm.status, 200);
    assert.equal(adm.body.user.role, 'admin');
    adminToken = adm.body.token;
  });

  it('returns 4 outlets with real campus menu items and student usuals', async () => {
    const { status, body } = await req('/api/outlets');
    assert.equal(status, 200);
    assert.equal(body.outlets.length, 4);
    for (const o of body.outlets) {
      assert.ok(o.menu.length >= 8);
      assert.ok(o.predictedWaitMin >= 3);
    }

    const usuals = await req('/api/outlets/student/usuals', {}, studentToken);
    assert.equal(usuals.status, 200);
    assert.ok(usuals.body.usuals.length >= 4);
    assert.equal(usuals.body.usuals[0].id, 'sf-06');
    assert.ok(usuals.body.usuals[0].orderCount >= 14);
  });

  it('AI wait, slots, forecast, and NL assistant return structured explanations', async () => {
    const wait = await req('/api/ai/wait?outletId=outlet-zc&prepWeight=1.2');
    assert.equal(wait.status, 200);
    assert.equal(wait.body.range.length, 2);
    assert.ok(wait.body.reasons.length >= 1);

    const slots = await req('/api/ai/slots?outletId=outlet-sf&timingId=morning_break');
    assert.equal(slots.status, 200);
    assert.ok(slots.body.slots.length >= 4);
    assert.equal(slots.body.timing.id, 'morning_break');
    assert.ok(slots.body.bestSlot);

    const assist = await req(
      '/api/ai/assistant',
      { method: 'POST', body: JSON.stringify({ prompt: 'something spicy under ₹100 ready in 10 min' }) },
      studentToken
    );
    assert.equal(assist.status, 200);
    assert.ok(assist.body.dishes.length >= 1);
    for (const d of assist.body.dishes) {
      assert.ok(d.price <= 100);
    }
  });

  it('splits multi-outlet cart into separate daily sequential tokens and advances via staff', async () => {
    const created = await req(
      '/api/orders',
      {
        method: 'POST',
        body: JSON.stringify({
          items: [
            { menuItemId: 'zc-01', quantity: 1 },
            { menuItemId: 'sf-01', quantity: 2 },
          ],
          paymentMethod: 'UPI',
          timingWindowId: 'morning_break',
        }),
      },
      studentToken
    );
    assert.equal(created.status, 201);
    assert.equal(created.body.orders.length, 2);
    assert.equal(created.body.orders[0].timingWindowId, 'morning_break');
    assert.equal(created.body.orders[0].isBreakWindow, true);
    assert.ok(created.body.orders[0].timingLabel.includes('Morning Break'));
    assert.ok(created.body.orders[0].token.startsWith('ZC-'));
    assert.ok(created.body.orders[1].token.startsWith('SF-'));

    const zcOrder = created.body.orders[0];
    const prep = await req(
      `/api/orders/${zcOrder.id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status: 'preparing' }) },
      staffToken
    );
    assert.equal(prep.status, 200);
    assert.equal(prep.body.order.status, 'preparing');

    // Student cannot cancel once preparing
    const cancelAttempt = await req(
      `/api/orders/${zcOrder.id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) },
      studentToken
    );
    assert.equal(cancelAttempt.status, 403);
  });

  it('admin stats and simulate-rush update live waits and congestion alerts', async () => {
    const before = await req('/api/admin/stats', {}, adminToken);
    assert.equal(before.status, 200);
    assert.ok(before.body.ordersByHour.length === 10);

    const rush = await req('/api/admin/simulate-rush', { method: 'POST' }, adminToken);
    assert.equal(rush.status, 200);
    assert.ok(rush.body.injected >= 15);

    const after = await req('/api/admin/stats', {}, adminToken);
    assert.ok(after.body.kpis.ordersToday > before.body.kpis.ordersToday);
  });
});
