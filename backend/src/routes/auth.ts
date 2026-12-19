import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db/client.js';
import { AuthedRequest, requireAuth, signToken } from '../middleware/auth.js';

export const authRouter = Router();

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
    prefs,
  };
}

// POST /api/auth/login (accepts roll_no or email + password)
authRouter.post('/login', (req, res) => {
  const { identifier, password } = req.body as { identifier?: string; password?: string };
  if (!identifier || !password) {
    res.status(400).json({ error: 'Roll number / email and password are required' });
    return;
  }

  const clean = identifier.trim();
  const user = db
    .prepare(
      `SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR UPPER(roll_no) = UPPER(?) LIMIT 1`
    )
    .get(clean, clean) as any;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = signToken({ userId: user.id, role: user.role, outletId: user.outlet_id });
  res.json({ token, user: formatUser(user) });
});

// POST /api/auth/demo — logs in instantly as seeded student Arun K (21CS042)
authRouter.post('/demo', (req, res) => {
  const { role, outletCode } = (req.body || {}) as { role?: string; outletCode?: string };
  let user: any;

  if (role === 'admin') {
    user = db.prepare(`SELECT * FROM users WHERE role = 'admin' LIMIT 1`).get();
  } else if (role === 'staff') {
    if (outletCode) {
      user = db
        .prepare(
          `SELECT u.* FROM users u JOIN outlets o ON u.outlet_id = o.id WHERE u.role = 'staff' AND UPPER(o.code) = UPPER(?) LIMIT 1`
        )
        .get(outletCode);
    }
    if (!user) {
      user = db.prepare(`SELECT * FROM users WHERE role = 'staff' LIMIT 1`).get();
    }
  } else {
    user = db.prepare(`SELECT * FROM users WHERE id = 'user-arun' LIMIT 1`).get();
  }

  if (!user) {
    res.status(404).json({ error: 'Demo user not found' });
    return;
  }

  const token = signToken({ userId: user.id, role: user.role, outletId: user.outlet_id });
  res.json({ token, user: formatUser(user) });
});

// GET /api/auth/me
authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user!.userId) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  res.json({ user: formatUser(user) });
});

// PATCH /api/auth/profile
authRouter.patch('/profile', requireAuth, (req: AuthedRequest, res) => {
  const { name, phone, department, year, prefs } = req.body as {
    name?: string;
    phone?: string;
    department?: string;
    year?: string;
    prefs?: Record<string, unknown>;
  };

  const existing = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user!.userId) as any;
  if (!existing) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const currentPrefs = JSON.parse(existing.prefs_json || '{}');
  const nextPrefs = prefs ? { ...currentPrefs, ...prefs } : currentPrefs;

  db.prepare(
    `UPDATE users SET name = ?, phone = ?, department = ?, year = ?, prefs_json = ? WHERE id = ?`
  ).run(
    name ?? existing.name,
    phone ?? existing.phone,
    department ?? existing.department,
    year ?? existing.year,
    JSON.stringify(nextPrefs),
    existing.id
  );

  const updated = db.prepare(`SELECT * FROM users WHERE id = ?`).get(existing.id) as any;
  res.json({ user: formatUser(updated) });
});
