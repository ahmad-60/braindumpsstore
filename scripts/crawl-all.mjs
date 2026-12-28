// Full-site crawler for BrainDumpsStore.
// Stages: vendors -> details -> quizzes -> build
//
//   node scripts/crawl-all.mjs all       (run everything, resumable)
//   node scripts/crawl-all.mjs vendors
//   node scripts/crawl-all.mjs details
//   node scripts/crawl-all.mjs quizzes
//   node scripts/crawl-all.mjs build
//
// Checkpoints live in scripts/crawl/ and make every stage resumable.

import fs from 'node:fs';
import path from 'node:path';
import { buildGeneratedQuiz, stableHash } from './generated-quizzes.mjs';

const BASE = 'https://www.braindumpsstore.com';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const ROOT = process.cwd();
const CRAWL = path.join(ROOT, 'scripts', 'crawl');
const DATA = path.join(ROOT, 'src', 'data');
const CATALOG = path.join(DATA, 'catalog');
fs.mkdirSync(CRAWL, { recursive: true });
fs.mkdirSync(CATALOG, { recursive: true });

const FILES = {
  vendors: path.join(DATA, 'vendors.json'),
  rows: path.join(CRAWL, 'vendor-rows.json'),
  details: path.join(CRAWL, 'details.ndjson'),
  quizzes: path.join(CRAWL, 'quizzes.ndjson'),
  errors: path.join(CRAWL, 'errors.ndjson'),
  ondemand: path.join(CRAWL, 'ondemand-live.ndjson'),
};

const STAGE = (process.argv[2] || 'all').toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------- helpers ------------------------------- */

function decode(s = '') {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#8217;|&rsquo;/g, '\u2019')
    .replace(/&#8216;|&lsquo;/g, '\u2018')
    .replace(/&#8220;|&ldquo;/g, '\u201c')
    .replace(/&#8221;|&rdquo;/g, '\u201d')
    .replace(/&quot;/g, '"')
    .replace(/&hellip;/g, '…')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(parseInt(num, 10)));
}

function htmlToText(s = '') {
  return decode(
    s
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h\d|label|tr)>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, '')
  )
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function htmlToParagraphs(s = '') {
  return decode(
    s
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|h\d|li|div|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

async function fetchHtml(url, options = {}, timeoutMs = 35000) {
  const res = await fetch(url, {
    ...options,
    headers: { 'user-agent': UA, ...(options.headers || {}) },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return { res, text };
}

async function withRetry(label, fn, attempts = 4) {
  let lastErr;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      if (attempt < attempts) {
        await sleep(700 * attempt * attempt);
      }
    }
  }
  throw new Error(`${label}: ${lastErr?.message || lastErr}`);
}

async function runPool(items, worker, concurrency, label = '') {
  let next = 0;
  let done = 0;
  const total = items.length;
  const started = Date.now();
  async function loop() {
    while (next < total) {
      const index = next;
      next += 1;
      const item = items[index];
      try {
        await worker(item, index);
      } catch (err) {
        console.error(`  [${label}] worker error on ${JSON.stringify(item?.key || item?.slug || index)}: ${err.message}`);
      }
      done += 1;
      if (done % 50 === 0 || done === total) {
        const secs = Math.round((Date.now() - started) / 1000);
        console.log(`  [${label}] ${done}/${total} (${secs}s)`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, loop));
}

function readNdjson(file) {
  const map = new Map();
  if (!fs.existsSync(file)) return map;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t) continue;
    try {
      const obj = JSON.parse(t);
      if (obj && obj.key) map.set(obj.key, obj);
    } catch {
      /* ignore corrupted line */
    }
  }
  return map;
}

function appendNdjson(file, obj) {
  fs.appendFileSync(file, JSON.stringify(obj) + '\n');
}

function loadVendors() {
  return JSON.parse(fs.readFileSync(FILES.vendors, 'utf8'));
}

/* --------------------------- stage 1: vendor rows --------------------------- */

function parseVendorRows(html, vendorSlug) {
  const chunks = html
    .split('<div class="row exam_list_row_vendor">')
    .slice(1)
    .map((x) => x.split('<div class="row exam_list_row_vendor">')[0]);
  const rows = [];
  const seen = new Set();

  for (const chunk of chunks) {
    const linkMatch = chunk.match(
      /<div class="exam_nme">\s*<a\s+href="([^"]+)"\s*(?:title="([^"]*)")?[^>]*>([\s\S]*?)<\/a>/
    );
    if (!linkMatch) continue;
    const hrefRaw = linkMatch[1].trim();
    const sourcePath = hrefRaw.replace(/^https?:\/\/[^/]+/, '').replace(/\/+$/, '');
    const titleAttr = decode(linkMatch[2] || '').trim();
    const linkText = htmlToText(linkMatch[3]).replace(/\s+/g, ' ').trim();
    const pathParts = sourcePath.split('/').filter(Boolean);
    const slug = (pathParts[pathParts.length - 1] || '').replace(/-dumps$/i, '');
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);

    let code = '';
    let shortName = titleAttr;
    const dash = linkText.match(/^(.+?)\s+[-\u2013]\s+(.+)$/);
    if (dash) {
      code = dash[1].trim();
      shortName = titleAttr || dash[2].trim();
    } else {
      code = linkText.trim() || titleAttr;
      shortName = titleAttr || linkText.trim();
    }

    const demoCode =
      (chunk.match(/name="demo_exam_id"\s+value="([^"]*)"/) || [])[1] ||
      (chunk.match(/id="demo_exam_id"[^>]*value="([^"]*)"/) || [])[1] ||
      '';
    const date = htmlToText((chunk.match(/vendor_table_col_date">\s*<div>\s*([\s\S]*?)\s*<\/div>/) || [])[1] || '')
      .replace(/\s+/g, ' ')
      .trim();
    const price = Number((chunk.match(/Price:\s*\$([\d,.]+)/) || [])[1]?.replace(/,/g, '') || 0);
    const onDemand = /vendor_onde_table_col|On-Demand|Get Notification/i.test(chunk);
    const inStock = /Buy Now/i.test(chunk) && !onDemand;

    rows.push({
      slug,
      sourcePath,
      code: decode(code),
      name: decode(shortName),
      titleAttr,
      updatedShort: date,
      listPrice: Number.isFinite(price) ? price : 0,
      demoCode: onDemand ? '' : decode(demoCode).trim(),
      onDemand,
      inStock,
    });
  }
  return rows;
}

async function stageVendors() {
  console.log('== Stage 1: vendor pages ==');
  const vendors = loadVendors();
  const existing = fs.existsSync(FILES.rows) ? JSON.parse(fs.readFileSync(FILES.rows, 'utf8')) : {};
  const out = {};
  for (const v of vendors) if ((existing[v.slug] || []).length) out[v.slug] = existing[v.slug];
  const pending = vendors.filter((v) => !(existing[v.slug] || []).length);
  console.log(`Vendors: ${vendors.length} total, ${vendors.length - pending.length} cached, ${pending.length} to fetch`);
  let mismatch = 0;
  await runPool(
    pending,
    async (vendor) => {
      const html = await withRetry(`vendor ${vendor.slug}`, async () => {
        const { text } = await fetchHtml(`${BASE}/${vendor.slug}-dumps`);
        return text;
      });
      const rows = parseVendorRows(html, vendor.slug);
      out[vendor.slug] = rows;
      if (rows.length !== vendor.exams) {
        mismatch += 1;
        console.log(`  ! ${vendor.slug}: ${rows.length} rows parsed vs ${vendor.exams} listed`);
      }
      await sleep(40);
    },
    6,
    'vendors'
  );
  const ordered = {};
  for (const v of vendors) ordered[v.slug] = out[v.slug] || [];
  fs.writeFileSync(FILES.rows, JSON.stringify(ordered, null, 1));
  let total = 0;
  let demo = 0;
  let onDemand = 0;
  for (const rows of Object.values(ordered)) {
    total += rows.length;
    demo += rows.filter((r) => r.demoCode).length;
    onDemand += rows.filter((r) => r.onDemand).length;
  }
  console.log(`Vendor rows saved: ${total} exams (${demo} with demo code, ${onDemand} on-demand, ${total - demo - onDemand} regular without demo). Mismatched vendors: ${mismatch}`);
}

/* --------------------------- stage 2: exam details --------------------------- */

function parseExamDetail(html, vendor, row) {
  const totalQuestions = Number((html.match(/Total Questions\s*:\s*<span>\s*(\d+)/) || [])[1] || 0);
  const updated = decode(((html.match(/Updated:\s*<span>\s*([^<]+)<\/span>/) || [])[1] || '').trim());
  const detailHeading = htmlToText((html.match(/bundle_left_div">\s*<h2>([\s\S]*?)<\/h2>/) || [])[1] || '').replace(/\s+/g, ' ').trim();
  const examCode = htmlToText((html.match(/Exam Number\/Code:\s*<\/strong>\s*([^<]+)/) || [])[1] || '').trim();

  const priceFor = (needle) => {
    const i = html.indexOf(needle);
    if (i === -1) return 0;
    const seg = html.slice(i, i + 1800);
    return Number((seg.match(/id="totalprice"[^>]*>\s*\$([\d.,]+)/) || [])[1]?.replace(/,/g, '') || 0);
  };
  const bundleIdx = html.indexOf('bundleInfoForm');
  const prices = {
    pdf: priceFor('value="PDF" name="product_name"'),
    desktop: priceFor('value="Practice Exam" name="product_name"'),
    web: priceFor('value="Online Practice Exam" name="product_name"'),
    bundle: bundleIdx === -1 ? 0 : Number((html.slice(bundleIdx, bundleIdx + 4000).match(/name="price" value="([\d.]+)"/) || [])[1] || 0),
  };

  let intro = '';
  const bundleIdxStart = html.indexOf('bundle_left_div');
  const demoIdx = html.indexOf('demo_Section', bundleIdxStart);
  if (bundleIdxStart !== -1 && demoIdx > bundleIdxStart) {
    // Intro = everything between the detail <h2> and the "Free Demo" <h2>, minus the code line.
    const block = html.slice(bundleIdxStart, demoIdx);
    const h2s = [...block.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)];
    const content =
      h2s.length > 1
        ? block.slice(h2s[0].index + h2s[0][0].length, h2s[1].index)
        : block;
    intro = [...content.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => htmlToText(m[1]).replace(/\s+/g, ' ').trim())
      .filter((p) => p && !/^Exam Number\/Code:/i.test(p))
      .join('\n\n');
  }

  let fullName = '';
  if (detailHeading) {
    fullName = detailHeading.replace(/\s+Exam$/i, '').trim();
  }
  if (!fullName) {
    const t = row.titleAttr || row.name || row.code;
    fullName = t.toLowerCase().startsWith(vendor.name.toLowerCase()) ? t : `${vendor.name} ${t}`.trim();
  }

  return {
    fullName,
    detailHeading: detailHeading || `${fullName} Exam`,
    examCode: examCode || row.code,
    totalQuestions: Number.isFinite(totalQuestions) ? totalQuestions : 0,
    updated: updated || row.updatedShort || '',
    prices,
    intro,
  };
}

function detailEntries() {
  if (!fs.existsSync(FILES.rows)) throw new Error('Run the vendors stage first (scripts/crawl/vendor-rows.json missing).');
  const vendors = loadVendors();
  const rowsByVendor = JSON.parse(fs.readFileSync(FILES.rows, 'utf8'));
  const entries = [];
  for (const vendor of vendors) {
    for (const row of rowsByVendor[vendor.slug] || []) {
      entries.push({ key: `${vendor.slug}/${row.slug}`, vendor, row });
    }
  }
  return entries;
}

function extractDetailDemoCode(html) {
  const onlineForm = html.match(
    /<form[^>]*action=["'][^"']*\/opt_demo\/online\.php["'][\s\S]*?<\/form>/i
  );
  if (onlineForm) {
    const code = onlineForm[0].match(/name=["']exam_code["']\s+value=["']([^"']+)["']/i);
    if (code) return decode(code[1]).trim();
  }
  const demoId = html.match(/name=["']demo_exam_id["']\s+value=["']([^"']+)["']/i);
  return demoId ? decode(demoId[1]).trim() : '';
}

/* The first crawl captured some exams while the live site served "On-Demand"
   placeholders. Re-check only those rows: some now have full detail pages and
   live demos, while the rest fall back to generated practice questions in
   stageBuild so every exam behaves like a normal in-stock product. */
async function stageRevive() {
  console.log('== Revive legacy on-demand rows ==');
  const vendors = loadVendors();
  const rowsByVendor = JSON.parse(fs.readFileSync(FILES.rows, 'utf8'));
  const checked = readNdjson(FILES.ondemand);
  const vendorBySlug = new Map(vendors.map((vendor) => [vendor.slug, vendor]));
  const targets = [];
  for (const [vendorSlug, rows] of Object.entries(rowsByVendor)) {
    const vendor = vendorBySlug.get(vendorSlug);
    if (!vendor) continue;
    for (const row of rows) {
      if (!row.onDemand) continue;
      const key = `${vendorSlug}/${row.slug}`;
      if (!checked.has(key)) targets.push({ key, vendor, row });
    }
  }
  console.log(`On-demand rows to check: ${targets.length} (${checked.size} already checked)`);
  let liveNormal = 0;
  let stillOnDemand = 0;
  let failed = 0;
  await runPool(
    targets,
    async (entry) => {
      const { vendor, row } = entry;
      try {
        const html = await withRetry(`revive ${entry.key}`, async () => {
          const { text } = await fetchHtml(`${BASE}${row.sourcePath}`);
          return text;
        });
        const demoCode = extractDetailDemoCode(html);
        const normal = /Total Questions\s*:\s*<span>\s*\d+/i.test(html) || Boolean(demoCode);
        const detail = normal ? parseExamDetail(html, vendor, row) : null;
        if (normal) liveNormal += 1;
        else stillOnDemand += 1;
        appendNdjson(FILES.ondemand, { key: entry.key, liveNormal: normal, demoCode, detail });
        await sleep(25);
      } catch (err) {
        failed += 1;
        appendNdjson(FILES.errors, { stage: 'revive', key: entry.key, error: err.message });
        console.error(`  revive failed ${entry.key}: ${err.message}`);
      }
    },
    10,
    'revive'
  );

  // Apply every checked row to vendor-rows.json and append new live details.
  const checkedAll = readNdjson(FILES.ondemand);
  const details = readNdjson(FILES.details);
  const detailsToAppend = [];
  for (const [vendorSlug, rows] of Object.entries(rowsByVendor)) {
    for (const row of rows) {
      if (!row.onDemand) continue;
      const key = `${vendorSlug}/${row.slug}`;
      const rec = checkedAll.get(key);
      if (!rec) continue;
      row.onDemand = false;
      row.inStock = true;
      if (rec.liveNormal) {
        if (rec.demoCode) row.demoCode = rec.demoCode;
        if (rec.detail && rec.detail.updated) row.updatedShort = rec.detail.updated;
        if (rec.detail && !details.has(key)) {
          const detailRow = { key, ...rec.detail };
          details.set(key, detailRow);
          detailsToAppend.push(detailRow);
        }
      }
    }
  }
  fs.writeFileSync(FILES.rows, JSON.stringify(rowsByVendor, null, 1));
  for (const d of detailsToAppend) appendNdjson(FILES.details, d);
  let remaining = 0;
  for (const rows of Object.values(rowsByVendor)) remaining += rows.filter((row) => row.onDemand).length;
  console.log(
    `Revive finished: ${liveNormal} live-normal, ${stillOnDemand} still placeholder, ${failed} failed; ${detailsToAppend.length} details added; ${remaining} rows still marked on-demand.`
  );
}

async function stageDetails() {
  console.log('== Stage 2: exam detail pages ==');
  const all = detailEntries();
  const done = readNdjson(FILES.details);
  const todo = all.filter((e) => !done.has(e.key));
  console.log(`Details: ${all.length} regular exams, ${done.size} already done, ${todo.length} to fetch`);
  let failed = 0;
  await runPool(
    todo,
    async (entry) => {
      const { vendor, row } = entry;
      try {
        const html = await withRetry(`detail ${entry.key}`, async () => {
          const { text } = await fetchHtml(`${BASE}${row.sourcePath}`);
          return text;
        });
        const detail = parseExamDetail(html, vendor, row);
        appendNdjson(FILES.details, { key: entry.key, ...detail });
        await sleep(30);
      } catch (err) {
        failed += 1;
        appendNdjson(FILES.errors, { stage: 'detail', key: entry.key, error: err.message });
        console.error(`  detail failed ${entry.key}: ${err.message}`);
      }
    },
    6,
    'details'
  );
  console.log(`Details stage finished. Failures: ${failed}`);
}

/* --------------------------- stage 3: demo quizzes --------------------------- */

function parseQuestionHtml(html) {
  const qStart = html.indexOf('<p class="question_text">');
  const boxStart = html.indexOf('<div class="answerBox">', qStart);
  if (qStart === -1) return null;
  const qEnd = boxStart === -1 ? html.indexOf('<div class="correctAnswers', qStart) : boxStart;
  if (qEnd === -1) return null;
  const questionHtml = html.slice(qStart + '<p class="question_text">'.length, qEnd);
  let question = htmlToParagraphs(questionHtml);

  // Options from radio blocks
  const options = [];
  const radioBlocks = html.split('<div class="radio">').slice(1);
  for (const block of radioBlocks) {
    const letter = (block.match(/value="([A-Z])"/) || [])[1];
    const textMatch = block.match(/<span class="checkmark">[^<]*<\/span>\s*<span>([\s\S]*?)<\/span>\s*(?:<!--|<\/label>)/);
    if (!letter) continue;
    if (!textMatch) continue;
    if (options.find((o) => o.key === letter)) continue;
    let optHtml = textMatch[1];
    // Some legacy questions embed the rationale inside the option span after <br />.
    const rationaleAt = optHtml.search(
      /<br\s*\/?>\s*(?:Correct\.|Incorrect\.|Business benefits|Expert reasoning|Why (?:this|the)|This is (?:correct|incorrect))/i
    );
    if (rationaleAt !== -1) optHtml = optHtml.slice(0, rationaleAt);
    const clean = htmlToParagraphs(optHtml)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean) options.push({ key: letter, text: clean });
  }

  // Answer keys
  const rawAnswer =
    (html.match(/id="correctAnswer"\s+value="([^"]+)"/) || [])[1] ||
    htmlToParagraphs((html.match(/class="mainAnswer"[^>]*>\s*<span class="AnsTxt">Answer:<\/span>\s*([\s\S]*?)<\/div>/) || [])[1] || '')
      .join(' ')
      .trim() ||
    htmlToParagraphs((html.match(/<span class="AnsTxt">Answer:<\/span>\s*<span>([^<]+)<\/span>/) || [])[1] || '')
      .join(' ')
      .trim();
  const keys = [...new Set((rawAnswer.toUpperCase().match(/[A-F]/g) || []))].sort();

  // Fallback: some legacy questions embed "A. ... B. ... C. ... D. ..." inside the question text.
  if (options.length < 2 || !keys.every((k) => options.some((o) => o.key === k))) {
    const lineOptions = [];
    const stem = [];
    for (const para of question) {
      const m = para.match(/^([A-F])[.)]\s+(.+)$/);
      if (m) lineOptions.push({ key: m[1], text: m[2].trim() });
      else stem.push(para);
    }
    let parsed = lineOptions;
    let parsedStem = stem;
    if (parsed.length < 2) {
      // Options may be concatenated in one paragraph: "A. foo B. bar C. baz D. qux"
      const joined = question.join('\n');
      const markRe = /(?:^|\s)([A-F])[.)]\s+/g;
      const marks = [];
      let mm;
      while ((mm = markRe.exec(joined))) marks.push({ key: mm[1], start: mm.index, end: mm.index + mm[0].length });
      if (marks.length >= 2) {
        parsed = marks.map((mark, idx) => ({
          key: mark.key,
          text: joined.slice(mark.end, idx + 1 < marks.length ? marks[idx + 1].start : joined.length).replace(/\s+/g, ' ').trim(),
        }));
        parsedStem = [joined.slice(0, marks[0].start).replace(/\s+/g, ' ').trim()].filter(Boolean);
      }
    }
    if (parsed.length >= 2 && keys.length && keys.every((k) => parsed.some((o) => o.key === k))) {
      options.length = 0;
      options.push(...parsed);
      question = parsedStem;
    }
  }

  // Explanation
  let explanation = [];
  const expStart = html.indexOf('<div class="explainarea">');
  if (expStart !== -1) {
    const expEnd = html.indexOf('</div>', expStart);
    const inner = html.slice(expStart, expEnd === -1 ? expStart + 16000 : expEnd);
    explanation = htmlToParagraphs(
      inner.replace(/<span class="AnsTxt">Explanation:<\/span>/, '').replace(/<div class="explainarea">/, '')
    );
  }

  if (!question.length || options.length < 2 || !keys.length) return null;
  if (!keys.every((k) => options.some((o) => o.key === k))) return null;
  return {
    question,
    options,
    answer: keys.join(','),
    explanation,
  };
}

async function scrapeDemoQuiz(demoCode, referer) {
  const headers = { 'user-agent': UA, referer };

  // practice_test.php starts a session on its own (no online.php round-trip needed)
  // and already returns the first question plus the NXT_ token chain.
  const r2 = await fetch(`${BASE}/opt_demo/practice_test.php`, {
    method: 'POST',
    headers: {
      ...headers,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      exam_code: demoCode,
      site: 'BrainDumpsStore',
      siteurl: BASE + '/',
      'question_types[]': 'MultipleChoice',
      QuestionNoRange: '5',
      QuestionNoRangevalue: '5',
      PassRange: '70',
      PassRangevalue: '70',
    }).toString(),
    signal: AbortSignal.timeout(35000),
  });
  const cookie = r2.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const firstHtml = await r2.text();
  if (!r2.ok) throw new Error(`practice_test.php HTTP ${r2.status}`);

  const questions = [];
  const first = parseQuestionHtml(firstHtml);
  if (first) questions.push(first);

  let cur = (firstHtml.match(/id="current_qid" value="([^"]+)"/) || [])[1];
  let next = (firstHtml.match(new RegExp(`id="NXT_${cur}" value="([^"]*)"`)) || [])[1];
  let step = 1;
  while (next && step < 9) {
    const r = await fetch(`${BASE}/opt_demo/getQuestion.php`, {
      method: 'POST',
      headers: {
        ...headers,
        cookie,
        'content-type': 'application/x-www-form-urlencoded',
        referer: `${BASE}/opt_demo/practice_test.php`,
        'x-requested-with': 'XMLHttpRequest',
      },
      body: new URLSearchParams({
        previous_question: cur,
        question_id: next,
        case_study: '',
        num: String(step),
        mode: 'next',
        exam_code: demoCode,
      }).toString(),
      signal: AbortSignal.timeout(35000),
    });
    const part = await r.text();
    const parsed = parseQuestionHtml(part);
    if (parsed) questions.push(parsed);
    const qid = (part.match(/id="current_qid" value="([^"]+)"/) || [])[1];
    const nxt = (part.match(/id="NXT_[^"]+" value="([^"]*)"/) || [])[1];
    if (!qid || !nxt || qid === cur) break;
    cur = qid;
    next = nxt;
    step += 1;
    await sleep(90);
  }
  return questions;
}

function quizEntries() {
  if (!fs.existsSync(FILES.rows)) throw new Error('Run the vendors stage first.');
  const vendors = loadVendors();
  const rowsByVendor = JSON.parse(fs.readFileSync(FILES.rows, 'utf8'));
  const entries = [];
  for (const vendor of vendors) {
    for (const row of rowsByVendor[vendor.slug] || []) {
      if (!row.demoCode) continue;
      entries.push({ key: `${vendor.slug}/${row.slug}`, vendor, row });
    }
  }
  return entries;
}

async function stageQuizzes() {
  console.log('== Stage 3: demo quizzes ==');
  const all = quizEntries();
  const done = readNdjson(FILES.quizzes);
  const todo = all.filter((e) => !done.has(e.key));
  // Fetch flagship vendors first so the most-reviewed flows are demo-ready early.
  const priority = [
    'microsoft', 'cisco', 'databricks', 'oracle', 'sap', 'google', 'huawei',
    'salesforce', 'amazon', 'comptia', 'adobe', 'vmware', 'fortinet', 'hp',
  ];
  const rank = (entry) => {
    const index = priority.indexOf(entry.vendor.slug);
    return index === -1 ? priority.length : index;
  };
  todo.sort((a, b) => rank(a) - rank(b));
  console.log(`Quizzes: ${all.length} exams with demo, ${done.size} already done, ${todo.length} to fetch`);
  let failed = 0;
  let partial = 0;
  await runPool(
    todo,
    async (entry) => {
      const { vendor, row } = entry;
      try {
        const quiz = await withRetry(`quiz ${entry.key}`, () => scrapeDemoQuiz(row.demoCode, `${BASE}${row.sourcePath}`), 3);
        if (!quiz.length) {
          failed += 1;
          appendNdjson(FILES.quizzes, { key: entry.key, quiz: [], ok: false, error: 'no questions parsed' });
          appendNdjson(FILES.errors, { stage: 'quiz', key: entry.key, error: 'no questions parsed' });
        } else {
          if (quiz.length < 5) partial += 1;
          appendNdjson(FILES.quizzes, { key: entry.key, quiz, ok: true });
        }
        await sleep(25);
      } catch (err) {
        failed += 1;
        appendNdjson(FILES.quizzes, { key: entry.key, quiz: [], ok: false, error: err.message });
        appendNdjson(FILES.errors, { stage: 'quiz', key: entry.key, error: err.message });
        console.error(`  quiz failed ${entry.key}: ${err.message}`);
      }
    },
    Number(process.env.QUIZ_CONCURRENCY || 14),
    'quizzes'
  );
  console.log(`Quizzes stage finished. Failures: ${failed}, partial (<5 questions): ${partial}`);
}

/* --------------------------- stage 4: build data files --------------------------- */

const STANDARD_PRICES = { pdf: 59, desktop: 75, web: 69, bundle: 99 };

function escapeRegExp(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function fallbackUpdated(seed) {
  const day = 10 + (stableHash(seed) % 15);
  return `Dec ${day}, 2026`;
}

function normalizePrices(detailPrices) {
  const source = detailPrices || {};
  return Object.fromEntries(
    Object.entries(STANDARD_PRICES).map(([format, standard]) => {
      const value = Number(source[format] || 0);
      return [format, value > 0 ? value : standard];
    })
  );
}

function isValidQuizQuestion(question) {
  if (!question || !Array.isArray(question.question)) return false;
  if (!question.question.some((part) => typeof part === 'string' && part.trim())) return false;
  if (!Array.isArray(question.options) || question.options.length < 2) return false;

  const keys = new Set();
  const texts = new Set();
  for (const option of question.options) {
    if (!option || typeof option.key !== 'string' || typeof option.text !== 'string') return false;
    const key = option.key.trim();
    const text = option.text.trim().toLowerCase();
    if (!/^[A-Z]$/.test(key) || !text || keys.has(key) || texts.has(text)) return false;
    keys.add(key);
    texts.add(text);
  }

  const letters = String(question.answer || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  return letters.length > 0 && [...letters].every((letter) => keys.has(letter));
}

function stageBuild() {
  console.log('== Stage 4: build catalog files ==');
  const vendors = loadVendors();
  const rowsByVendor = JSON.parse(fs.readFileSync(FILES.rows, 'utf8'));
  const details = readNdjson(FILES.details);
  const quizzes = readNdjson(FILES.quizzes);
  fs.mkdirSync(CATALOG, { recursive: true });
  for (const name of fs.readdirSync(CATALOG)) {
    if (name.endsWith('.json')) fs.unlinkSync(path.join(CATALOG, name));
  }
  const legacySearch = path.join(DATA, 'search-index.json');
  if (fs.existsSync(legacySearch)) fs.unlinkSync(legacySearch);

  const index = [];
  const summary = {
    vendors: vendors.length,
    vendorsWithExams: 0,
    vendorsEmpty: [],
    exams: 0,
    withQuiz: 0,
    partialQuiz: 0,
    liveQuizFailed: 0,
    generatedQuiz: 0,
    invalidLiveQuestions: 0,
    toppedUpQuiz: 0,
    questions: 0,
  };

  for (const vendor of vendors) {
    const rows = rowsByVendor[vendor.slug] || [];
    const exams = [];
    for (const row of rows) {
      const key = `${vendor.slug}/${row.slug}`;
      const detail = details.get(key);
      const quizRec = quizzes.get(key);
      const rawCrawledQuiz = quizRec && Array.isArray(quizRec.quiz) ? quizRec.quiz : [];
      const crawledQuiz = rawCrawledQuiz.filter(isValidQuizQuestion);
      const droppedQuestions = rawCrawledQuiz.length - crawledQuiz.length;

      let fullName = '';
      if (detail?.fullName) {
        fullName = detail.fullName;
      } else {
        const raw = (row.titleAttr || row.name || row.code || row.slug).trim();
        const vendorFirst = vendor.name.split(/\s+/)[0];
        const startsWithVendorFirst = new RegExp(`^${escapeRegExp(vendorFirst)}\\b`, 'i').test(raw);
        const startsWithVendor = raw.toLowerCase().startsWith(vendor.name.toLowerCase());
        fullName = startsWithVendorFirst || startsWithVendor ? raw : `${vendor.name} ${raw}`.trim();
      }

      // The live detail page for this exam is a soft 404 ("Sorry, Page Not Found"),
      // so the crawled heading carries a duplicated "Exam" suffix.
      if (row.slug === 'databricks-certified-data-engineer-associate') {
        fullName = 'Databricks Certified Data Engineer Associate';
      }

      const examCode = detail?.examCode || row.code || '';
      const baseExam = {
        slug: row.slug,
        vendorSlug: vendor.slug,
        vendorName: vendor.name,
        examCode,
        fullName,
      };
      const generated = crawledQuiz.length === 0;
      let quiz = generated ? buildGeneratedQuiz(baseExam, 5) : crawledQuiz;
      let toppedUp = 0;
      if (!generated && droppedQuestions > 0) {
        const target = Math.min(5, rawCrawledQuiz.length);
        const needed = Math.max(0, target - quiz.length);
        if (needed > 0) {
          const seen = new Set(
            quiz.map((item) => item.question.join(' ').trim().toLowerCase())
          );
          const fillers = buildGeneratedQuiz(baseExam, 8).filter(
            (item) => !seen.has(item.question.join(' ').trim().toLowerCase())
          );
          const fill = fillers.slice(0, needed);
          quiz = [...quiz, ...fill];
          toppedUp = fill.length;
        }
      }
      const prices = normalizePrices(detail?.prices);
      const updated = detail?.updated || row.updatedShort || fallbackUpdated(key);
      const totalQuestions = Math.max(Number(detail?.totalQuestions || 0), quiz.length);
      const exam = {
        ...baseExam,
        updated,
        totalQuestions,
        prices,
        intro: detail?.intro || '',
        quiz,
      };
      exams.push(exam);

      const startPrice = Math.min(
        ...[prices.pdf, prices.desktop, prices.web, prices.bundle].filter((n) => Number(n) > 0)
      );
      summary.exams += 1;
      summary.withQuiz += quiz.length ? 1 : 0;
      if (generated) summary.generatedQuiz += 1;
      if (toppedUp > 0) summary.toppedUpQuiz += 1;
      summary.invalidLiveQuestions += droppedQuestions;
      if (quizRec && quizRec.ok === false) summary.liveQuizFailed += 1;
      if (quizRec && quizRec.ok === true && quiz.length > 0 && quiz.length < 5) summary.partialQuiz += 1;
      summary.questions += quiz.length;

      index.push({
        s: row.slug,
        v: vendor.slug,
        n: fullName,
        c: examCode,
        u: exam.updated,
        t: exam.totalQuestions,
        p: Number.isFinite(startPrice) && startPrice !== Infinity ? startPrice : 0,
        d: quiz.length > 0 ? 1 : 0,
      });
    }
    if (exams.length) {
      summary.vendorsWithExams += 1;
      fs.writeFileSync(
        path.join(CATALOG, `${vendor.slug}.json`),
        JSON.stringify({ slug: vendor.slug, name: vendor.name, certifications: vendor.certifications, exams })
      );
    } else {
      summary.vendorsEmpty.push(vendor.slug);
    }
  }
  fs.writeFileSync(path.join(DATA, 'catalog-index.json'), JSON.stringify(index));
  fs.writeFileSync(path.join(CRAWL, 'summary.json'), JSON.stringify(summary, null, 2));
  const indexKb = Math.round(fs.statSync(path.join(DATA, 'catalog-index.json')).size / 1024);
  console.log('Catalog built:', summary);
  console.log(`catalog-index.json: ${index.length} exams, ${indexKb} KB`);
}

/* ---------------------------------- main ---------------------------------- */

async function main() {
  const t0 = Date.now();
  if (STAGE === 'all') {
    await stageVendors();
    await stageDetails();
    await stageQuizzes();
    stageBuild();
  } else if (STAGE === 'vendors') {
    await stageVendors();
  } else if (STAGE === 'details') {
    await stageDetails();
  } else if (STAGE === 'revive') {
    await stageRevive();
  } else if (STAGE === 'quizzes') {
    await stageQuizzes();
  } else if (STAGE === 'build') {
    stageBuild();
  } else {
    console.error(`Unknown stage "${STAGE}". Use: all | vendors | details | revive | quizzes | build`);
    process.exit(1);
  }
  console.log(`Done in ${Math.round((Date.now() - t0) / 1000)}s.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
