import dotenv from 'dotenv';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = resolve(__dirname, '../..');

dotenv.config({ path: resolve(ROOT_DIR, '.env') });

export interface CampusTimingWindow {
  id: string;
  label: string;
  shortLabel: string;
  start: string;
  end: string;
  isBreak: boolean;
  demandMultiplier: number;
  windowText: string;
}

export interface BreakWindow {
  id: string;
  label: string;
  start: string;
  end: string;
  demandMultiplier: number;
}

export interface CampusConfig {
  campusName: string;
  currency: string;
  currencySymbol: string;
  timezone: string;
  slotStepMinutes: number;
  openTime: string;
  closeTime: string;
  timings: CampusTimingWindow[];
  breaks: BreakWindow[];
}

export const campusConfig: CampusConfig = JSON.parse(
  readFileSync(resolve(ROOT_DIR, 'config/campus.json'), 'utf8')
);

// Breaks, slots and daily totals use campus time, wherever the server runs
process.env.TZ = campusConfig.timezone;

export const PORT = Number(process.env.PORT || 4000);

/** True on the public site. Turns on the rules that keep the demo accounts out of real use. */
export const IS_HOSTED = Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production';

// These are in the public repository, so they must never protect the public site
const PUBLIC_SECRETS = ['smartbite-campus-dev-secret', 'smartbite-campus-dev-secret-change-in-prod'];
export const DEMO_PASSWORD = 'demo1234';

export const JWT_SECRET = process.env.JWT_SECRET || PUBLIC_SECRETS[0];
if (IS_HOSTED && (JWT_SECRET.length < 32 || PUBLIC_SECRETS.includes(JWT_SECRET))) {
  throw new Error('Set JWT_SECRET to a private random value of at least 32 characters.');
}
export const AI_SERVICE_URL = process.env.AI_SERVICE_URL || '';
export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
// Supabase connection string. POSTGRES_URL is the name the Vercel integration uses.
export const DATABASE_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
// Optional: Supabase's CA certificate (PEM), to verify the server as well as encrypt
export const DATABASE_CA_CERT = (process.env.DATABASE_CA_CERT || '').replace(/\\n/g, '\n');
// Embedded Postgres used only when DATABASE_URL is not set
export const LOCAL_DB_DIR = process.env.LOCAL_DB_DIR || resolve(ROOT_DIR, 'backend/data/postgres');
