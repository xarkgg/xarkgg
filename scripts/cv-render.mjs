// Render the brand CV from assets/cv/manass-kusko-cv.html to PNG and PDF.
//
//   node scripts/cv-render.mjs
//   node scripts/cv-render.mjs --scale 3 --out assets/cv
//
// Uses the installed Edge/Chrome through puppeteer-core (same finder as og-card.mjs).

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i === -1 ? fallback : args[i + 1];
};
const OUT_DIR = resolve(ROOT, arg('out', 'assets/cv'));
const SCALE = Number(arg('scale', 2.5));
const SRC = 'assets/cv/manass-kusko-cv.html';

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
].find((p) => p && existsSync(p));
if (!EXECUTABLE) throw new Error('No Chromium browser found. Pass --executable <path>.');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};

function serve() {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done({ server, origin: 'http://127.0.0.1:' + server.address().port })));
}

const { server, origin } = await serve();
const browser = await puppeteer.launch({ executablePath: EXECUTABLE, headless: true, args: ['--no-sandbox', '--font-render-hinting=none'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 816, height: 1056, deviceScaleFactor: SCALE });
  await page.goto(origin + '/' + SRC, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  // make sure both faces actually loaded before rasterising
  const fonts = await page.evaluate(() => [...document.fonts].map((f) => f.family + ' ' + f.weight + ' ' + f.status));
  const metrics = await page.evaluate(() => {
    const PT = 4 / 3; // 1pt = 1.333 css px
    const pageEl = document.querySelector('.page');
    const pr = pageEl.getBoundingClientRect();
    const rect = (el) => { const r = el.getBoundingClientRect(); return { l: +((r.left - pr.left) / PT).toFixed(1), t: +((r.top - pr.top) / PT).toFixed(1), r: +((r.right - pr.left) / PT).toFixed(1), b: +((r.bottom - pr.top) / PT).toFixed(1), w: +(r.width / PT).toFixed(1), h: +(r.height / PT).toFixed(1) }; };
    const out = {};
    for (const sel of ['.photo', '.name', '.contact', '.summary', '.vresume', '.skills-title', '.skills.c1', '.skills.c2', '.col-m', '.col-r']) {
      const el = document.querySelector(sel); if (el) out[sel] = rect(el);
    }
    const cols = [...document.querySelectorAll('.col-m, .col-r')].map((c) => ({ cls: c.className, box: rect(c), lastBottom: rect(c.lastElementChild).b, pageH: pr.height / PT, pageW: pr.width / PT }));
    out.headings = [...document.querySelectorAll('.h, .skills-title, .vresume')].map((h) => ({ text: h.textContent.trim(), ...rect(h) }));
    out.entries = [...document.querySelectorAll('.entry')].map((e) => ({ col: e.closest('.col').className.replace('col ', ''), title: (e.querySelector('h4') || e).textContent.trim(), ...rect(e), kids: [...e.children].map((k) => ({ cls: k.className, tag: k.tagName, ...rect(k) })) }));
    const overflowing = [];
    for (const el of pageEl.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.right - pr.right > 1 || r.bottom - pr.bottom > 1 || r.left - pr.left < -1)) overflowing.push(el.className || el.tagName);
    }
    const clamped = [];
    for (const el of pageEl.querySelectorAll('h1,h2,h3,h4,p,li,span')) {
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).whiteSpace !== 'nowrap' && el.clientWidth > 0) clamped.push(el.tagName + '.' + el.className);
    }
    return { page: { w: pr.width / PT, h: pr.height / PT }, fonts: [...document.fonts].map((f) => ({ family: f.family, weight: f.weight, status: f.status })), boxes: out, cols, overflowing, clamped };
  });
  await page.screenshot({ path: join(OUT_DIR, 'manass-kusko-cv.png'), clip: { x: 0, y: 0, width: 816, height: 1056 }, captureBeyondViewport: false });
  await page.emulateMediaType('print');
  await page.pdf({ path: join(OUT_DIR, 'manass-kusko-cv.pdf'), width: '8.5in', height: '11in', printBackground: true, pageRanges: '1', margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  console.log(JSON.stringify({ fonts, metrics }, null, 1));
} finally {
  await browser.close();
  server.close();
}
