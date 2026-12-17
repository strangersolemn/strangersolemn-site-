// Solemn's own wallets, never counted as collectors.
// MARKED ones he asked to show with a "Solemn's wallet" label (17 Dec 2026; also in common.js). HIDDEN ones stay off the site: ask before showing them.
export const MARKED = ['0x01de0e62c7b591bd8430098f10357d62f85491b1', 'bc1pgfkae47wz4efgwujwqep7hm3r5rcgl5cg3a203eaa7sr7z4vtghqk0rp7z'];
export const HIDDEN = ['0xc74c03e0d04003dcccdbb1c7f2536e6000fcd7c1', '0xef682b1d0835df1f971d5d1f4565e9f6c121f706', 'bc1p8fttxtwmgzehuz6pahvqpmvya4dtxagw72gts9eh9t6z5fpkfd8qkg098z', 'bc1pklpleuzn650ezwmlytt3feuj57kg7awuqnkn67fwpar6ayvyj4eqmhmjwf'];
export const OWN = new Set([...MARKED, ...HIDDEN]);
