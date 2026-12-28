import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT = process.env.SHOT_DIR || path.resolve('.shots');
fs.mkdirSync(OUT, { recursive: true });

const executablePath =
  process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

/* Pick a few representative exams straight from the built catalog. */
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const indexRows = readJson('src/data/catalog-index.json');
const indexMap = new Map(indexRows.map((row) => [row.s, row]));
const catalogExam = (slug) => {
  const row = indexMap.get(slug);
  if (!row) return null;
  return readJson(`src/data/catalog/${row.v}.json`).exams.find((exam) => exam.slug === slug) || null;
};
const keysOf = (question) =>
  String(question.answer || '')
    .split('')
    .filter((key) => question.options.some((option) => option.key === key));
const { buildGeneratedQuiz } = await import('./generated-quizzes.mjs');
const isGeneratedExam = (row) => {
  const exam = catalogExam(row.s);
  if (!exam) return false;
  const expected = buildGeneratedQuiz(exam, 5);
  return exam.quiz.length === expected.length && exam.quiz[0]?.question[0] === expected[0].question[0];
};
const multiRow = indexRows.find((row) => {
  if (!row.d) return false;
  const exam = catalogExam(row.s);
  return exam?.quiz?.length === 5 && exam.quiz.some((question) => keysOf(question).length > 1);
});
const partialRow = indexRows.find((row) => {
  if (!row.d) return false;
  const exam = catalogExam(row.s);
  return exam?.quiz?.length > 0 && exam.quiz.length < 5;
});
const generatedRow = indexMap.get('h11-831') || indexRows.find((row) => row.d && isGeneratedExam(row));
const revivedRow = indexMap.get('databricks-machine-learning-professional') || indexMap.get('a10-system-administration');

const pages = [
  ['home', '/'],
  ['vendors', '/vendors'],
  ['vendors-search', '/vendors?search=AB-100'],
  ['vendor-microsoft', '/vendor/microsoft'],
  ['vendor-cisco', '/vendor/cisco'],
  ['vendor-empty', '/vendor/cloudera'],
  ['exam-ab-100', '/exam/ab-100'],
  ...(multiRow ? [['exam-multi-answer', `/exam/${multiRow.s}`]] : []),
  ...(partialRow ? [['exam-partial', `/exam/${partialRow.s}`]] : []),
  ...(generatedRow ? [['exam-generated-quiz', `/exam/${generatedRow.s}`]] : []),
  ...(revivedRow ? [['exam-revived', `/exam/${revivedRow.s}`]] : []),
  ['cart-ab-100', '/exam/ab-100/cart'],
  ['cart-generated-bundle', generatedRow ? `/exam/${generatedRow.s}/cart?format=bundle` : '/exam/ab-100/cart?format=bundle'],
  ['not-found', '/totally-random-route'],
];

const browser = await chromium.launch({ executablePath, headless: true });

const errors = [];
async function makePage(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[console] ${page.url()} :: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`[pageerror] ${page.url()} :: ${err.message}`));
  return { context, page };
}

for (const [name, route] of pages) {
  const { context, page } = await makePage({ width: 1440, height: 1000 });
  await page.goto(BASE + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, `${name}-desktop.png`), fullPage: true });
  await context.close();
}

{
  const { context, page } = await makePage({ width: 390, height: 844 });
  for (const [name, route] of pages) {
    await page.goto(BASE + route, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `${name}-mobile.png`), fullPage: true });
  }
  await context.close();
}

await browser.close();
console.log(`Screenshots written to ${OUT} (${pages.length} routes × desktop/mobile)`);
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'No console/page errors.');
