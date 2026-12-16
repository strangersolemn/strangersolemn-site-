// Buy a piece without leaving the site (Ethereum). The buyer's own wallet pays; the sale runs through OpenSea's contract.
// openBuy({ title, collection, still, moving, l }) where l is a listing from /api/collect with l.buy set.
const openBuy = (() => {
  let dlg, wallets = new Map();
  addEventListener('eip6963:announceProvider', (e) => { const d = e.detail; if (d?.info?.uuid) wallets.set(d.info.uuid, { name: d.info.name, p: d.provider }); });
  dispatchEvent(new Event('eip6963:requestProvider'));
  const found = () => wallets.size ? [...wallets.values()] : window.ethereum ? [{ name: 'your wallet', p: window.ethereum }] : [];
  const eth = (wei) => { const s = BigInt(wei).toString().padStart(19, '0'); return `${s.slice(0, -18)}.${s.slice(-18)}`.replace(/\.?0+$/, '') + ' ETH'; };

  const SAY = {
    'blocked-wallet': 'OpenSea won\u2019t let this wallet trade. Try another one. Nothing was charged.',
    gone: 'This one has just sold or been taken down. Nothing was charged.',
    'price-changed': 'The price has changed since this page loaded. Refresh to see the new one. Nothing was charged.',
    busy: 'A lot of people are buying right now. Wait a minute and try again. Nothing was charged.',
    poor: 'There isn’t enough ETH in this wallet for the price and the network fee. Nothing was charged.',
    cancelled: 'Cancelled. Nothing was charged.',
    network: 'Switch your wallet to Ethereum and try again. Nothing was charged.',
    other: 'That didn’t go through. Check your wallet’s activity before trying again, or buy it on OpenSea.',
  };
  const fail = (code) => Object.assign(new Error(code), { code2: code });

  async function buy(p, o, say) {
    say('Open your wallet to connect…');
    const [buyer] = await p.request({ method: 'eth_requestAccounts' });
    if (!buyer) throw fail('cancelled');
    if (Number(await p.request({ method: 'eth_chainId' })) !== 1) {
      try { await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x1' }] }); } catch (e) { throw e.code === 4001 ? e : fail('network'); }
      if (Number(await p.request({ method: 'eth_chainId' })) !== 1) throw fail('network');
    }
    say('Checking it’s still for sale…');
    const b = o.l.buy;
    const r = await fetch(`${SITE_ROOT}api/buy`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...b, contract: o.l.contract, token: o.l.token, buyer }) });
    const tx = await r.json().catch(() => ({}));
    if (!r.ok) throw fail(tx.error);
    if (BigInt(tx.value) !== BigInt(b.wei)) throw fail('price-changed');
    if (BigInt(await p.request({ method: 'eth_getBalance', params: [buyer, 'latest'] })) <= BigInt(b.wei)) throw fail('poor');
    // a dry run first, so a sale that would fail never costs the buyer a network fee
    try { await p.request({ method: 'eth_estimateGas', params: [tx] }); } catch (e) { throw fail(/insufficient funds/i.test(e?.message) ? 'poor' : 'gone'); }
    say(`Confirm ${eth(b.wei)} in your wallet…`);
    const hash = await p.request({ method: 'eth_sendTransaction', params: [tx] });
    return { hash, p };
  }
  async function settled({ hash, p }) {
    for (let i = 0; i < 100; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const t = await p.request({ method: 'eth_getTransactionReceipt', params: [hash] }).catch(() => null);
      if (t) return Number(t.status) === 1;
    }
    return null;
  }

  function open(o) {
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'buy'; dlg.setAttribute('aria-labelledby', 'buyTitle');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
      dlg.addEventListener('close', () => { if (!dlg.open) dlg.innerHTML = ''; });   // it may already be open again for another piece
    }
    let busy = false;
    dlg.innerHTML = `<div class="buy-in"><header><div><h3 id="buyTitle">${esc(o.title)}</h3><p class="label">${esc(o.collection)}</p></div><button class="x" type="button" aria-label="Close">✕</button></header>
      <div class="pic"></div>
      <p class="cost"><b>${esc(eth(o.l.buy.wei))}</b> <span class="label">plus the network fee your wallet shows</span></p>
      <div class="actions"></div><p class="say" role="status" aria-live="polite"></p>
      <p class="label">Paid from your own wallet, straight through OpenSea’s contract. <a href="${esc(o.l.url)}" target="_blank" rel="noopener">See it on OpenSea ↗</a></p></div>`;
    const box = dlg.firstElementChild, q = (s) => box.querySelector(s), say = (t) => { q('.say').textContent = t; };
    fillArt(q('.pic'), o.still, o.moving, o.title);
    const im = q('.pic img'); if (im) im.loading = 'eager';
    q('.x').addEventListener('click', () => dlg.close());
    const acts = q('.actions'), list = found();
    if (!list.length) {
      // phones: wallets have their own browser, so open this same page inside one
      const here = location.host + location.pathname + location.search;
      acts.innerHTML = (matchMedia('(pointer: coarse)').matches ? `<a class="btn solid" href="https://metamask.app.link/dapp/${esc(here)}">Open in MetaMask</a>` : '') +
        `<a class="btn" href="${esc(o.l.url)}" target="_blank" rel="noopener">Buy on OpenSea ↗</a>`;
      say(matchMedia('(pointer: coarse)').matches ? 'To buy here, open this page in your wallet app.' : 'No Ethereum wallet found in this browser.');
    }
    for (const w of list) {
      const b = document.createElement('button');
      b.className = 'btn solid'; b.type = 'button'; b.textContent = list.length > 1 ? `Buy with ${w.name}` : 'Buy now';
      b.addEventListener('click', async () => {
        if (busy) return;
        busy = true; acts.hidden = true;
        let sent;
        try { sent = await buy(w.p, o, say); } catch (e) {
          busy = false; acts.hidden = false;
          const code = e?.code2 || (e?.code === 4001 ? 'cancelled' : 'other');
          return say(SAY[code] || SAY.other);
        }
        busy = false;
        const link = ` <a href="https://etherscan.io/tx/${esc(sent.hash)}" target="_blank" rel="noopener">Follow it ↗</a>`;
        q('.say').innerHTML = `Sent. Waiting for Ethereum to confirm, usually under a minute.${link}`;
        const ok = await settled(sent);
        q('.say').innerHTML = (ok === true ? 'It’s yours. Thank you.' : ok === false ? 'Ethereum turned this one down, most likely because someone else got there first. You keep the price; only the network fee was used.' : 'Still waiting on Ethereum. The link shows where it’s up to.') + link;
      });
      acts.appendChild(b);
    }
    dlg.showModal();
  }
  return open;
})();
