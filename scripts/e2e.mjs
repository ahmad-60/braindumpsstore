import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT = process.env.SHOT_DIR || path.resolve('.shots', 'flow');
fs.mkdirSync(OUT, { recursive: true });

/* ============================ catalog fixtures ============================ */

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const vendors = readJson('src/data/vendors.json');
const indexRows = readJson('src/data/catalog-index.json');
const indexMap = new Map(indexRows.map((row) => [row.s, row]));
const vendorNameBySlug = new Map(vendors.map((vendor) => [vendor.slug, vendor.name]));
const catalogByVendor = new Map(
  fs
    .readdirSync('src/data/catalog')
    .filter((name) => name.endsWith('.json'))
    .map((name) => [name.replace(/\.json$/, ''), readJson(`src/data/catalog/${name}`)])
);
const catalogExam = (slug) => {
  const row = indexMap.get(slug);
  if (!row) return null;
  return catalogByVendor.get(row.v)?.exams.find((exam) => exam.slug === slug) || null;
};
const keysOf = (question) => [
  ...new Set(
    String(question.answer || '')
      .split('')
      .filter((key) => question.options.some((option) => option.key === key))
  ),
].sort();
const answerKeys = (exam) => exam.quiz.slice(0, 5).map(keysOf);
const parseUpdated = (value) => {
  const ts = Date.parse(value);
  return Number.isFinite(ts) ? ts : 0;
};

const demoRows = indexRows.filter((row) => row.d);
const quizVendorSlugs = [...new Set(demoRows.map((row) => row.v))];
const FEATURED = (() => {
  const ab = indexRows.find((row) => row.s === 'ab-100');
  if (ab && ab.d) return ab.s;
  const demo = [...demoRows].sort((a, b) => parseUpdated(b.u) - parseUpdated(a.u))[0];
  return demo?.s || 'ab-100';
})();

const errors = [];
const failures = [];
let passes = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passes += 1;
    console.log(`PASS  ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/* ========================= 0. data integrity checks ======================== */

console.log('\n--- Catalog data integrity ---');
check('Catalog has 242 vendors', vendors.length === 242, `got ${vendors.length}`);
check('Catalog index has 2,072 exams', indexRows.length === 2072, `got ${indexRows.length}`);
check('Exam slugs are unique', indexMap.size === indexRows.length);
const orphanRows = indexRows.filter((row) => !vendorNameBySlug.has(row.v));
check('Every exam maps to a known vendor', orphanRows.length === 0, orphanRows.slice(0, 3).map((r) => r.s).join(', '));
const summary = readJson('scripts/crawl/summary.json');
const onDemandLog = fs
  .readFileSync('scripts/crawl/ondemand-live.ndjson', 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((line) => JSON.parse(line));
const placeholderLogCount = onDemandLog.filter((record) => !record.liveNormal).length;
check('No on-demand flags remain in the catalog index', indexRows.every((row) => !('o' in row)));
check('All 2,072 exams are normal in-stock products with quizzes', indexRows.every((row) => row.p > 0 && row.d === 1), `rows ${indexRows.length}`);
check(
  'Summary reports 2,072 exams, 2,072 quizzes and generated fallback content',
  summary.exams === 2072 &&
    summary.withQuiz === 2072 &&
    summary.generatedQuiz >= placeholderLogCount &&
    summary.generatedQuiz > 0 &&
    summary.questions > 10000,
  JSON.stringify(summary)
);
check(
  'Former placeholder exams received generated fallback quizzes',
  placeholderLogCount === 551 && summary.generatedQuiz >= placeholderLogCount,
  `${placeholderLogCount} placeholders, ${summary.generatedQuiz} generated`
);

const missingChunks = [...new Set(indexRows.map((row) => row.v))].filter((slug) => !catalogByVendor.has(slug));
check('Every vendor with exams has a catalog chunk', missingChunks.length === 0, missingChunks.join(', '));
const emptyVendors = vendors
  .filter((vendor) => !indexRows.some((row) => row.v === vendor.slug))
  .map((vendor) => vendor.slug)
  .sort();
check(
  'Only cloudera, h3c and bacb are empty vendors',
  emptyVendors.join(',') === 'bacb,cloudera,h3c',
  emptyVendors.join(',')
);

const chunkMismatches = [];
const shapeProblems = [];
for (const [vendorSlug, catalog] of catalogByVendor) {
  for (const exam of catalog.exams) {
    const row = indexMap.get(exam.slug);
    if (
      !row ||
      row.v !== vendorSlug ||
      exam.vendorSlug !== vendorSlug ||
      row.n !== exam.fullName ||
      row.c !== exam.examCode ||
      row.u !== exam.updated ||
      row.t !== exam.totalQuestions ||
      Boolean(row.d) !== Boolean(exam.quiz?.length)
    ) {
      chunkMismatches.push(exam.slug);
      continue;
    }
    if ('onDemand' in exam) shapeProblems.push(`${exam.slug}:on-demand-flag`);
    if (!exam.updated) shapeProblems.push(`${exam.slug}:updated`);
    const prices = ['pdf', 'desktop', 'web', 'bundle'].map((key) => Number(exam.prices?.[key]));
    if (prices.some((value) => !(value > 0))) shapeProblems.push(`${exam.slug}:prices`);
    if (row.p !== Math.min(...prices)) shapeProblems.push(`${exam.slug}:min-price`);
    if (!exam.quiz?.length) {
      shapeProblems.push(`${exam.slug}:missing-quiz`);
      continue;
    }
    if (exam.quiz.length > 5) shapeProblems.push(`${exam.slug}:too-many-questions`);
    for (const question of exam.quiz) {
      const keys = keysOf(question);
      const optionTexts = (question.options || []).map((option) =>
        String(option.text || '').trim().toLowerCase()
      );
      if (
        !question.question?.length ||
        question.options.length < 2 ||
        keys.length < 1 ||
        !keys.every((key) => question.options.some((option) => option.key === key)) ||
        new Set(optionTexts).size !== optionTexts.length
      ) {
        shapeProblems.push(`${exam.slug}:bad-question`);
      }
    }
  }
}
check('Catalog chunks match the index (vendor, name, quiz flags, prices)', chunkMismatches.length === 0, chunkMismatches.slice(0, 5).join(', '));
check(
  'Every exam has 4 prices, an update date, a valid quiz and unique options',
  shapeProblems.length === 0,
  shapeProblems.slice(0, 5).join(', ')
);

const abRow = indexMap.get('ab-100');
const ab = catalogExam('ab-100');
check('Featured demo exam is Microsoft AB-100', FEATURED === 'ab-100' && Boolean(abRow?.d), FEATURED);
check('AB-100 has a 5-question demo quiz', ab?.quiz?.length === 5, `got ${ab?.quiz?.length}`);
check('AB-100 belongs to Microsoft', ab?.vendorSlug === 'microsoft' && ab?.examCode === 'AB-100', `${ab?.vendorSlug}/${ab?.examCode}`);

const microsoftRows = indexRows.filter((row) => row.v === 'microsoft');
check('Microsoft has 53 exams in the index', microsoftRows.length === 53, `got ${microsoftRows.length}`);
check(
  'Microsoft index: all 53 exams are normal products with quizzes',
  microsoftRows.filter((row) => row.d && row.p > 0).length === 53
);

const multiRow = demoRows.find((row) => {
  const exam = catalogExam(row.s);
  return exam?.quiz?.length === 5 && answerKeys(exam).some((keys) => keys.length > 1);
});
check('Found a 5-question multi-answer demo quiz in the catalog', Boolean(multiRow), multiRow?.s || 'none');
const multiExam = multiRow ? catalogExam(multiRow.s) : null;

const partialRow = demoRows.find((row) => {
  const exam = catalogExam(row.s);
  return exam?.quiz?.length > 0 && exam.quiz.length < 5;
});
const partialExam = partialRow ? catalogExam(partialRow.s) : null;
check('Found a partial demo quiz in the catalog', Boolean(partialExam), partialRow?.s || 'none');

const placeholderRow = indexMap.get('h11-831') || null;
const placeholderExam = placeholderRow ? catalogExam(placeholderRow.s) : null;
check(
  'Former placeholder exam H11-831 exists with a generated 5-question quiz',
  Boolean(placeholderExam) &&
    placeholderExam.quiz.length === 5 &&
    !('onDemand' in placeholderExam) &&
    placeholderExam.totalQuestions === 5,
  placeholderExam ? `${placeholderExam.slug} q${placeholderExam.quiz.length} t${placeholderExam.totalQuestions}` : 'none'
);

const revivedRow = indexMap.get('databricks-machine-learning-professional') || null;
const revivedExam = revivedRow ? catalogExam(revivedRow.s) : null;
check(
  'Former on-demand Databricks exam is normal and keeps its live detail',
  Boolean(revivedExam) &&
    !('onDemand' in revivedExam) &&
    revivedExam.totalQuestions > revivedExam.quiz.length &&
    revivedExam.quiz.length >= 1 &&
    Boolean(revivedExam.intro),
  revivedExam ? `${revivedExam.slug} q${revivedExam.quiz.length} t${revivedExam.totalQuestions}` : 'none'
);

const pickerVendorSlug = ['cisco', 'amazon', 'oracle', 'sap'].find(
  (slug) => slug !== 'microsoft' && demoRows.some((row) => row.v === slug)
);
const pickerVendorRows = demoRows
  .filter((row) => row.v === pickerVendorSlug)
  .sort((a, b) => parseUpdated(b.u) - parseUpdated(a.u) || a.n.localeCompare(b.n));
const pickerRow = pickerVendorRows[0];
const pickerExam = pickerRow ? catalogExam(pickerRow.s) : null;
check(
  'Found a non-Microsoft demo vendor for the quiz picker',
  Boolean(pickerExam?.quiz?.length),
  `${pickerVendorSlug}/${pickerRow?.s}`
);

/* ============================== browser setup ============================= */

const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});

function attach(page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[console] ${page.url()} :: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`[pageerror] ${page.url()} :: ${err.message}`));
}

const text = async (locator) => (await locator.innerText()).replace(/\s+/g, ' ').trim();
const shot = (page, name, fullPage = true) =>
  page.screenshot({ path: path.join(OUT, name), fullPage });
const pageText = (page) => text(page.locator('body'));

async function examTrustSnapshot(page) {
  const proofVisible = await page.locator('.exam-hero .exam-hero-proof').isVisible();
  const items = page.locator('.exam-hero-trust .exam-trust-item');
  const snapshot = {
    proofVisible,
    count: await items.count(),
    strongs: (await page.locator('.exam-hero-trust .exam-trust-copy strong').allInnerTexts()).map((t) =>
      t.trim()
    ),
    texts: (await items.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()),
  };
  const pct = /^(\d{2,3}(?:\.\d)?)%$/;
  const [match, passed, score] = snapshot.strongs;
  const matchPct = pct.exec(match || '');
  const scorePct = pct.exec(score || '');
  const passedNum = Number((passed || '').replace(/,/g, ''));
  snapshot.valid =
    proofVisible &&
    snapshot.count === 3 &&
    Boolean(matchPct && scorePct) &&
    Number(matchPct?.[1]) >= 90 &&
    Number(matchPct?.[1]) <= 100 &&
    Number(scorePct?.[1]) >= 90 &&
    Number(scorePct?.[1]) <= 100 &&
    Number.isFinite(passedNum) &&
    passedNum >= 800 &&
    passedNum <= 5000 &&
    /students found/i.test(snapshot.texts[0] || '') &&
    /students passed/i.test(snapshot.texts[1] || '') &&
    /average score/i.test(snapshot.texts[2] || '');
  return snapshot;
}

const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await context.newPage();
attach(page);

async function answerQuiz(keysList, { correct = true, from = 0, to = keysList.length - 1 } = {}) {
  for (let i = from; i <= to; i += 1) {
    const keys = keysList[i];
    const qnum = await text(page.locator('.quiz-qnum'));
    if (qnum !== `Q${i + 1}`) throw new Error(`Expected Q${i + 1}, found ${qnum}`);
    const optionKeys = (await page.locator('.quiz-option .quiz-option-key').allInnerTexts()).map((k) =>
      k.trim()
    );
    const isMulti = keys.length > 1;
    const typeText = (await text(page.locator('.quiz-type'))).toLowerCase();
    if (isMulti !== (typeText === 'select all that apply')) {
      throw new Error(`Quiz type mismatch at Q${i + 1}: keys "${keys.join(',')}" vs "${typeText}"`);
    }
    if (isMulti && correct && (await page.locator('.quiz-check-box').count()) === 0) {
      throw new Error(`Multi-select question ${i + 1} has no checkboxes`);
    }
    const toPick = correct ? keys : [optionKeys.find((key) => !keys.includes(key))];
    for (const key of toPick) {
      const idx = optionKeys.indexOf(key);
      if (idx === -1) throw new Error(`Option ${key} missing at Q${i + 1}`);
      await page.locator('.quiz-option').nth(idx).click();
    }
    if (correct) {
      const selected = await page.locator('.quiz-option.selected').count();
      if (selected !== toPick.length) {
        throw new Error(`Q${i + 1}: selected ${selected} options, expected ${toPick.length}`);
      }
    }
    if (i < keysList.length - 1) {
      await page.getByRole('button', { name: /Next Question/i }).click();
    } else {
      await page.getByRole('button', { name: /Submit & See Score/i }).click();
    }
    await page.waitForTimeout(90);
  }
}

/* ================================ 1. Home ================================= */

console.log('\n--- 1. Home page ---');
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
check('Home title mentions BrainDumpsStore', (await page.title()).includes('BrainDumpsStore'));
check('Home hero heading renders', (await text(page.locator('.hero h1'))).includes('Try Free Demo'));
const promoText = await text(page.locator('.promo-bar'));
check(
  'Home promo bar shows New Year 2027 Sale and NEWYEAR2027',
  promoText.includes('New Year 2027 Sale') && promoText.includes('NEWYEAR2027'),
  promoText
);
check(
  'Home promo bar has festive animation and ornaments',
  (await page.locator('.promo-bar').evaluate((el) => getComputedStyle(el).animationName)) !== 'none' &&
    (await page.locator('.promo-code').evaluate((el) => getComputedStyle(el).animationName)) !== 'none' &&
    (await page.locator('.promo-ornament').count()) >= 4
);

const statTexts = (await page.locator('.stat-card').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
check('Home stats show 242 vendors', statTexts[0]?.includes('242'), statTexts[0]);
check('Home stats show 2,072 exams', statTexts[1]?.includes('2,072'), statTexts[1]);
check(
  `Home stats show ${demoRows.length.toLocaleString('en-US')} free demo quizzes`,
  statTexts[2]?.includes(demoRows.length.toLocaleString('en-US')),
  statTexts[2]
);

const heroActionHrefs = await page
  .locator('.hero-actions a')
  .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
check(
  'Home hero actions link to /vendors and keep "Try a free quiz" as a picker trigger',
  heroActionHrefs.length === 1 &&
    heroActionHrefs[0] === '/vendors' &&
    (await page.locator('.hero-actions button').filter({ hasText: 'Try a free quiz' }).count()) === 1,
  heroActionHrefs.join(', ')
);

const homeBodyText = await pageText(page);
check(
  'Home has no Microsoft-only CTA, featured-exam shortcut or Microsoft footer/menu link',
  !homeBodyText.includes('Explore Microsoft Exams') &&
    !homeBodyText.includes('Open featured exam') &&
    (await page.locator('.formats-copy a[href="/vendor/microsoft"]').count()) === 0 &&
    (await page.locator('.footer-bottom-links a[href="/vendor/microsoft"]').count()) === 0 &&
    (await page.locator('.popular-card').count()) >= 3 &&
    (await page.locator('main a[href="/vendor/microsoft"]').count()) === 1
);
const formatActions = page.locator('.formats-copy .inline-actions');
check(
  'Home formats section CTA is generic Browse All Vendors → /vendors',
  (await formatActions.locator('a').getAttribute('href')) === '/vendors' &&
    (await text(formatActions.locator('a'))).includes('Browse All Vendors')
);
check(
  'Home formats section pairs Browse All Vendors with the global Free Quiz chooser',
  (await formatActions.locator('button').filter({ hasText: 'Start a Free Quiz' }).count()) === 1
);

// Global Free Quiz links open a chooser instead of jumping to one fixed exam
const headerQuizBtn = page.locator('.main-nav button').filter({ hasText: 'Free Quiz' });
check(
  'Header Free Quiz is a chooser trigger, not a link to one fixed exam',
  (await headerQuizBtn.count()) === 1 &&
    (await page.locator('.main-nav a').filter({ hasText: 'Free Quiz' }).count()) === 0
);
await headerQuizBtn.click();
await page.locator('.modal-card').waitFor();
check(
  'Header Free Quiz opens the exam chooser on the home page',
  (await text(page.locator('.modal-title'))) === "Which exam's free quiz?" && page.url() === `${BASE}/`,
  `${await text(page.locator('.modal-title'))} @ ${page.url()}`
);
const pickerVendorOptions = await page
  .locator('.quiz-picker-form select')
  .nth(0)
  .locator('option')
  .evaluateAll((options) => options.map((option) => option.value));
check(
  `Free quiz picker lists all ${quizVendorSlugs.length} vendors with demo quizzes`,
  pickerVendorOptions.length === quizVendorSlugs.length + 1 &&
    pickerVendorOptions.includes('microsoft') &&
    !pickerVendorOptions.includes('cloudera'),
  `got ${pickerVendorOptions.length - 1}`
);
check(
  'Free quiz picker waits for vendor + exam before enabling Start',
  (await page.locator('.quiz-picker-form select').nth(1).isDisabled()) &&
    (await page.locator('.quiz-picker-form button[type="submit"]').isDisabled())
);
await page.locator('.quiz-picker-form select').nth(0).selectOption('microsoft');
const pickerMsOptions = await page
  .locator('.quiz-picker-form select')
  .nth(1)
  .locator('option')
  .evaluateAll((options) => options.map((option) => option.value));
check(
  'Picker Microsoft list offers all 53 Microsoft exams',
  pickerMsOptions.length === microsoftRows.filter((row) => row.d).length + 1 &&
    pickerMsOptions.length === 54 &&
    pickerMsOptions.includes('ab-100'),
  `got ${pickerMsOptions.length - 1}`
);
await page.locator('.quiz-picker-form select').nth(1).selectOption('ab-100');
await page.waitForFunction(() =>
  document.querySelector('.quiz-picker-preview')?.innerText.includes('5-Question Free Quiz')
);
const pickerPreview = await text(page.locator('.quiz-picker-preview'));
check(
  'Free quiz picker preview shows the chosen exam info and quiz length',
  pickerPreview.includes(ab.fullName) &&
    pickerPreview.includes('5-Question Free Quiz') &&
    pickerPreview.includes('AB-100') &&
    pickerPreview.includes('Updated'),
  pickerPreview.slice(0, 160)
);

// Choose a different vendor/exam to prove the picker navigates to the selection,
// not to one hardcoded demo exam.
await page.locator('.quiz-picker-form select').nth(0).selectOption(pickerVendorSlug);
await page.waitForFunction(
  (expected) => {
    const select = document.querySelectorAll('.quiz-picker-form select')[1];
    return (
      select &&
      !select.disabled &&
      Array.from(select.options).some((option) => option.value === expected)
    );
  },
  pickerRow.s
);
const pickerFirstExam = await page
  .locator('.quiz-picker-form select')
  .nth(1)
  .locator('option')
  .nth(1)
  .getAttribute('value');
check(
  `Picker switches to ${pickerVendorSlug} exams (most recently updated first)`,
  pickerFirstExam === pickerRow.s,
  `${pickerFirstExam} vs ${pickerRow.s}`
);
await page.locator('.quiz-picker-form select').nth(1).selectOption(pickerRow.s);
await page.waitForFunction(
  (expected) => document.querySelector('.quiz-picker-preview')?.innerText.includes(expected),
  `${pickerExam.quiz.length}-Question Free Quiz`
);
const pickerOtherPreview = await text(page.locator('.quiz-picker-preview'));
check(
  'Free quiz picker preview updates for a non-Microsoft exam',
  pickerOtherPreview.includes(pickerExam.fullName) &&
    pickerOtherPreview.includes(`${pickerExam.quiz.length}-Question Free Quiz`),
  pickerOtherPreview.slice(0, 160)
);
await page.locator('.quiz-picker-form button[type="submit"]').click();
await page.waitForURL((url) => url.pathname === `/exam/${pickerRow.s}` && url.hash === '#quiz');
await page.locator('.quiz-options .quiz-option').first().waitFor();
check(
  'Picking a non-Microsoft exam starts that exam\'s free quiz',
  (await text(page.locator('.exam-hero h1'))) === pickerExam.fullName &&
    (await page.locator('.modal-card').count()) === 0 &&
    page.url().endsWith(`/exam/${pickerRow.s}#quiz`),
  page.url()
);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });

// Home hero CTA, final CTA and footer all open the same chooser
await page.locator('.hero-actions button').filter({ hasText: 'Try a free quiz' }).click();
await page.locator('.modal-card').waitFor();
check(
  'Home hero "Try a free quiz" opens the exam chooser',
  (await text(page.locator('.modal-title'))) === "Which exam's free quiz?"
);
await page.keyboard.press('Escape');
await page.locator('.modal-card').waitFor({ state: 'detached' });
await page.locator('.cta-section button').filter({ hasText: 'Start a Free Quiz' }).click();
await page.locator('.modal-card').waitFor();
check(
  'Home final CTA opens the exam chooser',
  (await text(page.locator('.modal-title'))) === "Which exam's free quiz?"
);
await page.locator('.modal-close').click();
await page.locator('.modal-card').waitFor({ state: 'detached' });
await page.locator('.footer-bottom-links button').filter({ hasText: 'Free Demo Quiz' }).click();
await page.locator('.modal-card').waitFor();
check(
  'Footer "Free Demo Quiz" opens the exam chooser',
  (await text(page.locator('.modal-title'))) === "Which exam's free quiz?"
);
await page.locator('.modal-close').click();
await page.locator('.modal-card').waitFor({ state: 'detached' });
await page.locator('.formats-copy .inline-actions button').filter({ hasText: 'Start a Free Quiz' }).click();
await page.locator('.modal-card').waitFor();
check(
  'Home formats section "Start a Free Quiz" opens the global chooser',
  (await text(page.locator('.modal-title'))) === "Which exam's free quiz?" &&
    page.url() === `${BASE}/`
);
await page.locator('.modal-close').click();
await page.locator('.modal-card').waitFor({ state: 'detached' });

const tickerHrefs = await page
  .locator('.ticker-link')
  .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
check('Home new/recent tickers list at least 10 exams', tickerHrefs.length >= 10, `got ${tickerHrefs.length}`);
check(
  'Every ticker links to a real exam page',
  tickerHrefs.every((href) => /^\/exam\/[^/]+$/.test(href) && indexMap.has(href.slice(6))),
  tickerHrefs.join(', ')
);
const chipHrefs = await page
  .locator('.exam-chip')
  .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
check('Home popular certification chips link to real exams', chipHrefs.length >= 8 && chipHrefs.every((href) => indexMap.has(href.replace('/exam/', ''))), `got ${chipHrefs.length}`);

const vendorOptions = await page
  .locator('.hero-form select')
  .nth(0)
  .locator('option')
  .evaluateAll((options) => options.map((option) => option.value));
check('Find Your Exam vendor select lists all 242 vendors', vendorOptions.length === 243 && vendorOptions.includes('microsoft'), `got ${vendorOptions.length}`);

// Empty vendor hint
await page.locator('.hero-form select').nth(0).selectOption('cloudera');
await page.locator('.hero-form .form-hint').waitFor();
check(
  'Find Your Exam explains when a vendor has no demo exams',
  (await text(page.locator('.hero-form .form-hint'))).includes('Cloudera') &&
    (await page.locator('.hero-form select').nth(1).isDisabled()),
);

// Microsoft -> AB-100 flow
await page.locator('.hero-form select').nth(0).selectOption('microsoft');
const msExams = [...catalogByVendor.get('microsoft').exams].sort(
  (a, b) =>
    parseUpdated(b.updated) - parseUpdated(a.updated) || a.fullName.localeCompare(b.fullName)
);
await page.waitForFunction(
  (expected) => {
    const select = document.querySelectorAll('.hero-form select')[1];
    return select && !select.disabled && select.options.length === expected;
  },
  msExams.length + 1
);
const examOptions = await page
  .locator('.hero-form select')
  .nth(1)
  .locator('option')
  .evaluateAll((options) => options.map((option) => option.value));
check(
  'Find Your Exam lists all 53 Microsoft exams',
  examOptions.length === 54 && examOptions.includes('ab-100'),
  `got ${examOptions.length - 1}`
);
check(
  'Find Your Exam orders Microsoft exams by recently updated',
  examOptions[1] === msExams[0].slug,
  `first ${examOptions[1]}, expected ${msExams[0].slug}`
);

await page.locator('.hero-form select').nth(1).selectOption('ab-100');
await page.locator('.hero-form input[type="email"]').fill('reviewer@example.com');
await page.locator('.hero-form button[type="submit"]').click();
await page.locator('.modal-card').waitFor();
check('Home demo modal opens', (await text(page.locator('.modal-card'))).includes('Your free demo is ready'));
check(
  'Home demo modal names Microsoft AB-100',
  (await text(page.locator('.modal-card'))).includes(ab.fullName)
);
await page.getByRole('button', { name: /Start the Free Quiz/i }).click();
await page.waitForURL('**/exam/ab-100#quiz');
await page.locator('.quiz-options .quiz-option').first().waitFor();
check('Home modal starts the AB-100 free quiz', page.url().endsWith('/exam/ab-100#quiz'));
check('AB-100 exam heading is correct', (await text(page.locator('.exam-hero h1'))) === ab.fullName);
check(
  'AB-100 page has exam-specific title',
  (await page.title()).startsWith(`${ab.fullName} Practice Questions & Free Quiz`)
);
const abTrust = await examTrustSnapshot(page);
check(
  'AB-100 hero merges the 3 trust statistics into a compact proof strip',
  abTrust.valid,
  JSON.stringify(abTrust)
);

/* ====================== 2. Exam page: pre-submit gating ==================== */

console.log('\n--- 2. Exam page pre-submit gating (AB-100) ---');
const heroCta = page.locator('.exam-hero-actions .cta-animated');
check(
  'Hero CTA is "Start Free 5-Question Quiz"',
  (await text(page.locator('.exam-hero-actions button'))).toLowerCase().includes('start free 5-question quiz')
);
const heroCtaIdle = await heroCta.evaluate((el) => ({
  anim: getComputedStyle(el).animationName,
  after: getComputedStyle(el, '::after').animationName,
}));
await heroCta.hover();
await page.waitForTimeout(80);
const heroCtaHover = await heroCta.evaluate((el) => ({
  after: getComputedStyle(el, '::after').animationName,
  hovered: el.matches(':hover'),
  transform: getComputedStyle(el).transform,
}));
check(
  'Hero quiz CTA has animated gradient and hover shine effect',
  heroCtaIdle.anim !== 'none' &&
    heroCtaHover.hovered &&
    heroCtaHover.after !== 'none' &&
    heroCtaHover.transform !== 'none',
  JSON.stringify({ heroCtaIdle, heroCtaHover })
);
check('Sidebar shows free demo card before submit', await page.locator('.exam-side .free-demo-card').isVisible());
check(
  'Sidebar has no unlock card before submit',
  (await page.locator('.exam-side #unlock').count()) === 0
);
const directBundleBtn = page.locator('.exam-side .free-demo-skip-btn');
check(
  'Sidebar shows direct "Get Full Access Now" button before submit',
  (await directBundleBtn.isVisible()) &&
    (await text(directBundleBtn)).includes('Get Full Access Now') &&
    !(await text(directBundleBtn)).includes('Buy Bundle') &&
    (await directBundleBtn.getAttribute('href')) === '/exam/ab-100/cart?format=bundle'
);
const accessCss = await directBundleBtn.evaluate((el) => {
  const style = getComputedStyle(el);
  return {
    anim: style.animationName,
    before: getComputedStyle(el, '::before').animationName,
    transition: style.transitionProperty,
  };
});
check(
  'Sidebar "Get Full Access Now" button has idle pulse, sheen and hover transition',
  accessCss.anim !== 'none' &&
    accessCss.before !== 'none' &&
    /transform/.test(accessCss.transition),
  JSON.stringify(accessCss)
);
await directBundleBtn.hover();
await page.waitForTimeout(60);
check(
  'Sidebar "Get Full Access Now" button responds to hover',
  await directBundleBtn.evaluate((el) => el.matches(':hover'))
);
const preSubmitUnlock = await page
  .locator('a, button')
  .filter({ hasText: /Unlock More Practice Questions/i })
  .count();
check('No "Unlock More Practice Questions" wording before submit', preSubmitUnlock === 0, `found ${preSubmitUnlock}`);
check('Quiz has 5 question dots', (await page.locator('.quiz-dot').count()) === 5);
check('Quiz starts at Q1', (await text(page.locator('.quiz-qnum'))) === 'Q1');
check(
  'Quiz heading uses exam short name',
  (await text(page.locator('.quiz-head h2'))).includes('Agentic AI Business Solutions Architect')
);

/* ===================== 3. Quiz pass + inline unlock CTA ==================== */

console.log('\n--- 3. Quiz pass + unlock CTA (AB-100) ---');
const abKeys = answerKeys(ab);
await answerQuiz(abKeys);
await page.locator('.quiz-results').waitFor();
check('AB-100 all-correct quiz scores 5/5', (await text(page.locator('.result-ring-inner'))).includes('5/5'));
check('Quiz pass badge shown', (await text(page.locator('.result-badge'))).includes('Passed the demo'));
check(
  'Quiz paywall CTA says "Unlock More Practice Questions"',
  (await text(page.locator('.quiz-paywall-cta a.btn'))).toLowerCase().includes('unlock more practice questions')
);
check(
  'Quiz paywall CTA links to the AB-100 Add to Cart page',
  (await page.locator('.quiz-paywall-cta a.btn').getAttribute('href')) === '/exam/ab-100/cart'
);
check('Sidebar switches to unlock card after submit', await page.locator('.exam-side #unlock').isVisible());
check('Unlock card shows starting price', (await text(page.locator('.exam-side #unlock'))).includes('$59.00'));
check(
  'Unlock card links to AB-100 cart',
  (await page.locator('.exam-side #unlock a[href="/exam/ab-100/cart"]').count()) === 1
);
check('Review shows 5 answer cards', (await page.locator('.review-card').count()) === 5);
check('Review shows no wrong answers', (await page.locator('.review-card.is-wrong').count()) === 0);
const abWithExplanation = ab.quiz.slice(0, 5).filter((question) => question.explanation?.length).length;
check(
  'Every AB-100 explanation is rendered',
  (await page.locator('.review-explanation').count()) === abWithExplanation,
  `expected ${abWithExplanation}`
);
check(
  'Review footer repeats "Unlock More Practice Questions"',
  (await text(page.locator('.review-footer a.btn'))).toLowerCase().includes('unlock more practice questions') &&
    (await page.locator('.review-footer a.btn').getAttribute('href')) === '/exam/ab-100/cart'
);
await shot(page, '02-quiz-results.png');

await page.locator('.quiz-paywall-cta a.btn').click();
await page.waitForURL('**/exam/ab-100/cart');
await page.locator('.cart-heading h1').waitFor();

/* =============================== 4. Cart flow ============================== */

console.log('\n--- 4. Cart flow (AB-100) ---');
const prices = ab.prices;
check('Cart heading is "Add to Cart"', (await text(page.locator('.cart-heading h1'))) === 'Add to Cart');
check(
  'Cart page has exam-specific title',
  (await page.title()).startsWith(`Add to Cart — ${ab.fullName}`)
);
check('Cart product avatar uses vendor initials', (await text(page.locator('.cart-product-avatar'))) === 'MI');
check('Cart product shows Microsoft vendor pill', (await text(page.locator('.cart-product-title .pill'))) === 'Microsoft');
check('Cart product names the exam', (await text(page.locator('.cart-product-title h2'))) === ab.fullName);
check('Cart product meta shows exam code', (await text(page.locator('.cart-product-meta'))).includes(ab.examCode));

check('Cart defaults to PDF format', (await text(page.locator('.format-option.selected'))).includes('PDF Version'));
check(
  'Default Add to Cart button shows PDF price',
  (await text(page.locator('.cart-add-btn'))).includes(`$${prices.pdf.toFixed(2)}`)
);
await page.locator('.format-option').filter({ hasText: 'Bundle (PDF' }).click();
check(
  'Selecting Bundle updates Add to Cart price',
  (await text(page.locator('.cart-add-btn'))).includes(`$${prices.bundle.toFixed(2)}`)
);
await page.getByRole('button', { name: 'Increase quantity' }).click();
check(
  'Quantity 2 updates Add to Cart price',
  (await text(page.locator('.cart-add-btn'))).includes(`$${(prices.bundle * 2).toFixed(2)}`)
);
await page.locator('.cart-add-btn').click();
check(
  'Add to Cart shows success notice',
  (await text(page.locator('.cart-notice'))).includes('Bundle (PDF + Desktop Practice Test) × 2 added')
);
check('Header cart count shows 2', (await text(page.locator('.cart-count'))) === '2');
check(
  'Order summary subtotal is $198.00',
  (await text(page.locator('.summary-totals'))).includes(`$${(prices.bundle * 2).toFixed(2)}`)
);
await shot(page, '03-cart-added.png');

await page.reload({ waitUntil: 'networkidle' });
await page.locator('.cart-heading h1').waitFor();
check('Cart persists after reload (header count 2)', (await text(page.locator('.cart-count'))) === '2');
check('Cart persists after reload (summary item qty 2)', (await text(page.locator('.summary-item'))).includes('Bundle'));
check('Cart persists after reload (subtotal $198.00)', (await text(page.locator('.summary-totals'))).includes('$198.00'));

await page.locator('#coupon').fill('BADCODE');
await page.locator('.coupon-form button[type="submit"]').click();
check(
  'Invalid coupon shows error naming the current offer code',
  (await text(page.locator('.coupon-error'))).includes('isn’t valid') &&
    (await text(page.locator('.coupon-error'))).includes('NEWYEAR2027')
);
await page.locator('#coupon').fill('newyear2027');
await page.locator('.coupon-form button[type="submit"]').click();
check('Coupon NEWYEAR2027 applies 10% off', (await text(page.locator('.coupon-success'))).includes('10% off'));
check('Discount row shows −$19.80', (await text(page.locator('.summary-totals .discount-row'))).includes('−$19.80'));
check('Grand total is $178.20', (await text(page.locator('.summary-totals .grand-total strong'))) === '$178.20');
await shot(page, '04-cart-coupon.png');

await page.locator('.summary-card > button.btn-primary').click();
await page.locator('.modal-card').waitFor();
check('Checkout modal opens', (await text(page.locator('.modal-card'))).includes('Secure Checkout'));
check('Checkout modal shows demo notice', (await text(page.locator('.modal-card'))).includes('No payment details are collected'));
check('Checkout modal total is $178.20', (await text(page.locator('.checkout-summary .grand-total strong'))) === '$178.20');
await page.locator('.checkout-form button[type="submit"]').click();
check('Checkout validates empty name', (await text(page.locator('.checkout-form .form-error'))).includes('full name'));
await page.locator('.checkout-form input[placeholder="Alex Morgan"]').fill('Alex Morgan');
await page.locator('.checkout-form input[placeholder="alex@example.com"]').fill('alex@example.com');
await page.locator('.checkout-method').filter({ hasText: 'PayPal' }).click();
await shot(page, '05-checkout-modal.png', false);
await page.locator('.checkout-form button[type="submit"]').click();
await page.locator('.order-success').waitFor();
check('Demo order success heading names buyer', (await text(page.locator('.order-success h1'))).includes('Thanks, Alex'));
check('Demo order success shows order number', /BDS-\d{6}/.test(await text(page.locator('.success-meta'))));
check('Demo order uses PayPal (demo)', (await text(page.locator('.success-meta'))).includes('PayPal (demo)'));
check('Demo order success total $178.20', (await text(page.locator('.success-totals .grand-total strong'))) === '$178.20');
check('Demo order success shows coupon NEWYEAR2027', (await text(page.locator('.success-totals .discount-row'))).includes('NEWYEAR2027'));
check('Cart cleared after demo order', (await text(page.locator('.cart-count'))) === '0');
await shot(page, '06-order-success.png');
await page.reload({ waitUntil: 'networkidle' });
await page.locator('.summary-empty').waitFor();
check('Cart stays empty after reload', (await text(page.locator('.cart-count'))) === '0');
check('Reloaded cart page shows empty summary', await page.locator('.summary-empty').isVisible());

/* ====================== 5. Quiz fail, retake & re-lock ===================== */

console.log('\n--- 5. Quiz fail + retake (AB-100) ---');
await page.goto(`${BASE}/exam/ab-100`, { waitUntil: 'networkidle' });
await page.locator('.quiz-options .quiz-option').first().waitFor();
check('Exam page quiz starts at Q1 of 5', (await text(page.locator('.quiz-qnum'))) === 'Q1');
await answerQuiz(abKeys, { correct: false });
await page.locator('.quiz-results').waitFor();
check('All-wrong quiz scores 0/5', (await text(page.locator('.result-ring-inner'))).includes('0/5'));
check('Fail badge shown', (await text(page.locator('.result-badge'))).includes('Keep practicing'));
check('All 5 review cards marked wrong', (await page.locator('.review-card.is-wrong').count()) === 5);
check(
  'Wrong-answer explanations are open',
  (await page.locator('.review-explanation[open]').count()) === abWithExplanation,
  `expected ${abWithExplanation}`
);
await shot(page, '07-quiz-fail.png');
await page.locator('.result-actions').getByRole('button', { name: /Retake quiz/i }).click();
await page.waitForTimeout(300);
check('Retake returns to Q1', (await text(page.locator('.quiz-qnum'))) === 'Q1');
check('Retake clears previous selections', (await page.locator('.quiz-option.selected').count()) === 0);
check('Retake re-locks the sidebar (free demo card back)', await page.locator('.exam-side .free-demo-card').isVisible());
check(
  'Retake hides the unlock card and keeps direct Get Full Access Now link',
  (await page.locator('.exam-side #unlock').count()) === 0 &&
    (await text(page.locator('.exam-side .free-demo-skip-btn'))).includes('Get Full Access Now') &&
    (await page.locator('.exam-side .free-demo-skip-btn').getAttribute('href')) === '/exam/ab-100/cart?format=bundle'
);

/* ========================= 6. Multi-answer quiz flow ======================= */

console.log('\n--- 6. Multi-answer quiz flow ---');
if (multiExam) {
  console.log(`      using ${multiExam.slug} (${multiExam.fullName})`);
  const multiKeys = answerKeys(multiExam);
  const firstMulti = multiKeys.findIndex((keys) => keys.length > 1);
  await page.goto(`${BASE}/exam/${multiExam.slug}`, { waitUntil: 'networkidle' });
  await page.locator('.quiz-options .quiz-option').first().waitFor();
  check(
    'Next is disabled until an answer is selected',
    await page.getByRole('button', { name: /Next Question/i }).isDisabled()
  );

  await page.locator('.quiz-dot').nth(4).click();
  await page.locator('.quiz-option').first().click();
  await page.getByRole('button', { name: /Submit & See Score/i }).click();
  check('Submitting with unanswered questions shows warning', await page.locator('.quiz-warning').isVisible());
  check('Submit warning jumps back to first unanswered Q1', (await text(page.locator('.quiz-qnum'))) === 'Q1');

  await page.goto(`${BASE}/exam/${multiExam.slug}`, { waitUntil: 'networkidle' });
  await page.locator('.quiz-options .quiz-option').first().waitFor();
  if (firstMulti > 0) await answerQuiz(multiKeys, { to: firstMulti - 1 });
  check(
    `Q${firstMulti + 1} is multi-select type`,
    (await text(page.locator('.quiz-type'))).toLowerCase() === 'select all that apply'
  );
  check(`Q${firstMulti + 1} renders checkboxes`, (await page.locator('.quiz-check-box').count()) > 0);
  const multiOptions = (await page.locator('.quiz-option .quiz-option-key').allInnerTexts()).map((k) => k.trim());
  for (const key of multiKeys[firstMulti]) {
    await page.locator('.quiz-option').nth(multiOptions.indexOf(key)).click();
  }
  check(
    `Q${firstMulti + 1} allows ${multiKeys[firstMulti].length} selections`,
    (await page.locator('.quiz-option.selected').count()) === multiKeys[firstMulti].length
  );
  await shot(page, '08-multi-answer.png');
  if (firstMulti < multiKeys.length - 1) {
    await page.getByRole('button', { name: /Next Question/i }).click();
    await page.waitForTimeout(90);
    await answerQuiz(multiKeys, { from: firstMulti + 1 });
  } else {
    await page.getByRole('button', { name: /Submit & See Score/i }).click();
  }
  await page.locator('.quiz-results').waitFor();
  check('Multi-answer quiz scores 5/5', (await text(page.locator('.result-ring-inner'))).includes('5/5'));
  check('Multi-answer review has no wrong cards', (await page.locator('.review-card.is-wrong').count()) === 0);
}

/* ============================ 7. Header search ============================= */

console.log('\n--- 7. Header search routing ---');
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.locator('.search-form input').fill('AB-100');
await page.locator('.search-form input').press('Enter');
await page.waitForURL('**/exam/ab-100');
await page.locator('.exam-hero h1').waitFor();
check('Search exact exam code opens the exam page', page.url().endsWith('/exam/ab-100'));

await page.locator('.search-form input').fill('microsoft');
await page.locator('.search-form input').press('Enter');
await page.waitForURL('**/vendor/microsoft');
await page.locator('.vendor-exam-card:not(.skeleton-card)').first().waitFor();
check('Search exact vendor name opens the vendor page', page.url().endsWith('/vendor/microsoft'));

await page.locator('.search-form input').fill('data engineer');
await page.locator('.search-form input').press('Enter');
await page.waitForURL(/\/vendors\?search=data(%20|\+)engineer/);
await page.locator('.vendor-search-exams').waitFor();
check(
  'Search multiple vendors opens All Vendors with matching exams and no pricing',
  (await page.locator('.vendor-search-exams .search-exam-card').count()) > 0 &&
    !(await text(page.locator('.vendor-search-exams'))).includes('$')
);
await shot(page, 'vendors-search.png', false);

await page.locator('.search-form input').fill('200-301');
await page.locator('.search-form input').press('Enter');
await page.waitForURL('**/exam/200-301');
await page.locator('.exam-hero h1').waitFor();
check('Search Cisco code 200-301 opens its exam page', (await page.locator('.exam-hero .pill-orange').innerText()).includes('Cisco'));

await page.locator('.search-form input').fill('zzzzqqq');
await page.locator('.search-form input').press('Enter');
await page.waitForURL('**/vendors?search=zzzzqqq');
await page.locator('.empty-state').waitFor();
check('Search with no matches opens vendors empty state', (await text(page.locator('.empty-state h2'))).includes('No matches found'));

/* ======================= 8. All Vendors → Microsoft ======================== */

console.log('\n--- 8. All Vendors → Microsoft ---');
await page.goto(`${BASE}/vendors`, { waitUntil: 'networkidle' });
check('All Vendors hero shows 242 count', (await text(page.locator('.vendors-hero h1'))).includes('242'));
check('All Vendors title includes 242', (await page.title()).includes('All Vendors — 242'));
check('All Vendors lists 242 vendor cards', (await page.locator('.vendor-card').count()) === 242);
check('All Vendors no longer marks a sample vendor', (await page.locator('.vendor-card-sample').count()) === 0);
const msCard = page.locator('.vendor-card').filter({ hasText: 'Microsoft' });
check('Microsoft vendor card shows 53 exams', (await text(msCard)).includes('53 Exams'), await text(msCard));
await page.locator('.vendor-search input').fill('microsoft');
await page.waitForTimeout(200);
check('Vendor search narrows to Microsoft', (await page.locator('.vendor-card').count()) === 1);
await page.locator('.vendor-card').first().click();
await page.waitForURL('**/vendor/microsoft');
await page.locator('.vendor-exam-card:not(.skeleton-card)').first().waitFor();
check('Microsoft vendor hero renders', (await text(page.locator('.vendor-hero h1'))) === 'Microsoft Dumps');
check(
  'Microsoft vendor title is vendor-specific',
  (await page.title()) === 'Microsoft Exam Dumps & Free Quizzes | BrainDumpsStore'
);
check('Microsoft vendor lists 53 exams', (await page.locator('.vendor-exam-card').count()) === 53);
const msStats = (await text(page.locator('.vendor-hero-stats'))).replace(/\s+/g, ' ');
check(
  'Microsoft stats show 53 exams, 53 free demo quizzes and 4 study formats',
  msStats.includes('53 EXAMS') &&
    msStats.includes(`${microsoftRows.filter((row) => row.d).length} FREE DEMO QUIZZES`) &&
    msStats.includes('4 STUDY FORMATS') &&
    !/on-demand/i.test(msStats),
  msStats
);

const msSlugs = await page
  .locator('.exam-list .vendor-exam-card')
  .evaluateAll((cards) =>
    cards.map((card) => card.querySelector('a[href^="/exam/"]')?.getAttribute('href') || '')
  );
const msCardSlugs = msSlugs.map((href) => href.replace('/exam/', '').replace(/#.*$/, ''));
check('All 53 Microsoft cards link to 53 distinct exams', new Set(msCardSlugs).size === 53, `unique ${new Set(msCardSlugs).size}`);
check(
  'Every exam card on the Microsoft page belongs to Microsoft (no Databricks vendor exams)',
  msCardSlugs.every((slug) => indexMap.get(slug)?.v === 'microsoft') &&
    !(await text(page.locator('.exam-list'))).includes('Databricks Certified'),
  msCardSlugs.filter((slug) => indexMap.get(slug)?.v !== 'microsoft').join(', ')
);

const ab100Card = page.locator('.vendor-exam-card').filter({ hasText: 'AB-100' });
check(
  'AB-100 card has View Exam Info and Start Free Quiz links',
  (await text(ab100Card.locator('a[href="/exam/ab-100"]'))).includes('View Exam Info') &&
    (await text(ab100Card.locator('a[href="/exam/ab-100#quiz"]'))).includes('Start Free Quiz')
);
check(
  'Microsoft vendor exam cards show no pricing',
  (await page.locator('.vendor-exam-price').count()) === 0 &&
    !(await text(page.locator('.exam-list'))).includes('$')
);
check(
  'Vendor sort dropdown omits Lowest price option',
  (await page.locator('.sort-select option[value="price"]').count()) === 0
);
check(
  'Microsoft vendor page has no On-Demand pills or Get Notification links',
  (await page.locator('.pill-ondemand').count()) === 0 &&
    (await page.locator('a[href*="#notify"]').count()) === 0 &&
    !/on-demand/i.test(await text(page.locator('.vendor-exams-section')))
);
check(
  'Every Microsoft vendor card shows View Exam Info and Start Free Quiz',
  await page.locator('.vendor-exam-card').evaluateAll((cards) =>
    cards.every(
      (card) =>
        Boolean(card.querySelector('a.btn-primary[href^="/exam/"]')) &&
        Boolean(card.querySelector('a.btn-outline[href$="#quiz"]'))
    )
  )
);
const sc900MsCard = page.locator('.vendor-exam-card').filter({ hasText: 'SC-900' });
check(
  'Formerly on-demand Microsoft SC-900 card is a normal card with quiz link',
  (await sc900MsCard.locator('.pill-ondemand').count()) === 0 &&
    (await sc900MsCard.locator('a[href="/exam/sc-900"]').count()) === 1 &&
    (await sc900MsCard.locator('a[href="/exam/sc-900#quiz"]').count()) === 1 &&
    (await sc900MsCard.locator('a[href*="#notify"]').count()) === 0
);

// Vendor-side search
await page.locator('.vendor-search input').fill('azure');
await page.waitForTimeout(200);
const azureExpected = catalogByVendor
  .get('microsoft')
  .exams.filter((exam) => `${exam.fullName} ${exam.examCode} ${exam.slug}`.toLowerCase().includes('azure')).length;
const azureCards = await page.locator('.vendor-exam-card').count();
check('Microsoft exam search narrows results', azureCards === azureExpected && azureCards > 0 && azureCards < 53, `got ${azureCards}, expected ${azureExpected}`);
check(
  'Exam search result note shows filtered count',
  (await text(page.locator('.vendor-results-note'))).includes(`Showing ${azureExpected} of 53 Microsoft exams`),
  await text(page.locator('.vendor-results-note'))
);
await page.locator('.inline-clear').click();
await page.waitForTimeout(150);
check('Clearing Microsoft exam search restores 53 cards', (await page.locator('.vendor-exam-card').count()) === 53);

// Vendor-side sort
await page.locator('.sort-select select').selectOption('az');
await page.waitForTimeout(200);
const azSorted = await page.evaluate(() => {
  const names = [...document.querySelectorAll('.exam-list .vendor-exam-card h3')].map((el) =>
    el.innerText.trim()
  );
  const sorted = [...names].sort((a, b) => a.localeCompare(b));
  return names.every((name, index) => name === sorted[index]);
});
check('Microsoft sort A–Z orders all cards by exam name', azSorted);
await page.locator('.sort-select select').selectOption('updated');
await page.waitForTimeout(150);
await shot(page, 'vendor-microsoft.png', false);

/* ================= 9. Vendor isolation across the catalog ================== */

console.log('\n--- 9. Vendor isolation (multiple vendors) ---');
for (const vendorSlug of ['cisco', 'huawei', 'oracle', 'databricks', 'amazon', 'sap']) {
  const expected = indexRows.filter((row) => row.v === vendorSlug);
  const name = vendorNameBySlug.get(vendorSlug);
  await page.goto(`${BASE}/vendor/${vendorSlug}`, { waitUntil: 'networkidle' });
  await page.locator('.vendor-exam-card:not(.skeleton-card)').first().waitFor();
  const cards = await page.locator('.vendor-exam-card').count();
  const slugs = await page
    .locator('.exam-list .vendor-exam-card')
    .evaluateAll((els) => els.map((el) => el.querySelector('a[href^="/exam/"]')?.getAttribute('href') || ''));
  const own = slugs.every((href) => {
    const slug = href.replace('/exam/', '').replace(/#.*$/, '');
    return indexMap.get(slug)?.v === vendorSlug;
  });
  check(
    `${name}: ${expected.length} exams, all owned by ${vendorSlug}`,
    cards === expected.length && new Set(slugs.map((h) => h.replace(/#.*$/, ''))).size === expected.length && own,
    `cards ${cards}/${expected.length}`
  );
  check(`${name}: vendor heading and title`, (await text(page.locator('.vendor-hero h1'))) === `${name} Dumps` && (await page.title()) === `${name} Exam Dumps & Free Quizzes | BrainDumpsStore`);
}

// Cisco drill-down via an exam card
const ciscoDemoRow = indexRows
  .filter((row) => row.v === 'cisco' && row.d)
  .sort((a, b) => parseUpdated(b.u) - parseUpdated(a.u))[0];
if (ciscoDemoRow) {
  await page.goto(`${BASE}/vendor/cisco`, { waitUntil: 'networkidle' });
  await page.locator('.vendor-exam-card:not(.skeleton-card)').first().waitFor();
  const ciscoExam = catalogExam(ciscoDemoRow.s);
  const card = page.locator('.vendor-exam-card').filter({ hasText: ciscoExam.fullName });
  await card.scrollIntoViewIfNeeded();
  await card.locator(`a[href="/exam/${ciscoDemoRow.s}#quiz"]`).click();
  await page.waitForURL((url) => url.pathname === `/exam/${ciscoDemoRow.s}` && url.hash === '#quiz');
  await page.locator('.quiz-options .quiz-option').first().waitFor();
  check('Cisco Free Quiz card link opens its exam quiz', (await text(page.locator('.exam-hero h1'))) === ciscoExam.fullName);
  check(
    'Cisco exam page sidebar shows free demo card + direct Get Full Access Now link before quiz',
    (await page.locator('.exam-side .free-demo-card').isVisible()) &&
      (await page.locator('.exam-side #unlock').count()) === 0 &&
      (await text(page.locator('.exam-side .free-demo-skip-btn'))).includes('Get Full Access Now') &&
      (await page.locator('.exam-side .free-demo-skip-btn').getAttribute('href')) ===
        `/exam/${ciscoDemoRow.s}/cart?format=bundle`
  );
  const ciscoTrust = await examTrustSnapshot(page);
  check('Cisco exam hero shows the 3 merged trust statistics', ciscoTrust.valid, JSON.stringify(ciscoTrust.strongs));
}

/* ======== 10. Formerly on-demand exams are normal products + empty vendors ======== */

console.log('\n--- 10. Formerly on-demand exams are normal purchasable products ---');
await page.goto(`${BASE}/exam/${placeholderExam.slug}`, { waitUntil: 'networkidle' });
await page.locator('.exam-hero h1').waitFor();
await page.locator('.quiz-options .quiz-option').first().waitFor();
check(
  'Former placeholder exam renders a standard detail heading',
  (await text(page.locator('.exam-hero h1'))) === placeholderExam.fullName
);
check(
  'Former placeholder exam has no On-Demand layout, notify form, pill or copy',
  (await page.locator('.ondemand-layout, .ondemand-form-card, .pill-ondemand, .pill-ondemand-onhero').count()) === 0 &&
    !/on-demand/i.test(await pageText(page)) &&
    !/available on-demand/i.test(await pageText(page))
);
check(
  'Former placeholder exam hero CTA starts the generated 5-question quiz',
  (await text(page.locator('.exam-hero-actions button'))).toLowerCase().includes('start free 5-question quiz')
);
check(
  'Former placeholder exam sidebar shows free demo card + direct Get Full Access Now link',
  (await page.locator('.exam-side .free-demo-card').isVisible()) &&
    (await page.locator('.exam-side #unlock').count()) === 0 &&
    (await text(page.locator('.exam-side .free-demo-skip-btn'))).includes('Get Full Access Now') &&
    !/Buy Bundle/i.test(await text(page.locator('.exam-side .free-demo-skip-btn'))) &&
    (await page.locator('.exam-side .free-demo-skip-btn').getAttribute('href')) ===
      `/exam/${placeholderExam.slug}/cart?format=bundle`
);
const placeholderTrust = await examTrustSnapshot(page);
check(
  'Generated-quiz exam hero shows 3 valid merged trust statistics',
  placeholderTrust.valid,
  JSON.stringify(placeholderTrust.strongs)
);
check(
  'Hero quiz CTA is animated on generated-quiz exam',
  (await page
    .locator('.exam-hero-actions .cta-animated')
    .evaluate((el) => getComputedStyle(el).animationName)) !== 'none'
);
check(
  'Generated quiz renders 5 questions with valid answer options',
  (await page.locator('.quiz-dot').count()) === 5 &&
    (await page.locator('.quiz-option').count()) >= 2 &&
    (await page.locator('.quiz-option .quiz-option-text').allInnerTexts()).every((option) => option.trim().length > 0)
);
const placeholderKeys = answerKeys(placeholderExam);
await answerQuiz(placeholderKeys);
await page.locator('.quiz-results').waitFor();
check('Generated quiz can be completed and scores 5/5', (await text(page.locator('.result-ring-inner'))).includes('5/5'));
check(
  'Generated quiz unlocks the practice-questions CTA after submission',
  (await page.locator('.quiz-paywall-cta a.btn').getAttribute('href')) === `/exam/${placeholderExam.slug}/cart` &&
    (await text(page.locator('.quiz-paywall-cta a.btn'))).toLowerCase().includes('unlock more practice questions')
);
check(
  'Generated quiz review shows 5 answer cards with explanations',
  (await page.locator('.review-card').count()) === 5 &&
    (await page.locator('.review-explanation').count()) === 5 &&
    (await page.locator('.review-card.is-wrong').count()) === 0
);
const relatedPlaceholder = await page
  .locator('.related-card')
  .evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''));
check(
  'Former placeholder related exams stay inside the vendor and have no On-Demand badges',
  relatedPlaceholder.length > 0 &&
    relatedPlaceholder.every((href) => indexMap.get(href.replace('/exam/', ''))?.v === placeholderRow.v) &&
    (await page.locator('.related-card .pill-ondemand').count()) === 0 &&
    !/on-demand/i.test(await text(page.locator('.exam-extra'))),
  relatedPlaceholder.join(', ')
);
await shot(page, 'exam-generated-quiz.png', false);

await page.goto(`${BASE}/exam/${placeholderExam.slug}/cart`, { waitUntil: 'networkidle' });
await page.locator('.cart-heading h1').waitFor();
check(
  'Former placeholder exam has a normal purchasable cart',
  (await text(page.locator('.cart-heading h1'))) === 'Add to Cart' &&
    (await page.locator('.empty-state').count()) === 0 &&
    (await page.locator('.format-option').count()) === 4 &&
    (await text(page.locator('.cart-product-title h2'))) === placeholderExam.fullName &&
    (await text(page.locator('.cart-add-btn'))).includes('$59.00')
);
await page.locator('.format-option').filter({ hasText: 'Bundle (PDF' }).click();
check(
  'Former placeholder exam cart offers the standard $99.00 bundle',
  (await text(page.locator('.cart-add-btn'))).includes('$99.00')
);

// Former placeholder card on the vendor page is a normal card too
await page.goto(`${BASE}/vendor/${placeholderRow.v}`, { waitUntil: 'networkidle' });
await page.locator('.vendor-exam-card:not(.skeleton-card)').first().waitFor();
const placeholderCard = page.locator('.vendor-exam-card').filter({ hasText: placeholderExam.fullName });
await placeholderCard.scrollIntoViewIfNeeded();
check(
  'Former placeholder vendor card shows View Exam Info + Start Free Quiz and no On-Demand treatment',
  (await placeholderCard.count()) === 1 &&
    (await placeholderCard.locator('.pill-ondemand').count()) === 0 &&
    (await placeholderCard.locator(`a.btn-primary[href="/exam/${placeholderExam.slug}"]`).count()) === 1 &&
    (await placeholderCard.locator(`a.btn-outline[href="/exam/${placeholderExam.slug}#quiz"]`).count()) === 1 &&
    (await placeholderCard.locator('a[href*="#notify"]').count()) === 0
);

// Revived live-detail exam keeps its real content and behaves like any other product
await page.goto(`${BASE}/exam/${revivedExam.slug}`, { waitUntil: 'networkidle' });
await page.locator('.exam-hero h1').waitFor();
await page.locator('.quiz-options .quiz-option').first().waitFor();
check(
  'Former on-demand Databricks exam renders a standard hero with real question count',
  (await text(page.locator('.exam-hero h1'))) === revivedExam.fullName &&
    revivedExam.totalQuestions === revivedRow.t &&
    revivedExam.totalQuestions > revivedExam.quiz.length &&
    revivedExam.quiz.length >= 1
);
check(
  'Former on-demand Databricks exam shows real intro and no On-Demand copy',
  (await page.locator('.exam-hero-sub').count()) === 1 &&
    (await text(page.locator('.exam-hero-sub'))).length > 20 &&
    !/on-demand/i.test(await pageText(page)) &&
    (await page.locator('.ondemand-layout').count()) === 0
);
check(
  'Former on-demand Databricks exam sidebar links directly to bundle cart',
  (await text(page.locator('.exam-side .free-demo-skip-btn'))).includes('Get Full Access Now') &&
    (await page.locator('.exam-side .free-demo-skip-btn').getAttribute('href')) ===
      `/exam/${revivedExam.slug}/cart?format=bundle`
);
const revivedTrust = await examTrustSnapshot(page);
check(
  'Revived Databricks exam hero shows 3 valid merged trust statistics',
  revivedTrust.valid,
  JSON.stringify(revivedTrust.strongs)
);
await page.goto(`${BASE}/exam/${revivedExam.slug}/cart`, { waitUntil: 'networkidle' });
await page.locator('.cart-heading h1').waitFor();
check(
  'Former on-demand Databricks exam cart is normal and purchasable',
  (await text(page.locator('.cart-heading h1'))) === 'Add to Cart' &&
    (await page.locator('.empty-state').count()) === 0 &&
    (await page.locator('.format-option').count()) === 4 &&
    (await text(page.locator('.cart-add-btn'))).includes('$59.00')
);

for (const slug of ['cloudera', 'h3c', 'bacb']) {
  const name = vendorNameBySlug.get(slug);
  await page.goto(`${BASE}/vendor/${slug}`, { waitUntil: 'networkidle' });
  await page.locator('.empty-state').waitFor();
  const emptyText = await text(page.locator('.empty-state'));
  check(
    `Empty vendor ${slug}: friendly empty state and no exam cards`,
    emptyText.includes(`No ${name} exams are available right now`) && (await page.locator('.vendor-exam-card').count()) === 0,
    emptyText.slice(0, 120)
  );
}

console.log('\n--- 11. Partial demo quiz count labelling ---');
if (partialExam) {
  const qn = partialExam.quiz.length;
  console.log(`      using ${partialExam.slug} (${qn} question${qn === 1 ? '' : 's'})`);
  await page.goto(`${BASE}/exam/${partialExam.slug}`, { waitUntil: 'networkidle' });
  await page.locator('.quiz-options .quiz-option').first().waitFor();
  check(
    `Partial quiz hero CTA uses its real length (${qn})`,
    (await text(page.locator('.exam-hero-actions button'))).toLowerCase().includes(`start free ${qn}-question quiz`)
  );
  check(
    `Partial quiz renders ${qn} progress dot${qn === 1 ? '' : 's'}`,
    (await page.locator('.quiz-dot').count()) === qn
  );
  check(
    'Partial quiz demo callout uses its real length',
    (await text(page.locator('.demo-callout'))).toLowerCase().includes(`${qn} real exam question`)
  );
  check(
    'Partial quiz keeps unlock card hidden and shows direct Get Full Access Now link',
    (await page.locator('.exam-side #unlock').count()) === 0 &&
      (await text(page.locator('.exam-side .free-demo-skip-btn'))).includes('Get Full Access Now') &&
      (await page.locator('.exam-side .free-demo-skip-btn').getAttribute('href')) ===
        `/exam/${partialExam.slug}/cart?format=bundle`
  );
  const partialTrust = await examTrustSnapshot(page);
  check(
    'Partial demo exam hero shows 3 valid merged trust statistics',
    partialTrust.valid,
    JSON.stringify(partialTrust.strongs)
  );
}

/* =========================== 12. Exam page extras ========================== */

console.log('\n--- 12. Exam page extras (AB-100) ---');
await page.goto(`${BASE}/exam/ab-100`, { waitUntil: 'networkidle' });
await page.locator('.quiz-options .quiz-option').first().waitFor();
const relatedAb = await page
  .locator('.related-card')
  .evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''));
check(
  'AB-100 related exams are Microsoft exams only',
  relatedAb.length >= 3 && relatedAb.every((href) => indexMap.get(href.replace('/exam/', ''))?.v === 'microsoft'),
  relatedAb.join(', ')
);
check('AB-100 page shows 4 candidate reviews', (await page.locator('.exam-review-card').count()) === 4);
const reviewText = await text(page.locator('.exam-review-grid'));
check('Reviews are personalised with the current exam name', reviewText.includes(ab.fullName) && !reviewText.includes('Context Engineer Associate'));
check('Exam feature grid renders', (await page.locator('.feature-card').count()) >= 4);
await page.locator('.main-nav button').filter({ hasText: 'Free Quiz' }).click();
await page.locator('.modal-card').waitFor();
await page
  .waitForFunction(
    () => {
      const selects = document.querySelectorAll('.quiz-picker-form select');
      return selects.length >= 2 && selects[0].value === 'microsoft' && selects[1].value === 'ab-100';
    },
    { timeout: 2500 }
  )
  .catch(() => {});
check(
  'Header Free Quiz preselects the current exam in the chooser and starts its quiz',
  (await page.locator('.quiz-picker-form select').nth(0).inputValue()) === 'microsoft' &&
    (await page.locator('.quiz-picker-form select').nth(1).inputValue()) === 'ab-100'
);
await page.locator('.quiz-picker-form button[type="submit"]').click();
await page.waitForURL('**/exam/ab-100#quiz');
await page.locator('.modal-card').waitFor({ state: 'detached' });
check('Header cart link points at AB-100 cart when cart is empty', (await page.locator('.cart-link').getAttribute('href')) === '/exam/ab-100/cart');
check('Footer lists updated exam dumps with real links', (await page.locator('.footer-updates a[href^="/exam/"]').count()) === 5);
await shot(page, '01-exam-start.png', false);

// Direct Get Full Access Now shortcut from Exam Info sidebar -> Cart with Bundle preselected
await page.locator('.exam-side .free-demo-skip-btn').click();
await page.waitForURL('**/exam/ab-100/cart?format=bundle');
await page.locator('.cart-heading h1').waitFor();
check(
  'Direct "Get Full Access Now" button opens Cart with Bundle preselected',
  (await text(page.locator('.format-option.selected'))).includes('Bundle (PDF') &&
    (await text(page.locator('.cart-add-btn'))).includes(`$${prices.bundle.toFixed(2)}`)
);

// Unknown routes
await page.goto(`${BASE}/vendor/does-not-exist`, { waitUntil: 'networkidle' });
check('Unknown vendor shows friendly state', /couldn.t find that vendor/i.test(await text(page.locator('.empty-state h1'))));
check('Unknown vendor has a not-found title', (await page.title()) === 'Vendor Not Found | BrainDumpsStore');
await page.goto(`${BASE}/exam/does-not-exist`, { waitUntil: 'networkidle' });
check('Unknown exam shows friendly state', /couldn.t find that exam/i.test(await text(page.locator('.empty-state h1'))));
await page.goto(`${BASE}/exam/does-not-exist/cart`, { waitUntil: 'networkidle' });
check('Unknown cart product shows friendly state', /couldn.t find that product/i.test(await text(page.locator('.empty-state h1'))));
await page.goto(`${BASE}/totally-random-route`, { waitUntil: 'networkidle' });
check('Unknown route shows 404 page', (await text(page.locator('.empty-state h1'))).includes('different exam'));
check('Unknown route has 404 title', (await page.title()) === 'Page Not Found | BrainDumpsStore');

await context.close();

/* ============================== 13. Mobile checks =========================== */

console.log('\n--- 13. Mobile checks ---');
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mpage = await mobile.newPage();
attach(mpage);
await mpage.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await mpage.locator('.menu-toggle').click();
check('Mobile menu opens', await mpage.locator('.mobile-menu').isVisible());
const mobileQuizBtn = mpage.locator('.mobile-nav button').filter({ hasText: 'Free Demo Quiz' });
check(
  'Mobile menu has Free Demo Quiz chooser button and no Microsoft-only link',
  (await mobileQuizBtn.count()) === 1 &&
    (await mpage.locator('.mobile-nav a').filter({ hasText: /Microsoft/i }).count()) === 0 &&
    (await mpage.locator('.mobile-nav a[href="/vendors"]').count()) === 1
);
await shot(mpage, '10-mobile-menu.png', false);
await mobileQuizBtn.click();
await mpage.locator('.modal-card').waitFor();
check(
  'Mobile Free Demo Quiz button opens the exam chooser',
  (await text(mpage.locator('.modal-title'))) === "Which exam's free quiz?"
);
await mpage.locator('.modal-close').click();
await mpage.locator('.modal-card').waitFor({ state: 'detached' });
await mpage.locator('.menu-toggle').click();
await mpage.locator('.mobile-nav a').filter({ hasText: 'All Vendors' }).click();
await mpage.waitForURL('**/vendors');
check('Mobile menu navigates to All Vendors', mpage.url().endsWith('/vendors'));
check('Mobile menu closes after navigation', (await mpage.locator('.mobile-menu').count()) === 0);

const mobileRoutes = [
  ['/', 'home'],
  ['/vendors', 'vendors'],
  ['/vendor/microsoft', 'vendor-microsoft'],
  ['/vendor/cisco', 'vendor-cisco'],
  ['/vendor/cloudera', 'vendor-cloudera'],
  ['/exam/ab-100', 'exam-ab-100'],
  ['/exam/ab-100/cart', 'cart-ab-100'],
  [`/exam/${placeholderExam.slug}`, 'exam-generated-quiz'],
  [`/exam/${revivedExam.slug}`, 'exam-revived'],
];
for (const [route] of mobileRoutes) {
  await mpage.goto(BASE + route, { waitUntil: 'networkidle' });
  await mpage.waitForTimeout(350);
  const widths = await mpage.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }));
  check(`Mobile no horizontal overflow: ${route}`, widths.scroll <= widths.inner + 1, JSON.stringify(widths));
}
await mpage.goto(`${BASE}/exam/ab-100`, { waitUntil: 'networkidle' });
await mpage.locator('.quiz-options .quiz-option').first().waitFor();
check('Mobile quiz option visible', await mpage.locator('.quiz-options .quiz-option').first().isVisible());
check(
  'Mobile quiz page keeps unlock card hidden and shows direct Get Full Access Now link',
  (await mpage.locator('.exam-side #unlock').count()) === 0 &&
    (await text(mpage.locator('.exam-side .free-demo-skip-btn'))).includes('Get Full Access Now') &&
    (await mpage.locator('.exam-side .free-demo-skip-btn').getAttribute('href')) ===
      '/exam/ab-100/cart?format=bundle'
);
const mobileTrust = await examTrustSnapshot(mpage);
check(
  'Mobile exam hero shows 3 valid merged trust statistics',
  mobileTrust.valid,
  JSON.stringify(mobileTrust.strongs)
);
const mobileCta = mpage.locator('.exam-hero-actions .cta-animated');
check(
  'Mobile hero quiz CTA keeps its hover animation styles',
  (await mobileCta.evaluate((el) => getComputedStyle(el).animationName)) !== 'none' &&
    (await mobileCta.evaluate((el) => getComputedStyle(el).overflow)) === 'hidden'
);
await shot(mpage, '11-mobile-exam.png');
await mobile.close();

await browser.close();

console.log(`\n${passes} passed, ${failures.length} failed`);
if (failures.length) console.log('FAILURES:\n' + failures.join('\n'));
console.log(errors.length ? `\nBROWSER ERRORS:\n${errors.join('\n')}` : '\nNo browser console/page errors.');
console.log(`Screenshots: ${OUT}`);
process.exitCode = failures.length || errors.length ? 1 : 0;
