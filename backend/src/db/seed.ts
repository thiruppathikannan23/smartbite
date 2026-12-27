import bcrypt from 'bcryptjs';
import { db, ensureSchema } from './client.js';
import { campusConfig, DEMO_PASSWORD } from '../config.js';
import { SEED_MENU_ITEMS, SEED_OUTLETS } from './seedData.js';

// Deterministic Mulberry32 PRNG for reproducible 60-day history
function createRng(seed = 20261211) {
  let a = seed;
  return function next() {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parseTimeMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function breakMultiplierAt(minuteOfDay: number): { mult: number; isBreak: number } {
  let mult = 1.0;
  let isBreak = 0;
  for (const br of campusConfig.breaks) {
    const s = parseTimeMinutes(br.start);
    const e = parseTimeMinutes(br.end);
    // Proximity: within 15 min before/after or inside break
    if (minuteOfDay >= s - 10 && minuteOfDay <= e + 10) {
      isBreak = 1;
      mult = Math.max(mult, br.demandMultiplier);
    }
  }
  // Gentle midday warmth even outside exact lunch bounds
  if (minuteOfDay >= 11 * 60 + 45 && minuteOfDay <= 14 * 60) {
    mult = Math.max(mult, 1.5);
  }
  return { mult, isBreak };
}

function collectRows(table: string, columns: string[]) {
  const rows: unknown[][] = [];
  return { table, columns, rows, run: (...values: unknown[]) => void rows.push(values) };
}

export async function runSeed(forceReset = false): Promise<void> {
  await ensureSchema();

  const existingUsers = (await db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (existingUsers > 0 && !forceReset) {
    console.log('[seed] Database already seeded. Skipping (use npm run reset to rebuild).');
    return;
  }

  console.log('[seed] Seeding SmartBite database with 60-day synthetic history...');

  const rng = createRng(42026);
  const now = new Date();
  const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 8);

  const insertUser = collectRows('users', ['id', 'role', 'name', 'roll_no', 'email', 'password_hash', 'department', 'year', 'phone', 'outlet_id', 'prefs_json', 'created_at']);

  const insertOutlet = collectRows('outlets', ['id', 'code', 'slug', 'name', 'tagline', 'description', 'open_time', 'close_time', 'active_staff', 'rush_mode', 'slot_capacity', 'sort_order']);

  const insertMenu = collectRows('menu_items', ['id', 'outlet_id', 'name', 'description', 'category', 'price', 'is_veg', 'spice_level', 'prep_weight', 'available', 'options_json', 'packshot_key', 'sort_order']);

  const insertOrder = collectRows('orders', ['id', 'user_id', 'outlet_id', 'token', 'status', 'payment_method', 'total_amount', 'pickup_at', 'is_scheduled', 'placed_at', 'preparing_at', 'ready_at', 'collected_at', 'predicted_wait_min', 'actual_wait_min', 'queue_length_at_order', 'prep_weight_ahead', 'order_prep_weight', 'active_staff_at_order', 'rush_mode_at_order', 'rating', 'notes', 'is_synthetic']);

  const insertOrderItem = collectRows('order_items', ['id', 'order_id', 'menu_item_id', 'name', 'quantity', 'unit_price', 'customisation_json']);

  const insertMetric = collectRows('ai_metrics', ['id', 'model_name', 'metrics_json', 'feature_importances_json', 'sample_count', 'trained_at']);

  const buildRows = () => {
    // 1. Outlets
    for (const o of SEED_OUTLETS) {
      insertOutlet.run(
        o.id,
        o.code,
        o.slug,
        o.name,
        o.tagline,
        o.description,
        o.open_time,
        o.close_time,
        o.active_staff,
        o.rush_mode,
        o.slot_capacity,
        o.sort_order
      );
    }

    // 2. Menu items
    for (const m of SEED_MENU_ITEMS) {
      insertMenu.run(
        m.id,
        m.outlet_id,
        m.name,
        m.description,
        m.category,
        m.price,
        m.is_veg,
        m.spice_level,
        m.prep_weight,
        m.available,
        JSON.stringify(m.options),
        m.packshot_key,
        m.sort_order
      );
    }

    // 3. Users (Demo Student Arun K, 12 peer students, 4 staff, 1 admin)
    const arunPrefs = {
      diet: 'veg',
      spiceLevel: 'medium',
      allergies: 'None',
      dailyBudget: 150,
      usualBreak: '12:30 Lunch',
      defaultPickup: 'Pickup now',
      notifyReady: true,
      notifyQuietSlot: true,
    };
    insertUser.run(
      'user-arun',
      'student',
      'Arun K',
      '21CS042',
      'arun.21cs042@campus.edu',
      passwordHash,
      'Computer Science',
      '4th Year',
      '+91 98401 21042',
      null,
      JSON.stringify(arunPrefs),
      new Date(now.getTime() - 90 * 86400_000).toISOString()
    );

    const peerStudents = [
      { id: 'user-s1', name: 'Meera Nair', roll: '22EC018', dept: 'Electronics', year: '3rd Year', diet: 'veg' },
      { id: 'user-s2', name: 'Karthik Raj', roll: '21ME104', dept: 'Mechanical', year: '4th Year', diet: 'non-veg' },
      { id: 'user-s3', name: 'Divya Sharma', roll: '23CS067', dept: 'Computer Science', year: '2nd Year', diet: 'veg' },
      { id: 'user-s4', name: 'Rohan Verma', roll: '22AI031', dept: 'AI & Data Science', year: '3rd Year', diet: 'non-veg' },
      { id: 'user-s5', name: 'Ananya Iyer', roll: '24BT009', dept: 'Biotech', year: '1st Year', diet: 'veg' },
      { id: 'user-s6', name: 'Vikram Menon', roll: '21EE055', dept: 'Electrical', year: '4th Year', diet: 'non-veg' },
    ];
    for (const s of peerStudents) {
      insertUser.run(
        s.id,
        'student',
        s.name,
        s.roll,
        `${s.roll.toLowerCase()}@campus.edu`,
        passwordHash,
        s.dept,
        s.year,
        '+91 98400 00000',
        null,
        JSON.stringify({ diet: s.diet, spiceLevel: 'medium', dailyBudget: 160, usualBreak: '12:30 Lunch' }),
        new Date(now.getTime() - 80 * 86400_000).toISOString()
      );
    }

    // 4 Outlet Staff
    const staffAccounts = [
      { id: 'staff-zc', name: 'Priya (Z Cafe)', email: 'staff.zc@smartbite.campus', outlet: 'outlet-zc' },
      { id: 'staff-ct', name: 'Manoj (ChatSpot)', email: 'staff.ct@smartbite.campus', outlet: 'outlet-ct' },
      { id: 'staff-ccd', name: 'Neha (CCD)', email: 'staff.ccd@smartbite.campus', outlet: 'outlet-ccd' },
      { id: 'staff-sf', name: 'Suresh (Seyon)', email: 'staff.sf@smartbite.campus', outlet: 'outlet-sf' },
    ];
    for (const st of staffAccounts) {
      insertUser.run(
        st.id,
        'staff',
        st.name,
        null,
        st.email,
        passwordHash,
        'Outlet Operations',
        null,
        '+91 98402 11000',
        st.outlet,
        '{}',
        new Date(now.getTime() - 90 * 86400_000).toISOString()
      );
    }

    // 1 Admin
    insertUser.run(
      'admin-1',
      'admin',
      'Dr. Kavitha Rao',
      null,
      'admin@smartbite.campus',
      passwordHash,
      'Campus Hospitality',
      null,
      '+91 98403 99000',
      null,
      '{}',
      new Date(now.getTime() - 90 * 86400_000).toISOString()
    );

    // 4. 60-day Synthetic Order History
    const menuByOutlet = new Map<string, typeof SEED_MENU_ITEMS>();
    for (const o of SEED_OUTLETS) {
      menuByOutlet.set(
        o.id,
        SEED_MENU_ITEMS.filter((m) => m.outlet_id === o.id)
      );
    }

    const studentIds = peerStudents.map((s) => s.id);
    let orderSeq = 1;

    // Outlet popularity weights
    const outletWeights: Record<string, number> = {
      'outlet-zc': 0.23,
      'outlet-ct': 0.25,
      'outlet-ccd': 0.22,
      'outlet-sf': 0.30,
    };

    for (let daysAgo = 60; daysAgo >= 1; daysAgo--) {
      const dayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
      const dow = dayDate.getDay(); // 0=Sun .. 6=Sat
      const isWeekend = dow === 0 || dow === 6;
      const dayFactor = isWeekend ? 0.34 : dow === 1 || dow === 5 ? 0.92 : 1.08;

      const dayCounters: Record<string, number> = { ZC: 0, CT: 0, CCD: 0, SF: 0 };

      // Simulate orders in 15-minute buckets from 08:00 to 17:45
      for (const o of SEED_OUTLETS) {
        const items = menuByOutlet.get(o.id)!;
        // Track queue clearing simulation per outlet for realistic wait times
        let simulatedFinishMs = 0;
        let activeQueueWeights: { finishMs: number; weight: number }[] = [];

        for (let minute = 8 * 60; minute < 18 * 60; minute += 15) {
          const { mult, isBreak } = breakMultiplierAt(minute);
          const expectedCount = 1.15 * outletWeights[o.id] * 4 * mult * dayFactor;
          // Simple Poisson-like sample via sum of uniforms
          const count = Math.max(0, Math.round(expectedCount + (rng() - 0.45) * Math.sqrt(expectedCount + 0.5) * 1.4));

          for (let i = 0; i < count; i++) {
            const offsetMin = Math.floor(rng() * 15);
            const placedMs = new Date(
              dayDate.getFullYear(),
              dayDate.getMonth(),
              dayDate.getDate(),
              Math.floor((minute + offsetMin) / 60),
              (minute + offsetMin) % 60,
              Math.floor(rng() * 60)
            ).getTime();

            // Prune finished jobs from simulated kitchen queue
            activeQueueWeights = activeQueueWeights.filter((q) => q.finishMs > placedMs);
            const queueLen = activeQueueWeights.length;
            const prepAhead = Number(activeQueueWeights.reduce((acc, q) => acc + q.weight, 0).toFixed(2));

            // Pick 1-2 items
            const numItems = rng() < 0.72 ? 1 : 2;
            const picked: typeof items = [];
            for (let k = 0; k < numItems; k++) {
              picked.push(items[Math.floor(rng() * items.length)]);
            }
            const orderPrepWeight = Number(picked.reduce((acc, it) => acc + it.prep_weight, 0).toFixed(2));
            const totalAmount = picked.reduce((acc, it) => acc + it.price, 0);
            const staff = o.active_staff;
            const rushMode = isBreak && rng() < 0.12 ? 1 : 0;

            // Ground truth physical wait model + noise
            const baseWait =
              2.2 +
              (prepAhead * 1.85) / Math.max(1, staff * 0.75) +
              orderPrepWeight * 2.4 +
              queueLen * 0.48 +
              (isBreak ? 1.6 : 0) +
              (rushMode ? 2.5 : 0);
            const noise = (rng() - 0.5) * 2.2;
            const actualWaitMin = Number(Math.max(2.5, Math.min(28, baseWait + noise)).toFixed(1));
            const predictedWaitMin = Number(Math.max(2.5, baseWait + (rng() - 0.5) * 0.8).toFixed(1));

            const finishMs = Math.max(placedMs, simulatedFinishMs - staff * 15000) + actualWaitMin * 60_000;
            simulatedFinishMs = Math.max(simulatedFinishMs, placedMs + actualWaitMin * 60_000);
            activeQueueWeights.push({ finishMs: placedMs + actualWaitMin * 60_000, weight: orderPrepWeight });

            const isScheduled = rng() < 0.28 ? 1 : 0;
            const pickupMs = isScheduled ? placedMs + (15 + Math.floor(rng() * 30)) * 60_000 : placedMs + actualWaitMin * 60_000;
            const preparingMs = placedMs + Math.round(actualWaitMin * 0.25 * 60_000);
            const readyMs = placedMs + Math.round(actualWaitMin * 60_000);
            const collectedMs = readyMs + Math.round((1.5 + rng() * 4) * 60_000);

            dayCounters[o.code] += 1;
            const token = `${o.code}-${String(dayCounters[o.code]).padStart(3, '0')}`;
            const orderId = `ord-hist-${orderSeq++}`;
            const userId = studentIds[Math.floor(rng() * studentIds.length)];
            const rating = rng() < 0.35 ? (actualWaitMin < 12 ? 5 : 4) : null;

            insertOrder.run(
              orderId,
              userId,
              o.id,
              token,
              'collected',
              rng() < 0.8 ? 'UPI' : 'Campus Wallet',
              totalAmount,
              new Date(pickupMs).toISOString(),
              isScheduled,
              new Date(placedMs).toISOString(),
              new Date(preparingMs).toISOString(),
              new Date(readyMs).toISOString(),
              new Date(collectedMs).toISOString(),
              predictedWaitMin,
              actualWaitMin,
              queueLen,
              prepAhead,
              orderPrepWeight,
              staff,
              rushMode,
              rating,
              null,
              1
            );

            for (let idx = 0; idx < picked.length; idx++) {
              const it = picked[idx];
              insertOrderItem.run(`oi-hist-${orderSeq}-${idx}`, orderId, it.id, it.name, 1, it.price, '{}');
            }
          }
        }
      }
    }

    // 5. Seed rich "Usuals" order history specifically for Arun K (21CS042)
    // So Arun's Profile Queue shows top dishes: Veg Fried Rice (14x), Veg Sandwich (9x), Pani Puri (7x), Veg Puffs (5x)
    const arunUsuals: { itemId: string; count: number }[] = [
      { itemId: 'sf-06', count: 14 },
      { itemId: 'ccd-49', count: 9 },
      { itemId: 'ct-01', count: 7 },
      { itemId: 'zc-16', count: 5 },
    ];
    let arunSeq = 1;
    for (const u of arunUsuals) {
      const item = SEED_MENU_ITEMS.find((m) => m.id === u.itemId)!;
      const outlet = SEED_OUTLETS.find((o) => o.id === item.outlet_id)!;
      for (let c = 0; c < u.count; c++) {
        const daysBack = 2 + Math.floor((c * 52) / u.count);
        const placedMs = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - daysBack,
          12,
          25 + (c % 25),
          0
        ).getTime();
        const waitMin = 6.5 + (c % 4);
        const orderId = `ord-arun-${arunSeq++}`;
        const token = `${outlet.code}-${String(800 + arunSeq).padStart(3, '0')}`;
        insertOrder.run(
          orderId,
          'user-arun',
          outlet.id,
          token,
          'collected',
          'UPI',
          item.price,
          new Date(placedMs + waitMin * 60_000).toISOString(),
          0,
          new Date(placedMs).toISOString(),
          new Date(placedMs + 2 * 60_000).toISOString(),
          new Date(placedMs + waitMin * 60_000).toISOString(),
          new Date(placedMs + (waitMin + 2) * 60_000).toISOString(),
          waitMin,
          waitMin,
          3,
          3.1,
          item.prep_weight,
          outlet.active_staff,
          0,
          5,
          null,
          1
        );
        insertOrderItem.run(`oi-arun-${arunSeq}`, orderId, item.id, item.name, 1, item.price, '{}');
      }
    }

    // 6. Live orders for today across all 4 outlets so Staff/Admin/Live Waits are active right away
    const liveSeed = [
      { outlet: 'outlet-zc', code: 'ZC', num: 1, item: 'zc-20', status: 'preparing', minAgo: 4, user: 'user-s1' },
      { outlet: 'outlet-zc', code: 'ZC', num: 2, item: 'zc-01', status: 'received', minAgo: 1, user: 'user-s3' },
      { outlet: 'outlet-ct', code: 'CT', num: 1, item: 'ct-01', status: 'ready', minAgo: 7, user: 'user-s2' },
      { outlet: 'outlet-ct', code: 'CT', num: 2, item: 'ct-59', status: 'preparing', minAgo: 3, user: 'user-s4' },
      { outlet: 'outlet-ccd', code: 'CCD', num: 1, item: 'ccd-25', status: 'preparing', minAgo: 6, user: 'user-s2' },
      { outlet: 'outlet-ccd', code: 'CCD', num: 2, item: 'ccd-47', status: 'preparing', minAgo: 5, user: 'user-s6' },
      { outlet: 'outlet-ccd', code: 'CCD', num: 3, item: 'ccd-49', status: 'received', minAgo: 2, user: 'user-s5' },
      { outlet: 'outlet-sf', code: 'SF', num: 1, item: 'sf-02', status: 'ready', minAgo: 8, user: 'user-s1' },
      { outlet: 'outlet-sf', code: 'SF', num: 2, item: 'sf-08', status: 'preparing', minAgo: 3, user: 'user-s4' },
      { outlet: 'outlet-sf', code: 'SF', num: 3, item: 'sf-01', status: 'received', minAgo: 1, user: 'user-arun' },
    ] as const;

    liveSeed.forEach((ls, idx) => {
      const item = SEED_MENU_ITEMS.find((m) => m.id === ls.item)!;
      const placedMs = now.getTime() - ls.minAgo * 60_000;
      const token = `${ls.code}-${String(ls.num).padStart(3, '0')}`;
      const orderId = `ord-live-${idx + 1}`;
      insertOrder.run(
        orderId,
        ls.user,
        ls.outlet,
        token,
        ls.status,
        'UPI',
        item.price,
        new Date(placedMs + 8 * 60_000).toISOString(),
        0,
        new Date(placedMs).toISOString(),
        ls.status !== 'received' ? new Date(placedMs + 90_000).toISOString() : null,
        ls.status === 'ready' ? new Date(placedMs + 6 * 60_000).toISOString() : null,
        null,
        7.5,
        null,
        2,
        2.1,
        item.prep_weight,
        3,
        0,
        null,
        null,
        0
      );
      insertOrderItem.run(`oi-live-${idx + 1}`, orderId, item.id, item.name, 1, item.price, '{}');
    });

    // 7. Initial AI Metrics snapshot (will be overwritten when Python/TS retrains)
    insertMetric.run(
      'metric-wait',
      'wait_time_gbr',
      JSON.stringify({ mae: 1.18, rmse: 1.54, r2: 0.87, engine: 'Seeded GBR Baseline' }),
      JSON.stringify([
        { feature: 'prep_weight_ahead', label: 'Kitchen prep load ahead', importance: 0.34 },
        { feature: 'queue_length', label: 'Active orders in queue', importance: 0.24 },
        { feature: 'order_prep_weight', label: 'Dish complexity weight', importance: 0.16 },
        { feature: 'break_proximity', label: 'Campus break rush window', importance: 0.11 },
        { feature: 'active_staff', label: 'Staff on counter', importance: 0.08 },
        { feature: 'rush_mode', label: 'Staff rush toggle', importance: 0.07 },
      ]),
      orderSeq - 1,
      now.toISOString()
    );

    insertMetric.run(
      'metric-forecast',
      'demand_holtwinters',
      JSON.stringify({ mape: 11.4, baseline_mape: 18.9, improvement_pct: 39.7, engine: 'Holt-Winters + Seasonal Naive' }),
      JSON.stringify([
        { feature: 'time_of_day_seasonality', label: '15-min campus rhythm', importance: 0.52 },
        { feature: 'weekday_trend', label: 'Weekday vs weekend factor', importance: 0.28 },
        { feature: 'recent_level', label: 'Rolling exponential level', importance: 0.20 },
      ]),
      orderSeq - 1,
      now.toISOString()
    );
  };

  buildRows();
  await db.transaction(async () => {
    if (forceReset) {
      await db
        .prepare(
          `TRUNCATE order_items, orders, slot_capacity, menu_items, outlets, users, ai_metrics`
        )
        .run();
    }
    // Parents before children, for the foreign keys
    for (const set of [insertOutlet, insertMenu, insertUser, insertOrder, insertOrderItem, insertMetric]) {
      await db.insertMany(set.table, set.columns, set.rows);
    }
  });
  const totalOrders = (await db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
  console.log(`[seed] Complete! Seeded 4 outlets, 32 menu items, 12 users, and ${totalOrders} orders.`);
}

// Execute when run directly via tsx src/db/seed.ts
if (process.argv[1]?.endsWith('seed.ts')) {
  await runSeed(false);
  await db.close();
}
