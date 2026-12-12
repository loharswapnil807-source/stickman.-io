// Verify a built game directory: boots, runs, no page errors, no outbound links
// in portal builds, responsive on mobile. Usage: node tools/verify-build.mjs <dir>
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: node tools/verify-build.mjs <dir>');
  process.exit(1);
}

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
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    if (res.headersSent) return;
    res.writeHead(404); res.end('not found');
  }
});

await new Promise(r => server.listen(0, r));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/`;

const failures = [];
const ok = (name, cond) => {
  if (cond) console.log(`  PASS  ${name}`);
  else { console.log(`  FAIL  ${name}`); failures.push(name); }
};

const browser = await chromium.launch();

// Stub platform SDKs so portal event hooks can be tested deterministically
// without depending on live CDN availability.
const STUB = {
  poki: `window.__sdkLog = window.__sdkLog || [];
  window.PokiSDK = {
    init: async () => { window.__sdkLog.push('init'); },
    gameLoadingFinished: () => window.__sdkLog.push('loadingFinished'),
    gameplayStart: () => window.__sdkLog.push('gameplayStart'),
    gameplayStop: () => window.__sdkLog.push('gameplayStop'),
    commercialBreak: async () => {},
    rewardedBreak: async () => {},
  };`,
  crazygames: `window.__sdkLog = window.__sdkLog || [];
  window.CrazyGames = { SDK: { init: async () => { window.__sdkLog.push('init'); },
    game: { gameplayStart: () => window.__sdkLog.push('gameplayStart'),
            gameplayStop: () => window.__sdkLog.push('gameplayStop') } } };`,
}[process.env.VARIANT];

async function runViewport(label, width, height, isMobile, hasTouch) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile, hasTouch,
    userAgent: isMobile
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : undefined,
  });
  const page = await context.newPage();

  if (STUB) {
    await page.route('**/*poki-sdk.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: STUB }));
    await page.route('**/*crazygames-sdk-v3.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: STUB }));
  }

  const errors = [];
  const external = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    const u = r.url();
    // Stubbed SDK requests don't count as third-party traffic for this check.
    if (u.includes('poki-sdk.js') || u.includes('crazygames-sdk-v3.js')) return;
    if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u);
  });

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1200);

  const boot = await page.evaluate(() => ({
    menuHidden: document.querySelector('#menu-screen')?.classList.contains('hidden') ?? false,
    title: document.title,
    canvas: !!document.querySelector('canvas'),
  }));
  ok(`${label}: page title`, /Paper Fury/.test(boot.title));
  ok(`${label}: canvas present`, boot.canvas);
  ok(`${label}: no page errors`, errors.length === 0);
  if (errors.length) console.log('         errors:', errors.slice(0, 3));

  // Capture the SDK log before the player does anything (portal builds).
  const prePlayLog = STUB ? await page.evaluate(() => window.__sdkLog || []) : null;

  // Start a run and confirm the HUD comes up.
  await page.getByRole('button', { name: /LET’S MAKE A SCENE/i }).click().catch(() => {});
  await page.waitForTimeout(800);
  const hud = await page.evaluate(() => ({
    hudHidden: document.querySelector('#game-hud')?.classList.contains('hidden') ?? null,
    text: document.body.innerText,
  }));
  ok(`${label}: HUD visible after start`, hud.hudHidden === false);
  ok(`${label}: game text present`, /STAMINA|WAVE/i.test(hud.text));

  // Mobile: no horizontal scroll, touch controls available.
  if (isMobile) {
    const m = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      touchVisible: !document.querySelector('#touch-controls')?.classList.contains('hidden'),
    }));
    ok(`${label}: no horizontal scroll`, m.scrollW <= m.innerW + 1);
    ok(`${label}: touch controls visible`, m.touchVisible);
  }

  // Portal builds: no outbound links, no third-party requests, no SW.
  if (process.env.VARIANT && process.env.VARIANT !== 'clean') {
    const links = await page.evaluate(() =>
      [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
    const outbound = links.filter(h => h && /^https?:\/\//.test(h) && !h.startsWith('http://127.0.0.1'));
    ok(`${label}: no outbound links`, outbound.length === 0);
    ok(`${label}: no third-party requests`, external.length === 0);
    const sw = await page.evaluate(async () => !!(await navigator.serviceWorker?.getRegistration()));
    ok(`${label}: no service worker`, sw === false);
  }

  // Portal event hooks: gameplayStart on first input, gameplayStop on pause,
  // and no back-to-back duplicate events.
  if (STUB) {
    ok(`${label}: no gameplayStart on load`, !prePlayLog.includes('gameplayStart'));

    await page.waitForTimeout(600);
    const afterStart = await page.evaluate(() => (window.__sdkLog || []));
    ok(`${label}: gameplayStart fired`, afterStart.includes('gameplayStart'));

    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const afterStop = await page.evaluate(() => (window.__sdkLog || []));
    ok(`${label}: gameplayStop on pause`, afterStop.includes('gameplayStop'));

    const seq = await page.evaluate(() => window.__sdkLog || []);
    const duplicates = seq.some((v, i) => i > 0 && v === seq[i - 1] && v !== 'init');
    ok(`${label}: no consecutive duplicate SDK events`, !duplicates);
    console.log(`         log: ${seq.join(' → ')}`);
  }

  await context.close();
}

try {
  await runViewport('desktop', 1440, 900, false, false);
  await runViewport('mobile', 390, 844, true, true);
  await runViewport('tablet-landscape', 1024, 768, true, true);
} finally {
  await browser.close();
  server.close();
}

console.log(failures.length === 0 ? '\nVERIFY: PASS' : `\nVERIFY: FAIL (${failures.length})`);
process.exit(failures.length === 0 ? 0 : 1);
