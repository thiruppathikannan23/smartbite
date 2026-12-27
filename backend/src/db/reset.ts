import { DATABASE_URL } from '../config.js';
import { db } from './client.js';
import { runSeed } from './seed.js';

// Reset deletes every account and order, so never do it to a hosted database by accident
if (DATABASE_URL && !process.argv.includes('--delete-hosted-data')) {
  console.error(
    '[reset] Stopped: DATABASE_URL is set, so this would delete all accounts and orders in the hosted database.\n' +
      '[reset] If you are sure, run: npm --prefix backend run reset -- --delete-hosted-data'
  );
  process.exitCode = 1;
} else {
  await runSeed(true);
  await db.close();
}
