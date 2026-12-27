-- SmartBite schema for Postgres (Supabase). Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK(role IN ('student', 'staff', 'admin')),
  name TEXT NOT NULL,
  roll_no TEXT UNIQUE,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  department TEXT,
  year TEXT,
  phone TEXT,
  outlet_id TEXT,
  member_type TEXT,
  prefs_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outlets (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  open_time TEXT NOT NULL,
  close_time TEXT NOT NULL,
  active_staff INTEGER NOT NULL DEFAULT 3,
  rush_mode INTEGER NOT NULL DEFAULT 0,
  slot_capacity INTEGER NOT NULL DEFAULT 14,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  outlet_id TEXT NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL,
  is_veg INTEGER NOT NULL DEFAULT 1,
  spice_level TEXT NOT NULL DEFAULT 'mild' CHECK(spice_level IN ('none', 'mild', 'medium', 'hot')),
  prep_weight DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  available INTEGER NOT NULL DEFAULT 1,
  options_json TEXT NOT NULL DEFAULT '{}',
  packshot_key TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  outlet_id TEXT NOT NULL REFERENCES outlets(id),
  token TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('received', 'preparing', 'ready', 'collected', 'cancelled')),
  payment_method TEXT NOT NULL DEFAULT 'UPI',
  total_amount INTEGER NOT NULL,
  pickup_at TEXT NOT NULL,
  is_scheduled INTEGER NOT NULL DEFAULT 0,
  timing_window_id TEXT NOT NULL DEFAULT 'pickup_now',
  timing_label TEXT NOT NULL DEFAULT 'Express Pickup',
  placed_at TEXT NOT NULL,
  preparing_at TEXT,
  ready_at TEXT,
  collected_at TEXT,
  predicted_wait_min DOUBLE PRECISION NOT NULL DEFAULT 8,
  actual_wait_min DOUBLE PRECISION,
  queue_length_at_order INTEGER NOT NULL DEFAULT 0,
  prep_weight_ahead DOUBLE PRECISION NOT NULL DEFAULT 0,
  order_prep_weight DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  active_staff_at_order INTEGER NOT NULL DEFAULT 3,
  rush_mode_at_order INTEGER NOT NULL DEFAULT 0,
  rating INTEGER,
  notes TEXT,
  is_synthetic INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_orders_outlet_placed ON orders(outlet_id, placed_at);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, placed_at);
-- Outlet sign-ups start as pending until an admin approves them
ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
  CHECK (status IN ('active', 'pending', 'rejected'));
-- Lets open pages ask "what changed since I last looked?"
ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS idx_orders_updated ON orders(updated_at);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, outlet_id);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id TEXT NOT NULL REFERENCES menu_items(id),
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price INTEGER NOT NULL,
  customisation_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_menu ON order_items(menu_item_id);

CREATE TABLE IF NOT EXISTS slot_capacity (
  id TEXT PRIMARY KEY,
  outlet_id TEXT NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
  slot_time TEXT NOT NULL,
  capacity INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_metrics (
  id TEXT PRIMARY KEY,
  model_name TEXT NOT NULL,
  metrics_json TEXT NOT NULL,
  feature_importances_json TEXT NOT NULL,
  sample_count INTEGER NOT NULL,
  trained_at TEXT NOT NULL
);

-- Supabase exposes this schema through its public Data API. Row level security with no
-- policies blocks that route. The backend connects as the table owner, so it is unaffected.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE slot_capacity ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_metrics ENABLE ROW LEVEL SECURITY;
