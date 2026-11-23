// Makes the site's ord.net "reader" wallet — a fresh Taproot key that only signs ord.net's sign-in message
// so the site can read live Bitcoin prices. ord.net wants 0.001 BTC (100,000 sats) confirmed on it.
//   node scripts/ordnet-wallet.mjs           → creates the key (once) and prints its address
// The key is saved to ~/.strangersolemn/ordnet-reader.key (only you can read it) and is never printed.
// Put it in Vercel as ORDNET_READER_KEY:  pbcopy < ~/.strangersolemn/ordnet-reader.key  then paste it in
// Vercel → strangersolemn-site- → Settings → Environment Variables (Production + Preview).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { schnorr } from '@noble/curves/secp256k1.js';
import { taprootAddress } from '../api/_lib/bip322.mjs';

const dir = path.join(os.homedir(), '.strangersolemn');
const file = path.join(dir, 'ordnet-reader.key');
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
if (!fs.existsSync(file)) {
  let k;
  do k = randomBytes(32); while (!safe(k));
  fs.writeFileSync(file, k.toString('hex'), { mode: 0o600 });
  console.log('New reader wallet made.');
}
function safe(k) { try { schnorr.getPublicKey(k); return true; } catch { return false; } }
const key = Uint8Array.from(Buffer.from(fs.readFileSync(file, 'utf8').trim(), 'hex'));
console.log(`\nAddress:  ${taprootAddress(key)}\n`);
console.log('1. Send 0.001 BTC (100,000 sats) to that address and let it confirm.');
console.log('2. pbcopy < ~/.strangersolemn/ordnet-reader.key');
console.log('3. Vercel → strangersolemn-site- → Settings → Environment Variables → add ORDNET_READER_KEY, paste, tick Production + Preview.');
console.log(`\nThe key file is ${file}. Back it up somewhere safe; it holds the 0.001 BTC.`);
