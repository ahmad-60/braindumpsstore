import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import {
  isValidQuizQuestion,
  detectDefects,
  PLACEHOLDER_RE,
  BARE_LINE_RE,
} from './quiz-rules.mjs';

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
check('Catalog has 255 vendors', vendors.length === 255, `got ${vendors.length}`);
check('Catalog index has 2,295 exams', indexRows.length === 2295, `got ${indexRows.length}`);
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
check('All 2,295 exams are normal in-stock products with quizzes', indexRows.every((row) => row.p > 0 && row.d === 1), `rows ${indexRows.length}`);
check(
  'Summary reports 2,295 exams, 2,295 quizzes and generated fallback content',
  summary.exams === 2295 &&
    summary.withQuiz === 2295 &&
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
check(
  'Summary reports the repaired quiz cache with only isolated localisation drops',
  summary.invalidLiveQuestions <= 5 &&
    summary.toppedUpQuiz >= 40 &&
    summary.partialQuiz >= 1 &&
    summary.partialQuiz <= 40,
  JSON.stringify({
    invalidLiveQuestions: summary.invalidLiveQuestions,
    toppedUpQuiz: summary.toppedUpQuiz,
    partialQuiz: summary.partialQuiz,
  })
);

const missingChunks = [...new Set(indexRows.map((row) => row.v))].filter((slug) => !catalogByVendor.has(slug));
check('Every vendor with exams has a catalog chunk', missingChunks.length === 0, missingChunks.join(', '));
const emptyVendors = vendors
  .filter((vendor) => !indexRows.some((row) => row.v === vendor.slug))
  .map((vendor) => vendor.slug)
  .sort();
check(
  'Only cloudera and h3c are empty vendors',
  emptyVendors.join(',') === 'cloudera,h3c',
  emptyVendors.join(',')
);

const additions = readJson('scripts/catalog-additions.json');
const importedExamCount = Object.values(additions.exams).reduce((sum, list) => sum + list.length, 0);
const newVendorSlugs = additions.vendors.map((vendor) => vendor.slug).sort();
check(
  'Catalog additions file contains 223 imported exams across 20 vendors and 13 new vendors',
  importedExamCount === 223 &&
    Object.keys(additions.exams).length === 20 &&
    newVendorSlugs.length === 13 &&
    newVendorSlugs.join(',') ===
      'aapc,comptia,giac,iapp,iassc,iia,isa,isaca,isc2,pecb,pmi,prince2,splunk',
  `${importedExamCount} exams, ${Object.keys(additions.exams).length} groups, ${newVendorSlugs.length} new vendors`
);
check(
  'All 13 imported vendors are in vendors.json and have catalog chunks',
  newVendorSlugs.every(
    (slug) => vendorNameBySlug.has(slug) && catalogByVendor.has(slug)
  )
);
const importedProblems = [];
let importedQuizQuestions = 0;
for (const [vendorSlug, list] of Object.entries(additions.exams)) {
  for (const item of list) {
    const row = indexMap.get(item.slug);
    const exam = catalogExam(item.slug);
    if (!row || !exam || row.v !== vendorSlug || exam.vendorSlug !== vendorSlug) {
      importedProblems.push(`${vendorSlug}/${item.slug}:missing`);
      continue;
    }
    if (!exam.updated || !row.u) importedProblems.push(`${item.slug}:updated`);
    if (exam.quiz?.length !== 5) importedProblems.push(`${item.slug}:quiz-${exam.quiz?.length}`);
    if (!exam.quiz?.every((question) => isValidQuizQuestion(question))) {
      importedProblems.push(`${item.slug}:invalid-quiz`);
    }
    importedQuizQuestions += exam.quiz?.length || 0;
    const prices = exam.prices || {};
    if (
      prices.pdf !== 59 ||
      prices.desktop !== 75 ||
      prices.web !== 69 ||
      prices.bundle !== 99
    ) {
      importedProblems.push(`${item.slug}:prices`);
    }
    if (row.p !== 59 || row.d !== 1) importedProblems.push(`${item.slug}:index`);
  }
}
check(
  'All 223 imported exams have an updated date, standard prices, in-stock index rows and valid 5-question quizzes',
  importedProblems.length === 0 && importedQuizQuestions === 1115,
  importedProblems.slice(0, 6).join(', ')
);
const expectedVendorCounts = {
  salesforce: 101,
  netapp: 28,
  bacb: 2,
  veeam: 5,
  'insurance-licensing': 14,
  huawei: 179,
  sap: 120,
};
check(
  'Missing exams were merged into the 7 existing vendors with exact counts',
  Object.entries(expectedVendorCounts).every(
    ([slug, count]) => indexRows.filter((row) => row.v === slug).length === count
  ) &&
    indexMap.get('aiforce-foundations')?.v === 'salesforce' &&
    indexMap.get('ns0-094')?.v === 'netapp' &&
    indexMap.get('bcaba')?.v === 'bacb' &&
    indexMap.get('vmce-v13')?.v === 'veeam' &&
    indexMap.get('cisa')?.v === 'isaca' &&
    indexMap.get('sy0-701')?.v === 'comptia' &&
    indexMap.get('c-cpe')?.v === 'sap',
  Object.entries(expectedVendorCounts)
    .map(([slug, count]) => `${slug}:${indexRows.filter((row) => row.v === slug).length}/${count}`)
    .join(', ')
);
check(
  'Summary now reports 2,295 exams and 2,295 quizzes including 223 new generated quizzes',
  summary.vendors === 255 &&
    summary.exams === 2295 &&
    summary.withQuiz === 2295 &&
    summary.generatedQuiz === 836 &&
    summary.questions === 11408,
  JSON.stringify(summary)
);

const chunkMismatches = [];
const shapeProblems = [];
const imageProblems = [];
const defectProblems = [];
let figureQuestions = 0;
let imageOptionQuestions = 0;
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
      const signatures = new Set();
      let duplicateOption = false;
      for (const option of question.options || []) {
        const signature = `${String(option.text || '').trim().toLowerCase()}\u0000${String(
          option.image || ''
        ).trim()}`;
        if (signatures.has(signature)) duplicateOption = true;
        signatures.add(signature);
      }
      if (
        !question.question?.length ||
        question.options.length < 2 ||
        keys.length < 1 ||
        !keys.every((key) => question.options.some((option) => option.key === key)) ||
        duplicateOption ||
        !isValidQuizQuestion(question)
      ) {
        shapeProblems.push(`${exam.slug}:bad-question`);
      }
      const defects = detectDefects(question);
      if (defects.length) defectProblems.push(`${exam.slug}:${defects.join('+')}`);
      if (
        (question.options || []).some((option) =>
          PLACEHOLDER_RE.test(String(option.text || '').trim())
        )
      ) {
        defectProblems.push(`${exam.slug}:placeholder-option`);
      }
      if (
        (question.question || []).some((line) => BARE_LINE_RE.test(String(line).trim()))
      ) {
        defectProblems.push(`${exam.slug}:bare-letter-line`);
      }
      if (question.images?.length) figureQuestions += 1;
      if (question.options?.some((option) => option.image)) imageOptionQuestions += 1;
      const imageRefs = [
        ...(question.images || []),
        ...(question.options || []).map((option) => option.image).filter(Boolean),
      ];
      for (const src of imageRefs) {
        if (
          typeof src !== 'string' ||
          !/^\/quiz-images\/[A-Za-z0-9._\-\/]+\.webp$/i.test(src) ||
          !fs.existsSync(path.join('public', src.replace(/^\/+/, '')))
        ) {
          imageProblems.push(`${exam.slug}:${src}`);
        }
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
check(
  'No quiz question has placeholder options, bare letter lines, single-letter choices or missing figure cues',
  defectProblems.length === 0,
  defectProblems.slice(0, 5).join(', ')
);
check(
  'All quiz figures and image choices are localized WebP assets present in public/quiz-images',
  imageProblems.length === 0 && figureQuestions > 100 && imageOptionQuestions > 20,
  `${imageProblems.length} problems; figures=${figureQuestions}; imageOptions=${imageOptionQuestions}`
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

const repairedCodeRow = indexMap.get('4a0-c03') || null;
const repairedCodeExam = repairedCodeRow ? catalogExam(repairedCodeRow.s) : null;
const repairedFirst = repairedCodeExam?.quiz?.[0] || null;
check(
  'Nokia 4A0-C03 Q1 uses extracted lettered code choices instead of placeholder radios',
  Boolean(repairedFirst) &&
    repairedFirst.answer === 'D' &&
    repairedFirst.options.length === 4 &&
    repairedFirst.options.every((option, index) => option.key === 'ABCD'[index]) &&
    repairedFirst.options.every(
      (option) =>
        option.text.includes('\n') && !/^Option [A-F][.):]?$/i.test(option.text.trim())
    ) &&
    repairedFirst.options[3].text.includes('vpn-ipv6'),
  repairedFirst
    ? repairedFirst.options.map((option) => option.text.replace(/\n/g, ' / ')).join(' | ')
    : 'none'
);

const codeOptionRow = demoRows.find((row) => {
  const exam = catalogExam(row.s);
  return exam?.quiz?.[0]?.options?.some((option) => String(option.text || '').includes('\n'));
});
const codeOptionExam = codeOptionRow ? catalogExam(codeOptionRow.s) : null;
check(
  'Found a demo exam whose first question has multi-line code choices',
  Boolean(codeOptionExam),
  codeOptionRow?.s || 'none'
);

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
const revivedQ1 = revivedExam?.quiz?.[0] || null;
check(
  'Databricks ML Professional Q1 has a stem figure and five image answer choices',
  Boolean(revivedQ1) &&
    revivedQ1.images?.length === 1 &&
    revivedQ1.answer === 'C' &&
    revivedQ1.options.length === 5 &&
    revivedQ1.options.every(
      (option, index) =>
        option.key === 'ABCDE'[index] &&
        option.image?.startsWith('/quiz-images/') &&
        !option.text
    ),
  revivedQ1
    ? `${revivedQ1.images?.length} figure, ${revivedQ1.options.filter((option) => option.image).length} image options`
    : 'none'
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
check('Home stats show 255 vendors', statTexts[0]?.includes('255'), statTexts[0]);
check('Home stats show 2,295 exams', statTexts[1]?.includes('2,295'), statTexts[1]);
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
    (await page.locator('.formats-section a[href="/vendor/microsoft"]').count()) === 0 &&
    (await page.locator('.footer-bottom-links a[href="/vendor/microsoft"]').count()) === 0 &&
    (await page.locator('.popular-card').count()) >= 3 &&
    (await page.locator('main a[href="/vendor/microsoft"]').count()) === 1
);
const formatActions = page.locator('.formats-head .inline-actions');
check(
  'Home formats section CTA is generic Browse All Vendors → /vendors',
  (await formatActions.locator('a').getAttribute('href')) === '/vendors' &&
    (await text(formatActions.locator('a'))).includes('Browse All Vendors')
);
check(
  'Home formats section pairs Browse All Vendors with the global Free Quiz chooser',
  (await formatActions.locator('button').filter({ hasText: 'Start a Free Quiz' }).count()) === 1
);
const formatCardBoxes = await page.locator('.formats-row .format-card').evaluateAll((els) =>
  els.map((el) => {
    const rect = el.getBoundingClientRect();
    return {
      top: Math.round(rect.top),
      left: Math.round(rect.left),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
  })
);
const formatsSectionHeight = await page
  .locator('.formats-section')
  .evaluate((el) => Math.round(el.getBoundingClientRect().height));
const formatTags = await page
  .locator('.format-tags li')
  .evaluateAll((els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
check(
  'Home formats section is a compact horizontal 3-card bento row (no tall stack)',
  formatCardBoxes.length === 3 &&
    formatCardBoxes.every((box) => box.top === formatCardBoxes[0].top) &&
    formatCardBoxes.every((box, index) => index === 0 || box.left > formatCardBoxes[index - 1].left) &&
    formatsSectionHeight < 700 &&
    (await page.locator('.format-stack-card').count()) === 0,
  `section=${formatsSectionHeight}px cards=${JSON.stringify(formatCardBoxes)}`
);
check(
  'Home format cards list their titles with quick-scan highlight chips',
  (await page.locator('.format-card h3').allInnerTexts()).join('|') ===
    'PDF File|Desktop Practice Exam Software|Web-Based Practice Test' &&
    formatTags.length === 6 &&
    formatTags.includes('Instant download') &&
    formatTags.includes('Works on any OS') &&
    (await page.locator('.format-tags li svg').count()) === 6,
  formatTags.join(', ')
);

const homeReviewNames = await page
  .locator('.candidate-review-card .testimonial-person strong')
  .allInnerTexts();
const homeReviewBoxes = await page.locator('.candidate-review-card').evaluateAll((els) =>
  els.map((el) => {
    const rect = el.getBoundingClientRect();
    return { top: Math.round(rect.top), left: Math.round(rect.left) };
  })
);
const homeReviewsText = await text(page.locator('.candidate-reviews-section'));
check(
  'Home shows the candidate reviews section once with 4 five-star cards',
  (await page.locator('.candidate-reviews-section').count()) === 1 &&
    homeReviewNames.join(',') === 'Maria,Ronny,Marten,Katherine' &&
    (await page.locator('.candidate-review-card .stars').count()) === 4 &&
    (await page.locator('.candidate-review-card .stars svg').count()) === 20 &&
    /candidate reviews/i.test(homeReviewsText) &&
    homeReviewsText.includes('What certified professionals say') &&
    homeReviewsText.includes('Verified certification candidate') &&
    (await page.locator('.testimonial-card').count()) === 0,
  homeReviewNames.join(', ')
);
check(
  'Home candidate reviews sit in one horizontal 4-column row on desktop',
  homeReviewBoxes.length === 4 &&
    homeReviewBoxes.every((box) => box.top === homeReviewBoxes[0].top) &&
    homeReviewBoxes.every((box, index) => index === 0 || box.left > homeReviewBoxes[index - 1].left),
  JSON.stringify(homeReviewBoxes)
);

const homeRequestSection = page.locator('.request-exam-section');
const homeRequestCollected = await homeRequestSection
  .locator('.request-exam-collect-card li')
  .allInnerTexts();
check(
  'Home has a Request an Exam section linking to /request-exam with the collected fields disclosed',
  (await homeRequestSection.count()) === 1 &&
    (await homeRequestSection.isVisible()) &&
    (await homeRequestSection.locator('a[href="/request-exam"]').count()) === 1 &&
    (await text(homeRequestSection.locator('h2'))).includes("Can't find the exam") &&
    (await text(homeRequestSection.locator('.request-exam-collect-card'))).includes('What we collect') &&
    homeRequestCollected.length === 5 &&
    homeRequestCollected[0].includes('Full name and email address') &&
    homeRequestCollected[1].includes('Exam name or code') &&
    homeRequestCollected[2].includes('Vendor or certification body') &&
    homeRequestCollected[3].includes('Preferred exam date or urgency') &&
    homeRequestCollected[4].includes('Optional blueprint URL and notes'),
  homeRequestCollected.join(' | ')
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
await page.locator('.formats-head .inline-actions button').filter({ hasText: 'Start a Free Quiz' }).click();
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
check('Find Your Exam vendor select lists all 255 vendors', vendorOptions.length === 256 && vendorOptions.includes('microsoft'), `got ${vendorOptions.length}`);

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
const emptyRequestCta = page.locator('.empty-state a[href^="/request-exam"]');
check(
  'Vendors no-match state offers a Request an Exam CTA prefilled with the searched exam',
  (await emptyRequestCta.count()) === 1 &&
    (await emptyRequestCta.getAttribute('href')) === '/request-exam?exam=zzzzqqq' &&
    (await text(emptyRequestCta)).includes('Request an Exam')
);
const letterP = page.getByRole('button', { name: 'Vendors starting with P' });
check('No-match state still offers enabled letter filters', await letterP.isEnabled());
await letterP.click();
await page.locator('.vendor-card').first().waitFor();
await page.waitForFunction(() => !new URL(location.href).searchParams.has('search'));
const pVendorNames = await page.locator('.vendor-card h2').allInnerTexts();
check(
  'Clicking a letter from a dead search clears it and shows that letter’s vendors',
  (await page.locator('.vendor-search input').inputValue()) === '' &&
    (await text(page.locator('.letter-btn.active'))) === 'P' &&
    pVendorNames.length > 0 &&
    pVendorNames.every((name) => (name.match(/[A-Za-z]/)?.[0] || '').toUpperCase() === 'P'),
  `${pVendorNames.length} P vendors, url ${page.url()}`
);
await page.locator('.vendor-search input').fill('not-a-real-vendor-xyz');
await page.locator('.empty-state').waitFor();
await page.getByRole('button', { name: 'Vendors starting with Q' }).click();
await page.locator('.vendor-card').first().waitFor();
const qVendorNames = await page.locator('.vendor-card h2').allInnerTexts();
check(
  'Clicking another letter while a letter search has no matches resets search and switches letter',
  (await page.locator('.vendor-search input').inputValue()) === '' &&
    (await text(page.locator('.letter-btn.active'))) === 'Q' &&
    qVendorNames.length > 0 &&
    qVendorNames.every((name) => (name.match(/[A-Za-z]/)?.[0] || '').toUpperCase() === 'Q'),
  `${qVendorNames.length} Q vendors`
);

/* ======================= 8. All Vendors → Microsoft ======================== */

console.log('\n--- 8. All Vendors → Microsoft ---');
await page.goto(`${BASE}/vendors`, { waitUntil: 'networkidle' });
check('All Vendors hero shows 255 count', (await text(page.locator('.vendors-hero h1'))).includes('255'));
check('All Vendors title includes 255', (await page.title()).includes('All Vendors — 255'));
check('All Vendors lists 255 vendor cards', (await page.locator('.vendor-card').count()) === 255);
const importedVendorSlugs = additions.vendors.map((vendor) => vendor.slug);
const allVendorCardInfo = await page.locator('.vendor-card').evaluateAll((cards) =>
  cards.map((card) => ({
    name: card.querySelector('h2')?.innerText.trim() || '',
    body: card.innerText.replace(/\s+/g, ' ').trim(),
  }))
);
const importedCardProblems = [];
for (const slug of importedVendorSlugs) {
  const name = vendorNameBySlug.get(slug);
  const expectedCount = indexRows.filter((row) => row.v === slug).length;
  const matches = allVendorCardInfo.filter((card) => card.name === name);
  if (matches.length !== 1) {
    importedCardProblems.push(`${slug}:cards-${matches.length}`);
    continue;
  }
  const countLabel = `${expectedCount} Exam${expectedCount === 1 ? '' : 's'}`;
  if (!matches[0].body.includes(countLabel)) {
    importedCardProblems.push(`${slug}:expected-${countLabel}-got-${matches[0].body.slice(0, 80)}`);
  }
}
check(
  'All Vendors lists all 13 imported vendors with accurate live exam counts',
  importedCardProblems.length === 0,
  importedCardProblems.join(', ')
);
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
for (const vendorSlug of ['cisco', 'huawei', 'oracle', 'databricks', 'amazon', 'sap', 'comptia', 'pmi', 'isaca', 'splunk']) {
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

// Imported CertsHero exam behaves like every other product
const importedExamSlug = 'sy0-701';
const importedExamRow = indexMap.get(importedExamSlug);
const importedExam = catalogExam(importedExamSlug);
await page.goto(`${BASE}/exam/${importedExamSlug}`, { waitUntil: 'networkidle' });
await page.locator('.exam-hero h1').waitFor();
await page.locator('.quiz-options .quiz-option').first().waitFor();
check(
  'Imported CompTIA exam renders a normal detail page with updated date, intro and 5-question quiz',
  importedExamRow?.v === 'comptia' &&
    (await text(page.locator('.exam-hero h1'))) === importedExam.fullName &&
    (await text(page.locator('.exam-hero'))).includes(importedExam.updated) &&
    (await text(page.locator('.exam-hero-sub'))).length > 20 &&
    (await page.locator('.quiz-dot').count()) === 5 &&
    (await page.locator('.quiz-option').count()) >= 2
);
const importedKeys = answerKeys(importedExam);
await answerQuiz(importedKeys);
await page.locator('.quiz-results').waitFor();
check(
  'Imported CompTIA exam quiz can be completed with 5/5',
  (await text(page.locator('.result-ring-inner'))).includes('5/5')
);
check(
  'Imported CompTIA exam quiz unlocks the standard cart CTA',
  (await page.locator('.quiz-paywall-cta a.btn').getAttribute('href')) ===
    `/exam/${importedExamSlug}/cart`
);
await page.goto(`${BASE}/exam/${importedExamSlug}/cart`, { waitUntil: 'networkidle' });
await page.locator('.cart-heading h1').waitFor();
check(
  'Imported CompTIA exam has a normal in-stock cart with standard pricing',
  (await text(page.locator('.cart-heading h1'))) === 'Add to Cart' &&
    (await page.locator('.format-option').count()) === 4 &&
    (await text(page.locator('.cart-product-title h2'))) === importedExam.fullName &&
    (await text(page.locator('.format-option.selected'))).includes('PDF') &&
    (await text(page.locator('.cart-add-btn'))).includes('$59.00')
);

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
await page.waitForFunction(() => {
  const imgs = [...document.querySelectorAll('.quiz-shell img')];
  return imgs.length >= 6 && imgs.every((img) => img.complete && img.naturalWidth > 100);
});
const revivedFigureState = await page.locator('.quiz-shell img').evaluateAll((imgs) =>
  imgs.map((img) => ({
    cls: img.className,
    src: img.getAttribute('src') || '',
    w: img.naturalWidth,
    h: img.naturalHeight,
  }))
);
check(
  'Databricks ML Professional Q1 renders its loaded code figure and five option images',
  revivedFigureState.length === 6 &&
    revivedFigureState.filter((img) => img.cls === 'quiz-option-image').length === 5 &&
    revivedFigureState.every(
      (img) => img.src.startsWith('/quiz-images/') && img.w > 100 && img.h > 30
    ),
  JSON.stringify(revivedFigureState.map((img) => [img.cls || 'figure', img.w, img.h]))
);
check(
  'Databricks ML Professional Q1 shows answer keys A through E',
  (await page.locator('.quiz-option .quiz-option-key').allInnerTexts())
    .map((key) => key.trim())
    .join(',') === 'A,B,C,D,E'
);
await shot(page, '09-databricks-q1.png');
await page.locator('.quiz-option').nth(2).click();
check(
  'Databricks ML Professional image option C is selectable',
  (await text(page.locator('.quiz-option.selected .quiz-option-key'))) === 'C'
);
await page.getByRole('button', { name: /Next Question/i }).click();
await page.waitForFunction(() => {
  const img = document.querySelector('.quiz-figure img');
  return (
    document.querySelector('.quiz-qnum')?.textContent.trim() === 'Q2' &&
    img &&
    img.complete &&
    img.naturalWidth > 100
  );
});
const q2Figure = await page.locator('.quiz-figure img').evaluateAll((imgs) =>
  imgs.map((img) => ({ w: img.naturalWidth, h: img.naturalHeight }))
);
check(
  'Databricks ML Professional Q2 shows its loaded code figure with text choices',
  (await text(page.locator('.quiz-qnum'))) === 'Q2' &&
    q2Figure.length === 1 &&
    q2Figure[0].w > 100 &&
    (await page.locator('.quiz-option .quiz-option-text').count()) === 5 &&
    (await page.locator('.quiz-option-image').count()) === 0,
  JSON.stringify(q2Figure)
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

for (const slug of ['cloudera', 'h3c']) {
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

console.log('\n--- 11b. Repaired code / multi-line options ---');
if (codeOptionExam) {
  console.log(`      using ${codeOptionExam.slug}`);
  await page.goto(`${BASE}/exam/${codeOptionExam.slug}`, { waitUntil: 'networkidle' });
  await page.locator('.quiz-options .quiz-option').first().waitFor();
  const codeOptionState = await page.locator('.quiz-option-text').evaluateAll((els) =>
    els.map((el) => ({ text: el.innerText, ws: getComputedStyle(el).whiteSpace }))
  );
  check(
    'Multi-line code answer choices render with preserved line breaks (pre-wrap)',
    codeOptionState.length >= 2 &&
      codeOptionState.every((item) => item.ws === 'pre-wrap') &&
      codeOptionState.some((item) => item.text.includes('\n')),
    JSON.stringify(
      codeOptionState.map((item) => [item.ws, item.text.replace(/\n/g, ' / ').slice(0, 40)])
    )
  );
  check(
    'Repaired code-choice exam shows no placeholder Option A-D labels',
    !codeOptionState.some((item) => /^Option [A-F][.):]?$/i.test(item.text.trim()))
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
check(
  'Exam page no longer renders the shared candidate reviews block',
  (await page.locator('.exam-review-grid, .exam-review-card, .candidate-reviews-grid').count()) === 0 &&
    !(await pageText(page)).includes('What certified professionals say') &&
    (await page.locator('.exam-extra .exam-section h2').allInnerTexts()).join('|') ===
      'BrainDumpsStore Exam Material Features|Related Microsoft exams'
);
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

/* ================= 12b. In-app info pages & account flow ================== */

console.log('\n--- In-app info pages, contact form & account ---');

const oldSiteHrefs = (target) =>
  target.evaluate(() =>
    [...document.querySelectorAll('a[href]')]
      .map((a) => a.getAttribute('href'))
      .filter((href) => href.includes('www.braindumpsstore.com'))
  );

// Header / footer now route internally
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
check(
  'Header nav links FAQs, Request an Exam, Contact Us and account internally (no old-site tabs)',
  (await page.locator('.main-nav a').filter({ hasText: /^FAQs$/ }).getAttribute('href')) === '/faqs' &&
    (await page.locator('.main-nav a').filter({ hasText: 'Request an Exam' }).getAttribute('href')) === '/request-exam' &&
    (await page.locator('.main-nav a').filter({ hasText: 'Contact Us' }).getAttribute('href')) === '/contact' &&
    (await page.locator('.signin-link').getAttribute('href')) === '/register' &&
    (await text(page.locator('.signin-link'))) === 'Sign in / Register' &&
    (await page.locator('.signin-link').getAttribute('target')) === null
);
const footerLinkMap = await page
  .locator('.footer-col')
  .filter({ hasText: 'Useful Links' })
  .locator('a')
  .evaluateAll((els) => els.map((el) => `${el.textContent.trim()}=${el.getAttribute('href')}`));
check(
  'Footer useful links all point to in-app pages',
  footerLinkMap.length === 5 &&
    footerLinkMap.join('|') ===
      'ALL PRODUCTS=/vendors|FREQUENTLY ASKED QUESTIONS=/faqs|GUARANTEE & REFUND POLICY=/guarantee|ABOUT US=/about-us|DMCA=/dmca',
  footerLinkMap.join(', ')
);
check(
  'Footer "Contact now" link routes to /contact',
  (await page.locator('.footer-support a').getAttribute('href')) === '/contact' &&
    (await page.locator('.footer-support a').getAttribute('target')) === null
);
check(
  'Footer bottom link routes to Request an Exam',
  (await page.locator('.footer-bottom-links a[href="/request-exam"]').count()) === 1 &&
    (await text(page.locator('.footer-bottom-links a[href="/request-exam"]'))) === 'Request an Exam'
);
check('Home has zero old-site links', (await oldSiteHrefs(page)).length === 0);

await page.locator('.main-nav a').filter({ hasText: /^FAQs$/ }).click();
await page.waitForURL('**/faqs');
await page.locator('.faq-board').waitFor();
check(
  'Header FAQs opens the in-app FAQs page',
  page.url().endsWith('/faqs') &&
    (await page.title()) === 'FAQs — Help Center & Support Answers | BrainDumpsStore'
);

// FAQs page
check(
  'FAQs page renders 26 answers in 5 category groups',
  (await page.locator('.faq-item').count()) === 26 && (await page.locator('.faq-group').count()) === 5
);
check(
  'FAQs hero support icon renders a centered headset glyph (not the broken-looking lifebuoy)',
  (await page.locator('.faq-page .lucide-headset').count()) === 2 &&
    (await page.locator('.faq-page .lucide-life-buoy').count()) === 0 &&
    (await page.locator('.hero-glass-icon').evaluate((el) => {
      const style = getComputedStyle(el);
      const tile = el.getBoundingClientRect();
      const icon = el.querySelector('svg').getBoundingClientRect();
      const dx = Math.abs(icon.left + icon.width / 2 - (tile.left + tile.width / 2));
      const dy = Math.abs(icon.top + icon.height / 2 - (tile.top + tile.height / 2));
      return ['flex', 'inline-flex'].includes(style.display) && style.color === 'rgb(255, 255, 255)' && dx <= 1 && dy <= 1;
    }))
);
check(
  'FAQs page opens the first question by default and exposes ARIA state',
  (await page.locator('.faq-item.open').count()) === 1 &&
    (await page.locator('.faq-q').first().getAttribute('aria-expanded')) === 'true' &&
    (await page.locator('.faq-q').nth(1).getAttribute('aria-expanded')) === 'false'
);
const secondFaq = page.locator('.faq-q').nth(1);
await secondFaq.click();
check(
  'FAQs accordion toggles answers on click',
  (await secondFaq.getAttribute('aria-expanded')) === 'true' &&
    (await page.locator('.faq-a').count()) === 2
);
await page.locator('.faq-tab').filter({ hasText: 'Payment & Downloads' }).click();
check(
  'FAQs category pill filters to 7 Payment & Downloads answers',
  (await page.locator('.faq-item').count()) === 7 &&
    (await page.locator('.faq-group').count()) === 1 &&
    (await text(page.locator('.faq-group-copy h2'))) === 'Payment & Downloads'
);
await page.locator('.faq-search input').fill('refund');
await page.waitForTimeout(80);
check(
  'FAQs search narrows within the active category and shows the empty state',
  (await page.locator('.faq-item').count()) === 0 && (await page.locator('.faq-empty').isVisible())
);
await page.locator('.faq-tab').filter({ hasText: 'All topics' }).click();
await page.waitForTimeout(80);
check(
  'FAQs search across all topics finds 2 refund answers, both expanded',
  (await page.locator('.faq-item').count()) === 2 && (await page.locator('.faq-item.open').count()) === 2
);
await shot(page, '12-faqs-search.png');
await page.locator('.faq-search input').fill('zzzz-no-answer');
await page.waitForTimeout(80);
check(
  'FAQs no-match search shows friendly empty state with reset actions',
  (await page.locator('.faq-empty').isVisible()) &&
    (await page.locator('.faq-empty h2').innerText()).includes('zzzz-no-answer')
);
await page.locator('.faq-empty button').filter({ hasText: 'Clear search' }).click();
check(
  'FAQs clear search restores all 26 answers and first-open state',
  (await page.locator('.faq-item').count()) === 26 && (await page.locator('.faq-item.open').count()) === 1
);
check('FAQs page has zero old-site links', (await oldSiteHrefs(page)).length === 0);
await page.locator('.info-cta-section button').filter({ hasText: 'Start a Free Quiz' }).click();
await page.locator('.modal-card').waitFor();
check(
  'FAQs CTA opens the global Free Quiz chooser',
  (await text(page.locator('.modal-title'))) === "Which exam's free quiz?"
);
await page.locator('.modal-close').click();
await page.locator('.modal-card').waitFor({ state: 'detached' });

// About page
await page.goto(`${BASE}/about-us`, { waitUntil: 'networkidle' });
check(
  'About page hero shows the brand story and live catalog stats',
  (await text(page.locator('.info-hero h1'))).includes('Helping professionals pass') &&
    (await page.title()) === 'About Us — Exam Prep Experts Since 2012 | BrainDumpsStore' &&
    (await page.locator('.about-page .hero-stat').count()) === 4 &&
    (await page.locator('.about-page .hero-stat strong').nth(0).innerText()) === String(vendors.length) &&
    (await page.locator('.about-page .hero-stat strong').nth(1).innerText()) === indexRows.length.toLocaleString('en-US')
);
const aboutFormatPrices = await page
  .locator('.about-format-card .about-format-price strong')
  .allInnerTexts();
check(
  'About page explains 4 pillars, 4 formats with prices, 4 process steps and 3 resource links',
  (await page.locator('.about-pillar-card').count()) === 4 &&
    aboutFormatPrices.map((p) => p.trim()).join(',') === '$59,$75,$69,$99' &&
    (await page.locator('.about-process-card').count()) === 4 &&
    (await page.locator('.about-resource-card').count()) === 3 &&
    (await page.locator('.about-resource-card[href="/faqs"]').count()) === 1 &&
    (await page.locator('.about-resource-card[href="/guarantee"]').count()) === 1 &&
    (await page.locator('.about-resource-card[href="/contact"]').count()) === 1
);
check('About page has zero old-site links', (await oldSiteHrefs(page)).length === 0);
await page.locator('.info-hero-actions button').filter({ hasText: 'Start a Free Quiz' }).click();
await page.locator('.modal-card').waitFor();
check(
  'About page Start a Free Quiz opens the global chooser and closes cleanly',
  (await page.locator('.modal-title').innerText()) === "Which exam's free quiz?"
);
await page.locator('.modal-close').click();
await page.locator('.modal-card').waitFor({ state: 'detached' });

// Guarantee page
await page.goto(`${BASE}/guarantee`, { waitUntil: 'networkidle' });
check(
  'Guarantee page renders promise, 4 claim steps, 4 requirements and 7 exclusions',
  (await page.title()) === 'Guarantee & Refund Policy | BrainDumpsStore' &&
    (await page.locator('.guarantee-promise').isVisible()) &&
    (await page.locator('.guarantee-step-card').count()) === 4 &&
    (await page.locator('.policy-card.is-covered .policy-list li').count()) === 4 &&
    (await page.locator('.policy-card.is-excluded .policy-list li').count()) === 7 &&
    (await page.locator('.claim-docs-list li').count()) === 4
);
check(
  'Guarantee page claim email button targets sales@braindumpsstore.com',
  (await page.locator('.claim-docs-card a.btn').getAttribute('href')).startsWith(
    'mailto:sales@braindumpsstore.com'
  ) && (await page.locator('.claim-docs-card a.btn').getAttribute('href')).includes('Refund%20Claim')
);
check(
  'Guarantee page notes BrainDumpsStore reserves rights and lists policy exclusions',
  (await text(page.locator('.guarantee-legal-note'))).includes('reserves all rights') &&
    (await text(page.locator('.policy-card.is-excluded'))).includes('Adobe, Slack, IIBA') &&
    (await page.locator('.guarantee-page a[href^="https://www.braindumpsstore.com"]').count()) === 0
);
await page.locator('.guarantee-page a[href="#claim-steps"]').click();
check('Guarantee page anchor CTA keeps the page route', page.url().endsWith('/guarantee#claim-steps'));

// DMCA page
await page.goto(`${BASE}/dmca`, { waitUntil: 'networkidle' });
check(
  'DMCA page lists 6 notice requirements, 4 process steps and the designated agent email',
  (await page.title()) === 'DMCA & Copyright Policy | BrainDumpsStore' &&
    (await page.locator('.dmca-check-card').count()) === 6 &&
    (await page.locator('.dmca-step').count()) === 4 &&
    (await page.locator('.dmca-agent-email').getAttribute('href')) === 'mailto:dmca@braindumpsstore.com' &&
    (await text(page.locator('.dmca-page'))).includes('17 U.S.C. § 512(f)') &&
    (await page.locator('.dmca-page a[href^="https://www.braindumpsstore.com"]').count()) === 0
);

// Contact page
await page.goto(`${BASE}/contact`, { waitUntil: 'networkidle' });
check(
  'Contact page lists all three support inboxes and working hours',
  (await page.title()) === 'Contact Us — 24/7 Support | BrainDumpsStore' &&
    (await page.locator('.contact-channel').count()) === 3 &&
    (await page.locator('.contact-channel-email').evaluateAll((els) =>
      els.map((el) => el.getAttribute('href')).join(',')
    )) === 'mailto:support@braindumpsstore.com,mailto:sales@braindumpsstore.com,mailto:dmca@braindumpsstore.com' &&
    (await text(page.locator('.contact-page'))).includes('Mon–Sat') &&
    (await oldSiteHrefs(page)).length === 0
);
await page.locator('.contact-submit').click();
await page.waitForTimeout(80);
check(
  'Contact empty submit shows 3 field errors + summary and focuses full name',
  (await page.locator('.contact-form .field-error').count()) === 3 &&
    (await text(page.locator('.contact-form .form-error'))).includes('3 fields') &&
    (await page.evaluate(() => document.activeElement?.id)) === 'contact-name'
);
await page.locator('#contact-name').fill('Ayesha Khan');
await page.locator('#contact-email').fill('not-an-email');
await page.locator('#contact-message').fill('short');
await page.locator('.contact-submit').click();
await page.waitForTimeout(80);
check(
  'Contact form validates email format and minimum message length, focusing the first error',
  (await page.locator('.contact-form .field-error').count()) === 2 &&
    (await text(page.locator('#contact-email-error'))).includes('valid email') &&
    (await text(page.locator('#contact-message-error'))).includes('at least 10 characters') &&
    (await page.evaluate(() => document.activeElement?.id)) === 'contact-email'
);
check(
  'Contact field errors clear as the user types',
  (await (async () => {
    await page.locator('#contact-email').fill('ayesha@example.com');
    return (await page.locator('#contact-email-error').count()) === 0;
  })())
);
await page.locator('#contact-topic').selectOption('refund');
await page.locator('#contact-order').fill('BDS-10482');
await page.locator('#contact-message').fill(
  'I sat exam AB-100 last week and did not pass. Please guide me through the refund process and tell me which documents to send.'
);
await page.locator('.contact-submit').click();
await page.waitForTimeout(250);
const mailtoHref = await page.locator('.contact-success-actions a.btn').getAttribute('href');
const successRect = await page.locator('.contact-form-card').evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, height: window.innerHeight };
});
check(
  'Contact valid submit shows a success panel with reference and mailto to the right inbox',
  (await page.locator('.contact-success').isVisible()) &&
    (await text(page.locator('.contact-success h2'))).includes('Thanks, Ayesha') &&
    (await text(page.locator('.contact-success-meta'))).includes('Refund or guarantee claim') &&
    (await text(page.locator('.contact-success-meta'))).includes('sales@braindumpsstore.com') &&
    /mailto:sales@braindumpsstore\.com\?subject=/.test(mailtoHref) &&
    /#BDS-/.test(await text(page.locator('.contact-success-meta')))
);
check(
  'Contact success panel is scrolled into view and takes focus for assistive tech',
  successRect.top >= 0 && successRect.top <= 60 && successRect.bottom <= successRect.height,
  JSON.stringify(successRect)
);
check(
  'Contact success heading is focused for screen readers',
  (await page.evaluate(() => document.activeElement?.id)) === 'contact-form-title'
);
await page.locator('.contact-success-actions button').filter({ hasText: 'Send another message' }).click();
check(
  'Contact "Send another message" restores the blank form',
  (await page.locator('.contact-form').isVisible()) &&
    (await page.locator('#contact-name').inputValue()) === '' &&
    (await page.locator('#contact-message').inputValue()) === ''
);
await page.locator('.contact-submit').click();
await page.waitForTimeout(60);
check('Contact reset form validates fresh (no stale success state)', (await page.locator('.contact-form .field-error').count()) === 3);

// Request an Exam page
await page.evaluate(() => localStorage.removeItem('bds:exam-requests'));
await page.goto(`${BASE}/request-exam`, { waitUntil: 'networkidle' });
const requestCollectedTitles = await page
  .locator('.request-collect-item strong')
  .allInnerTexts();
check(
  'Request an Exam page shows title, hero, collected-details disclosure and form fields',
  (await page.title()) === "Request an Exam — Can't Find Your Exam? | BrainDumpsStore" &&
    (await text(page.locator('.info-hero h1'))).includes("Can't find your exam") &&
    (await text(page.locator('.info-hero'))).includes('Tell us what you need') &&
    requestCollectedTitles.join('|') ===
      'Name and email address|Exam name or code|Vendor or certification body|Preferred date or urgency|Blueprint link and notes' &&
    (await text(page.locator('.request-info-card'))).includes('Details needed to review your request') &&
    (await text(page.locator('.request-privacy-note'))).includes('support@braindumpsstore.com') &&
    (await text(page.locator('.request-privacy-note'))).includes('saves the request in this browser') &&
    (await page.locator('#request-name').count()) === 1 &&
    (await page.locator('#request-email').count()) === 1 &&
    (await page.locator('#request-exam').count()) === 1 &&
    (await page.locator('#request-vendor').count()) === 1 &&
    (await page.locator('#request-examDate').count()) === 1 &&
    (await page.locator('#request-timeline').count()) === 1 &&
    (await page.locator('#request-blueprint').count()) === 1 &&
    (await page.locator('#request-notes').count()) === 1 &&
    (await page.locator('#request-consent').count()) === 1 &&
    (await oldSiteHrefs(page)).length === 0,
  requestCollectedTitles.join(' | ')
);
const requestSubmit = page.locator('.request-form button[type="submit"]');
await requestSubmit.click();
await page.waitForTimeout(80);
check(
  'Request an Exam empty submit shows 5 field errors + summary and focuses full name',
  (await page.locator('.request-form .field-error').count()) === 5 &&
    (await text(page.locator('.request-form .form-error'))).includes('5 fields') &&
    (await page.evaluate(() => document.activeElement?.id)) === 'request-name'
);
await page.locator('#request-name').fill('Ayesha Khan');
await page.locator('#request-email').fill('not-an-email');
await page.locator('#request-exam').fill('CPT');
await page.locator('#request-vendor').fill('ISACA');
await page.locator('#request-blueprint').fill('not-a-url');
await page.locator('#request-consent').check();
await requestSubmit.click();
await page.waitForTimeout(80);
check(
  'Request form validates email and optional blueprint URL, focusing the first error',
  (await page.locator('.request-form .field-error').count()) === 2 &&
    (await text(page.locator('#request-email-error'))).includes('valid email') &&
    (await text(page.locator('#request-blueprint-error'))).includes('http:// or https://') &&
    (await page.evaluate(() => document.activeElement?.id)) === 'request-email'
);
await page.locator('#request-email').fill('ayesha@example.com');
check(
  'Request field errors clear as the user types',
  (await page.locator('#request-email-error').count()) === 0
);
await page.locator('#request-examDate').fill('2027-03-15');
await page.locator('#request-timeline').selectOption('30-days');
await page.locator('#request-blueprint').fill('https://www.isaca.org/credentialing/cpt');
await page.locator('#request-notes').fill(
  'I am booked for the CPT exam in March and need the updated question bank.'
);
await requestSubmit.click();
await page.waitForTimeout(250);
const requestMailto = await page.locator('.request-success .contact-success-actions a.btn').getAttribute('href');
const requestSuccessRect = await page.locator('.request-form-card').evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, height: window.innerHeight };
});
const storedRequests = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('bds:exam-requests') || '[]')
);
const decodedRequestMailto = decodeURIComponent(requestMailto);
check(
  'Request valid submit shows honest success panel with reference, exam/vendor and mailto to support',
  (await page.locator('.request-success').isVisible()) &&
    (await text(page.locator('.request-success h2'))).includes('Thanks, Ayesha') &&
    (await text(page.locator('.request-success .contact-success-meta'))).includes('CPT') &&
    (await text(page.locator('.request-success .contact-success-meta'))).includes('ISACA') &&
    (await text(page.locator('.request-success .contact-success-meta'))).includes('support@braindumpsstore.com') &&
    (await text(page.locator('.request-success .contact-success-meta'))).includes('Within 30 days') &&
    (await text(page.locator('.request-success'))).includes('saved in this browser') &&
    /#REQ-/.test(await text(page.locator('.request-success .contact-success-meta'))) &&
    requestMailto.startsWith('mailto:support@braindumpsstore.com?subject=') &&
    decodedRequestMailto.includes('CPT') &&
    decodedRequestMailto.includes('ayesha@example.com') &&
    decodedRequestMailto.includes('https://www.isaca.org/credentialing/cpt')
);
check(
  'Request submit saves one local request record with consent, fields and reference',
  storedRequests.length === 1 &&
    storedRequests[0].email === 'ayesha@example.com' &&
    storedRequests[0].exam === 'CPT' &&
    storedRequests[0].vendor === 'ISACA' &&
    storedRequests[0].timeline === '30-days' &&
    storedRequests[0].examDate === '2027-03-15' &&
    storedRequests[0].blueprint === 'https://www.isaca.org/credentialing/cpt' &&
    storedRequests[0].consent === true &&
    storedRequests[0].status === 'ready-to-send' &&
    /^REQ-[A-Z0-9]+$/.test(storedRequests[0].reference) &&
    requestMailto.includes(storedRequests[0].reference),
  JSON.stringify(storedRequests[0])
);
check(
  'Request success panel is scrolled into view and its heading takes focus',
  requestSuccessRect.top >= 0 &&
    requestSuccessRect.top <= 60 &&
    requestSuccessRect.bottom <= requestSuccessRect.height &&
    (await page.evaluate(() => document.activeElement?.id)) === 'request-form-title',
  JSON.stringify(requestSuccessRect)
);
await page
  .locator('.request-success .contact-success-actions button')
  .filter({ hasText: 'Send another request' })
  .click();
check(
  'Request "Send another request" restores the blank form',
  (await page.locator('.request-form').isVisible()) &&
    (await page.locator('#request-name').inputValue()) === '' &&
    (await page.locator('#request-email').inputValue()) === '' &&
    (await page.locator('#request-exam').inputValue()) === '' &&
    (await page.locator('#request-consent').isChecked()) === false
);
await page.goto(`${BASE}/request-exam?exam=ab-100&vendor=microsoft`, { waitUntil: 'networkidle' });
check(
  'Request an Exam supports ?exam= and ?vendor= prefills from catalog slugs',
  (await page.locator('#request-exam').inputValue()) === `${ab.fullName} (${ab.examCode})` &&
    (await page.locator('#request-vendor').inputValue()) === 'Microsoft'
);
await page.goto(`${BASE}/request-exam?exam=my-custom-exam&vendor=isaca`, { waitUntil: 'networkidle' });
check(
  'Request prefill keeps unknown exam text and resolves vendor slug to its name',
  (await page.locator('#request-exam').inputValue()) === 'my-custom-exam' &&
    (await page.locator('#request-vendor').inputValue()) === 'ISACA'
);
await shot(page, '13-request-exam.png', false);

// Account page: sign in / register / persistence / sign out
await page.goto(`${BASE}/register`, { waitUntil: 'networkidle' });
check(
  'Register page shows split auth layout with tabs and demo notice',
  (await page.title()) === 'Sign In or Create Account | BrainDumpsStore' &&
    (await page.locator('.auth-showcase').isVisible()) &&
    (await page.locator('.auth-tab').count()) === 2 &&
    (await page.locator('.auth-tab[aria-selected="true"]').innerText()).includes('Sign In') &&
    (await text(page.locator('.auth-demo-note'))).includes('Demo mode') &&
    (await oldSiteHrefs(page)).length === 0
);
await page.locator('.auth-submit').click();
await page.waitForTimeout(80);
check(
  'Sign In empty submit shows 2 field errors and focuses email',
  (await page.locator('.auth-panel .field-error').count()) === 2 &&
    (await page.evaluate(() => document.activeElement?.id)) === 'auth-signin-email'
);
await page.locator('.auth-field .auth-inline-link').filter({ hasText: 'Forgot password?' }).click();
check('Forgot password reveals a helpful demo hint', await page.locator('.auth-hint').isVisible());
await page.locator('.auth-tab').filter({ hasText: 'Create Account' }).click();
await page.waitForTimeout(80);
check(
  'Create Account tab shows 4 registration fields',
  (await page.locator('.auth-tab[aria-selected="true"]').innerText()).includes('Create Account') &&
    (await page.locator('#auth-register-name').isVisible()) &&
    (await page.locator('#auth-register-confirm').isVisible())
);
await page.locator('.auth-submit').click();
await page.waitForTimeout(80);
check(
  'Register empty submit shows 4 field errors and focuses full name',
  (await page.locator('.auth-panel .field-error').count()) === 4 &&
    (await page.evaluate(() => document.activeElement?.id)) === 'auth-register-name'
);
await page.locator('#auth-register-name').fill('Ayesha Khan');
await page.locator('#auth-register-email').fill('ayesha.khan@example.com');
await page.locator('#auth-register-password').fill('secret12');
await page.locator('#auth-register-confirm').fill('secret13');
await page.locator('.auth-submit').click();
await page.waitForTimeout(80);
check(
  'Register detects mismatched passwords and focuses the confirm field',
  (await page.locator('.auth-panel .field-error').count()) === 1 &&
    (await text(page.locator('#auth-register-confirm-error'))).includes('do not match') &&
    (await page.evaluate(() => document.activeElement?.id)) === 'auth-register-confirm'
);
await page.locator('[aria-label="Show password"]').click();
check(
  'Register password visibility toggle switches inputs to text',
  (await page.locator('#auth-register-password').getAttribute('type')) === 'text' &&
    (await page.locator('#auth-register-confirm').getAttribute('type')) === 'text'
);
await page.locator('#auth-register-confirm').fill('secret12');
await page.locator('.auth-submit').click();
await page.waitForTimeout(200);
check(
  'Register success shows signed-in panel with initials, notice and 4 quick links',
  (await page.locator('.auth-signed-in').isVisible()) &&
    (await text(page.locator('.auth-welcome h2'))) === 'Welcome back, Ayesha!' &&
    (await page.locator('.auth-avatar').innerText()) === 'AK' &&
    (await text(page.locator('.auth-notice'))).includes('Account created') &&
    (await page.locator('.auth-quick-card').count()) === 4 &&
    (await page.locator('.auth-signed-foot a[href="/contact"]').count()) === 1 &&
    (await page.locator('.auth-signed-foot a[href="/guarantee"]').count()) === 1
);
check(
  'Header reflects the signed-in user with first-name greeting and links to account',
  (await text(page.locator('.signin-link'))) === 'Hi, Ayesha' &&
    (await page.locator('.signin-link').getAttribute('href')) === '/register' &&
    (await page.locator('.signin-link').getAttribute('aria-label')) === 'My account, signed in as Ayesha Khan'
);
const storedAccount = await page.evaluate(() => localStorage.getItem('bds-redesign-account-v1'));
check(
  'Demo account is persisted in localStorage and survives reload',
  storedAccount && storedAccount.includes('ayesha.khan@example.com')
);
await page.reload({ waitUntil: 'networkidle' });
check(
  'After reload the account panel and header greeting persist',
  (await page.locator('.auth-signed-in').isVisible()) &&
    (await text(page.locator('.auth-welcome h2'))) === 'Welcome back, Ayesha!' &&
    (await text(page.locator('.signin-link'))) === 'Hi, Ayesha'
);
await page.goto(`${BASE}/contact`, { waitUntil: 'networkidle' });
check(
  'Contact form prefills name and email from the signed-in account',
  (await page.locator('#contact-name').inputValue()) === 'Ayesha Khan' &&
    (await page.locator('#contact-email').inputValue()) === 'ayesha.khan@example.com'
);
await page.goto(`${BASE}/request-exam`, { waitUntil: 'networkidle' });
check(
  'Request an Exam prefills name and email from the signed-in account without pre-checking consent',
  (await page.locator('#request-name').inputValue()) === 'Ayesha Khan' &&
    (await page.locator('#request-email').inputValue()) === 'ayesha.khan@example.com' &&
    (await page.locator('#request-consent').isChecked()) === false
);
await page.goto(`${BASE}/register`, { waitUntil: 'networkidle' });
await page.locator('.auth-signed-foot button').filter({ hasText: 'Sign out' }).click();
await page.waitForTimeout(120);
check(
  'Sign out clears the session, restores header CTA and shows auth tabs',
  (await text(page.locator('.signin-link'))) === 'Sign in / Register' &&
    (await page.locator('.auth-tab').count()) === 2 &&
    (await page.evaluate(() => localStorage.getItem('bds-redesign-account-v1'))) === null
);
await page.locator('#auth-signin-email').fill('bilal.ahmed@example.com');
await page.locator('#auth-signin-password').fill('secret12');
await page.locator('.auth-submit').click();
await page.waitForTimeout(200);
check(
  'Sign In success greets the user by name derived from email and updates header',
  (await text(page.locator('.auth-welcome h2'))) === 'Welcome back, Bilal!' &&
    (await text(page.locator('.auth-notice'))).includes('Signed in successfully') &&
    (await text(page.locator('.signin-link'))) === 'Hi, Bilal'
);
await page.locator('.auth-quick-card').filter({ hasText: 'Start a free quiz' }).click();
await page.locator('.modal-card').waitFor();
check('Signed-in quick action opens the global Free Quiz chooser', (await page.locator('.modal-card').isVisible()));
await page.locator('.modal-close').click();
await page.locator('.modal-card').waitFor({ state: 'detached' });
await page.locator('.auth-signed-foot button').filter({ hasText: 'Sign out' }).click();
await page.waitForTimeout(100);

// Alias routes and exam-page contact link
const aliasChecks = [
  ['/faq', '.faq-board', 'FAQs — Help Center & Support Answers | BrainDumpsStore'],
  ['/about', '.about-story', 'About Us — Exam Prep Experts Since 2012 | BrainDumpsStore'],
  ['/refund-policy', '.guarantee-claim-section', 'Guarantee & Refund Policy | BrainDumpsStore'],
  ['/contact-us', '.contact-form-card', 'Contact Us — 24/7 Support | BrainDumpsStore'],
  ['/request-an-exam', '.request-form-card', "Request an Exam — Can't Find Your Exam? | BrainDumpsStore"],
  ['/login', '.auth-card', 'Sign In or Create Account | BrainDumpsStore'],
  ['/signup', '.auth-card', 'Sign In or Create Account | BrainDumpsStore'],
];
for (const [route, selector, title] of aliasChecks) {
  await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
  check(
    `Alias route ${route} renders its page with the right title`,
    (await page.locator(selector).isVisible()) && (await page.title()) === title
  );
}
await page.goto(`${BASE}/exam/ab-100`, { waitUntil: 'networkidle' });
check(
  'Exam page sidebar "Contact support" link now routes to /contact in-app',
  (await page.locator('.side-help-card a').getAttribute('href')) === '/contact' &&
    (await page.locator('.side-help-card a').getAttribute('target')) === null
);
check('Exam page has zero old-site links', (await oldSiteHrefs(page)).length === 0);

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
const mobileMenuHrefs = await mpage
  .locator('.mobile-nav a')
  .evaluateAll((els) => els.map((el) => el.getAttribute('href')));
check(
  'Mobile menu links FAQs, Request an Exam, Contact, account and cart internally (no old-site links)',
  mobileMenuHrefs.includes('/faqs') &&
    mobileMenuHrefs.includes('/request-exam') &&
    mobileMenuHrefs.includes('/contact') &&
    mobileMenuHrefs.includes('/register') &&
    mobileMenuHrefs.some((href) => href.endsWith('/cart')) &&
    !mobileMenuHrefs.some((href) => href.includes('www.braindumpsstore.com')) &&
    (await text(mpage.locator('.mobile-nav .mobile-account-link'))).includes('Sign in / Register')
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
  ['/faqs', 'faqs'],
  ['/about-us', 'about-us'],
  ['/guarantee', 'guarantee'],
  ['/dmca', 'dmca'],
  ['/contact', 'contact'],
  ['/request-exam', 'request-exam'],
  ['/register', 'register'],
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
await mpage.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await mpage.waitForTimeout(200);
const mobileFormatTops = await mpage
  .locator('.formats-row .format-card')
  .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
const mobileReviewTops = await mpage
  .locator('.candidate-review-card')
  .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
const mobileFormatsRight = await mpage
  .locator('.formats-row .format-card, .candidate-review-card')
  .evaluateAll((els) => Math.max(...els.map((el) => el.getBoundingClientRect().right)));
check(
  'Mobile home stacks the 3 format cards and 4 candidate reviews in a single column',
  mobileFormatTops.length === 3 &&
    mobileFormatTops.every((top, index) => index === 0 || top > mobileFormatTops[index - 1]) &&
    mobileReviewTops.length === 4 &&
    mobileReviewTops.every((top, index) => index === 0 || top > mobileReviewTops[index - 1]) &&
    mobileFormatsRight <= 390,
  `formats=${mobileFormatTops.join(',')} reviews=${mobileReviewTops.join(',')} right=${mobileFormatsRight}`
);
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
