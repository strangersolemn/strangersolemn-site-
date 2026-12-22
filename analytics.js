// Analytics: every wallet that holds the work. Reads data/holders.json (scripts/build-holders.mjs).
(async () => {
  const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
  let D; try { D = await (await fetch('data/holders.json?v=25')).json(); } catch { $('counted').textContent = 'The numbers could not be loaded. Try again in a minute.'; return; }
  // unreleased collections (common.js) come off the holders too
  const gone = (c) => UNRELEASED.includes(D.cols[c[0]][0]);
  const H = D.holders.map(([a, ch, n, cols, name]) => ({ a, ch, n: n - cols.filter(gone).reduce((s, c) => s + c[1], 0), cols: cols.filter((c) => !gone(c)), name: isMine(a) ? 'Solemn’s wallet' : name || '', mine: isMine(a) }));
  const C = H.filter((h) => !h.mine && h.cols.length);   // everybody but me
  const LINK = [(a) => `https://ord.net/address/${a}`, (a) => `https://opensea.io/${a}`, (a) => `https://objkt.com/users/${a}`];
  const chain = (i) => CHAINS[D.chains[i]], who = (h) => h.name || short(h.a), plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;

  // every piece minted, editions included, without Fiat Mafia's 2,693 (marketplace totals, 9 Oct 2026; Solemn 18 Dec 2026: Fiat Mafia and collabs don't count as his. Bitcoin adds Trollbox 2,222 (sold out 19 Oct 2026) and the Strange TV airdrop 300, both after the count). 22 Dec 2026: collabs GL1TCH PACK 1,028 and Ordinal Party 4 out, unreleased DRONEBTC 5, Deliverance 19, DOOM 105 out
  const MADE = [['Bitcoin', 8836], ['Ethereum', 4844], ['Tezos', 2032], ['Solana', 1]], made = MADE.reduce((s, m) => s + m[1], 0);
  const pieces = C.reduce((s, h) => s + h.n, 0), several = C.filter((h) => h.cols.length > 1).length;
  $('totals').innerHTML = [['One-off artworks', 'About 700'], ['Collection pieces', 'About 3,600'], ['Everything minted', `About ${num(Math.round(made / 1000) * 1000)}`], ['Collectors', num(C.length)], ['Pieces they hold', num(pieces)], ['Hold more than one collection', num(several)]]
    .map(([k, v]) => `<div><span class="label">${k}</span><b>${v}</b></div>`).join('');
  $('counted').textContent = `Counted ${new Date(D.counted).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. One person with three wallets counts as three. My own wallets aren’t counted. One-off artworks are single pieces. Collection pieces come from Trollbox, FRONTRUN, StrangersNFT, Strangers Pets, Block Party and The Ord Lot. Everything minted counts every edition too. Fiat Mafia and collabs aren’t counted.`;

  // one grey, longest bar = biggest number, the number written at the end of every bar
  function bars(box, rows, unit = 'wallet', all = C.length) {
    const max = Math.max(...rows.map((r) => r.n));
    box.innerHTML = rows.map((r) => { const tag = r.href ? 'a' : 'div';
      return `<${tag} class="barrow"${r.href ? ` href="${esc(r.href)}"` : ''} title="${esc(`${r.label}: ${plural(r.n, unit)}, ${(r.n / all * 100).toFixed(r.n / all < .1 ? 1 : 0)}% of all`)}"><span>${esc(r.label)}</span><i><u style="width:${Math.max(.4, r.n / max * 100)}%"></u></i><b>${num(r.n)}</b></${tag}>`; }).join('');
  }
  bars($('made'), MADE.map(([label, n]) => ({ label, n })), 'piece', made);
  bars($('byChain'), D.chains.map((c, i) => ({ label: CHAINS[c], n: C.filter((h) => h.ch === i).length })).sort((a, b) => b.n - a.n));
  bars($('bySize'), [['1 piece', 1, 1], ['2 to 4', 2, 4], ['5 to 9', 5, 9], ['10 to 24', 10, 24], ['25 or more', 25, 1e9]].map(([label, lo, hi]) => ({ label, n: C.filter((h) => h.n >= lo && h.n <= hi).length })));
  const perCol = D.cols.map(([id, label, page], i) => ({ i, label, href: page ? `work.html?c=${encodeURIComponent(id)}` : '', n: C.filter((h) => h.cols.some((c) => c[0] === i)).length })).filter((c) => c.n).sort((a, b) => b.n - a.n);
  bars($('byCol'), perCol.slice(0, 10));
  $('colMore').onclick = () => { bars($('byCol'), perCol); $('colMore').remove(); };

  // ---------- every collector ----------
  const STEP = 50; let shown = STEP;
  D.chains.forEach((c, i) => $('chain').add(new Option(CHAINS[c], i)));
  [...perCol].sort((a, b) => a.label.localeCompare(b.label)).forEach((c) => $('col').add(new Option(c.label, c.i)));
  const want = D.cols.findIndex((c) => c[0] === params.get('c')); if (want >= 0) $('col').value = want;
  const wantChain = D.chains.indexOf(params.get('chain')); if (wantChain >= 0) $('chain').value = wantChain;
  const list = (h) => h.cols.map(([i, n]) => `${D.cols[i][2] ? `<a href="work.html?c=${encodeURIComponent(D.cols[i][0])}">${esc(D.cols[i][1])}</a>` : esc(D.cols[i][1])} ×${num(n)}`).join(', ');
  function people() {
    const q = $('q').value.trim().toLowerCase(), ch = $('chain').value, col = $('col').value;
    const held = (h) => col === '' ? h.n : (h.cols.find((c) => c[0] === +col) || [0, 0])[1];
    const rows = H.filter((h) => (ch === '' || h.ch === +ch) && held(h) && (!q || h.a.toLowerCase().includes(q) || h.name.toLowerCase().includes(q)));
    if (col !== '') rows.sort((a, b) => held(b) - held(a));
    $('count').textContent = plural(rows.filter((h) => !h.mine).length, 'wallet');
    $('people').innerHTML = rows.slice(0, shown).map((h, i) => `<li${h.mine ? ' class="mine"' : ''}><details><summary><span class="n">${h.mine ? '' : num(i + 1 - rows.slice(0, i).filter((x) => x.mine).length)}</span><span class="who">${esc(who(h))}</span><span class="label">${chain(h.ch)}</span><b>${num(held(h))}</b></summary><p>${list(h)}</p><p><a href="${LINK[h.ch](h.a)}" target="_blank" rel="noopener">${esc(h.a)} ↗</a></p></details></li>`).join('') || '<li class="none">Nobody found.</li>';
    $('more').hidden = rows.length <= shown;
  }
  for (const id of ['q', 'chain', 'col']) $(id).addEventListener('input', () => { shown = STEP; people(); });
  $('more').onclick = () => { shown += STEP; people(); };
  people();
  if (want >= 0 || wantChain >= 0) $('list').scrollIntoView();

  // ---------- collector of the day: the same one for everybody that day ----------
  const pool = C.filter((h) => h.n >= 5 || h.cols.length >= 2), day = Math.floor(Date.now() / 864e5); let roll = 0;
  (function cotd() {
    const h = pool[((day + roll * 7919) * 2654435761 % 4294967296) % pool.length], top = h.cols.slice(0, 3).map(([i]) => D.cols[i][1]).join(', ');
    const line = `${plural(h.n, 'piece')} across ${plural(h.cols.length, 'collection')}`;
    $('cotd').innerHTML = `<p class="cotd"><b>${esc(who(h))}</b><br>${line}: ${esc(top)}</p><div class="actions"><button class="btn solid" type="button">Copy as a post</button><button class="btn" type="button">Another one</button></div>`;
    const [copy, next] = $('cotd').querySelectorAll('button');
    copy.onclick = async () => { try { await navigator.clipboard.writeText(`Collector of the day: ${who(h)}\n\n${line} (${top}).\n\nThank you for holding the work.\nhttps://strangersolemn.art/collectors.html`); copy.textContent = 'Copied'; } catch { copy.textContent = 'Could not copy'; } };
    next.onclick = () => { roll++; cotd(); };
  })();
  tones(document.querySelectorAll('#page > .sec'));
})();
