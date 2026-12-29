// Downloads quiz figures referenced by scripts/crawl/quizzes.ndjson, converts
// them to local WebP assets under public/quiz-images and records the mapping in
// scripts/crawl/quiz-images.json (used by crawl-all.mjs build stage).
//
//   node scripts/fetch-quiz-images.mjs

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium } from 'playwright-core';

const ROOT = process.cwd();
const CRAWL = path.join(ROOT, 'scripts', 'crawl');
const PUBLIC_DIR = path.join(ROOT, 'public');
const QUIZZES = path.join(CRAWL, process.env.QUIZZES_FILE || 'quizzes.ndjson');
const MANIFEST = path.join(CRAWL, 'quiz-images.json');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const CHROME =
  process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const CONCURRENCY = Number(process.env.IMG_CONCURRENCY || 4);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function sanitizeName(value, fallback) {
  const clean = String(value || '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.]+|[_.]+$/g, '')
    .slice(0, 90);
  return clean || fallback;
}

function urlToLocal(url, taken) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    parsed = null;
  }
  const segments = parsed ? parsed.pathname.split('/').filter(Boolean) : [];
  const imgIdx = segments.findIndex((s) => /json_images/i.test(s));
  const folderRaw = imgIdx !== -1 && segments[imgIdx + 1] ? segments[imgIdx + 1] : 'misc';
  const baseRaw = segments.length ? segments[segments.length - 1] : 'image';
  const folder = sanitizeName(decodeURIComponent(folderRaw), 'misc');
  const base = sanitizeName(
    decodeURIComponent(baseRaw).replace(/\.[A-Za-z0-9]{1,5}$/, ''),
    'image'
  );
  let local = `/quiz-images/${folder}/${base}.webp`;
  if (taken.has(local) && taken.get(local) !== url) {
    const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 8);
    local = `/quiz-images/${folder}/${base}-${hash}.webp`;
  }
  return local;
}

function collectUrls() {
  const urls = new Set();
  if (!fs.existsSync(QUIZZES)) throw new Error(`Missing ${QUIZZES}`);
  for (const line of fs.readFileSync(QUIZZES, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t) continue;
    let rec;
    try {
      rec = JSON.parse(t);
    } catch {
      continue;
    }
    for (const q of rec.quiz || []) {
      for (const src of q.images || []) if (/^https?:\/\//i.test(src)) urls.add(src);
      for (const o of q.options || []) if (/^https?:\/\//i.test(o.image || '')) urls.add(o.image);
    }
  }
  return [...urls];
}

async function download(url) {
  let lastErr;
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': UA, referer: 'https://www.braindumpsstore.com/' },
        redirect: 'follow',
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      const mime = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const buf = Buffer.from(await res.arrayBuffer());
      if (!mime.startsWith('image/')) throw new Error(`unexpected content-type ${mime || 'none'}`);
      if (buf.length < 64) throw new Error(`image too small (${buf.length} bytes)`);
      return { buf, mime };
    } catch (err) {
      lastErr = err;
      const status = err.status || 0;
      if (status === 404 || status === 403) break;
      if (attempt < 4) await sleep((status === 429 ? 4000 : 900) * attempt * attempt);
    }
  }
  throw lastErr;
}

async function main() {
  fs.mkdirSync(CRAWL, { recursive: true });
  const manifest = fs.existsSync(MANIFEST)
    ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
    : { images: {}, failed: {} };
  manifest.images ||= {};
  manifest.failed ||= {};

  const urls = collectUrls();
  const taken = new Map();
  for (const [url, info] of Object.entries(manifest.images)) {
    if (info?.local) taken.set(info.local, url);
  }
  const doneLocals = new Set(Object.values(manifest.images).map((x) => x.local));
  void doneLocals;

  const todo = urls.filter((url) => {
    const hit = manifest.images[url];
    if (!hit) return true;
    const file = path.join(PUBLIC_DIR, hit.local.replace(/^\/+/, ''));
    return !fs.existsSync(file);
  });
  console.log(`quiz images: ${urls.length} referenced, ${todo.length} to fetch`);
  if (!todo.length) return;

  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  let convertChain = Promise.resolve();
  const convert = (dataUrl, mime) => {
    const run = convertChain.then(() =>
      page.evaluate(
        async ({ src, mimeType }) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          const maxW = 1100;
          const maxH = 6000;
          const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
          const w = Math.max(1, Math.round(img.naturalWidth * scale));
          const h = Math.max(1, Math.round(img.naturalHeight * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          return {
            width: w,
            height: h,
            webp: canvas.toDataURL('image/webp', 0.82),
            mimeType,
          };
        },
        { src: dataUrl, mimeType: mime }
      )
    );
    convertChain = run.catch(() => {});
    return run;
  };

  let next = 0;
  let okCount = 0;
  let failCount = 0;
  const t0 = Date.now();
  async function worker() {
    while (next < todo.length) {
      const url = todo[next++];
      let local = '';
      try {
        const { buf, mime } = await download(url);
        local = urlToLocal(url, taken);
        const out = await convert(`data:${mime};base64,${buf.toString('base64')}`, mime);
        const b64 = String(out.webp || '').split(',')[1] || '';
        const webp = Buffer.from(b64, 'base64');
        if (webp.length < 32 || webp.subarray(0, 4).toString('ascii') !== 'RIFF') {
          throw new Error('webp conversion failed');
        }
        const file = path.join(PUBLIC_DIR, local.replace(/^\/+/, ''));
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, webp);
        taken.set(local, url);
        manifest.images[url] = {
          local,
          width: out.width,
          height: out.height,
          bytes: webp.length,
          sourceBytes: buf.length,
          sourceMime: mime,
        };
        delete manifest.failed[url];
        okCount += 1;
        await sleep(120);
      } catch (err) {
        failCount += 1;
        manifest.failed[url] = { error: String(err.message || err), at: new Date().toISOString() };
        console.log(`  FAIL ${url}: ${err.message}`);
        await sleep(250);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker));
  await browser.close();
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  console.log(
    `quiz images done: ok=${okCount} failed=${failCount} in ${Math.round((Date.now() - t0) / 1000)}s; total mapped=${Object.keys(manifest.images).length}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
