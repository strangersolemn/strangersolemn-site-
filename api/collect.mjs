// GET /api/collect — what's for sale right now, cheapest first, on Bitcoin (ord.net) and Ethereum (OpenSea).
//
// ord.net's trading API has no API keys: a wallet signs in (BIP-322) and must hold 0.001 BTC confirmed.
// The site keeps a small "reader" wallet for that — its private key is the Vercel env ORDNET_READER_KEY
// (made by scripts/ordnet-wallet.mjs). It only ever signs ord.net's sign-in message; it never spends.
// OpenSea needs OPENSEA_API_KEY. Either missing → that chain says "not-configured" and the page falls back
// to plain marketplace links. Results are cached at Vercel's edge for 15 minutes
// (OpenSea's free key allows about 600 reads an hour); /api/buy always checks the price again live.
import { signSimple, taprootAddress } from './_lib/bip322.mjs';
import MARKETS from './_markets.mjs';

const ORD = 'https://ord.net/api/v1';
const OS = 'https://api.opensea.io/api/v2';
const PER = 6; // listings per collection

async function json(url, { method = 'GET', body, headers = {} } = {}) {
  const r = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${url.replace(/\?.*/, '')} ${t.slice(0, 120)}`);
  return t ? JSON.parse(t) : {};
}

// a few at a time, so we stay inside the marketplaces' rate limits
async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch((e) => ({ error: String(e.message || e) })); }
  }));
  return out;
}

// ---------- Bitcoin: ord.net ----------
let session = null; // { token, exp } — kept while this function instance is warm (tokens last 1 hour)

async function ordToken() {
  if (session && session.exp - Date.now() > 120_000) return session.token;
  const key = (process.env.ORDNET_READER_KEY || '').trim();
  if (!/^[0-9a-f]{64}$/i.test(key)) throw Object.assign(new Error('not-configured'), { code: 'not-configured' });
  const priv = Uint8Array.from(Buffer.from(key, 'hex'));
  const address = taprootAddress(priv);
  const c = await json(`${ORD}/auth/challenge`, { method: 'POST', body: { ordinalsAddress: address, paymentAddress: address } });
  const verifications = c.challenges.map((ch) => ({ challengeId: ch.challengeId, address: ch.address, signature: signSimple(priv, ch.message) }));
  const v = await json(`${ORD}/auth/verify`, { method: 'POST', body: { authRequestId: c.authRequestId, verifications } });
  session = { token: v.sessionToken, exp: Date.parse(v.expiresAt) || Date.now() + 3_000_000 };
  return session.token;
}

async function bitcoin() {
  const list = MARKETS.filter((m) => m.chain === 'btc');
  const auth = { authorization: `Bearer ${await ordToken()}` };
  const floors = await json(`${ORD}/collection-stats/floors?slugs=${list.map((m) => m.slug).join(',')}`, { headers: auth });
  const stat = new Map((floors.data || []).map((f) => [f.slug.toLowerCase(), f]));
  const live = list.filter((m) => (stat.get(m.slug.toLowerCase())?.listedCount || 0) > 0);
  const rows = await pool(live, 3, (m) =>
    json(`${ORD}/listings?collectionSlug=${encodeURIComponent(m.slug)}&sort=price&limit=${PER}`, { headers: auth }));
  return list.map((m) => {
    const f = stat.get(m.slug.toLowerCase()) || {};
    const r = rows[live.indexOf(m)] || {};
    return {
      id: m.id, title: m.title, market: 'ord.net', url: `https://ord.net/collection/${m.slug}`,
      floor: f.floor ?? null, listed: f.listedCount ?? 0, owners: f.ownerCount ?? null, error: r.error,
      listings: (r.data || r.listings || []).map((l) => ({
        token: l.inscriptionId, name: l.inscriptionName || `#${l.inscriptionNumber}`,
        price: l.priceSats / 1e8, unit: 'BTC',
        url: `https://ord.net/inscription/${l.inscriptionNumber || l.inscriptionId}`,
      })),
    };
  });
}

// ---------- Ethereum: OpenSea ----------
const slugCache = new Map();
async function slugFor(m, h) {
  if (m.slug) return m.slug;
  if (!slugCache.has(m.contract)) slugCache.set(m.contract, (await json(`${OS}/chain/ethereum/contract/${m.contract}`, { headers: h })).collection || '');
  return slugCache.get(m.contract);
}

async function ethereum() {
  const key = (process.env.OPENSEA_API_KEY || process.env.OpenseaAPI);
  if (!key) throw Object.assign(new Error('not-configured'), { code: 'not-configured' });
  const h = { 'x-api-key': key };
  return pool(MARKETS.filter((m) => m.chain === 'eth'), 3, async (m) => {
    const slug = await slugFor(m, h).catch(() => '');
    const base = { id: m.id, title: m.title, parent: m.parent, market: 'OpenSea', url: slug ? `https://opensea.io/collection/${slug}` : '' };
    if (!slug) return { ...base, listings: [] };
    let r;   // one collection OpenSea can't find must not take the others down with it
    try { r = await json(`${OS}/listings/collection/${slug}/best?limit=100`, { headers: h }); }
    catch (e) { console.error(m.id, e.message); return { ...base, error: true, floor: null, listings: [] }; }
    const all = (r.listings || []).filter((l) => !l.status || l.status === 'ACTIVE').map((l) => {
      const c = l.price?.current || {};
      const item = l.protocol_data?.parameters?.offer?.[0] || {};
      return {
        token: String(item.identifierOrCriteria ?? ''), contract: (item.token || '').toLowerCase(),
        price: Number(c.value) / 10 ** (c.decimals ?? 18), unit: c.currency || 'ETH',
        url: `https://opensea.io/item/ethereum/${item.token}/${item.identifierOrCriteria}`,
        // what /api/buy needs. Only plain-ETH, single-piece listings can be bought on the site; the rest link to OpenSea
        ...(process.env.BUY_ON_SITE === 'on' && c.currency === 'ETH' && l.order_hash && l.protocol_data?.parameters?.offer?.length === 1 && String(item.startAmount ?? 1) === '1'
          ? { buy: { hash: l.order_hash, protocol: l.protocol_address, wei: String(c.value) } } : {}),
      };
    }).sort((a, b) => a.price - b.price);
    // an edition can be listed many times over: show the cheapest copy of each piece
    const seen = new Set(), listings = all.filter((l) => !seen.has(l.token) && seen.add(l.token)).slice(0, PER);
    // name + picture for the cheapest one, so a card can show it without the site's own data
    // (all of them for FRONTRUN: the site only holds samples of it)
    await pool(listings.slice(0, m.id === 'frontrun' ? PER : 1).filter((l) => l.contract), 2, async (l) => {
      const nft = (await json(`${OS}/chain/ethereum/contract/${l.contract}/nfts/${l.token}`, { headers: h })).nft;
      if (nft) Object.assign(l, { name: nft.name, image: nft.display_image_url || nft.image_url });
    });
    return { ...base, floor: listings[0]?.price ?? null, listed: all.length, more: !!r.next, listings };
  });
}

async function chain(fn) {
  try { return { status: 'ok', collections: await fn() }; }
  catch (e) { return { status: e.code === 'not-configured' ? 'not-configured' : 'error', error: e.code ? undefined : String(e.message || e).slice(0, 200), collections: [] }; }
}

export default async function handler(req, res) {
  const [btc, eth] = await Promise.all([chain(bitcoin), chain(ethereum)]);
  res.setHeader('cache-control', 'public, s-maxage=900, stale-while-revalidate=3600');
  res.status(200).json({ updated: new Date().toISOString(), btc, eth });
}
