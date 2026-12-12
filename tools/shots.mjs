// Capture store screenshots from the clean build.
// Usage: node tools/shots.mjs <buildDir> <outDir>
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const dir = process.argv[2] || 'dist/clean';
const outDir = process.argv[3] || 'docs/screenshots';

const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png',
};
const server = createServer(async (req, res) => {
  try {
    const p = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = normalize(join(dir, p === '/' ? 'index.html' : p));
    if (!file.startsWith(dir)) { res.writeHead(403); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch {
    if (res.headersSent) return;
    res.writeHead(404); res.end('not found');
  }
});
await new Promise(r => server.listen(0, r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'load' });
await page.waitForTimeout(1200);

// 1. Menu
await page.screenshot({ path: `${outDir}/01-menu.png` });

// 2. Dojo / tutorial
await page.getByRole('button', { name: /Enter the dojo/i }).click().catch(() => {});
await page.waitForTimeout(600);
await page.screenshot({ path: `${outDir}/02-dojo.png` });
await page.getByRole('button', { name: /Back|Return|close/i }).first().click().catch(() => {});
await page.waitForTimeout(400);

// 3. Gameplay
await page.getByRole('button', { name: /LET’S MAKE A SCENE/i }).click().catch(() => {});
await page.waitForTimeout(1200);
// Type the current word so combat is visibly underway.
const word = await page.locator('#word').innerText().catch(() => '');
if (word) { await page.keyboard.type(word).catch(() => {}); await page.waitForTimeout(700); }
await page.screenshot({ path: `${outDir}/03-gameplay.png` });

// 4. Pause / settings panel (UI detail shot)
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(500);
await page.screenshot({ path: `${outDir}/04-pause.png` });

await browser.close();
server.close();
console.log('screenshots written to', outDir);
