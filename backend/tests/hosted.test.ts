import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { AddressInfo } from 'node:net';
import { after, before, it } from 'node:test';

// The rules that apply only on the public site
process.env.DATABASE_URL = '';
process.env.POSTGRES_URL = '';
process.env.LOCAL_DB_DIR = 'memory://';
process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'a-private-test-value-that-is-long-enough';

const { createApp } = await import('../src/app.js');
const { db } = await import('../src/db/client.js');
const { runSeed } = await import('../src/db/seed.js');
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

before(async () => {
  await runSeed(false);
  await new Promise<void>((done) => void (server = createApp().listen(0, '127.0.0.1', () => done())));
});
after(async () => {
  await new Promise((done) => server.close(done));
  await db.close();
});

const post = async (path: string, body: unknown) =>
  (
    await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  ).status;

it('allows the student demo but not the outlet or admin demo', async () => {
  assert.equal(await post('/api/auth/demo', { role: 'student' }), 200);
  assert.equal(await post('/api/auth/demo', { role: 'staff', outletCode: 'ZC' }), 403);
  assert.equal(await post('/api/auth/demo', { role: 'admin' }), 403);
});

it('refuses the public demo password for outlet and admin accounts', async () => {
  for (const identifier of ['admin@smartbite.campus', 'staff.zc@smartbite.campus']) {
    assert.equal(await post('/api/auth/login', { identifier, password: 'demo1234' }), 403);
  }
});

it('will not start with a missing or public sign-in key', () => {
  for (const JWT_SECRET of ['', 'smartbite-campus-dev-secret-change-in-prod']) {
    const run = spawnSync('npx', ['tsx', 'src/config.ts'], { env: { ...process.env, JWT_SECRET }, encoding: 'utf8' });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /JWT_SECRET/);
  }
});
