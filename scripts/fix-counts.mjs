// Real supplies and holders for the new site. Run after scripts/build-data.mjs:
//   node scripts/fix-counts.mjs <btc-owners-all-YYYY-MM-DD.json>
// The collectors snapshot only looks at one copy of each artwork, so it misses nearly everyone who holds an edition.
// Bitcoin comes from the full trace (every inscription's owner); Ethereum edition supplies are read from chain. Tezos is left alone (off the front page).
import fs from 'node:fs';
import { OWN, HIDDEN } from './own-wallets.mjs';
const DIR = 'data', hidden = new Set(HIDDEN), own = (a) => OWN.has(a.toLowerCase());
const EDITIONS = new Set(['leverage', 'btc-editions']);   // Bitcoin artworks with many copies
const ETH = ['reflections', 'glitch-bomb', 'cc0-party', 'editions-by-solemn'];   // ERC-1155 with totalSupply(id)
const RPC = ['https://ethereum-rpc.publicnode.com', 'https://gateway.tenderly.co/public/mainnet', 'https://rpc.mevblocker.io'];
const trace = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const snap = JSON.parse(fs.readFileSync('collectors.json', 'utf8'));

async function minted(contract, id) {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: contract, data: '0xbd85b039' + BigInt(id).toString(16).padStart(64, '0') }, 'latest'] });
  for (const u of RPC) try {
    const r = await (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(8000) })).json();
    if (r.result && r.result !== '0x') return Number(BigInt(r.result));
  } catch {}
  throw new Error(`no supply for ${contract} ${id}`);
}
const file = `${DIR}/index.js`, src = fs.readFileSync(file, 'utf8');
const win = {}; new Function('window', src)(win);
for (const w of win.WORKS) {
  const p = `${DIR}/${w.id}.json`, j = JSON.parse(fs.readFileSync(p, 'utf8')), before = [j.supply, j.holders];
  if (trace.ids[w.id]) {
    const n = {}; for (const i of trace.ids[w.id]) if (trace.owners[i]) n[trace.owners[i]] = (n[trace.owners[i]] || 0) + 1;
    const list = Object.entries(n).sort((a, b) => b[1] - a[1]);
    j.holders = list.filter(([a]) => !own(a)).length; j.holderList = list.filter(([a]) => !hidden.has(a)).slice(0, 200);
    if (list.length && !j.holders) j.kept = true;   // nobody but Solemn holds it
    if (EDITIONS.has(w.id)) { j.supply = trace.ids[w.id].length; j.editions = true; }
  } else {
    const all = snap.collectors.filter((c) => c.cols[w.id]);   // counted afresh each run, so running it twice changes nothing
    if (all.length && j.chain === 'ethereum') { j.holders = all.filter((c) => !own(c.a)).length; j.holderList = j.holderList.filter(([a]) => !hidden.has(a.toLowerCase())); }
  }
  if (ETH.includes(w.id)) { j.supply = 0; for (const q of j.pieces) j.supply += await minted(q[7] || j.contract, q[0]); j.editions = true; }
  Object.assign(w, { supply: j.supply, holders: j.holders, editions: j.editions });
  fs.writeFileSync(p, JSON.stringify(j));
  if (before[0] !== j.supply || before[1] !== j.holders) console.log(w.id, before.join('/'), '→', `${j.supply}/${j.holders}`);
}
const btc = [...new Set(Object.values(trace.owners).filter(Boolean))].filter((a) => !own(a)).length;
const eth = snap.collectors.filter((c) => c.chain === 'ethereum' && !own(c.a)).length, tez = snap.totals.byChain.tezos;
win.TOTALS = { collectors: btc + eth + tez, byChain: { ordinals: btc, ethereum: eth, tezos: tez } };
fs.writeFileSync(file, `${src.split('\n')[0]}\nwindow.WORKS = ${JSON.stringify(win.WORKS)};\nwindow.TOTALS = ${JSON.stringify(win.TOTALS)};\n`);
console.log(win.TOTALS);
