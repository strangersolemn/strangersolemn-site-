// Shared by every page. Media paths in the data are relative to the main site root.
const SITE_ROOT = '';
const CHAINS = { ethereum: 'Ethereum', ordinals: 'Bitcoin', tezos: 'Tezos', solana: 'Solana' };

// Bitcoin pieces are live code and some take minutes to start, so nothing on the site ever loads one:
// a still cut from our own recording, or ord.net's snapshot when we have no recording.
const ORD = /^https?:\/\/ordinals\.com\/(?:content|preview)\/([0-9a-f]{64}i\d+)/;
const media = (u) => {
  if (!u) return '';
  const o = ORD.exec(u);
  if (o) return `https://render.ord.net/v11/snapshots/${o[1]}/512.webp`;
  return /^(https?:|data:)/.test(u) ? u : SITE_ROOT + u;
};
const stillOf = (still, moving) => /^art\/previews\/.+\.mp4$/.test(moving || '')
  ? SITE_ROOT + moving.replace('art/previews/', 'art/stills/').replace('.loop.mp4', '.mp4').replace('.mp4', '.jpg') : media(still);
const isVideo = (u) => /\.(mp4|webm|mov)(\?|$)/i.test(u || '');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const short = (a) => (a && a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a || '');
// wallets Solemn asked to have marked as his own; they are not counted as collectors (scripts/own-wallets.mjs)
const MINE = new Set(['0x01de0e62c7b591bd8430098f10357d62f85491b1', 'bc1pgfkae47wz4efgwujwqep7hm3r5rcgl5cg3a203eaa7sr7z4vtghqk0rp7z']);
const isMine = (a) => MINE.has(String(a).toLowerCase());
const num = (n) => Number(n || 0).toLocaleString('en-GB');

// Stills first; a loop starts only once its box has rested on screen, only a handful at a time, and is thrown away when it leaves.
const MAX_PLAYING = document.querySelector('.tree') ? 16 : matchMedia('(min-width: 760px)').matches ? 12 : 6;
const onScreen = new Set();
let settle;
function playVisible() {
  const boxes = [...onScreen].filter((b) => b.isConnected);
  boxes.slice(0, MAX_PLAYING).forEach((box) => {
    let v = box.querySelector('video');
    if (!v) {
      v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, autoplay: true });
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.style.opacity = 0;
      v.addEventListener('playing', () => { v.style.opacity = 1; }, { once: true });
      v.src = media(box.dataset.moving);
      box.appendChild(v);
    }
    v.play().catch(() => {});
  });
}
const watcher = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) { onScreen.add(e.target); continue; }
    onScreen.delete(e.target);
    const v = e.target.querySelector('video');
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
  }
  clearTimeout(settle); settle = setTimeout(playVisible, 150);
}, { threshold: 0.35 }) : null;

// fills a box with art: the still, then the loop over it while it is on screen
function fillArt(box, still, moving, alt = '') {
  const s = stillOf(still, moving);
  if (s && !isVideo(s)) {
    const img = document.createElement('img');
    img.loading = 'lazy'; img.decoding = 'async'; img.alt = alt; img.src = s;
    img.onerror = () => img.remove();
    box.appendChild(img);
  }
  const m = moving || (isVideo(s) ? still : '');
  if (m && isVideo(m) && watcher) { box.dataset.moving = m; watcher.observe(box); }
}

// on collection pages every other section sits on a slightly deeper grey
function tones(list) { [...list].filter((s) => !s.hidden).forEach((s, i) => { if (i % 2 === 0) s.dataset.tone = 'grey'; }); }

// light / dark switch, remembered on this device
(() => {
  const root = document.documentElement, b = document.createElement('button');
  b.type = 'button'; b.className = 'theme';
  const label = () => {
    const dark = root.dataset.theme === 'dark';
    b.textContent = dark ? 'Light' : 'Dark'; b.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'}`);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1c1d1f' : '#f1f1f1');
  };
  b.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    label(); dispatchEvent(new Event('themechange'));
  });
  label();
  const nav = document.querySelector('.bar nav');
  if (nav) nav.appendChild(b);
  else if (document.body.classList.contains('room')) document.querySelector('.room-top').appendChild(b);
  else { b.classList.add('corner'); document.body.appendChild(b); }
})();

// collections with no recording yet (a still only), and what can hang in the 3D rooms
const NO_CLIP = ['pepe-parrots', 'ordinal-party', 'glitch-pack', 'strange-occurances', 'strangers-pets'];
// "4,066 editions" when an artwork has many copies, otherwise "100 pieces"
const supplyText = (w) => `${num(w.supply)} ${w.editions ? 'editions' : w.supply === 1 ? 'piece' : 'pieces'}`;
const canHang = (p) => !!(p[4] || (p[2] && (!/html/.test(p[5]) || !/^https?:/.test(p[2]))));

// where a single piece can be collected
function pieceUrl(chain, contract, tokenId) {
  if (chain === 'ethereum') return `https://opensea.io/assets/ethereum/${contract}/${tokenId}`;
  if (chain === 'tezos') return `https://objkt.com/tokens/${contract}/${tokenId}`;
  if (chain === 'ordinals') return `https://ord.net/inscription/${tokenId}`;
  if (chain === 'solana') return `https://exchange.art/single/${tokenId}`;
  return '#';
}

// supply that changes on-chain. FRONTRUN: 666 minted minus every piece burned in The Race (burnCount()).
const LIVE = { frontrun: { minted: 666, call: { to: '0xb1045442e1aafea9280480e82b61c2ee5a71c741', data: '0x524773ce' } } };
async function liveSupply(id) {
  const L = LIVE[id];
  if (!L) return null;
  for (const rpc of ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org', 'https://1rpc.io/eth']) {
    try {
      const j = await (await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [L.call, 'latest'] }) })).json();
      if (j.result) return L.minted - parseInt(j.result, 16);
    } catch {}
  }
  return null;
}

const fmtDate = (iso, withTime) => {
  if (!iso) return '';
  if (/^\d{4}$/.test(iso)) return iso;
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return withTime ? `${day}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC` : day;
};

document.addEventListener('visibilitychange', () => { if (!document.hidden) playVisible(); });

// What's for sale right now (ord.net for Bitcoin, OpenSea for Ethereum), from the site's own /api/collect.
// One request per page view; Vercel caches it for 5 minutes. Resolves to null if it can't be reached.
let saleReq;
function forSale() {
  return (saleReq ||= fetch(`${SITE_ROOT}api/collect`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
}
// Buying without leaving the site is off unless BUY_ON_SITE=on in Vercel (MetaMask flagged the test link, 16 Dec 2026).
// While it's off no listing carries l.buy, every Buy button opens the piece on OpenSea, and no wallet code is loaded.
let buyReq;
const buyHere = (o) => (buyReq ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'buy.js?v=25'; s.onload = ok; s.onerror = no; document.head.appendChild(s);
})).then(() => openBuy(o)).catch(() => { location.href = o.l.url; });
const price = (p, unit) => `${Number(Number(p).toPrecision(3))} ${unit === 'WETH' ? 'WETH' : unit || ''}`.trim();
// a listing as a site "piece" row, for listings the site's own data doesn't have a picture for
const listingPiece = (l, chain) => chain === 'btc'
  ? [l.token, l.name, `https://ordinals.com/content/${l.token}`, '', null, 'html', '', '']
  : [l.token, l.name || `#${l.token}`, l.image || '', l.image || '', null, 'still', '', l.contract || ''];
