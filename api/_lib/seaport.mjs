// Turns OpenSea's "fulfillment data" (readable fields) into the transaction bytes a wallet sends to Seaport.
// Only the three ways of buying one listing are supported. No dependencies; checked against real sales in scripts/test-buy.mjs.
const tuple = (...f) => ({ t: 'tuple', f });
const list = (of) => ({ t: 'list', of });
const OFFER = [['itemType', 'uint8'], ['token', 'address'], ['identifierOrCriteria', 'uint256'], ['startAmount', 'uint256'], ['endAmount', 'uint256']];
const ORDER = tuple(['offerer', 'address'], ['zone', 'address'], ['offer', list(tuple(...OFFER))], ['consideration', list(tuple(...OFFER, ['recipient', 'address']))],
  ['orderType', 'uint8'], ['startTime', 'uint256'], ['endTime', 'uint256'], ['zoneHash', 'bytes32'], ['salt', 'uint256'], ['conduitKey', 'bytes32'], ['totalOriginalConsiderationItems', 'uint256']);
const BASIC = tuple(['considerationToken', 'address'], ['considerationIdentifier', 'uint256'], ['considerationAmount', 'uint256'], ['offerer', 'address'], ['zone', 'address'],
  ['offerToken', 'address'], ['offerIdentifier', 'uint256'], ['offerAmount', 'uint256'], ['basicOrderType', 'uint8'], ['startTime', 'uint256'], ['endTime', 'uint256'],
  ['zoneHash', 'bytes32'], ['salt', 'uint256'], ['offererConduitKey', 'bytes32'], ['fulfillerConduitKey', 'bytes32'], ['totalOriginalAdditionalRecipients', 'uint256'],
  ['additionalRecipients', list(tuple(['amount', 'uint256'], ['recipient', 'address']))], ['signature', 'bytes']);
export const FN = {
  fulfillBasicOrder: { sel: 'fb0f3ee1', args: tuple(['parameters', BASIC]) },
  fulfillOrder: { sel: 'b3a34c4c', args: tuple(['order', tuple(['parameters', ORDER], ['signature', 'bytes'])], ['fulfillerConduitKey', 'bytes32']) },
  fulfillAdvancedOrder: { sel: 'e7acab24', args: tuple(
    ['advancedOrder', tuple(['parameters', ORDER], ['numerator', 'uint120'], ['denominator', 'uint120'], ['signature', 'bytes'], ['extraData', 'bytes'])],
    ['criteriaResolvers', list(tuple(['orderIndex', 'uint256'], ['side', 'uint8'], ['index', 'uint256'], ['identifier', 'uint256'], ['criteriaProof', list('bytes32')]))],
    ['fulfillerConduitKey', 'bytes32'], ['recipient', 'address']) },
};
export const typeName = (t) => typeof t === 'string' ? t : t.t === 'list' ? `${typeName(t.of)}[]` : `(${t.f.map(([, x]) => typeName(x)).join(',')})`;

const dynamic = (t) => t === 'bytes' || t.t === 'list' || (t.t === 'tuple' && t.f.some(([, x]) => dynamic(x)));
const word = (n) => n.toString(16).padStart(64, '0');
const snake = (k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
function field(o, k) {
  const v = o?.[k] ?? o?.[snake(k)];
  if (v === undefined || v === null) throw new Error(`missing ${k}`);
  return v;
}
function one(t, v) {
  if (t === 'bytes') {
    if (!/^0x([0-9a-f]{2})*$/i.test(v)) throw new Error('bad bytes');
    const h = v.slice(2); return word(BigInt(h.length / 2)) + h.padEnd(Math.ceil(h.length / 64) * 64, '0');
  }
  if (t === 'address') { if (!/^0x[0-9a-f]{40}$/i.test(v)) throw new Error('bad address'); return v.slice(2).toLowerCase().padStart(64, '0'); }
  if (t === 'bytes32') { if (!/^0x[0-9a-f]{64}$/i.test(v)) throw new Error('bad bytes32'); return v.slice(2); }
  if (typeof t === 'string') {   // uintN
    if (typeof v === 'number' && !Number.isSafeInteger(v)) throw new Error('number too big to trust');
    const n = BigInt(v); if (n < 0n || n >= 1n << BigInt(t.slice(4))) throw new Error('number out of range');
    return word(n);
  }
  if (t.t === 'list') { if (!Array.isArray(v)) throw new Error('not a list'); return word(BigInt(v.length)) + pack(v.map((x) => [t.of, x])); }
  return pack(t.f.map(([k, x]) => [x, field(v, k)]));
}
function pack(items) {   // heads, then the variable-length parts they point at
  const enc = items.map(([t, v]) => [dynamic(t), one(t, v)]);
  let at = enc.reduce((n, [d, h]) => n + (d ? 32 : h.length / 2), 0), head = '', tail = '';
  for (const [d, h] of enc) { if (d) { head += word(BigInt(at)); tail += h; at += h.length / 2; } else head += h; }
  return head + tail;
}
export function encode(name, input) {
  const f = FN[name];
  if (!f) throw new Error(`unsupported ${name}`);
  return `0x${f.sel}${one(f.args, input)}`;
}

// what the transaction actually buys, read from the same fields that get encoded
export function whatItBuys(name, input) {
  if (name === 'fulfillBasicOrder') {
    const p = field(input, 'parameters');
    return { contract: field(p, 'offerToken').toLowerCase(), token: String(field(p, 'offerIdentifier')), items: 1, recipient: null };
  }
  const p = field(field(input, name === 'fulfillOrder' ? 'order' : 'advancedOrder'), 'parameters'), offer = field(p, 'offer');
  return { contract: field(offer[0], 'token').toLowerCase(), token: String(field(offer[0], 'identifierOrCriteria')), items: offer.length,
    recipient: name === 'fulfillAdvancedOrder' ? field(input, 'recipient').toLowerCase() : null };
}
