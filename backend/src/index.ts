import { DATABASE_URL, PORT } from './config.js';
import { createApp } from './app.js';
import { runSeed } from './db/seed.js';

await runSeed(false);
createApp().listen(PORT, () => {
  console.log(`[backend] SmartBite API listening on http://localhost:${PORT}`);
  console.log(`[backend] Database: ${DATABASE_URL ? 'Supabase / hosted Postgres' : 'local embedded Postgres'}`);
});
