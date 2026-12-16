// BIP-322 "simple" signatures for a Taproot (key-path) address, in pure JS.
// ord.net signs visitors in this way; the site's reader wallet uses it to get a session for reading prices.
// Checked against the BIP-322 test vectors (message hash, to_spend txid) and bitcoinjs-lib's sighash.
import * as btc from '@scure/btc-signer';
import { sha256 } from '@noble/hashes/sha2.js';
import { schnorr } from '@noble/curves/secp256k1.js';

const te = new TextEncoder();
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const tagged = (tag, msg) => { const t = sha256(te.encode(tag)); return sha256(cat(t, t, msg)); };
const hex = (b) => Buffer.from(b).toString('hex');

export function taprootAddress(priv) {
  return btc.p2tr(schnorr.getPublicKey(priv)).address;
}

export function signSimple(priv, message) {
  const xonly = schnorr.getPublicKey(priv);
  const pay = btc.p2tr(xonly);
  const msgHash = tagged('BIP0322-signed-message', te.encode(message));
  // to_spend
  const toSpend = btc.RawTx.encode({
    version: 0, lockTime: 0, segwitFlag: false,
    inputs: [{ txid: new Uint8Array(32), index: 0xffffffff, finalScriptSig: btc.Script.encode(['OP_0', msgHash]), sequence: 0 }],
    outputs: [{ amount: 0n, script: pay.script }],
  });
  const toSpendId = sha256(sha256(toSpend)).reverse();
  // to_sign
  const tx = new btc.Transaction({ version: 0, allowUnknownOutputs: true });
  tx.addInput({ txid: toSpendId, index: 0, sequence: 0, witnessUtxo: { script: pay.script, amount: 0n }, tapInternalKey: xonly });
  tx.addOutput({ script: btc.Script.encode(['RETURN']), amount: 0n });
  tx.sign(priv);
  tx.finalize();
  const w = tx.getInput(0).finalScriptWitness;
  return hex(btc.RawWitness.encode(w)); // hex-encoded simple signature (witness stack)
}
