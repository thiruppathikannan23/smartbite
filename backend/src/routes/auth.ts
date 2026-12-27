import { asyncRouter } from '../middleware/asyncRouter.js';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { DEMO_PASSWORD, IS_HOSTED } from '../config.js';
import { db } from '../db/client.js';
import { AuthedRequest, requireAuth, signToken } from '../middleware/auth.js';

export const authRouter = asyncRouter();

function formatUser(row: any) {
  let prefs = {};
  try {
    prefs = JSON.parse(row.prefs_json || '{}');
  } catch {
    prefs = {};
  }
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    rollNo: row.roll_no,
    email: row.email,
    department: row.department,
    year: row.year,
    phone: row.phone,
    outletId: row.outlet_id,
    memberType: row.role === 'student' ? row.member_type || 'student' : null,
    prefs,
  };
}

// GET /api/auth/options — which demo buttons the sign-in page may show
authRouter.get('/options', (_req, res) => {
  res.json({ demoRoles: IS_HOSTED ? ['student'] : ['student', 'staff', 'admin'] });
});

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

// POST /api/auth/signup — section 'user' (student or college staff) or 'outlet' (one outlet's team)
authRouter.post('/signup', async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const section = body.section;
  const name = text(body.name);
  const email = text(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const fail = (status: number, error: string) => {
    res.status(status).json({ error });
  };

  if (section !== 'user' && section !== 'outlet') return fail(400, 'Choose a user or outlet account');
  if (name.length < 2 || name.length > 60) return fail(400, 'Enter your full name');
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail(400, 'Enter a valid email address');
  }
  // bcrypt only reads the first 72 bytes of a password
  if (password.length < 8) return fail(400, 'Password must be at least 8 characters');
  if (Buffer.byteLength(password) > 72) return fail(400, 'Password is too long');

  if (password === DEMO_PASSWORD) return fail(400, 'That is the demo password. Choose your own.');

  let memberType: string | null = null;
  let rollNo: string | null = null;
  let department: string | null = null;
  let outletId: string | null = null;

  if (section === 'user') {
    if (body.memberType !== 'student' && body.memberType !== 'college_staff') {
      return fail(400, 'Choose student or college staff');
    }
    memberType = body.memberType;
    const idLabel = memberType === 'student' ? 'roll number' : 'staff ID';
    rollNo = text(body.rollNo).toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9/.-]{2,19}$/.test(rollNo)) return fail(400, `Enter a valid ${idLabel}`);
    department = text(body.department).slice(0, 60) || null;
    if (await db.prepare(`SELECT 1 FROM users WHERE UPPER(roll_no) = ?`).get(rollNo)) {
      return fail(409, `That ${idLabel} already has an account. Sign in instead.`);
    }
  } else {
    const outlet = await db.prepare(`SELECT id FROM outlets WHERE id = ?`).get(text(body.outletId)) as
      | { id: string }
      | undefined;
    if (!outlet) return fail(400, 'Choose your outlet');
    outletId = outlet.id;
    department = 'Outlet Operations';
  }

  if (await db.prepare(`SELECT 1 FROM users WHERE LOWER(email) = ?`).get(email)) {
    return fail(409, 'That email already has an account. Sign in instead.');
  }

  const id = `user-${randomUUID()}`;
  const role = section === 'outlet' ? 'staff' : 'student';
  const status = section === 'outlet' ? 'pending' : 'active';
  try {
    await db.prepare(
      `INSERT INTO users (id, role, name, roll_no, email, password_hash, department, outlet_id, member_type, status, prefs_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?)`
    ).run(id, role, name, rollNo, email, bcrypt.hashSync(password, 10), department, outletId, memberType, status, new Date().toISOString());
  } catch (err: any) {
    // Two sign-ups with the same details can pass the checks above at the same moment
    if (err?.code === '23505') return fail(409, 'That account already exists. Sign in instead.');
    throw err;
  }

  if (status === 'pending') {
    res.status(201).json({ pending: true });
    return;
  }

  const user = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as any;
  res.status(201).json({ token: signToken({ userId: id, role, outletId }), user: formatUser(user) });
});

// POST /api/auth/login (accepts roll_no or email + password; section and outletId are optional checks)
authRouter.post('/login', async (req, res) => {
  const { identifier, password, section, outletId } = (req.body || {}) as {
    identifier?: string;
    password?: string;
    section?: 'user' | 'outlet';
    outletId?: string;
  };
  if (typeof identifier !== 'string' || typeof password !== 'string' || !identifier || !password) {
    res.status(400).json({ error: 'Roll number / email and password are required' });
    return;
  }

  const clean = identifier.trim();
  const user = await db
    .prepare(
      `SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR UPPER(roll_no) = UPPER(?) LIMIT 1`
    )
    .get(clean, clean) as any;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Wrong ID, email or password' });
    return;
  }

  if (IS_HOSTED && user.role !== 'student' && password === DEMO_PASSWORD) {
    res.status(403).json({ error: 'The demo password does not work for this account here.' });
    return;
  }

  if (section === 'user' && user.role === 'staff') {
    res.status(403).json({ error: 'This is an outlet account. Use the Outlet section to sign in.' });
    return;
  }
  if (section === 'outlet') {
    if (user.role !== 'staff') {
      res.status(403).json({ error: 'This is not an outlet account. Use the Student / Staff section.' });
      return;
    }
    if (user.outlet_id !== outletId) {
      res.status(403).json({ error: 'This account belongs to a different outlet. Check the outlet name.' });
      return;
    }
  }

  if (user.status !== 'active') {
    res.status(403).json({
      error:
        user.status === 'pending'
          ? 'Your outlet account is waiting for admin approval.'
          : 'This outlet account was not approved. Contact the campus admin.',
    });
    return;
  }

  const token = signToken({ userId: user.id, role: user.role, outletId: user.outlet_id });
  res.json({ token, user: formatUser(user) });
});

// POST /api/auth/demo — logs in instantly as seeded student Arun K (21CS042)
authRouter.post('/demo', async (req, res) => {
  const { role, outletCode } = (req.body || {}) as { role?: string; outletCode?: string };
  let user: any;

  if (IS_HOSTED && (role === 'admin' || role === 'staff')) {
    res.status(403).json({ error: 'This demo is turned off on the public site.' });
    return;
  }

  // Only seeded accounts, never a real person's
  if (role === 'admin') {
    user = await db.prepare(`SELECT * FROM users WHERE id = 'admin-1' LIMIT 1`).get();
  } else if (role === 'staff') {
    if (outletCode) {
      user = await db
        .prepare(
          `SELECT u.* FROM users u JOIN outlets o ON u.outlet_id = o.id WHERE u.id LIKE 'staff-%' AND UPPER(o.code) = UPPER(?) LIMIT 1`
        )
        .get(outletCode);
    }
    if (!user) {
      user = await db.prepare(`SELECT * FROM users WHERE id = 'staff-zc' LIMIT 1`).get();
    }
  } else {
    user = await db.prepare(`SELECT * FROM users WHERE id = 'user-arun' LIMIT 1`).get();
  }

  if (!user) {
    res.status(404).json({ error: 'Demo user not found' });
    return;
  }

  const token = signToken({ userId: user.id, role: user.role, outletId: user.outlet_id });
  res.json({ token, user: formatUser(user) });
});

// GET /api/auth/me
authRouter.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const user = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user!.userId) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user: formatUser(user) });
});

// PATCH /api/auth/profile
authRouter.patch('/profile', requireAuth, async (req: AuthedRequest, res) => {
  const { name, phone, department, year, prefs } = req.body as {
    name?: string;
    phone?: string;
    department?: string;
    year?: string;
    prefs?: Record<string, unknown>;
  };

  const existing = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user!.userId) as any;
  if (!existing) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const currentPrefs = JSON.parse(existing.prefs_json || '{}');
  const nextPrefs = prefs ? { ...currentPrefs, ...prefs } : currentPrefs;

  await db.prepare(
    `UPDATE users SET name = ?, phone = ?, department = ?, year = ?, prefs_json = ? WHERE id = ?`
  ).run(
    name ?? existing.name,
    phone ?? existing.phone,
    department ?? existing.department,
    year ?? existing.year,
    JSON.stringify(nextPrefs),
    existing.id
  );

  const updated = await db.prepare(`SELECT * FROM users WHERE id = ?`).get(existing.id) as any;
  res.json({ user: formatUser(updated) });
});
