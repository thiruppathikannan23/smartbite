import Database from 'better-sqlite3';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_PATH, ROOT_DIR } from '../config.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function ensureSchema(): void {
  const localPath = resolve(__dirname, 'schema.sql');
  const srcPath = resolve(ROOT_DIR, 'backend/src/db/schema.sql');
  const schemaPath = existsSync(localPath) ? localPath : srcPath;
  const schema = readFileSync(schemaPath, 'utf8');
  db.exec(schema);

  // Safe incremental column migrations for existing smartbite.db files
  const cols = db.prepare(`PRAGMA table_info(orders)`).all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('timing_window_id')) {
    db.exec(`ALTER TABLE orders ADD COLUMN timing_window_id TEXT NOT NULL DEFAULT 'pickup_now'`);
  }
  if (!colNames.has('timing_label')) {
    db.exec(`ALTER TABLE orders ADD COLUMN timing_label TEXT NOT NULL DEFAULT 'Express Pickup'`);
  }
}

ensureSchema();
