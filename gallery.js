// Walk-in gallery: real rooms joined by doorways, lit walls, a polished floor that reflects the work.
// gallery.html?c=<collection> hangs that collection; gallery.html alone is the main hall, one piece per collection.
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const id = UNRELEASED.includes(new URLSearchParams(location.search).get('c')) ? null : new URLSearchParams(location.search).get('c');
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DARK = document.documentElement.dataset.theme === 'dark';
const MAX = 40;   // pieces hung at once
const HALL = !id;
const hall = () => ({ id: '', title: 'All the work', chain: '', pieces: (window.WORKS || []).filter((w) => w.chain !== 'tezos')
  .map((w) => [w.id, w.title, `art/covers/${w.id}.jpg`, '', NO_CLIP.includes(w.id) ? '' : `art/loops/${w.id}.mp4`, 'still', '', '', [CHAINS[w.chain], w.year].join(' · ')]) });
const C = HALL ? hall() : await (await fetch(`data/${encodeURIComponent(id)}.json`)).json();
C.pieces = C.pieces.filter((p) => !hiddenPiece(p));
// the hall keeps going after the covers: a few pieces from every collection (scripts/build-hall.mjs)
if (HALL) C.pieces.push(...(await fetch('data/hall.json?v=36').then((r) => r.json()).catch(() => [])).filter((p) => !UNRELEASED.includes(p[9])));
document.title = `${C.title} — Walk in — Solemn`;
$('roomName').textContent = C.title;
$('leave').href = HALL ? './' : `work.html?c=${encodeURIComponent(C.id)}`;

// our own files first, so the rooms fill fast; then anything else that has a picture
const mine = (p) => p[4] || (p[2] && !/^https?:/.test(p[2]));
const P = HALL ? C.pieces.filter(canHang) : C.pieces.filter(canHang).sort((a, b) => !!mine(b) - !!mine(a)).slice(0, MAX);
await document.fonts.load('600 40px "Schibsted Grotesk"').catch(() => {});
if (P.length) build();
else { $('loading').textContent = 'Nothing to hang here yet.'; $('hint').hidden = true; document.querySelector('.room-ctrl').hidden = true; }

function build() {
  const W = 12, D = 12, H = 4.6, GAP = 0.5, STEP = D + GAP, DOOR_W = 3, DOOR_H = 3.15, EYE = 1.6, EACH = 8;
  const K = DARK
    ? { wall: '#26282b', pool: '#4b4e54', low: '#1a1b1d', floor: '#1b1c1e', floorLit: '#303236', ceil: '#17181a', lamp: '#8d9096', jamb: '#1f2023', ink: '#e9e9ea', dim: '#a5a8ad', frame: '#0b0c0d', bench: '#111214', gloss: .5 }
    : { wall: '#d3d4d6', pool: '#f7f7f7', low: '#bfc0c3', floor: '#a9abae', floorLit: '#cfd0d2', ceil: '#e3e4e5', lamp: '#ffffff', jamb: '#bcbec1', ink: '#1d1e20', dim: '#5f6266', frame: '#1d1e20', bench: '#2c2d30', gloss: .42 };

  // ---------- stage ----------
  const canvas = $('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(K.ceil);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 120); camera.rotation.order = 'YXZ';
  const paint = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const basic = (o) => new THREE.MeshBasicMaterial(o);

  // ---------- how the pieces share out between rooms ----------
  // slot: where on the wall (x along it, from its middle), and which wall
  const side = { 1: [0], 2: [-2.2, 2.2], 3: [-3.7, 0, 3.7] };
  const HANG = { 1: [0, [0], 0], 2: [0, [-2.5, 2.5], 0], 3: [1, [0], 1], 4: [1, [-2.5, 2.5], 1], 5: [2, [0], 2], 6: [2, [-2.5, 2.5], 2], 7: [3, [0], 3], 8: [3, [-2.9, 2.9], 3] };
  const rooms = []; let left = P.length, n0 = 0;
  while (left > 0) {
    const n = Math.min(EACH, left), door = left > EACH; left -= n;
    const [l, f, r] = HANG[n];
    const slots = [...(side[l] || []).map((x) => ['L', x]), ...(door ? [-3.75, 3.75] : f).map((x) => ['F', x]), ...(side[r] || []).map((x) => ['R', x])];
    rooms.push({ i: rooms.length, z: -rooms.length * STEP, door, slots, first: n0, group: new THREE.Group(), mirror: null }); n0 += n;
  }
  const LAST = rooms.length - 1;

  // ---------- walls, lit from above each piece ----------
  const wallMat = (spots, width) => basic({ map: paint(1024, 392, (g, w, h) => {
    g.fillStyle = K.wall; g.fillRect(0, 0, w, h);
    let s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, K.low); s.addColorStop(.22, K.low + '00'); s.addColorStop(.82, K.low + '00'); s.addColorStop(1, K.low);
    g.globalAlpha = .6; g.fillStyle = s; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    for (const x of spots) {
      const cx = (x / width + .5) * w;
      g.save(); g.translate(cx, h * .5); g.scale(1, 1.15);
      const r = g.createRadialGradient(0, 0, 0, 0, 0, w * .2); r.addColorStop(0, K.pool); r.addColorStop(.45, K.pool + 'b0'); r.addColorStop(1, K.pool + '00');
      g.fillStyle = r; g.fillRect(-w, -h, w * 2, h * 2); g.restore();
    }
  }) });
  // a flat piece of a wall, keeping its place in the wall's picture. Seen from +z before it is turned.
  function part(mat, width, x0, x1, y0, y1) {
    const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0), uv = geo.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, ((uv.getX(i) ? x1 : x0) + width / 2) / width, (uv.getY(i) ? y1 : y0) / H);
    const m = new THREE.Mesh(geo, mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); return m;
  }
  function wall(mat, width, door) {
    const g = new THREE.Group(), e = width / 2, d = DOOR_W / 2;
    if (!door) g.add(part(mat, width, -e, e, 0, H));
    else g.add(part(mat, width, -e, -d, 0, H), part(mat, width, d, e, 0, H), part(mat, width, -d, d, DOOR_H, H));
    return g;
  }
  const jamb = basic({ color: K.jamb });
  function flat(w, h, mat, pos, rot) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(...pos); m.rotation.set(...rot); return m; }

  const ceilMat = basic({ map: paint(512, 512, (g, w, h) => {
    g.fillStyle = K.ceil; g.fillRect(0, 0, w, h);
    g.shadowColor = K.lamp; g.shadowBlur = 34; g.fillStyle = K.lamp;
    for (const x of [.27, .73]) g.fillRect(w * x - 5, h * .12, 10, h * .76);
  }) });
  const grain = (g, w, h, a) => { for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},${Math.random() * a})`; const s = 1 + Math.random() * 3; g.fillRect(Math.random() * w, Math.random() * h, s, s); } };
  const floorTex = paint(1024, 1024, (g, w, h) => {
    g.fillStyle = K.floor; g.fillRect(0, 0, w, h);
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .62); r.addColorStop(0, K.floorLit); r.addColorStop(1, K.floorLit + '00');
    g.fillStyle = r; g.fillRect(0, 0, w, h); grain(g, w, h, .035);
    g.strokeStyle = 'rgba(0,0,0,.09)'; g.lineWidth = 2; for (const k of [.25, .5, .75]) { g.beginPath(); g.moveTo(w * k, 0); g.lineTo(w * k, h); g.moveTo(0, h * k); g.lineTo(w, h * k); g.stroke(); }
    g.filter = 'blur(14px)'; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(w * .42, h * .48, w * .16, h * .04); g.filter = 'none';   // the bench's shadow
  });
  // the floor lets the mirrored room below show through, more at a low angle, like polished concrete
  const floorMat = new THREE.ShaderMaterial({ transparent: true, uniforms: { map: { value: floorTex }, gloss: { value: K.gloss } },
    vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: 'uniform sampler2D map; uniform float gloss; varying vec2 u; varying vec3 w; void main(){ float c=normalize(cameraPosition-w).y; float k=gloss*(.25+.75*pow(1.-clamp(c,0.,1.),2.)); gl_FragColor=vec4(texture2D(map,u).rgb,1.-k); #include <colorspace_fragment>\n }' });
  floorMat.fragmentShader = floorMat.fragmentShader.replace(' #include', '\n#include');
  const floorHit = [];

  // the soft shadow a hung piece throws on the wall
  const shadowMat = basic({ transparent: true, depthWrite: false, map: paint(128, 128, (g) => { g.filter = 'blur(9px)'; g.fillStyle = `rgba(0,0,0,${DARK ? .7 : .42})`; g.fillRect(20, 20, 88, 88); }) });
  const frameMat = basic({ color: K.frame });
  function words(lines, w, h, align = 'left') {
    const k = 220;
    const t = paint(w * k, h * k, (g) => {
      g.textBaseline = 'top'; g.textAlign = align; let y = 0;
      for (const [txt, size, weight, col] of lines) {
        let px = size * k; const set = () => { g.font = `${weight} ${px}px "Schibsted Grotesk", sans-serif`; }; set();
        while (px > 10 && g.measureText(txt).width > w * k) { px *= .94; set(); }
        g.fillStyle = col; g.fillText(txt, align === 'center' ? w * k / 2 : 0, y); y += size * k * 1.35;
      }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic({ map: t, transparent: true, depthWrite: false })); m.renderOrder = 1; return m;
  }

  // ---------- build each room, then a mirrored copy under the floor ----------
  const items = [], box = new THREE.BoxGeometry(1, 1, 1), sheet = new THREE.PlaneGeometry(1, 1);
  const sideMats = {};
  for (const R of rooms) {
    const G = R.group, on = (w) => R.slots.filter((s) => s[0] === w).map((s) => s[1]);
    const mat = (xs) => (sideMats[xs.join()] ||= wallMat(xs, W));
    const L = wall(mat(on('L')), D, false); L.position.x = -W / 2; L.rotation.y = Math.PI / 2;
    const Rt = wall(mat(on('R')), D, false); Rt.position.x = W / 2; Rt.rotation.y = -Math.PI / 2;
    const F = wall(mat(on('F')), W, R.door); F.position.z = -D / 2;
    const B = wall(mat([]), W, R.i > 0); B.position.z = D / 2; B.rotation.y = Math.PI;
    G.add(L, Rt, F, B);
    if (R.door) {   // the thickness of the wall you walk through
      const z = -D / 2 - GAP / 2;
      G.add(flat(GAP, DOOR_H, jamb, [-DOOR_W / 2, DOOR_H / 2, z], [0, Math.PI / 2, 0]), flat(GAP, DOOR_H, jamb, [DOOR_W / 2, DOOR_H / 2, z], [0, -Math.PI / 2, 0]), flat(DOOR_W, GAP, jamb, [0, DOOR_H, z], [Math.PI / 2, 0, 0]));
    }
    const bench = new THREE.Mesh(box, basic({ color: K.bench })); bench.scale.set(2.1, .08, .5); bench.position.set(0, .43, 0);
    const legA = new THREE.Mesh(box, bench.material); legA.scale.set(.05, .4, .42); legA.position.set(-.85, .2, 0); const legB = legA.clone(); legB.position.x = .85;
    G.add(bench, legA, legB);
    const name = words([[R.i ? `Room ${R.i + 1}` : C.title, .34, 600, K.ink]], 8, .5, 'center'); name.position.set(0, 3.72, -D / 2 + .01); G.add(name);

    R.slots.forEach(([w, x], k) => {
      const p = P[R.first + k], big = w === 'F' && x === 0, unit = new THREE.Group();
      if (w === 'F') unit.position.set(x, 0, -D / 2);
      else { unit.position.set(w === 'L' ? -W / 2 : W / 2, 0, w === 'L' ? -x : x); unit.rotation.y = w === 'L' ? Math.PI / 2 : -Math.PI / 2; }
      const art = new THREE.Mesh(sheet, basic({ color: K.jamb })), frame = new THREE.Mesh(box, frameMat), shade = new THREE.Mesh(sheet, shadowMat);
      const label = words([[p[1] || C.title, .105, 600, K.ink], [p[8] || `${R.first + k + 1} of ${P.length}`, .075, 400, K.dim]], 1.7, .26);
      unit.add(shade, frame, art, label); G.add(unit);
      const it = { p, R, index: R.first + k, unit, art, frame, label, shade, mat: art.material, w: 1, h: 1, big,
        nx: w === 'L' ? 1 : w === 'R' ? -1 : 0, nz: w === 'F' ? 1 : 0 };
      it.x = unit.position.x; it.z = R.z + unit.position.z;
      items.push(it); fit(it, 1, 1);
    });
    G.position.z = R.z;
    R.mirror = G.clone(); R.mirror.scale.y = -1; scene.add(G, R.mirror);
    // the mirrored pieces, so they can be resized with the real ones
    const units = G.children.map((c, k) => [c, R.mirror.children[k]]);
    for (const it of items.filter((i) => i.R === R)) it.twin = units.find(([a]) => a === it.unit)[1];
    const fl = flat(W, D, floorMat, [0, 0, R.z], [-Math.PI / 2, 0, 0]); fl.renderOrder = 2; scene.add(fl); floorHit.push(fl);
    if (R.door) { const s = flat(DOOR_W, GAP, floorMat, [0, 0, R.z - D / 2 - GAP / 2], [-Math.PI / 2, 0, 0]); s.renderOrder = 2; scene.add(s); floorHit.push(s); }
    scene.add(flat(W, D, ceilMat, [0, H, R.z], [Math.PI / 2, 0, 0]));
  }
  for (const it of items) for (const m of [it.art, it.frame]) m.userData.it = it;

  function fit(it, w, h) {
    const s = Math.min((it.big ? 3.3 : 2.35) / w, (it.big ? 2.9 : 2.3) / h); w *= s; h *= s;
    it.w = w; it.h = h; it.y = it.big ? 1.85 : 1.68;
    for (const u of [it.unit, it.twin]) {
      if (!u) continue;
      const [shade, frame, art, label] = u.children;
      art.scale.set(w, h, 1); art.position.set(0, it.y, .062);
      frame.scale.set(w + .07, h + .07, .06); frame.position.set(0, it.y, .03);
      shade.scale.set(w * 1.5, h * 1.5, 1); shade.position.set(0, it.y - .09, .004);
      label.position.set(-w / 2 + .85, it.y - h / 2 - .23, .006);
    }
  }

  // ---------- pictures: only for the room you are in and the ones beside it; clips only where you are ----------
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  function show(it, t) { it.mat.color.set('#ffffff'); it.mat.map = t; it.mat.needsUpdate = true; }
  function loadStill(it) {
    if (it.asked) return; it.asked = true;
    loader.load(stillOf(it.p[2], it.p[4]), (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; it.still = t;
      fit(it, t.image.width || 1, t.image.height || 1); if (!it.playing) show(it, t);
    });
  }
  function play(it) {
    if (!it.p[4] || it.video) return;
    const v = it.video = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous' }); v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    v.addEventListener('playing', () => {
      if (it.video !== v || it.playing) return;
      it.playing = new THREE.VideoTexture(v); it.playing.colorSpace = THREE.SRGBColorSpace;
      fit(it, v.videoWidth, v.videoHeight); show(it, it.playing);
    });
    v.src = media(it.p[4]); v.play().catch(() => {});
  }
  function stop(it) {
    if (!it.video) return;
    it.video.pause(); it.video.removeAttribute('src'); it.video.load(); it.video = null;
    if (it.playing) { it.playing.dispose(); it.playing = null; if (it.still) show(it, it.still); }
  }
  let here = -1;
  const roomAt = (z) => Math.max(0, Math.min(LAST, Math.round(-z / STEP)));
  function enter(i) {
    if (i === here) return; here = i;
    for (const it of items) {
      const d = Math.abs(it.R.i - i);
      if (d === 0) loadStill(it);
      else if (d === 1) setTimeout(() => Math.abs(it.R.i - here) <= 1 && loadStill(it), 1200);   // this room first
      if (d === 0) play(it); else stop(it);
    }
    rooms.forEach((R) => { const d = Math.abs(R.i - i); R.mirror.visible = d <= 1; });
  }

  // ---------- moving ----------
  const look = { yaw: 0, pitch: 0 }, pos = new THREE.Vector3(0, EYE, D / 2 - .9);
  let at = -1, glide = null;
  const turn = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const ok = (x, z) => {
    const i = roomAt(z), dz = z + i * STEP, inRoom = Math.abs(x) < W / 2 - .5 && Math.abs(dz) < D / 2 - .5;
    if (inRoom) return true;
    if (Math.abs(x) > DOOR_W / 2 - .3) return false;
    return (dz < 0 && i < LAST) || (dz > 0 && i > 0);
  };
  // stand back just far enough that the piece and its label fit this screen
  function spot(it) {
    const v = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    const d = Math.min((it.nx ? W : D) - .8, Math.max(1.5, (it.w / 2 + .22) / Math.tan(hf / 2), (it.h / 2 + .72) / Math.tan(v / 2)));
    return { x: it.x + it.nx * d, z: it.z + it.nz * d, yaw: Math.atan2(it.nx, it.nz) };
  }
  function walk(to, quick) {
    const a = roomAt(pos.z), b = roomAt(to.z), pts = [pos.clone()];
    for (let i = a; i !== b; i += Math.sign(b - a)) {   // through the doorways, never the walls
      const z = -(Math.min(i, i + Math.sign(b - a)) + .5) * STEP, s = Math.sign(b - a);
      pts.push(new THREE.Vector3(0, EYE, z + s * 1.1), new THREE.Vector3(0, EYE, z - s * 1.1));
    }
    pts.push(new THREE.Vector3(to.x, EYE, to.z));
    let len = 0; for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
    if (CALM) { pos.copy(pts.at(-1)); look.yaw = to.yaw ?? look.yaw; look.pitch = 0; return; }
    const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(...pts);
    glide = { t0: performance.now(), dur: quick ? 500 + len * 130 : Math.min(5200, 900 + len * 170), curve, far: a !== b, yaw0: look.yaw, yaw1: to.yaw, pitch0: look.pitch };
  }
  function go(i) {
    i = (i + items.length + 1) % (items.length + 1);   // past the last piece comes the entrance again
    at = i === items.length ? -1 : i;
    walk(at < 0 ? { x: 0, z: D / 2 - 1.6, yaw: 0 } : spot(items[at])); panel(); hint();
  }

  // ---------- the strip at the bottom ----------
  const prices = new Map();
  if (!HALL && C.chain === 'ethereum') forSale().then((d) => {
    for (const l of (d?.eth?.collections || []).find((c) => c.id === C.id)?.listings || []) prices.set(`${l.contract}/${l.token}`, l);
    panel();
  });
  function panel() {
    const b = $('collect'), p = items[at]?.p; b.onclick = null;
    if (!p) {
      $('pCount').textContent = HALL ? `${P.length} pieces` : C.pieces.length > P.length ? `${P.length} of ${num(C.pieces.length)} pieces hung` : C.editions ? supplyText(C) : `${P.length} ${P.length === 1 ? 'piece' : 'pieces'}`;
      $('pTitle').textContent = C.title; b.textContent = HALL ? 'See the list' : 'Collect'; b.href = HALL ? './' : `work.html?c=${encodeURIComponent(C.id)}#buy`; b.removeAttribute('target'); return;
    }
    $('pCount').textContent = p[8] || `${at + 1} of ${P.length}`; $('pTitle').textContent = p[1] || `#${p[0]}`;
    if (HALL) { b.textContent = 'Go in'; b.href = `gallery.html?c=${encodeURIComponent(p[9] || p[0])}`; b.removeAttribute('target'); return; }
    const l = prices.get(`${(p[7] || C.contract || '').toLowerCase()}/${p[0]}`);
    b.textContent = l ? `Buy · ${price(l.price, l.unit)}${l.buy ? '' : ' ↗'}` : 'Collect';
    b.href = l ? l.url : p[0] ? pieceUrl(C.chain, p[7] || C.contract, p[0]) : `work.html?c=${encodeURIComponent(C.id)}#buy`; b.target = '_blank';
    if (l?.buy) b.onclick = (e) => { e.preventDefault(); buyHere({ title: p[1], collection: C.title, still: p[2], moving: p[4], l }); };
  }

  // ---------- controls: drag to look, tap a piece or the floor, arrows, WASD, wheel ----------
  $('next').addEventListener('click', () => go(at + 1));
  $('prev').addEventListener('click', () => go(at < 0 ? items.length - 1 : at - 1));
  const keys = new Set(), MOVE = { w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const key = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey) return;
    if (e.key === 'ArrowRight') go(at + 1);
    else if (e.key === 'ArrowLeft') go(at < 0 ? items.length - 1 : at - 1);
    else if (MOVE[key(e)]) { keys.add(key(e)); glide = null; hint(); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => keys.delete(key(e))); addEventListener('blur', () => keys.clear());
  function step(fx, fz) {   // fx right, fz back, in metres, from where you face
    const s = Math.sin(look.yaw), c = Math.cos(look.yaw), x = pos.x + fx * c + fz * s, z = pos.z - fx * s + fz * c;
    if (ok(x, pos.z)) pos.x = x; if (ok(pos.x, z)) pos.z = z;
    if (at >= 0) { at = -1; panel(); }
  }
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); glide = null; step(0, Math.max(-.5, Math.min(.5, e.deltaY * .004))); hint(); }, { passive: false });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    if (drag.moved < 8) return;
    if (glide) { glide.yaw1 = undefined; glide.free = true; }
    look.yaw += dx * .0045; look.pitch = Math.max(-.7, Math.min(.7, look.pitch + dy * .003)); hint();
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    const tap = drag.moved < 8; drag = null; if (!tap) return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects([...rooms.map((R) => R.group), ...floorHit], true)[0];
    if (!hit) return;
    const it = hit.object.userData.it;
    if (it) { if (it.index === at && HALL) location.href = $('collect').href; else go(it.index); }
    else if (floorHit.includes(hit.object) && ok(hit.point.x, hit.point.z)) { at = -1; panel(); walk({ x: hit.point.x, z: hit.point.z }, true); hint(); }
  });
  if (matchMedia('(pointer: fine)').matches) $('hint').textContent = 'Click a piece or the floor to walk · drag to look · W A S D works too';
  const hintTimer = setTimeout(hint, 7000);
  function hint() { $('hint').classList.add('gone'); clearTimeout(hintTimer); }
  addEventListener('themechange', () => location.reload());

  // ---------- frames ----------
  function resize() {
    const w = innerWidth, h = Math.max(1, innerHeight - document.querySelector('.room-bar').offsetHeight);
    renderer.setSize(w, h, false); canvas.style.height = `${h}px`;
    camera.aspect = w / h; camera.fov = w < h ? 70 : 56; camera.updateProjectionMatrix();
  }
  addEventListener('resize', () => { resize(); if (at >= 0 && !glide) { const s = spot(items[at]); pos.set(s.x, EYE, s.z); } });
  resize();
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, smooth = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
  let last = performance.now(), slow = 0;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(.05, (now - last) / 1000);
    // a phone that can't keep up gets a slightly softer picture, not a stutter
    if (now - last > 30 && now - last < 200) slow++; else slow = Math.max(0, slow - .5);
    if (slow > 40 && ratio > 1) { ratio = Math.max(1, ratio - .5); renderer.setPixelRatio(ratio); resize(); slow = 0; }
    last = now;
    if (glide) {
      const g = glide, t = Math.min(1, (now - g.t0) / g.dur), k = ease(t);
      g.curve.getPointAt(k, pos);
      if (!g.free) {
        if (g.far) {   // look where you are going, then turn to the piece
          const ahead = g.curve.getPointAt(Math.min(1, k + .06)), mid = k < .9 ? Math.atan2(pos.x - ahead.x, pos.z - ahead.z) : g.mid ?? g.yaw0; g.mid = mid;
          const a = turn(g.yaw0, mid); let y = g.yaw0 + (a - g.yaw0) * smooth(0, .25, t);
          if (g.yaw1 !== undefined) y += (turn(y, g.yaw1) - y) * smooth(.66, 1, t);
          look.yaw = y;
        } else if (g.yaw1 !== undefined) look.yaw = g.yaw0 + (turn(g.yaw0, g.yaw1) - g.yaw0) * k;
        if (g.yaw1 !== undefined) look.pitch = g.pitch0 * (1 - k);
      }
      if (t >= 1) glide = null;
    } else if (keys.size) {
      let x = 0, z = 0; for (const q of keys) { x += MOVE[q][0]; z += MOVE[q][1]; }
      const l = Math.hypot(x, z) || 1; step(x / l * 3.4 * dt, z / l * 3.4 * dt);
    }
    enter(roomAt(pos.z));
    camera.position.set(pos.x, EYE, pos.z); camera.rotation.set(look.pitch, look.yaw, 0);
    renderer.render(scene, camera);
  });
  document.addEventListener('visibilitychange', () => { for (const it of items) if (it.video) document.hidden ? it.video.pause() : it.video.play().catch(() => {}); });
  panel(); $('loading').hidden = true;
  walk({ x: 0, z: D / 2 - 1.6, yaw: 0 });
  window.__room = { renderer, rooms, items, go, pos, look, get at() { return at; }, get ratio() { return ratio; } };
}
