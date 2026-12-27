import { AsyncLocalStorage } from 'node:async_hooks';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { DATABASE_CA_CERT, DATABASE_URL, LOCAL_DB_DIR, ROOT_DIR } from '../config.js';

/**
 * Postgres access. With DATABASE_URL (Supabase) set, every query goes there.
 * Without it, local development and tests use PGlite, an embedded Postgres.
 */

interface QueryResult {
  rows: any[];
  rowCount: number;
}
interface Queryable {
  query(text: string, params?: unknown[]): Promise<QueryResult>;
}
interface Driver extends Queryable {
  exec(script: string): Promise<void>;
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

// COUNT/SUM/AVG come back as bigint or numeric. All of ours fit in a JS number.
const NUMERIC_TYPES = [20, 1700];

function createPgDriver(connectionString: string): Driver {
  for (const oid of NUMERIC_TYPES) pg.types.setTypeParser(oid, Number);

  // SSL is set below, so drop URL options that would override it
  const url = new URL(connectionString);
  url.searchParams.delete('sslmode');
  url.searchParams.delete('supa');
  const isLocal = ['localhost', '127.0.0.1'].includes(url.hostname);

  const pool = new pg.Pool({
    connectionString: url.toString(),
    ssl: isLocal
      ? false
      : DATABASE_CA_CERT
      ? { ca: DATABASE_CA_CERT, rejectUnauthorized: true }
      : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on('error', (err) => console.error('[db] Idle connection error:', err.message));

  const wrap = (target: pg.Pool | pg.PoolClient): Queryable => ({
    async query(text, params = []) {
      const res = await target.query(text, params);
      return { rows: res.rows, rowCount: res.rowCount ?? 0 };
    },
  });

  return {
    ...wrap(pool),
    async exec(script) {
      await pool.query(script);
    },
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(wrap(client));
        await client.query('COMMIT');
        client.release();
        return result;
      } catch (err) {
        await client.query('ROLLBACK').then(
          () => client.release(),
          () => client.release(true)
        );
        throw err;
      }
    },
    async close() {
      await pool.end();
    },
  };
}

async function createLocalDriver(): Promise<Driver> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (!LOCAL_DB_DIR.startsWith('memory://')) mkdirSync(dirname(LOCAL_DB_DIR), { recursive: true });
  const lite = await PGlite.create(LOCAL_DB_DIR, {
    parsers: Object.fromEntries(NUMERIC_TYPES.map((oid) => [oid, Number])),
  });
  const wrap = (target: Pick<typeof lite, 'query'>): Queryable => ({
    async query(text, params = []) {
      const res = await target.query<any>(text, params as any[]);
      return { rows: res.rows, rowCount: res.affectedRows ?? 0 };
    },
  });
  return {
    ...wrap(lite),
    async exec(script) {
      await lite.exec(script);
    },
    transaction: (fn) => lite.transaction((tx) => fn(wrap(tx as any))) as Promise<any>,
    close: () => lite.close(),
  };
}

let driverPromise: Promise<Driver> | null = null;

function getDriver(): Promise<Driver> {
  if (!driverPromise) {
    if (DATABASE_URL) {
      driverPromise = Promise.resolve().then(() => createPgDriver(DATABASE_URL));
    } else if (process.env.VERCEL) {
      return Promise.reject(new Error('DATABASE_URL is not set. Add the Supabase connection string.'));
    } else {
      driverPromise = createLocalDriver();
    }
  }
  return driverPromise;
}

// Lets helpers called inside db.transaction() join it without passing a client around
const activeTransaction = new AsyncLocalStorage<Queryable>();

async function run(text: string, params: unknown[]): Promise<QueryResult> {
  const target = activeTransaction.getStore() ?? (await getDriver());
  return target.query(text, params);
}

export const db = {
  /** Queries use ? placeholders, which become $1, $2… Do not put a literal ? in the SQL. */
  prepare(sql: string) {
    let n = 0;
    const text = sql.replace(/\?/g, () => `$${++n}`);
    return {
      get: async (...params: unknown[]): Promise<any> => (await run(text, params)).rows[0],
      all: async (...params: unknown[]): Promise<any[]> => (await run(text, params)).rows,
      run: async (...params: unknown[]): Promise<{ changes: number }> => ({
        changes: (await run(text, params)).rowCount,
      }),
    };
  },

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    if (activeTransaction.getStore()) return fn();
    const driver = await getDriver();
    return driver.transaction((tx) => activeTransaction.run(tx, fn));
  },

  /** Inserts many rows in few round trips. Table and column names must be constants. */
  async insertMany(table: string, columns: string[], rows: unknown[][]): Promise<void> {
    const cols = columns.join(', ');
    for (let i = 0; i < rows.length; i += 1000) {
      const chunk = rows
        .slice(i, i + 1000)
        .map((row) => Object.fromEntries(columns.map((c, k) => [c, row[k]])));
      await run(
        `INSERT INTO ${table} (${cols}) SELECT ${cols} FROM json_populate_recordset(NULL::${table}, $1::json)`,
        [JSON.stringify(chunk)]
      );
    }
  },

  async exec(script: string): Promise<void> {
    await (await getDriver()).exec(script);
  },

  async close(): Promise<void> {
    if (driverPromise) await (await driverPromise).close();
    driverPromise = null;
  },
};

export async function ensureSchema(): Promise<void> {
  const localPath = resolve(dirname(fileURLToPath(import.meta.url)), 'schema.sql');
  const srcPath = resolve(ROOT_DIR, 'backend/src/db/schema.sql');
  await db.exec(readFileSync(existsSync(localPath) ? localPath : srcPath, 'utf8'));
}
