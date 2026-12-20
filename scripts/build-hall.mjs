// Builds data/hall.json: the extra rooms of the walk-in main hall (gallery.html with no ?c=).
// After the room of covers, the hall keeps going with a few pieces from every collection, mixed,
// only pieces with their own clip or picture on this site (nothing loads from a live inscription).
// A picked clip with no still gets one cut from it here (400px, like scripts/build-stills.py).
//   node scripts/build-hall.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const PER = 6, FEW = { 'fiat-mafia': 2 };   // Fiat Mafia pieces look alike, so only a couple
const ctx = {}; new Function('window', fs.readFileSync('data/index.js', 'utf8'))(ctx);
const picks = [];
function stillFor(clip) {
  const out = clip.replace('art/previews/', 'art/stills/').replace('.loop.mp4', '.mp4').replace('.mp4', '.jpg');   // same name stillOf() asks for
  if (fs.existsSync(out)) return;
  fs.mkdirSync(out.replace(/\/[^/]+$/, ''), { recursive: true });
  const len = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip]).toString()) || 0;
  execFileSync('ffmpeg', ['-v', 'fatal', '-y', '-ss', (len * .4).toFixed(2), '-i', clip, '-frames:v', '1', '-vf', "scale='min(400,iw)':-2:flags=lanczos,format=yuvj420p", '-q:v', '5', out]);
  made++;
}
let made = 0;
for (const w of ctx.WORKS.filter((w) => w.chain !== 'tezos')) {
  const d = JSON.parse(fs.readFileSync(`data/${w.id}.json`, 'utf8'));
  const clip = (p) => /^art\/previews\/.+\.mp4$/.test(p[4] || '') && fs.existsSync(p[4]);
  const pic = (p) => p[2] && !/^https?:/.test(p[2]) && fs.existsSync(p[2]);
  const ok = d.pieces.filter((p) => clip(p) || pic(p));
  const n = Math.min(FEW[w.id] ?? PER, ok.length), step = ok.length / Math.max(n, 1);
  picks.push(Array.from({ length: n }, (_, i) => ok[Math.floor(i * step)])
    .map((p) => (clip(p) && stillFor(p[4]), [p[0], p[1], clip(p) ? p[2] : p[2], p[3], clip(p) ? p[4] : '', 'still', '', p[7] || '', d.title, w.id])));
}
const out = []; for (let i = 0; i < PER; i++) for (const list of picks) if (list[i]) out.push(list[i]);
fs.writeFileSync('data/hall.json', JSON.stringify(out));
console.log(`${made} stills made; ${out.length} pieces from ${picks.filter((l) => l.length).length} collections → data/hall.json`);
