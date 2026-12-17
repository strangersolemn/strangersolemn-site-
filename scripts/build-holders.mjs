// data/holders.json for the Analytics page (collectors.html): every wallet and what it holds.
//   node scripts/build-holders.mjs <btc-owners-all-YYYY-MM-DD.json>
// Bitcoin from the full owner trace; Ethereum, Tezos and names from collectors.json (which the Discord bot also reads: leave that file alone).
import fs from 'node:fs';
const OWN = new Set(['0xc74c03e0d04003dcccdbb1c7f2536e6000fcd7c1', 'bc1p8fttxtwmgzehuz6pahvqpmvya4dtxagw72gts9eh9t6z5fpkfd8qkg098z', 'bc1pklpleuzn650ezwmlytt3feuj57kg7awuqnkn67fwpar6ayvyj4eqmhmjwf']);   // Solemn's
const trace = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), snap = JSON.parse(fs.readFileSync('collectors.json', 'utf8'));
const win = {}; new Function('window', fs.readFileSync('data/index.js', 'utf8'))(win);
const titles = { ...snap.titles, boutique: 'Boutique', 'gamma-prints': 'Gamma Prints', 'blockclock-originals': 'Block Clock Originals', 'the-acid-family': 'The Acid Family' };
for (const w of win.WORKS) titles[w.id] = w.title;
const page = new Set(win.WORKS.map((w) => w.id)), chains = ['ordinals', 'ethereum', 'tezos'], ids = [], at = (id) => { let i = ids.indexOf(id); if (i < 0) i = ids.push(id) - 1; return i; };
const btc = {};
for (const [id, list] of Object.entries(trace.ids)) for (const i of list) { const a = trace.owners[i]; if (a) (btc[a] ||= {})[id] = (btc[a][id] || 0) + 1; }
const rows = [...Object.entries(btc).map(([a, c]) => [a, 0, c, '']), ...snap.collectors.filter((c) => c.chain !== 'ordinals').map((c) => [c.a, chains.indexOf(c.chain), c.cols, c.name || ''])]
  .filter(([a]) => !OWN.has(a.toLowerCase()));
const holders = rows.map(([a, ch, cols, name]) => { const c = Object.entries(cols).sort((x, y) => y[1] - x[1]); return [a, ch, c.reduce((s, x) => s + x[1], 0), c.map(([id, n]) => [at(id), n]), ...(name ? [name] : [])]; }).sort((a, b) => b[2] - a[2]);
fs.writeFileSync('data/holders.json', JSON.stringify({ counted: '2026-10-21', chains, cols: ids.map((id) => [id, titles[id] || id, page.has(id) ? 1 : 0]), holders }));
console.log(holders.length, chains.map((c, i) => `${c} ${holders.filter((h) => h[1] === i).length}`), 'pieces', holders.reduce((s, h) => s + h[2], 0), 'site says', win.TOTALS);
