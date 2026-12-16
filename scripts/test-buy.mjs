// node scripts/test-buy.mjs — checks the buying code without spending anything:
// 1 selectors, 2 re-encodes real OpenSea sales from Ethereum byte for byte, 3 /api/buy refuses anything that doesn't match.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { FN, typeName, encode } from '../api/_lib/seaport.mjs';
import handler from '../api/buy.mjs';

for (const [n, f] of Object.entries(FN)) {
  const out = execFileSync('openssl', ['dgst', '-keccak-256'], { input: n + typeName(f.args) }).toString();
  assert.equal(out.trim().split(/\s+/).pop().slice(0, 8), f.sel, n);
}
console.log('selectors ok');

const isDyn = (t) => t === 'bytes' || t.t === 'list' || (t.t === 'tuple' && t.f.some(([, x]) => isDyn(x)));
const size = (t) => isDyn(t) || typeof t === 'string' ? 32 : t.f.reduce((n, [, x]) => n + size(x), 0);
const W = (h, o) => h.slice(o * 2, o * 2 + 64), N = (h, o) => Number(BigInt('0x' + W(h, o)));
function dec(t, h, o) {
  if (t === 'bytes') return '0x' + h.slice((o + 32) * 2, (o + 32 + N(h, o)) * 2);
  if (t === 'address') return '0x' + W(h, o).slice(24);
  if (t === 'bytes32') return '0x' + W(h, o);
  if (typeof t === 'string') return BigInt('0x' + W(h, o)).toString();
  if (t.t === 'list') { const b = o + 32; return Array.from({ length: N(h, o) }, (_, i) => dec(t.of, h, isDyn(t.of) ? b + N(h, b + i * 32) : b + i * size(t.of))); }
  let at = o; const r = {};
  for (const [k, x] of t.f) { r[k] = dec(x, h, isDyn(x) ? o + N(h, at) : at); at += size(x); }
  return r;
}
const rpc = async (method, params) => (await (await fetch('https://ethereum-rpc.publicnode.com', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()).result;
const SP = '0x0000000000000068f116a894984e2db1123eb395';
const seen = {}; let sample;
let n = Number(await rpc('eth_blockNumber', []));
for (let i = 0; i < 400 && Object.values(seen).reduce((a, b) => a + b, 0) < 12; i++) {
  const blk = await rpc('eth_getBlockByNumber', ['0x' + (n - i).toString(16), true]);
  for (const tx of blk?.transactions || []) {
    if (tx.to?.toLowerCase() !== SP) continue;
    const sel = tx.input.slice(2, 10) === '00000000' ? 'fb0f3ee1' : tx.input.slice(2, 10);
    const name = Object.keys(FN).find((k) => FN[k].sel === sel);
    if (!name) continue;
    const body = tx.input.slice(10), v = dec(FN[name].args, body, 0), re = encode(name, v).slice(10);
    if (body.startsWith(re)) { seen[name] = (seen[name] || 0) + 1; sample ||= name === 'fulfillAdvancedOrder' || name === 'fulfillBasicOrder' ? { name, v } : undefined; }
    else { console.log('differs', name, tx.hash); seen.DIFF = (seen.DIFF || 0) + 1; }
  }
}
console.log('real sales re-encoded:', seen);

// the handler, with OpenSea pretended
process.env.OPENSEA_API_KEY = 'test'; process.env.BUY_ON_SITE = 'on';
const C = '0xf8c20abd9c233a9de999c2ac6f1628df3f64efb0', B = '0x' + 'ab'.repeat(20), Z = '0x' + '00'.repeat(20), Z32 = '0x' + '00'.repeat(32);
const good = () => ({ chain: 1, to: SP, value: '1000', function: 'fulfillAdvancedOrder(x)', calldata_suffix: '0x360c6ebe', input_data: { advancedOrder: { numerator: 1, denominator: 1, signature: '0x1234', extraData: '0x',
  parameters: { offerer: Z, zone: Z, offer: [{ itemType: 2, token: C, identifierOrCriteria: '7', startAmount: '1', endAmount: '1' }], consideration: [], orderType: 0, startTime: '1', endTime: '2', zoneHash: Z32, salt: '5', conduitKey: Z32, totalOriginalConsiderationItems: 0 } },
  criteriaResolvers: [], fulfillerConduitKey: Z32, recipient: B } });
const ask = { hash: '0x' + '11'.repeat(32), protocol: SP, contract: C, token: '7', wei: '1000', buyer: B };
async function call(change = () => {}, body = {}, status = 200) {
  const t = good(); change(t); console.error = () => {};
  globalThis.fetch = async () => new Response(JSON.stringify({ fulfillment_data: { transaction: t } }), { status });
  let out = {}; const res = { setHeader() {}, status(s) { out.s = s; return this; }, json(j) { out.j = j; } };
  await handler({ method: 'POST', headers: {}, body: { ...ask, ...body } }, res); return out;
}
const ok = await call(); assert.equal(ok.s, 200); assert.equal(ok.j.value, '0x3e8'); assert.ok(ok.j.data.endsWith('360c6ebe'));
const bad = [
  ['price up', (t) => { t.value = '1001'; }, 'price-changed'], ['other piece', (t) => { t.input_data.advancedOrder.parameters.offer[0].identifierOrCriteria = '8'; }, 'refused'],
  ['other contract', (t) => { t.to = B; }, 'refused'], ['sent to someone else', (t) => { t.input_data.recipient = '0x' + 'cd'.repeat(20); }, 'refused'], ['other chain', (t) => { t.chain = 137; }, 'refused']];
for (const [n, f, e] of bad) assert.equal((await call(f)).j.error, e, n);
assert.equal((await call(undefined, { contract: B })).j.error, 'not-mine');
assert.equal((await call(undefined, {}, 400)).j.error, 'gone');
assert.equal((await call(undefined, {}, 429)).j.error, 'busy');
process.env.BUY_ON_SITE = ''; assert.equal((await call()).j.error, 'off');
console.log('handler ok');
