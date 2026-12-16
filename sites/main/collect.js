// Collect: "I want a piece of Solemn — what can I buy?" The cheapest piece for sale on Bitcoin and on
// Ethereum, then the lowest price in every collection. Live from /api/collect (ord.net + OpenSea).
(() => {
  const $ = (id) => document.getElementById(id);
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
    if (!d) { $('none').hidden = false; return; }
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
    $('collect').hidden = false;
    if (!picks.children.length) $('none').hidden = false;
  });
})();
