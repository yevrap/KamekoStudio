// make-icons.mjs — draws the home-screen icon in every size it's needed.
//
// To change the icon: put a square picture in shared/icons/ as source.svg or
// source.png (1024×1024 is plenty; a PNG wins if both are there), then run
//   node scripts/make-icons.mjs && node scripts/bump-version.js
// Fill the whole square, and keep the subject inside the middle 80%, because
// phones round or cut off the corners.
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
await browser.close();
