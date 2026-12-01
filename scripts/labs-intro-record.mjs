// Records the Strange Labs intro to an mp4: frames from the page's render(t), sound rendered offline by the page's own music().
//   node scripts/labs-intro-record.mjs "<out.mp4>" [width height]      SND=bell or SND=runner in front picks another sound
// Needs the `strange-labs` preview server on :8964 (serves sites/strange-labs), Playwright (borrowed from
// ~/Projects/solemns-studio) and ffmpeg.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/Users/strangersolemn/Projects/solemns-studio/')('playwright');
const FPS = 30, OUT = process.argv[2], W = +process.argv[3] || 1920, H = +process.argv[4] || 1080, URL = 'http://localhost:8964/intro/', SND = process.env.SND ? '&snd=' + process.env.SND : '';
if (!OUT) { console.error('give the output file'); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'labs-intro-')), wav = path.join(tmp, 'intro.wav');
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=metal'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.error('page error:', e.message));

// 1. sound
await page.goto(URL + '?rec=' + Date.now() + SND, { waitUntil: 'load' });
await page.waitForFunction(() => window.render, null, { timeout: 60000 });
const pcm = await page.evaluate(async () => {
  let ctx; const SR = 48000;
  window.AudioContext = function () { ctx = new OfflineAudioContext(2, Math.ceil(SR * (window.introLength + 1)), SR); ctx.resume = () => Promise.resolve(); return ctx; };
  document.getElementById('play').click();
  const b = await ctx.startRendering(), off = Math.round(0.12 * SR), n = Math.round(window.introLength * SR);   // the music starts 0.12 s in
  const out = new Int16Array(n * 2);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) out[i * 2 + c] = Math.max(-1, Math.min(1, d[i + off] || 0)) * 32767; }
  let s = ''; const u8 = new Uint8Array(out.buffer); for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768));
  return { b64: btoa(s), len: window.introLength };
});
const raw = Buffer.from(pcm.b64, 'base64'), hdr = Buffer.alloc(44);
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + raw.length, 4); hdr.write('WAVEfmt ', 8); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22);
hdr.writeUInt32LE(48000, 24); hdr.writeUInt32LE(48000 * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36); hdr.writeUInt32LE(raw.length, 40);
fs.writeFileSync(wav, Buffer.concat([hdr, raw]));
console.log('sound', pcm.len.toFixed(2), 's');

// 2. pictures
await page.goto(URL + '?t=0&rec=' + Date.now() + SND, { waitUntil: 'load' });
await page.waitForFunction(() => window.render, null, { timeout: 60000 });
const N = Math.ceil(pcm.len * FPS) + 8;   // a few black frames at the end
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-i', wav,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-af', 'apad', '-shortest', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f++) {
  await page.evaluate((t) => window.render(t), Math.min(f / FPS, pcm.len));
  const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
}
ff.stdin.end(); await new Promise((r) => ff.on('close', r));
await browser.close(); fs.rmSync(tmp, { recursive: true, force: true });
console.log('done', OUT);
