// Home: a link tree. One button per collection, grouped by chain (like linktr.ee/strangersolemn) or by year.
(() => {
  const W = window.WORKS || [];
  const T = window.TOTALS || {};
  const $ = (id) => document.getElementById(id);

  // links that aren't a collection page on this site, shown in their chain's group
  const EXTRA = [
    { chain: 'ordinals', title: 'Trollbox', sub: 'Live on Bitcoin', url: 'https://trollbox.strangersolemn.art/' },
    { chain: 'ethereum', title: 'SuperRare', sub: '1/1s', url: 'https://superrare.com/strangersolemn' },
  ];
  // Solemn's call (Nov 2026): Tezos is out of the site's front door. Its pages stay reachable as a record.
  const SHOWN = W.filter((w) => w.chain !== 'tezos');
  const ORDER = ['ordinals', 'ethereum', 'solana'];

  $('stats').textContent = `Manchester · on-chain since 2021 · ${SHOWN.length} collections · ${num(T.collectors)} collectors`;

  function button(w) {
    const a = document.createElement('a');
    a.className = 'link';
    const external = !!w.url;
    a.href = external ? w.url : `work.html?c=${encodeURIComponent(w.id)}`;
    if (external) { a.target = '_blank'; a.rel = 'noopener'; }
    const sub = external ? w.sub
      : [w.year, w.supply ? `${num(w.supply)} ${w.supply === 1 ? 'piece' : 'pieces'}` : '', w.family ? `+${w.family} side collections` : ''].filter(Boolean).join(' · ');
    a.innerHTML = `<span class="thumb"></span><span><b>${esc(w.title)}</b><span class="label" data-sub="${esc(w.id || '')}">${esc(sub)}</span></span><span class="go" aria-hidden="true">${external ? '↗' : '→'}</span>`;
    if (external) a.querySelector('.thumb').classList.add('empty-thumb');
    else fillArt(a.querySelector('.thumb'), w.cover.still, w.cover.moving, w.title);
    return a;
  }

  function show(view) {
    document.querySelectorAll('.view .chip').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
    const box = $('links');
    box.innerHTML = '';
    const groups = view === 'chain'
      ? ORDER.filter((c) => SHOWN.some((w) => w.chain === c)).map((c) => [CHAINS[c], SHOWN.filter((w) => w.chain === c), EXTRA.filter((e) => e.chain === c)])
      : [...new Set(SHOWN.map((w) => w.year))].sort((a, b) => b - a).map((y) => [String(y), SHOWN.filter((w) => w.year === y), []]);
    for (const [name, works, extra] of groups) {
      const sec = document.createElement('section');
      sec.className = 'tree-sec';
      sec.innerHTML = `<h2 class="label">${esc(name)}</h2>`;
      works.forEach((w) => sec.appendChild(button(w)));
      extra.forEach((e) => sec.appendChild(button(e)));
      box.appendChild(sec);
    }
    liveFrontrun();
  }
  document.querySelectorAll('.view .chip').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));

  // FRONTRUN's supply goes down as pieces are burned in The Race
  function liveFrontrun() {
    const f = W.find((w) => w.id === 'frontrun');
    if (!f) return;
    liveSupply('frontrun').then((n) => {
      const el = document.querySelector('[data-sub="frontrun"]');
      if (n && el) el.textContent = `${f.year} · ${num(n)} pieces`;
    });
  }
  show('chain');

  // ---------- Own a piece: the cheapest thing for sale on Bitcoin and on Ethereum ----------
  const CHAIN_NAME = { btc: 'Bitcoin', eth: 'Ethereum' };
  const page = (id) => `work.html?c=${encodeURIComponent(id)}#buy`;
  // the piece's own artwork from the site's data (loops included); a live preview if the site doesn't have it
  async function pic(box, l, key, id) {
    let p = null;
    try {
      const c = await (await fetch(`data/${encodeURIComponent(id)}.json`)).json();
      p = c.pieces.find((x) => x[0] && String(x[0]) === l.token) || null;
    } catch {}
    p ||= listingPiece(l, key);
    if (p[4] || (p[2] && !/html/.test(p[5]))) return fillArt(box, p[2], p[4], p[1]);
    const f = document.createElement('iframe');
    f.src = p[6] || p[3]; f.loading = 'lazy'; f.title = ''; f.tabIndex = -1; f.setAttribute('sandbox', 'allow-scripts');
    box.appendChild(f);
  }
  forSale().then((d) => {
    if (!d) return;
    const picks = $('picks'), floors = $('floors');
    for (const key of ['btc', 'eth']) {
      if (d[key]?.status !== 'ok') continue;
      const cols = d[key].collections.filter((c) => c.listings.length).sort((a, b) => a.listings[0].price - b.listings[0].price);
      if (!cols.length) continue;
      const col = cols[0], l = col.listings[0];
      const a = document.createElement('a');
      a.className = 'pick'; a.href = l.url; a.target = '_blank'; a.rel = 'noopener';
      a.innerHTML = `<span class="pic"></span><span class="label">Cheapest on ${CHAIN_NAME[key]}</span>` +
        `<b>${esc(l.name || col.title)}</b><span class="sub">${esc(col.title)} · ${esc(col.market)}</span>` +
        `<span class="btn buy">Buy · ${esc(price(l.price, l.unit))} ↗</span>`;
      pic(a.querySelector('.pic'), l, key, col.id);
      picks.appendChild(a);
      floors.insertAdjacentHTML('beforeend', `<h3 class="label">${CHAIN_NAME[key]}</h3>` + cols.map((c) =>
        `<a class="floor" href="${page(c.id)}"><span>${esc(c.title)}</span><b>from ${esc(price(c.listings[0].price, c.listings[0].unit))}</b></a>`).join(''));
    }
    if (picks.children.length) $('collect').hidden = false;
  });
})();
