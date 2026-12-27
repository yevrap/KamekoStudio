// make-icons.mjs — draws the home-screen icon in every size it's needed.
//
// To change the icon: put a square picture in shared/icons/ as source.svg or
// source.png (1024×1024 is plenty; a PNG wins if both are there), then run
//   node scripts/make-icons.mjs && node scripts/bump-version.js
// Fill the whole square: phones round the corners themselves.
//
// icon-maskable-512.png is for Android, which may cut the icon to a circle. It
// has the same picture at 90% with its edge colors carried outward, so
// everything in the picture's middle 88% survives the cut.
//
// Needs `npm install` once, and Google Chrome (or CHROME_PATH).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'shared', 'icons');
const png = path.join(DIR, 'source.png');
const [file, type] = fs.existsSync(png) ? [png, 'image/png'] : [path.join(DIR, 'source.svg'), 'image/svg+xml'];
const src = 'data:' + type + ';base64,' + fs.readFileSync(file).toString('base64');

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new'
});
const page = await browser.newPage();
for (const size of [180, 192, 512]) {
  await page.setViewport({ width: size, height: size });
  await page.setContent('<body style="margin:0;background:#0a0a14"><img src="' + src +
    '" style="display:block;width:100vw;height:100vh;object-fit:cover">', { waitUntil: 'load' });
  await page.screenshot({ path: path.join(DIR, 'icon-' + size + '.png') });
  console.log('icon-' + size + '.png');
}

await page.setViewport({ width: 512, height: 512 });
await page.setContent('<body style="margin:0"><canvas width="512" height="512" style="display:block"></canvas>');
await page.evaluate(async src => {
  const img = new Image();
  img.src = src;
  await img.decode();
  const ctx = document.querySelector('canvas').getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const size = 512, margin = 26, inner = size - 2 * margin;
  const w = img.naturalWidth, h = img.naturalHeight;
  // The outermost pixel of each side and corner, stretched over the margin.
  const spans = n => [[0, 1, 0, margin + 1], [0, n, margin, inner], [n - 1, 1, size - margin - 1, margin + 1]];
  for (const [sx, sw, dx, dw] of spans(w)) {
    for (const [sy, sh, dy, dh] of spans(h)) ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }
  ctx.drawImage(img, margin, margin, inner, inner);
}, src);
await page.screenshot({ path: path.join(DIR, 'icon-maskable-512.png') });
console.log('icon-maskable-512.png');
await browser.close();
