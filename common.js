// Shared by every page. Media paths in the data are relative to the main site root.
const SITE_ROOT = '';
const CHAINS = { ethereum: 'Ethereum', ordinals: 'Bitcoin', tezos: 'Tezos', solana: 'Solana' };
// Solemn, 22 Dec 2026: unreleased collections stay off the site (their files stay in data/)
const UNRELEASED = ['deliverance', 'doom', 'dronebtc'];
if (window.WORKS) window.WORKS = window.WORKS.filter((w) => !UNRELEASED.includes(w.id));
// Solemn, 22 Dec 2026: test mints stay off the site (contract:token)
const HIDDEN_PIECES = ['0x51b804f7bb2ce7d742225003cac001721de76a2c:3', '0x51b804f7bb2ce7d742225003cac001721de76a2c:4', '0x51b804f7bb2ce7d742225003cac001721de76a2c:5'];
const hiddenPiece = (p) => HIDDEN_PIECES.includes(`${String(p[7] || '').toLowerCase()}:${p[0]}`);
// collabs: shown once, in the Collabs group, not in their chain's list
const COLLABS = ['fiat-mafia', 'glitch-pack', 'ordinal-party'];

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
const NO_CLIP = ['true-alpha', 'manipulation', 'plug-in', 'stuck-in-the-noise', 'just-add-glitch', 'slippage', 'fight-2', 'pepe-parrots', 'ordinal-party', 'glitch-pack', 'strange-occurances', 'strangers-pets'];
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

// Instagram, X and Discord as a row of logos in the footer of every page
(() => {
  const foot = document.querySelector('footer.foot'); if (!foot) return;
  const ICON = {
    Instagram: ['https://instagram.com/strangersolemn', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" stroke="none"/></svg>'],
    X: ['https://x.com/strangersolemn', '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"/></svg>'],
    Discord: ['https://discord.gg/TVD33bZ6RZ', '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z"/></svg>'],
  };
  const nav = document.createElement('nav'); nav.className = 'soc'; nav.setAttribute('aria-label', 'Social');
  nav.innerHTML = Object.entries(ICON).map(([name, [href, svg]]) => `<a href="${href}" target="_blank" rel="noopener" aria-label="${name}" title="${name}">${svg}</a>`).join('');
  const wrap = foot.querySelector('.wrap'); wrap ? wrap.append(nav) : foot.prepend(nav);
})();
