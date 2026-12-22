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

export const PORT = Number(process.env.PORT || 4000);
export const JWT_SECRET = process.env.JWT_SECRET || 'smartbite-campus-dev-secret';
export const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000';
export const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
export const DB_PATH = process.env.DB_PATH
  ? resolve(ROOT_DIR, process.env.DB_PATH)
  : process.env.VERCEL
  ? '/tmp/smartbite.db'
  : resolve(ROOT_DIR, 'backend/data/smartbite.db');
