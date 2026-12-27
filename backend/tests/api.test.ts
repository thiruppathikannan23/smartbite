import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AddressInfo } from 'node:net';

// Always an in-memory database: never the hosted one, even if .env points to it
process.env.DATABASE_URL = '';
process.env.POSTGRES_URL = '';
process.env.LOCAL_DB_DIR = 'memory://';

const { createApp } = await import('../src/app.js');
const { db } = await import('../src/db/client.js');
const { runSeed } = await import('../src/db/seed.js');

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;
let studentToken = '';
let staffToken = '';
let adminToken = '';

before(async () => {
  await runSeed(false);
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
  await db.close();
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

  it('signs up students, college staff and outlet teams, and keeps the sections apart', async () => {
    const post = (path: string, data: unknown, token?: string) =>
      req(path, { method: 'POST', body: JSON.stringify(data) }, token);
    const password = 'test-pass-1';
    const student = {
      section: 'user', memberType: 'student', name: 'Test Student', rollNo: '25cs900',
      email: 'New.Student@campus.test', password,
    };

    const stu = await post('/api/auth/signup', { ...student, role: 'admin' });
    assert.equal(stu.status, 201);
    assert.equal(stu.body.user.role, 'student');
    assert.equal(stu.body.user.rollNo, '25CS900');
    assert.equal(stu.body.user.password_hash, undefined);
    assert.equal((await post('/api/auth/signup', student)).status, 409);
    assert.equal((await post('/api/auth/signup', { ...student, rollNo: '25CS901' })).status, 409);
    assert.equal((await post('/api/auth/signup', { ...student, password: 'short' })).status, 400);

    const prof = await post('/api/auth/signup', {
      ...student, memberType: 'college_staff', rollNo: 'EMP900', email: 'prof@campus.test',
    });
    assert.equal(prof.status, 201);
    assert.equal(prof.body.user.memberType, 'college_staff');

    const outlet = { section: 'outlet', name: 'Test Cook', email: 'cook@outlet.test', password, outletId: 'outlet-ct' };
    assert.equal((await post('/api/auth/signup', { ...outlet, outletId: 'nope' })).status, 400);
    const signedUp = await post('/api/auth/signup', outlet);
    assert.equal(signedUp.status, 201);
    assert.equal(signedUp.body.pending, true);
    assert.equal(signedUp.body.token, undefined);
    assert.equal((await post('/api/auth/signup', { ...outlet, email: 'x@outlet.test', password: 'demo1234' })).status, 400);

    const login = (identifier: string, extra: object) =>
      post('/api/auth/login', { identifier, password, ...extra });
    assert.equal((await login('25CS900', { section: 'user' })).status, 200);
    assert.equal((await login('new.student@campus.test', { section: 'user' })).status, 200);

    // Outlet accounts wait for an admin
    const cookLogin = () => login('cook@outlet.test', { section: 'outlet', outletId: 'outlet-ct' });
    assert.equal((await cookLogin()).status, 403);
    const requests = '/api/admin/outlet-requests';
    assert.equal((await req(requests, {}, stu.body.token)).status, 403);
    const waiting = (await req(requests, {}, adminToken)).body.requests;
    assert.equal(waiting.length, 1);
    const approve = () =>
      req(`${requests}/${waiting[0].id}`, { method: 'PATCH', body: JSON.stringify({ decision: 'approve' }) }, adminToken);
    assert.equal((await approve()).status, 200);
    assert.equal((await approve()).status, 404);
    const cook = await cookLogin();
    assert.equal(cook.status, 200);
    assert.equal(cook.body.user.outletId, 'outlet-ct');

    assert.equal((await login('cook@outlet.test', { section: 'outlet', outletId: 'outlet-zc' })).status, 403);
    assert.equal((await login('cook@outlet.test', { section: 'user' })).status, 403);
    assert.equal((await login('25CS900', { section: 'outlet', outletId: 'outlet-ct' })).status, 403);

    // An outlet account only controls its own outlet
    const ops = (id: string) =>
      req(`/api/outlets/${id}/ops`, { method: 'PATCH', body: JSON.stringify({ activeStaff: 3 }) }, cook.body.token);
    assert.equal((await ops('outlet-ct')).status, 200);
    assert.equal((await ops('outlet-zc')).status, 403);
    const order = await post('/api/orders', { items: [{ menuItemId: 'zc-01', quantity: 1 }] }, stu.body.token);
    assert.equal(order.status, 201);
    const other = await req(
      `/api/orders/${order.body.orders[0].id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status: 'ready' }) },
      cook.body.token
    );
    assert.equal(other.status, 403);
    const list = await req('/api/orders?outletId=outlet-zc', {}, cook.body.token);
    assert.ok(list.body.orders.every((o: any) => o.outletId === 'outlet-ct'));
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

  it('gives every order its own token when many arrive at once', async () => {
    const placed = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        req(
          '/api/orders',
          {
            method: 'POST',
            body: JSON.stringify({
              items: (i % 2 ? ['ct-01', 'zc-01'] : ['zc-01', 'ct-01']).map((menuItemId) => ({ menuItemId, quantity: 1 })),
            }),
          },
          studentToken
        )
      )
    );
    const tokens = placed.flatMap((p) => p.body.orders.map((o: any) => o.token));
    assert.equal(tokens.length, 16);
    assert.equal(new Set(tokens).size, 16);
  });

  it('live updates reach only the accounts allowed to see an order', async () => {
    const updates = (token?: string, since = '') => req(`/api/orders/updates?since=${encodeURIComponent(since)}`, {}, token);
    assert.equal((await updates()).status, 401);
    const start = (await updates(staffToken)).body;
    assert.equal(start.orders.length, 0);
    assert.equal(start.outlets.length, 4);

    const placed = await req(
      '/api/orders',
      { method: 'POST', body: JSON.stringify({ items: [{ menuItemId: 'sf-01', quantity: 1 }] }) },
      studentToken
    );
    const id = placed.body.orders[0].id;
    const sees = async (token: string) => (await updates(token, start.now)).body.orders.some((o: any) => o.id === id);
    assert.equal(await sees(studentToken), true);
    assert.equal(await sees(adminToken), true);
    assert.equal(await sees(staffToken), false); // Z Cafe must not see a Seyon order
  });

  it('every read endpoint answers', async () => {
    const paths: Array<[string, string]> = [
      ['/api/auth/me', studentToken],
      ['/api/outlets/outlet-zc/menu', studentToken],
      ['/api/outlets/student/stats', studentToken],
      ['/api/outlets/outlet-zc/staff-summary', staffToken],
      ['/api/orders', studentToken],
      ['/api/orders', staffToken],
      ['/api/orders?scope=all', adminToken],
      ['/api/ai/forecast', studentToken],
      ['/api/ai/recommend?q=dosa', studentToken],
      ['/api/ai/metrics', adminToken],
    ];
    for (const [path, token] of paths) {
      assert.equal((await req(path, {}, token)).status, 200, path);
    }
    assert.equal((await req('/api/ai/retrain', { method: 'POST' })).status, 401);
    assert.equal((await req('/api/ai/retrain', { method: 'POST' }, adminToken)).status, 200);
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
