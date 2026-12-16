// POST /api/buy { hash, protocol, contract, token, wei, buyer } → the transaction the buyer's own wallet signs.
// The sale runs through OpenSea's Seaport contract. This never holds money, keys to a wallet, or the buyer's details.
// Anything that doesn't match exactly what the buyer saw (piece, price, contract) is refused.
import MARKETS from './_markets.mjs';
import { encode, whatItBuys } from './_lib/seaport.mjs';

const SEAPORT = ['0x00000000000000adc04c56bf30ac9d3c0aaf14dc', '0x0000000000000068f116a894984e2db1123eb395']; // 1.5 and 1.6
const MINE = new Set(MARKETS.filter((m) => m.contract).map((m) => m.contract.toLowerCase()));
const ZERO = `0x${'0'.repeat(40)}`;
const addr = (s) => /^0x[0-9a-f]{40}$/i.test(s || '');

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const no = (status, code) => res.status(status).json({ error: code });
  if (req.method !== 'POST') return no(405, 'post-only');
  if (process.env.BUY_ON_SITE !== 'on') return no(503, 'off');
  const key = (process.env.OPENSEA_API_KEY || process.env.OpenseaAPI);
  if (!key) return no(503, 'not-configured');
  const origin = req.headers?.origin, host = req.headers?.['x-forwarded-host'] || req.headers?.host;
  if (origin && host && origin.replace(/^https?:\/\//, '') !== host) return no(403, 'wrong-site');

  let b = req.body;
  try { if (typeof b === 'string') b = JSON.parse(b); } catch { b = null; }
  const { hash, protocol, contract, token, wei, buyer } = b || {};
  if (!/^0x[0-9a-f]{64}$/i.test(hash || '') || !addr(buyer) || !addr(contract) || !/^\d{1,78}$/.test(token || '') || !/^\d{1,30}$/.test(wei || '')) return no(400, 'bad-request');
  if (!SEAPORT.includes(String(protocol).toLowerCase()) || !MINE.has(contract.toLowerCase())) return no(400, 'not-mine');

  let j;
  try {
    const r = await fetch('https://api.opensea.io/api/v2/listings/fulfillment_data', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key }, signal: AbortSignal.timeout(9000),
      body: JSON.stringify({ listing: { hash, chain: 'ethereum', protocol_address: protocol }, fulfiller: { address: buyer } }),
    });
    if (r.status === 429) return no(429, 'busy');
    if (!r.ok) {
      const why = (await r.text()).slice(0, 300); console.error('opensea', r.status, why);
      if (/can not perform trading|cannot perform trading/i.test(why)) return no(403, 'blocked-wallet');
      return no(r.status < 500 ? 409 : 502, r.status < 500 ? 'gone' : 'opensea-down');
    }
    j = await r.json();
  } catch (e) { console.error(e); return no(502, 'opensea-down'); }

  try {
    const t = j.fulfillment_data.transaction, input = t.input_data;
    const name = t.function.split('(')[0].replace('fulfillBasicOrder_efficient_6GL6yc', 'fulfillBasicOrder');
    const buys = whatItBuys(name, input), value = BigInt(t.value);
    if (Number(t.chain) !== 1 || !SEAPORT.includes(t.to.toLowerCase())) throw new Error('wrong contract');
    if (buys.items !== 1 || buys.contract !== contract.toLowerCase() || buys.token !== token) throw new Error('wrong piece');
    if (buys.recipient && ![ZERO, buyer.toLowerCase()].includes(buys.recipient)) throw new Error('wrong recipient');
    if (value !== BigInt(wei)) return no(409, 'price-changed');
    const suffix = /^0x([0-9a-f]{2})*$/i.test(t.calldata_suffix || '') ? t.calldata_suffix.slice(2) : '';
    return res.status(200).json({ from: buyer, to: t.to, value: `0x${value.toString(16)}`, data: encode(name, input) + suffix });
  } catch (e) { console.error('refused', e.message); return no(409, 'refused'); }
}
