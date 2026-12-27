import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import { DEMO_PASSWORD } from '../config.js';
import { db } from './client.js';

// Reads the new password from standard input, so it never appears in the command history
const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
if (password.length < 10 || Buffer.byteLength(password) > 72 || password === DEMO_PASSWORD) {
  console.error('[admin] Not changed: use 10 to 72 characters.');
  process.exitCode = 1;
} else {
  const { changes } = await db
    .prepare(`UPDATE users SET password_hash = ? WHERE id = 'admin-1'`)
    .run(bcrypt.hashSync(password, 12));
  console.log(changes ? '[admin] Password changed for admin@smartbite.campus' : '[admin] Admin account not found');
}
await db.close();
