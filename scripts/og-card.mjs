// Render a 1200x630 social card: a real screenshot of the site wrapped in a
// fake browser window. One browser pass, no image editing, no @vercel/og.
//
//   node scripts/og-card.mjs                 -> assets/og/home.png
//   node scripts/og-card.mjs --width 1200 --height 630 --out assets/og/home.png
//
// The site is served from a throwaway local server so the frame renders the
// real page (real fonts, real layout) instead of a stitched image.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};

const W = Number(arg('width', 1200));
const H = Number(arg('height', 630));
const OUT = resolve(ROOT, arg('out', 'assets/og/home.png'));
const SRC = arg('src', ''); // preview another site instead of this repo
const URL_LABEL = arg('url', SRC ? SRC.replace(/^https?:\/\//, '') : 'xarkgg.vercel.app');
const DELAY = Number(arg('delay', 1400));
const THEME = arg('theme', SRC ? 'auto' : 'dark'); // dark | light | auto (follows the page)

// Any installed Chromium works; puppeteer-core does not ship one.
// Override with --executable <path> or PUPPETEER_EXECUTABLE_PATH.
const EXECUTABLE = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  arg('executable', ''),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/data/data/com.termux/files/usr/bin/chromium-browser',
  '/data/data/com.termux/files/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((path) => path && existsSync(path));
if (!EXECUTABLE) throw new Error('No Chromium browser found. Pass --executable <path>.');

// Card chrome per theme. The window furniture has to match the page inside it,
// otherwise a light page sits in a dark frame and reads as a bug.
const THEMES = {
  dark: {
    bg: '#0e0e0f',
    glow: `radial-gradient(120% 70% at 12% 0%, rgba(169,204,236,.08), transparent 62%),
      radial-gradient(90% 60% at 100% 100%, rgba(169,204,236,.06), transparent 60%)`,
    window: '#1b1a1b',
    ring: 'rgba(255,255,255,.13)',
    halo: 'rgba(255,255,255,.015)',
    shadow: 'rgba(0,0,0,.85)',
    chrome: 'linear-gradient(180deg, #242323, #1b1a1b)',
    chromeLine: 'rgba(255,255,255,.13)',
    pill: 'rgba(255,255,255,.055)',
    pillRing: 'rgba(255,255,255,.10)',
    pillText: '#a09d99',
  },
  light: {
    bg: '#f4f1ec',
    glow: `radial-gradient(120% 70% at 12% 0%, rgba(255,255,255,.75), transparent 62%),
      radial-gradient(90% 60% at 100% 100%, rgba(47,94,142,.06), transparent 60%)`,
    window: '#faf8f5',
    ring: 'rgba(57,37,17,.16)',
    halo: 'rgba(0,0,0,.012)',
    shadow: 'rgba(73,55,33,.30)',
    chrome: 'linear-gradient(180deg, #fffdfa, #f2ede6)',
    chromeLine: 'rgba(57,37,17,.16)',
    pill: 'rgba(57,37,17,.05)',
    pillRing: 'rgba(57,37,17,.08)',
    pillText: '#68625d',
  },
};

const T = THEMES[THEME] ?? THEMES.dark;


const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

function serve() {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(ROOT, path === '/' ? 'index.html' : path);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((done) => {
    server.listen(0, '127.0.0.1', () => done({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

// Card geometry, derived from the requested size so other sizes still work.
const pad = Math.round(H * 0.095);          // outer breathing room
const frameW = W - pad * 2;
const chromeH = Math.round(H * 0.064);      // title bar height
const radius = Math.round(H * 0.024);
const cropH = H - pad * 2 - chromeH;        // height of the page area inside

function cardHtml(src, shot) {
  const inner = shot
    ? `<img class="shot" src="${shot}" alt="">`
    : `<iframe src="${src}" title="preview"></iframe>`;
  return `<!doctype html>
<html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap">
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: ${W}px; height: ${H}px; overflow: hidden; }
  body {
    background: ${T.bg};
    background-image: ${T.glow};
    font-family: Inter, system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .window {
    width: ${frameW}px;
    border-radius: ${radius}px;
    overflow: hidden;
    background: ${T.window};
    box-shadow:
      0 0 0 1px ${T.ring},
      0 ${Math.round(H * 0.08)}px ${Math.round(H * 0.13)}px -${Math.round(H * 0.04)}px ${T.shadow},
      0 0 0 ${Math.round(H * 0.05)}px ${T.halo};
  }
  .chrome {
    height: ${chromeH}px;
    display: flex;
    align-items: center;
    gap: ${Math.round(chromeH * 0.3)}px;
    padding: 0 ${Math.round(chromeH * 0.42)}px;
    background: ${T.chrome};
    border-bottom: 1px solid ${T.chromeLine};
  }
  .dots { display: flex; gap: ${Math.round(chromeH * 0.2)}px; flex: 0 0 auto; }
  .dots i {
    display: block;
    width: ${Math.round(chromeH * 0.24)}px;
    height: ${Math.round(chromeH * 0.24)}px;
    border-radius: 50%;
    opacity: .9;
  }
  .dot-r { background: #FF5F57; }
  .dot-y { background: #FEBC2E; }
  .dot-g { background: #28C840; }
  .pill {
    flex: 0 1 ${Math.round(frameW * 0.42)}px;
    height: ${Math.round(chromeH * 0.56)}px;
    margin-inline: auto;
    border-radius: ${Math.round(chromeH * 0.16)}px;
    background: ${T.pill};
    box-shadow: inset 0 0 0 1px ${T.pillRing};
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: ${T.pillText};
    font-size: ${Math.round(chromeH * 0.27)}px;
    font-weight: 500;
    letter-spacing: .01em;
  }
  .lock { width: .74em; height: .74em; opacity: .75; }
  .viewport {
    position: relative;
    height: ${cropH}px;
    overflow: hidden;
    background: ${T.bg};
  }
  .viewport iframe {
    display: block;
    width: ${frameW}px;
    height: ${Math.round(H * 1.25)}px;  /* taller than the crop so it reads as a window */
    border: 0;
    pointer-events: none;
  }
  .viewport .shot {
    display: block;
    width: ${frameW}px;
    height: auto;
  }
</style></head>
<body>
  <div class="window">
    <div class="chrome">
      <div class="dots"><i class="dot-r"></i><i class="dot-y"></i><i class="dot-g"></i></div>
      <div class="pill">
        <svg class="lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
          <rect x="4" y="10.5" width="16" height="10" rx="2.5"/>
          <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>
        </svg>
        <span>${URL_LABEL}</span>
      </div>
    </div>
    <div class="viewport">${inner}</div>
  </div>
</body></html>`;
}

const { server, origin } = await serve();

const browser = await puppeteer.launch({
  executablePath: EXECUTABLE,
  headless: true,
  // Note: WebGL already works here through SwiftShader/Vulkan. Do NOT pass
  // --use-gl=angle; it yields a context whose renderer is unusable and apps
  // then report "this browser can't run WebGL".
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--font-render-hinting=none'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: THEME === 'light' ? 'light' : 'dark' },
  ]);
  // A third-party site is captured by navigating to it directly: a cross-origin
  // iframe gives no DOM access, so there is no way to wait for the app to finish
  // booting and a slow splash screen gets baked into the card.
  let shot = '';
  if (SRC) {
    const capture = await browser.newPage();
    await capture.setViewport({
      width: frameW,
      height: Math.round(cropH * 1.35),
      deviceScaleFactor: 2,
    });
    await capture.emulateMediaFeatures([
      { name: 'prefers-color-scheme', value: THEME === 'light' ? 'light' : 'dark' },
    ]);
    await capture.goto(SRC, { waitUntil: 'networkidle2', timeout: 60000 }).catch((e) => {
      console.warn(`still busy after 60s on ${SRC}: ${e.message}`);
    });
    await capture.evaluate(() => document.fonts.ready).catch(() => {});
    await new Promise((r) => setTimeout(r, DELAY));
    shot = `data:image/png;base64,${await capture.screenshot({ type: 'png', encoding: 'base64' })}`;
    await capture.close();
  }

  await page.setContent(cardHtml(SRC || `${origin}/`, shot), { waitUntil: 'load', timeout: 60000 });

  // Reach into the previewed page: kill its scrollbar, pin the theme under the
  // frame to the card's theme, and wait for its own fonts so the crop isn't an
  // unstyled flash. A third-party site is cross-origin, so this only works for
  // our own page — there we just let it settle.
  const frame = page.frames().find((f) => f !== page.mainFrame());
  if (!SRC) {
    await frame.evaluate((theme) => {
      if (theme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        document.documentElement.setAttribute('data-ec-theme', 'light');
      } else if (theme === 'dark') {
        document.documentElement.removeAttribute('data-theme');
        document.documentElement.setAttribute('data-ec-theme', 'dark');
      }
      const style = document.createElement('style');
      style.textContent = 'html{scrollbar-width:none!important}html::-webkit-scrollbar{display:none!important}';
      document.head.appendChild(style);
    }, THEME).catch(() => {});
  }

  await page.evaluate(() => document.fonts.ready).catch(() => {});

  // The page fills its view counter from a network request; without someone
  // waiting on it the card can capture the "—" placeholder instead of a number.
  if (!SRC) {
    await frame
      .waitForFunction(
        () => {
          const el = document.getElementById('vc');
          return !el || /\d/.test(el.textContent);
        },
        { timeout: 10000 },
      )
      .catch(() => console.warn('view counter never resolved; card may show "—"'));
  }

  await new Promise((r) => setTimeout(r, DELAY));

  await mkdir(dirname(OUT), { recursive: true });
  await page.screenshot({ path: OUT, type: 'png' });
  console.log(`wrote ${OUT}`);
} finally {
  await browser.close();
  server.close();
}
