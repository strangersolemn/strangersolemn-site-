// Strange Labs intro. A flight through a Bitcoin coin and the collections that sit under Strange Labs.
// Everything is a flat cut-out placed at a depth; the camera only ever moves forward (then rewinds).
// render(t) draws the frame for time t in seconds and depends on nothing else, so it can be played or captured.
(function () {
'use strict';
var canvas = document.getElementById('c'), gl = canvas.getContext('webgl2', { antialias: true, alpha: false, premultipliedAlpha: true });
var ui = document.getElementById('ui'), playBtn = document.getElementById('play'), msg = document.getElementById('msg');
if (!gl) { msg.textContent = 'This browser cannot play the intro.'; return; }

// ---------- timing: a five-second sting, on a grid of 16th notes at Blockrunner's 174 beats a minute ----------
//   the coins gather and merge -> boom: through the coin -> five worlds packed edge to edge with art, a kick into each
//   -> low hit: the wall of everything -> zoom all the way back out -> boom: the logo, and it powers down
var BEAT = 60 / 123, STEP = BEAT / 4, HOP = 4, NW = 5;   // The Acid Family's tempo; HOP: 16ths per world (one beat)
var T_IN = 4 * STEP,                 // through the coin (0.49 s)
    T_HOLD = T_IN + NW * HOP * STEP, // the wall (2.93 s)
    T_BACK = T_HOLD + 4 * STEP,      // the last bass note: the zoom out starts (3.41 s)
    T_LOGO = T_BACK + 4 * STEP,      // back outside: the logo, on the ACID hit (3.90 s)
    T_OFF = T_LOGO + 6 * STEP,       // the logo switches off (4.63 s)
    T_END = T_OFF + 0.5,
    Q = T_IN / 1.739;                // the opening was first timed for a 1.739 s lead-in; Q squeezes it
// ---------- depth: one world is WL units long ----------
var D_COIN = 12, D0 = 12.5, WL = 22, D_STOP = D0 + WL * NW, D_WALL = D_STOP + 26, FOCAL = 1.8;

var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
var sm = function (a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
var mix = function (a, b, k) { return a + (b - a) * k; };
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }

function flight(t) { var s = clamp((t - T_IN) / (T_HOLD - T_IN), 0, 1); return mix(D0, D_STOP, 1 - Math.pow(1 - s, 1.2)); }
function camDepth(t) {
  var ti = t / Q;
  if (ti < 0.95) return ti * 0.3;
  if (t < T_IN) { var e = (ti - 0.95) / (1.739 - 0.95); return mix(0.285, D0, e * e * e); }
  if (t < T_HOLD) return flight(t);
  if (t < T_BACK) return D_STOP + (t - T_HOLD) * 2.5;   // a drift on the wall
  if (t < T_LOGO) { var b = (t - T_BACK) / (T_LOGO - T_BACK), top = D_STOP + (T_BACK - T_HOLD) * 2.5; b = b < .5 ? 4 * b * b * b : 1 - Math.pow(-2 * b + 2, 3) / 2; return mix(top, 0, b); }
  return 0;
}
// the colour of the world the camera is in
var INK = hex('#0f1012'), WHITE = hex('#f3f1ea'), DARK = hex('#0a0a10'), NIGHT = hex('#06060c');
var BG = [[0, INK], [10.5, INK], [13.5, WHITE]];   // build() adds each world's colour
function bgAt(z) { for (var i = 1; i < BG.length; i++) if (z < BG[i][0]) { var a = BG[i - 1], b = BG[i], k = (z - a[0]) / (b[0] - a[0]); return [mix(a[1][0], b[1][0], k), mix(a[1][1], b[1][1], k), mix(a[1][2], b[1][2], k)]; } return NIGHT; }

// ---------- shaders ----------
var VS = '#version 300 es\nin vec2 a;uniform vec2 C,H;uniform float R,AS;out vec2 v;void main(){v=a*.5+.5;vec2 p=a*H;float c=cos(R),s=sin(R);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);gl_Position=vec4(C+vec2(p.x/AS,p.y),0.,1.);}';
var FS = ['#version 300 es', 'precision highp float;in vec2 v;out vec4 o;',
  'uniform sampler2D T;uniform int M;uniform vec4 U;uniform float B,A,FG,HO,TL,ED,FX,I,SD,AS;uniform vec3 F,K,EC;',
  'void main(){',
  ' vec2 uv=vec2(FX>.5?1.-v.x:v.x,1.-v.y);float m=max(abs(uv.x-.5),abs(uv.y-.5))*2.;',
  ' if(M==0){',                                           // a picture, blurred by distance, hazed towards the world colour
  '  vec2 q=TL>1.?fract(uv*TL):uv;vec2 st=U.xy+q*U.zw;float l=B*5.5;vec2 r=U.zw*B*.014;',
  '  vec4 c=(texture(T,st,l)*2.+texture(T,st+vec2(r.x,0.),l)+texture(T,st-vec2(r.x,0.),l)+texture(T,st+vec2(0.,r.y),l)+texture(T,st-vec2(0.,r.y),l))/6.;',
  '  c.rgb*=K;if(ED>0.&&m>1.-ED)c=vec4(EC,1.);if(HO>0.)c*=step(HO,m);',
  '  c.rgb=mix(c.rgb,F*c.a,FG);o=c*A;',
  ' }else if(M==1){',                                     // a glow with rays
  '  vec2 p=v*2.-1.;float r=length(p),an=atan(p.y,p.x);',
  '  float ry=pow(abs(sin(an*3.+SD)),10.)+.6*pow(abs(sin(an*5.-SD*2.)),14.);',
  '  float g=(exp(-r*5.)*1.4+ry*exp(-r*2.6)*.55)*smoothstep(1.,.6,r);o=vec4(K*g*I,0.);',
  ' }else if(M==2){vec3 c=mix(K,F,FG);o=vec4(c,1.)*A;',  // a flat panel
  ' }else{',                                              // speed lines
  '  vec2 p=v*2.-1.;p.x*=AS;float r=length(p),an=atan(p.y,p.x);',
  '  float n=fract(sin(floor(an*70.)*91.7+SD)*43758.5);o=vec4(K*smoothstep(.72,1.,n)*smoothstep(.12,1.2,r)*I,0.);',
  ' }}'].join('\n');
function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
var prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
var U = {}; 'C H R AS T M U B A FG HO TL ED FX I SD F K EC'.split(' ').forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
var loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
gl.enable(gl.BLEND); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

function texFrom(src) {
  var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function load(name) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(texFrom(im)); }; im.onerror = function () { no(new Error('could not load ' + name)); }; im.src = 'assets/' + name; }); }
function draw2d(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return texFrom(c); }
var FONT = '"Helvetica Neue",Helvetica,Arial,sans-serif';
function title(text, color) { return draw2d(1024, 192, function (x, w, h) { x.fillStyle = color; x.font = '700 132px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 6, w - 40); }); }

// ---------- pictures made here ----------
var coinTex = draw2d(512, 512, function (x) {   // the Bitcoin mark: an orange coin with a tilted white B and its two strokes
  x.fillStyle = '#f7931a'; x.beginPath(); x.arc(256, 256, 250, 0, 7); x.fill();
  x.translate(256, 256); x.rotate(0.24); x.fillStyle = '#fff'; x.font = '700 330px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('B', 6, 14);
  [-52, 6].forEach(function (dx) { x.fillRect(dx, -168, 34, 60); x.fillRect(dx, 122, 34, 60); });
});

// ---------- the scene ----------
var layers = [], tex = {}, M = null, AMBER = hex('#f5a623'), HOT = hex('#ff4a12'), ONE = [1, 1, 1];
function add(o) { o.w = o.w || 1; o.h = o.h || o.w; o.x = o.x || 0; o.y = o.y || 0; layers.push(o); return o; }
// the kicks: one into each world, one on the wall. The pieces pump towards you on each.
var BASS = []; (function () { for (var k = 0; k <= NW; k++) BASS.push(T_IN + k * HOP * STEP); })();
function pump(t) { var p = 0; for (var i = 0; i < BASS.length; i++) { var g = t - BASS[i]; if (g >= 0 && g < 0.8) p += sm(0, 0.035, g) * Math.exp(-g * 7); } return Math.min(p, 1.2); }
function build() {
  var r = rng(7), i, keys = function (k) { return M[k].map(function (f) { return f.replace('.webp', ''); }); };
  // Each world is a tunnel of pieces: rings of them all the way in, so the frame is full from edge to middle, a big piece
  // in the middle at the far end, and a flat back wall in the world's colour that hides the next world until we go through it.
  var worlds = [
    { bg: '#f3f1ea', pics: keys('crowd').slice(0, 24), w: 5.6, rad: 3.3, gate: 'c24', gy: 1.5, gw: 11 },                                   // The Ord Lot
    { bg: '#0f1012', pics: keys('trollbox'), w: 4.3, rad: 3.1, fb: 30 / 7, gate: 'tb0', gw: 8.5 },                                          // Trollbox
    { bg: '#d8400e', pics: keys('party'), w: 4, rad: 3.1, edge: 0.035, ec: ONE, rot: 0.5, bob: 1, gate: 'p3', gw: 8.5 },                    // Block Party
    { bg: '#0a0a10', pics: [].concat(keys('editions'), keys('gamma'), keys('masters')), w: 4.2, rad: 3.1, edge: 0.025, ec: AMBER, glow: keys('clocks'), gate: 'gp0', gw: 8.5 },   // Editions, Gamma Prints, The Masters, Block Clocks
    { bg: '#06060c', pics: keys('skulls'), w: 4.6, rad: 2.6, addv: 1, wob: 1, tunnel: 1 }];                                                 // Doom in a gl1tch tunnel
  worlds.forEach(function (wd, k) {
    var z0 = D0 + k * WL, z1 = z0 + WL, col = hex(wd.bg), P = wd.pics, n = 0, j, q, o;
    if (k) BG.push([z0 - 0.6, BG[BG.length - 1][1]], [z0 + 0.6, col]);
    for (j = 0; z0 + 1.6 + j * 2 < z1 - 2.6; j++) for (q = 0; q < 5; q++) {
      var an = j * 0.9 + q * Math.PI * 2 / 5 + (r() - .5) * 0.4, rad = wd.rad + r() * 1.3;
      o = { t: tex[P[n++ % P.length]], d: z0 + 1.6 + j * 2 + r() * 1.2, x: Math.cos(an) * rad * 1.6, y: Math.sin(an) * rad, w: wd.w + r() * 1.2, edge: wd.edge, ec: wd.ec, addv: wd.addv };
      if (wd.rot) o.rot = (r() - .5) * wd.rot; if (wd.bob) o.bob = n; if (wd.wob) o.wob = n; if (wd.fb) { o.fb = wd.fb; o.ph = n * 1.7; }
      add(o);
    }
    if (wd.glow) for (j = 0; j < 10; j++) add({ t: tex[wd.glow[j % wd.glow.length]], d: z0 + 3 + j * 1.7, x: (j % 2 ? 1 : -1) * (5.5 + r() * 3), y: (r() - .5) * 6, w: 5, addv: 1, a: 0.8 });
    if (wd.tunnel) for (j = 0; z0 + 1 + j * 2.4 < z1 + 6; j++) add({ t: tex['g' + (j % 6)], d: z0 + 1 + j * 2.4, w: 17, hole: 0.6, tile: 3, fb: 6 + (j % 3) * 2, ph: j, addv: 1, a: 0.6 });
    if (wd.gate) {
      o = { t: tex[wd.gate], d: z1 - 1.2, x: 0, y: wd.gy || 0, w: wd.gw, edge: wd.edge, ec: wd.ec }; if (wd.fb) { o.fb = wd.fb; o.ph = 0; } add(o);
      add({ mode: 2, col: col, d: z1 - 0.5, w: 90, h: 50 });
    }
  });
  BG.push([9999, BG[BG.length - 1][1]]);
  // the wall: 128 pieces at once
  add({ t: tex.wall, d: D_WALL, w: 64, h: 32, wall: 1 });
  layers.sort(function (a, b) { return b.d - a.d; });
}

// ---------- drawing ----------
var W = 1, Hh = 1, AS = 1;
function resize() { var dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } W = canvas.width; Hh = canvas.height; AS = W / Hh; gl.viewport(0, 0, W, Hh); }
function quad(o) {   // o: cx,cy (clip), hw,hh (height units), and the look
  gl.uniform2f(U.C, o.cx, o.cy); gl.uniform2f(U.H, o.hw, o.hh); gl.uniform1f(U.R, o.rot || 0); gl.uniform1f(U.AS, AS);
  gl.uniform1i(U.M, o.mode || 0); gl.uniform1f(U.A, o.a === undefined ? 1 : o.a); gl.uniform1f(U.B, o.blur || 0); gl.uniform1f(U.FG, o.fog || 0);
  gl.uniform1f(U.HO, o.hole || 0); gl.uniform1f(U.TL, o.tile || 1); gl.uniform1f(U.ED, o.edge || 0); gl.uniform1f(U.FX, o.flip ? 1 : 0);
  gl.uniform1f(U.I, o.i === undefined ? 1 : o.i); gl.uniform1f(U.SD, o.seed || 0);
  gl.uniform3fv(U.F, o.fogc || INK); gl.uniform3fv(U.K, o.col || ONE); gl.uniform3fv(U.EC, o.ec || ONE);
  var uv = o.uv || [0, 0, 1, 1]; gl.uniform4f(U.U, uv[0], uv[1], uv[2], uv[3]);
  if (o.t) gl.bindTexture(gl.TEXTURE_2D, o.t);
  if (o.addv) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function render(t) {
  resize();
  var f = AS >= 1 ? FOCAL : FOCAL * Math.max(.62, AS * 1.1);
  var cz = camDepth(t), inside = t > T_IN && t < T_LOGO;
  var cx = Math.sin(t * 0.9) * 0.22 * (inside ? 1 : 0.2), cy = Math.sin(t * 0.7 + 1) * 0.14 * (inside ? 1 : 0.2);
  var bg = bgAt(cz); gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
  var boom = 1 + 0.11 * pump(t), rewind = t > T_BACK && t < T_LOGO, i, L, dist, sc, o, world = sm(D_COIN - 2.2, D_COIN + 0.3, cz);
  for (i = 0; i < layers.length; i++) {
    if (world <= 0) break;
    L = layers[i]; dist = L.d - cz; if (dist < 0.3 || dist > 118) continue;
    sc = f / dist * boom;
    var y = L.y, rot = L.rot || 0, w = L.w, h = L.h;
    if (L.bob !== undefined) y += Math.sin(t / BEAT * Math.PI * 2 + L.bob * 1.7) * 0.18;
    if (L.wob !== undefined) { rot += Math.sin(t * 1.3 + L.wob) * 0.12; y += Math.sin(t * 0.9 + L.wob * 2) * 0.15; }
    var px = (L.x - cx) * sc / AS, py = (y - cy) * sc, hw = w / 2 * sc, hh = h / 2 * sc;
    if (Math.abs(px) - (hw + hh) / AS > 1.05 || Math.abs(py) - (hw + hh) > 1.05) continue;
    var near = 1 - sm(1.2, 6.5, dist), far = sm(34, 95, dist);
    o = { t: L.t, cx: px, cy: py, hw: hw, hh: hh, rot: rot, mode: L.mode || 0, col: L.col, edge: L.edge, ec: L.ec, hole: L.hole, tile: L.tile, flip: L.flip, addv: L.addv,
          blur: clamp(near * 0.9 + far * 0.45 + (rewind ? 0.35 : 0), 0, 1), fogc: bg, fog: L.wall ? 0 : sm(16, 90, dist) * (L.addv ? 0 : 0.8),
          a: world * (L.gate ? 1 - sm(5, 13, dist) : 1) * (L.wall ? 1 - sm(34, 62, dist) : 1) * (L.a === undefined ? 1 : L.a) * sm(0.3, 1.5, dist) * (1 - sm(96, 118, dist)) * (L.addv ? 1 - sm(30, 100, dist) * 0.7 : 1) };
    if (L.fb) { var fr = Math.floor(t * L.fb + L.ph) % 4; o.uv = [(fr % 2) * .5, (fr >> 1) * .5, .5, .5]; }
    quad(o);
  }
  // the coin outside: six, then one, then through it; on the way back it shrinks to a dot
  var out = t > T_BACK, coinA = t < T_IN + 0.12 ? 1 : (t > T_BACK && t < T_LOGO ? 1 : 0), k;
  if (coinA) {
    var dC = D_COIN - cz; if (dC > 0.3) {
      sc = f / dC; var ti = t / Q, merge = sm(0.78, 1.14, ti), heat = out ? sm(T_BACK, T_LOGO, t) : sm(1.05, 1.739, ti), size = 0.8;
      quad({ mode: 1, cx: -cx * sc / AS, cy: -cy * sc, hw: 5 * sc, hh: 5 * sc, col: out ? HOT : AMBER, i: heat * 1.5, seed: t * 0.6, addv: 1 });
      for (k = 0; k < 6; k++) {
        var a = ti < 1.2 ? sm(0.12 + k * 0.07, 0.4 + k * 0.07, ti) * (k ? 1 - sm(1.0, 1.14, ti) : 1) : (k ? 0 : 1); if (a <= 0 || size <= 0) continue;
        quad({ t: coinTex, cx: ((k - 2.5) * 1.15 * (1 - merge) - cx) * sc / AS, cy: -cy * sc, hw: size / 2 * sc, hh: size / 2 * sc, a: a, blur: clamp(1 - dC / 3, 0, 1) * 0.6 });
      }
    }
  }
  // speed lines and the flash as we go through, and again on the way back
  var beat = 0, hit = t >= T_HOLD ? 1 - sm(T_HOLD, T_HOLD + 0.18, t) : 0, h;   // a kick into every world, and the hit on the wall
  for (L = 1; L < NW; L++) { h = T_IN + L * HOP * STEP; if (t >= h) beat += 1 - sm(h, h + 0.22, t); }
  var punch = sm(1.2 * Q, T_IN, t) * (1 - sm(T_IN, T_IN + 0.5, t)) + beat * 0.45, rush = rewind ? Math.sin((t - T_BACK) / (T_LOGO - T_BACK) * Math.PI) : 0;
  if (punch + rush > 0.01) quad({ mode: 3, cx: 0, cy: 0, hw: AS, hh: 1, col: rush > punch ? ONE : [1, .8, .5], i: (punch + rush) * 0.55, seed: Math.floor(t * 30), addv: 1 });
  var flash = sm(T_IN - 0.1, T_IN, t) * (1 - sm(T_IN, T_IN + 0.35, t)) + beat * 0.16 + hit * 0.3;
  if (flash > 0.01) quad({ mode: 2, cx: 0, cy: 0, hw: AS, hh: 1, col: WHITE, a: flash, fogc: WHITE });
  // a black frame just before every 8th note (about every 7 frames), from the coin to the logo, so each beat lands on a picture
  if (t > T_IN + 0.06 && t < T_LOGO - 0.03) { var ph = ((t - T_IN) / (2 * STEP)) % 1; if (ph > 1 - 0.035 / (2 * STEP)) quad({ mode: 2, cx: 0, cy: 0, hw: AS, hh: 1, col: [0, 0, 0], a: 1, fogc: [0, 0, 0] }); }
  // the logo: Solemn's own Strange Labs mark. It slams in on the ACID hit, jumps on each of the four claps, its glow dies,
  // then it switches off like an old screen: down to a line, down to a dot, gone.
  if (t >= T_LOGO) {
    var g = t - T_LOGO, slam = 1 + 0.16 * (1 - sm(0, 0.2, g)), hot = 1 - sm(0.04, 0.72, g), c;
    for (c = 1; c < 4; c++) if (g >= c * STEP) slam += 0.07 * (1 - sm(0, 0.1, g - c * STEP));   // a jump on each clap
    var offV = sm(T_OFF, T_OFF + 0.16, t), offH = sm(T_OFF + 0.14, T_OFF + 0.3, t), gone = sm(T_OFF + 0.3, T_OFF + 0.5, t);
    var flick = g > 0.5 && t < T_OFF ? 0.72 + 0.28 * Math.round(0.5 + 0.5 * Math.sin(g * 61) * Math.sin(g * 17)) : 1;
    var lh = Math.min(0.42, 0.52 * AS) * slam, lw = lh * 658 / 712, sy = 1 - offV * 0.988, sx = 1 - offH * 0.97, vis = (1 - gone) * flick;
    quad({ mode: 1, cx: 0, cy: 0, hw: lh * 3.8, hh: lh * 3.8 * mix(1, 0.2, offV), col: HOT, i: vis * (0.22 + hot * 1.9) * (1 - offH), seed: 2 + t * 0.15, addv: 1 });
    quad({ t: tex.logo, cx: 0, cy: 0, hw: lw * 1.16 * sx, hh: lh * 1.16 * sy, col: [1, .5, .25], blur: 0.85, a: vis * (0.3 + hot * 1.1), addv: 1 });   // a halo in the logo's own shape
    quad({ t: tex.logo, cx: 0, cy: 0, hw: lw * 1.05 * sx, hh: lh * 1.05 * sy, col: [1, .7, .45], blur: 0.5, a: vis * (0.15 + hot * 0.8), addv: 1 });
    quad({ t: tex.logo, cx: 0, cy: 0, hw: lw * sx, hh: lh * sy, a: vis, col: [mix(0.78, 1, hot * 0.6 + 0.4), mix(0.78, 1, hot * 0.6 + 0.4), mix(0.78, 1, hot * 0.6 + 0.4)] });
    if (g < 0.5) quad({ t: tex.logo, cx: 0, cy: 0, hw: lw, hh: lh, col: [1, .9, .8], a: (1 - sm(0, 0.5, g)) * 0.8, addv: 1 });   // white-hot as it lands
    if (offV > 0 && gone < 1) quad({ mode: 2, cx: 0, cy: 0, hw: lw * 1.25 * sx + 0.004, hh: 0.004, col: [1, .93, .86], a: offV * (1 - gone), fogc: WHITE });   // the last line of light
  }
}

// ---------- sound: The Acid Family (Mr 303), ending the way that piece ends ----------
// Mr 303 is on Bitcoin and plays four inscribed samples: his 909 kick, his 909 clap, a hat and the ACID hit. The files in
// assets/snd/ are those inscriptions, byte for byte (kick 73f8110c…, clap edb9b5d5…, hat 83407a1c…, ACID hit cfe7e84e…).
// Tempo (123), the bassline's notes, the drum pattern and every volume are Mr 303's. Its bass synth is Tone.js's MonoSynth;
// here it is rebuilt with plain WebAudio from the same settings (saw, the 200 Hz filter, the envelope, the second filter at
// the end of its 16-bar sweep, distortion 0.3), so it is close to the piece, not a recording of it.
// The cut (his note: "maybe just the last 7 notes"): quiet through the first four worlds, then only the seven bass notes of
// Mr 303's last bar, from the fifth world to the wall. The seventh is the start of the zoom out, and the ACID hit and four
// claps land on the logo. ?snd=drums adds Mr 303's drums from the coin onwards (a kick into each world).
var actx = null, aT0 = 0, sound = false, VOL = 0.95, SND = {}, SNDF = { kick: 'kick.wav', clap: 'clap.wav', hat: 'hat.mp3', acid: 'acid.mp3' };
function loadSounds() {   // decoded once, before Play, so the whole sting can be scheduled in one go
  var OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC) return Promise.resolve();
  var oc = new OC(1, 1, 44100);
  return Promise.all(Object.keys(SNDF).map(function (k) {
    return fetch('assets/snd/' + SNDF[k]).then(function (r) { return r.arrayBuffer(); }).then(function (a) { return new Promise(function (ok) { oc.decodeAudioData(a, function (b) { SND[k] = b; ok(); }, function () { ok(); }); }); }).catch(function () {});
  }));
}
function music() {
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  if (actx) { try { actx.close(); } catch (e) {} }
  actx = new AC(); var out = actx.createGain(), drums = q.get('snd') === 'drums'; out.gain.value = drums ? VOL : VOL * 1.6; out.connect(actx.destination);   // the notes alone can sit louder aT0 = actx.currentTime + 0.12;
  var z = aT0 + T_IN, n, i;   // z: the coin. n counts 16ths from there: bar one is 0..15, Mr 303's last bar is 16..31
  function hit(name, t, db) { if (!SND[name]) return; var s = actx.createBufferSource(), g = actx.createGain(); s.buffer = SND[name]; g.gain.value = Math.pow(10, db / 20); s.connect(g); g.connect(out); s.start(t); }
  // the bassline
  var HZ = { C2: 65.41, A1: 55, B1: 61.74, Eb2: 77.78 }, PAT = ['C2', 'A1', 'B1', 0, 'C2', 0, 'B1', 'C2', 'Eb2', 0, 'A1', 0, 'B1', 0, 'C2', 0];
  var osc = actx.createOscillator(), f1 = actx.createBiquadFilter(), amp = actx.createGain(), vol = actx.createGain(), f2 = actx.createBiquadFilter(), ws = actx.createWaveShaper();
  osc.type = 'sawtooth'; f1.type = 'lowpass'; f1.Q.value = 1; f1.frequency.value = 210; vol.gain.value = Math.pow(10, -10 / 20); f2.type = 'lowpass';
  var curve = new Float32Array(1024), x; for (i = 0; i < 1024; i++) { x = i / 1023 * 2 - 1; curve[i] = Math.abs(x) < 0.001 ? 0 : (33 * x * 20 * Math.PI / 180) / (Math.PI + 30 * Math.abs(x)); } ws.curve = curve;   // Tone's Distortion(0.3)
  osc.connect(f1); f1.connect(amp); amp.connect(vol); vol.connect(f2); f2.connect(ws); ws.connect(out);
  var notes = [], t, pr; for (n = 16; n <= 24; n++) if (PAT[(n + 16) % 16]) notes.push(n);   // the last seven
  notes.forEach(function (n) { t = z + n * STEP; pr = n < 16 ? 14 / 15 : 1; osc.frequency.setValueAtTime(HZ[PAT[(n + 16) % 16]], t); f2.frequency.setValueAtTime(200 + pr * 400 + Math.sin((n + 4) * STEP * 0.5) * 50, t); f2.Q.setValueAtTime(2 + pr * 2.25, t); });
  // its envelope (attack 0.01, decay 0.4 to 0.3, release 0.4, each note a 16th at 0.8), worked out every millisecond
  var len = 29 * STEP + 0.6, N = Math.ceil(len * 1000), env = new Float32Array(N), v = 0, v0 = 0, on = -1, k = 0, e, step = 1 - Math.exp(-0.001 / (Math.log(1.4) / Math.log(200)));
  for (i = 0; i < N; i++) {
    if (k < notes.length && i / 1000 >= (notes[k] + 4) * STEP) { on = (notes[k] + 4) * STEP; v0 = v; k++; }
    if (on >= 0) { e = i / 1000 - on; if (e < 0.01) v = v0 + (0.8 - v0) * e / 0.01; else v += ((e < STEP ? 0.24 : 0) - v) * step; }
    env[i] = v;
  }
  amp.gain.setValueAtTime(0, aT0); amp.gain.setValueCurveAtTime(env, z - 4 * STEP, len); osc.start(z - 4 * STEP); osc.stop(z - 4 * STEP + len);
  // the drums, at Mr 303's volumes
  if (drums) {
    for (n = -2; n < 32; n += 4) hit('hat', z + n * STEP, -12);                           // off every beat
    for (n = 0; n <= 24; n += 4) hit('kick', z + n * STEP, -5);                          // into each world, the wall, the zoom out
    hit('kick', z + 2 * STEP, -5);                                                       // the extra kick that opens his track
    hit('clap', z + 4 * STEP, -8); hit('clap', z + 12 * STEP, -8); hit('clap', z + 20 * STEP, -8);   // the last of these is on the wall
  }
  for (n = 28; n < 32; n++) hit('clap', z + n * STEP, -8);                               // the ending: four claps
  hit('acid', z + 28 * STEP, 10);                                                        // and the ACID hit, on the logo
  return true;
}

// ---------- loading and playing ----------
var playing = false, t0 = 0, frozen = null, q = new URLSearchParams(location.search);
function frame() {
  if (!playing) return;
  if (sound && actx.state !== 'running' && performance.now() - t0 > 600) sound = false;   // the browser would not start the sound: carry on without it
  var t = sound ? Math.max(0, actx.currentTime - aT0) : (performance.now() - t0) / 1000;
  if (t >= T_END) { playing = false; render(T_END); playBtn.textContent = 'Play again'; msg.innerHTML = '<a class="tiny" href="../">Enter Strange Labs</a>'; ui.classList.remove('off'); return; }
  render(t); requestAnimationFrame(frame);
}
function play(silent) {
  ui.classList.add('off'); playing = true; t0 = performance.now(); sound = false;
  if (!silent) { try { sound = music(); if (sound && actx.resume) actx.resume(); } catch (e) { sound = false; } }
  requestAnimationFrame(frame);
}
playBtn.onclick = function () { play(false); };
window.addEventListener('resize', function () { if (!playing && M) render(frozen === null ? (playBtn.textContent === 'Play again' ? T_END : 0.75 * Q) : frozen); });
fetch('assets/manifest.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (m) {
  M = m; var names = [], done = 0;
  Object.keys(m).forEach(function (k) { [].concat(m[k]).forEach(function (n) { names.push(typeof n === 'string' ? n : n.src); }); });
  return Promise.all(names.map(function (n) { return load(n).then(function (t) { tex[n.replace('.webp', '')] = t; msg.textContent = 'Loading ' + Math.round(++done / names.length * 100) + '%'; }); }).concat(loadSounds()));
}).then(function () {
  build();
  window.render = render; window.introLength = T_END;   // for frame-by-frame capture
  if (q.has('t')) { frozen = parseFloat(q.get('t')); ui.hidden = true; document.getElementById('skip').hidden = true; render(frozen); return; }
  for (var b = 0.4; b < T_END; b += 0.3) render(b);   // draw each part once now, so nothing stutters the first time through
  render(0.75 * Q); msg.textContent = 'Sound on'; playBtn.hidden = false;
  if (q.has('auto')) play(true);
}).catch(function (e) { msg.textContent = 'Could not load the intro: ' + e.message; });
})();
