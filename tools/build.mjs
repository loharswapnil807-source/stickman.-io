// Builds portal-ready zips from the repo using an explicit allowlist.
// Usage: node tools/build.mjs [clean|poki|crazygames]   (default: clean)
// Output: dist/<variant>/ and paper-fury-<variant>.zip with index.html at the zip root.
import { mkdir, copyFile, readFile, writeFile, rm, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const variant = process.argv[2] ?? 'clean';
if (!['clean', 'poki', 'crazygames'].includes(variant)) {
  console.error('Unknown variant:', variant, '(expected clean|poki|crazygames)');
  process.exit(1);
}

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'dist', variant);

// Runtime allowlist: nothing outside this list can ever be packaged.
const FILES = [
  'index.html',
  'style.css',
  'game.js',
  'sw.js',
  'manifest.webmanifest',
  'assets/icon.svg',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'src/content.js',
  'src/engine.js',
  'src/renderer.js',
  'src/audio.js',
  'LICENSE',
];

const PORTAL = variant !== 'clean';

// SDK snippets per platform, injected before the game boots.
const SDK_SCRIPT = {
  poki: '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>',
  crazygames: '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
}[variant];

/** Replace `haystack` with `replacement`, asserting the needle existed. */
function mustReplace(haystack, needle, replacement, label) {
  const exists = needle instanceof RegExp ? needle.test(haystack) : haystack.includes(needle);
  if (!exists) throw new Error(`build: could not find ${label}`);
  return haystack.replace(needle, replacement);
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

for (const f of FILES) {
  await mkdir(path.dirname(path.join(OUT, f)), { recursive: true });
  await copyFile(path.join(ROOT, f), path.join(OUT, f));
}

if (PORTAL) {
  // 1) Remove the outbound GitHub link (Poki/CrazyGames forbid outbound links in builds).
  const indexPath = path.join(OUT, 'index.html');
  let html = await readFile(indexPath, 'utf8');
  const linkMarker = 'MAKE IT YOURS';
  if (!html.includes(linkMarker)) throw new Error('build: GitHub link marker not found');
  html = mustReplace(
    html,
    /<a href="https:\/\/github\.com[^"]*"[^>]*>[\s\S]*?<\/a>/,
    '<span class="build-note">Paper Fury — web build</span>',
    'outbound GitHub anchor',
  );
  // 2) Inject portal stylesheet + boot flag before </head>.
  html = mustReplace(html, '</head>',
    '  <link rel="stylesheet" href="portal.css">\n' +
    (SDK_SCRIPT ? `  ${SDK_SCRIPT}\n` : '') +
    '  <script>window.PORTAL_BUILD = true;</script>\n</head>',
    'portal head injection');
  // 3) Inject portal runtime (SDK adapter + event hooks) before the game script.
  html = mustReplace(html, '<script type="module" src="game.js"></script>',
    '  <script src="portal.js"></script>\n  <script type="module" src="game.js"></script>',
    'portal script injection');
  await writeFile(indexPath, html);

  // 4) Skip service-worker registration on portals (iframes + stale cache risk).
  const gamePath = path.join(OUT, 'game.js');
  let game = await readFile(gamePath, 'utf8');
  const swLine = "if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});";
  if (!game.includes(swLine)) throw new Error('build: service-worker line not found');
  game = mustReplace(game, swLine,
    "if (!window.PORTAL_BUILD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});",
    'service-worker guard');
  await writeFile(gamePath, game);
}

// Portal-only support files (never present in clean builds).
if (PORTAL) {
  await copyFile(path.join(ROOT, 'portal/portal.css'), path.join(OUT, 'portal.css'));
  await copyFile(path.join(ROOT, 'portal/portal.js'), path.join(OUT, 'portal.js'));
}

// Zip with clean paths (no "./" prefix, no enclosing folder).
const zipName = `paper-fury-${variant}.zip`;
const zipPath = path.join(ROOT, zipName);
await rm(zipPath, { force: true });
const entries = ['index.html', 'style.css', 'game.js', 'sw.js', 'manifest.webmanifest', 'assets', 'src', 'LICENSE'];
if (PORTAL) entries.push('portal.js', 'portal.css');
execFileSync('zip', ['-qr', zipPath, ...entries], { cwd: OUT });

const { size } = await stat(zipPath);
console.log(`built ${variant}: ${zipPath} (${(size / 1024).toFixed(1)} KB)`);
