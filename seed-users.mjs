/**
 * seed-users.mjs — Clockk It!
 * Provisions/updates roommate accounts + admin in Firebase Authentication
 * (with custom role claims) and syncs their profile records in Firestore.
 *
 * Security: NO PINs or PIN hashes are stored in this file or in Firestore.
 * Firebase Auth hashes and stores all passwords securely on Google's servers.
 *
 * Usage:
 *   node seed-users.mjs
 *   node seed-users.mjs --add <nickname> "<Display Name>" [user|admin]
 *   (You will be prompted for PINs; leave blank to keep an existing user's PIN.)
 *
 * Optional env overrides (never commit real PINs):
 *   SEED_PIN_DIVINE, SEED_PIN_ENDIONG, ..., SEED_PIN_ADMIN
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { readFileSync, existsSync } from 'fs';
import { createInterface } from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const keyPath = join(__dirname, 'roomatesweb-firebase-adminsdk-fbsvc-27de64b885.json');

if (!existsSync(keyPath)) {
  console.error('\n❌  Firebase Admin key not found at:', keyPath);
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
initializeApp({ credential: cert(serviceAccount) });
const auth = getAuth();
const db = getFirestore();

// Must match src/firebase/auth.js exactly.
// Maps a 4–8 digit PIN to a >= 15 char Firebase Auth password.
const AUTH_EMAIL_DOMAIN = 'room3.clockkit.app';
function nicknameToEmail(nickname) {
  return `${nickname.toLowerCase().trim()}@${AUTH_EMAIL_DOMAIN}`;
}
function pinToAuthPassword(pin) {
  return `clockkit_${pin}_nddc`;
}

// ─── USER ACCOUNTS (no PINs stored here) ────────────────────────────────────
const users = [
  { roommateId: 'divine',  nickname: 'divine',  displayNickname: 'Divine',  role: 'user' },
  { roommateId: 'endiong', nickname: 'endiong', displayNickname: 'Endiong', role: 'user' },
  { roommateId: 'nova',    nickname: 'nova',    displayNickname: 'Nova',    role: 'user' },
  { roommateId: 'esther',  nickname: 'esther',  displayNickname: 'Esther',  role: 'user' },
  { roommateId: 'admin',   nickname: 'admin',   displayNickname: 'Admin',   role: 'admin' },
];

async function resolvePin(rl, user, exists) {
  const envKey = `SEED_PIN_${user.nickname.toUpperCase()}`;
  const envPin = process.env[envKey]?.trim();
  if (envPin) return envPin;

  const hint = exists ? 'leave blank to keep current PIN' : 'required, 4–8 digits';
  const answer = (await rl.question(`  PIN for ${user.displayNickname} (${hint}): `)).trim();
  return answer || null;
}

async function upsertAuthUser(rl, user) {
  const email = nicknameToEmail(user.nickname);
  let exists = true;
  try {
    await auth.getUser(user.nickname);
  } catch (err) {
    if (err.code === 'auth/user-not-found') exists = false;
    else throw err;
  }

  const pin = await resolvePin(rl, user, exists);
  if (pin && !/^\d{4,8}$/.test(pin)) {
    throw new Error(`Invalid PIN for ${user.displayNickname} — must be 4–8 digits.`);
  }

  if (exists) {
    const updates = { email, displayName: user.displayNickname, emailVerified: true };
    if (pin) updates.password = pinToAuthPassword(pin);
    await auth.updateUser(user.nickname, updates);
  } else {
    if (!pin) {
      throw new Error(`PIN is required to create new account "${user.nickname}".`);
    }
    await auth.createUser({
      uid: user.nickname,
      email,
      password: pinToAuthPassword(pin),
      displayName: user.displayNickname,
      emailVerified: true,
    });
  }

  await auth.setCustomUserClaims(user.nickname, {
    role: user.role,
    admin: user.role === 'admin',
    roommateId: user.roommateId,
    nickname: user.nickname,
  });

  return pin ? 'PIN updated' : 'PIN unchanged';
}

async function seed() {
  const rl = createInterface({ input, output });
  const args = process.argv.slice(2);
  let targetUsers = users;

  if (args[0] === '--add') {
    const rawNick = (args[1] || '').toLowerCase().trim();
    const display = (args[2] || rawNick).trim();
    const role = args[3] === 'admin' ? 'admin' : 'user';
    if (!rawNick || !/^[a-z0-9_-]{1,40}$/.test(rawNick)) {
      rl.close();
      throw new Error('Usage: node seed-users.mjs --add <nickname> "<Display Name>" [user|admin]');
    }
    targetUsers = [{ roommateId: rawNick, nickname: rawNick, displayNickname: display, role }];
  }

  console.log('\n🌱  Syncing Clockk It! accounts into Firebase Auth + Firestore...\n');

  try {
    for (const user of targetUsers) {
      const pinStatus = await upsertAuthUser(rl, user);

      const ref = db.collection('users').doc(user.nickname);
      const existing = await ref.get();
      const createdAt = existing.exists && existing.data()?.createdAt
        ? existing.data().createdAt
        : new Date().toISOString();

      await ref.set({
        roommateId: user.roommateId,
        nickname: user.nickname,
        displayNickname: user.displayNickname,
        role: user.role,
        createdAt,
        updatedAt: FieldValue.serverTimestamp(),
        pinHash: FieldValue.delete(), // Ensure legacy client-side hash is removed
      }, { merge: true });

      const badge = user.role === 'admin' ? '🔐 ADMIN' : '👤 user';
      console.log(`  ✅  ${badge}  ${user.displayNickname.padEnd(10)} › ${pinStatus}`);
    }
  } finally {
    rl.close();
  }

  console.log('\n🎉  All accounts synced in Firebase Auth + Firestore!\n');
  process.exit(0);
}

seed().catch(err => {
  console.error('\n❌  Seeding failed:', err.message, '\n');
  process.exit(1);
});
