// Home: a link tree. One button per collection, grouped by chain (like linktr.ee/strangersolemn) or by year.
(() => {
  const W = window.WORKS || [];
  const T = window.TOTALS || {};
  const $ = (id) => document.getElementById(id);

  // links that aren't a collection page on this site, shown in their chain's group
  const EXTRA = [
    { chain: 'ordinals', title: 'Trollbox', sub: 'Live on Bitcoin', url: 'https://trollbox.strangersolemn.art/', mini: 'trollbox', first: true, year: 2026 },
    { chain: 'ordinals', title: 'Strange TV', sub: 'The channel, live on Bitcoin', url: 'https://strangetv.strangersolemn.art/', mini: 'strange-tv', first: true, year: 2026 },
    { chain: 'collab', title: 'TRUE ALPHA', sub: 'With Sasha Cujo · Bitcoin', url: 'https://gamma.io/ordinals/collections/true-alpha/items', mini: 'true-alpha' },
    { chain: 'collab', title: 'Manipulation', sub: 'With CRIS WAR · Tezos', url: 'https://objkt.com/tokens/KT1XX5xnz3u9wjmqne9c9qwrrT1g2mdtnCfy/17', mini: 'manipulation' },
    { chain: 'collab', title: 'Plug In', sub: 'Counterfeit Cards, with Counterfeit Culture · Bitcoin', url: 'https://gamma.io/ordinals/collections/counterfeit-cards/items?a.Artist=Solemn', mini: 'plug-in' },
    { chain: 'collab', title: 'Stuck in the Noise With You', sub: 'With Arctefact · Tezos · 2023', url: 'https://objkt.com/tokens/KT1DLKUBqXFwLvEKGPdhXFaTm3q7jYa5PiLR/0', mini: 'stuck-in-the-noise' },
    { chain: 'collab', title: 'Just Add Glitch', sub: 'With Explainer Gallery · Tezos · 2023', url: 'https://objkt.com/tokens/KT1VKinB2qpnfQhMbeiumVwH31nL651DAmox/1', mini: 'just-add-glitch' },
    { chain: 'collab', title: 'Slippage', sub: 'With Explainer Gallery · Tezos · 2023', url: 'https://objkt.com/tokens/KT1FKn4BccDE2NRmDoVy1P6MkfSiHfPqFQZa/6', mini: 'slippage' },
    { chain: 'collab', title: 'Fight Card #2', sub: 'With Rustnft · Ethereum', url: 'https://opensea.io/item/ethereum/0x9b65bc656f0d2d95b08860494af49c97ad2d6ee3/4', mini: 'fight-2' },
    { chain: 'ethereum', title: 'SuperRare', sub: '1/1s & editions', url: 'https://superrare.com/strangersolemn', mini: 'one-of-one-originals', first: true },
  ];
  // Solemn's call (Nov 2026): Tezos is out of the site's front door. Its pages stay reachable as a record.
  const SHOWN = W.filter((w) => w.chain !== 'tezos');
  const ORDER = ['ordinals', 'ethereum', 'solana'];
  const WITH = { 'ordinal-party': 'Counterfeit Culture' };

  $('stats').textContent = `Manchester · since 2021 · ${num(T.collectors)} collectors`;

  function button(w) {
    const a = document.createElement('a');
    a.className = 'link';
    const external = !!w.url;
    a.href = external ? w.url : `work.html?c=${encodeURIComponent(w.id)}`;
    if (external) { a.target = '_blank'; a.rel = 'noopener'; }
    const sub = external ? w.sub
      : [COLLABS.includes(w.id) ? (WITH[w.id] ? `With ${WITH[w.id]} · ${CHAINS[w.chain]}` : CHAINS[w.chain]) : '', w.year, w.supply ? supplyText(w) : '', w.family ? `+${w.family} side collections` : ''].filter(Boolean).join(' · ');
    a.innerHTML = `<span class="thumb"></span><span><b>${esc(w.title)}</b><span class="label" data-sub="${esc(w.id || '')}">${esc(sub)}</span></span><span class="go" aria-hidden="true">${external ? '↗' : '→'}</span>`;
    const t = a.querySelector('.thumb'), mini = external ? w.mini : w.id;
    if (!mini) t.classList.add('empty-thumb');
    else fillArt(t, `art/mini/${mini}.jpg`, NO_CLIP.includes(mini) ? '' : `art/mini/${mini}.mp4`);
    return a;
  }

  function show(view) {
    document.querySelectorAll('.view .chip').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
    const box = $('links');
    box.innerHTML = '';
    const groups = view === 'chain'
      ? ORDER.filter((c) => SHOWN.some((w) => w.chain === c)).map((c) => [CHAINS[c], SHOWN.filter((w) => w.chain === c && !COLLABS.includes(w.id)), EXTRA.filter((e) => e.chain === c)])
        .concat([['Collabs', SHOWN.filter((w) => COLLABS.includes(w.id)), EXTRA.filter((e) => e.chain === 'collab')]])
      : [...new Set(SHOWN.map((w) => w.year).concat(EXTRA.map((e) => e.year).filter(Boolean)))].sort((a, b) => b - a).map((y) => [String(y), SHOWN.filter((w) => w.year === y), EXTRA.filter((e) => e.year === y)]);
    for (const [name, works, extra] of groups) {
      const sec = document.createElement('section');
      sec.className = 'tree-sec';
      sec.innerHTML = `<h2>${esc(name)}</h2>`;
      extra.filter((e) => e.first).forEach((e) => sec.appendChild(button(e)));
      works.forEach((w) => sec.appendChild(button(w)));
      extra.filter((e) => !e.first).forEach((e) => sec.appendChild(button(e)));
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

})();
