import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'scripts/shots-smoke';

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (err) => errors.push('pageerror: ' + err.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push('console: ' + msg.text());
});

import fs from 'node:fs';
fs.mkdirSync(OUT, { recursive: true });

// 1. Home
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.screenshot({ path: `${OUT}/home.png`, fullPage: false });
console.log('home title:', await page.title());
console.log('home stats:', (await page.locator('.stat-card').allInnerTexts()).map((t) => t.replace(/\n/g, ' ')).join(' | '));

// 2. Find Your Exam flow -> Microsoft
await page.selectOption('.hero-form select >> nth=0', 'microsoft');
await page.waitForFunction(() => document.querySelectorAll('.hero-form select')[1]?.options.length > 1, null, { timeout: 15000 });
const examOptions = await page.locator('.hero-form select >> nth=1').locator('option').allInnerTexts();
console.log('microsoft exam options:', examOptions.length, 'first:', examOptions.slice(0, 3).join(' || '));
await page.selectOption('.hero-form select >> nth=1', 'ab-100');
await page.fill('.hero-form input[type=email]', 'reviewer@example.com');
await page.click('.hero-form button[type=submit]');
await page.waitForSelector('.modal-card', { timeout: 5000 });
console.log('modal text:', (await page.locator('.modal-card').innerText()).replace(/\n+/g, ' | ').slice(0, 220));
await page.click('.modal-card button:has-text("Start the Free Quiz")');
await page.waitForURL('**/exam/ab-100#quiz');
await page.waitForSelector('.exam-hero h1');
console.log('navigated exam:', await page.locator('.exam-hero h1').innerText(), '| sidebar:', (await page.locator('.exam-side').innerText()).replace(/\n+/g, ' | ').slice(0, 160));

// 3. Microsoft vendor page
await page.goto(BASE + '/vendor/microsoft', { waitUntil: 'networkidle' });
await page.waitForSelector('.vendor-exam-card:not(.skeleton-card)');
const msCards = await page.locator('.vendor-exam-card').count();
const msText = await page.locator('body').innerText();
console.log('microsoft cards:', msCards, '| has Databricks:', /databricks/i.test(msText), '| stats:', (await page.locator('.vendor-hero-stats').innerText()).replace(/\n+/g, ' | '));
await page.screenshot({ path: `${OUT}/vendor-microsoft.png`, fullPage: false });

// 4. Exam with a crawled quiz
await page.goto(BASE + '/exam/ad0-e117-dumps-pdf', { waitUntil: 'networkidle' });
await page.waitForSelector('.quiz-shell');
console.log('adobe hero:', await page.locator('.exam-hero h1').innerText());
console.log('pre-submit sidebar:', (await page.locator('.exam-side').innerText()).replace(/\n+/g, ' | ').slice(0, 200));
console.log('pre-submit sidebar has cart link:', await page.locator('.exam-side a[href$="/cart"]').count());
await page.screenshot({ path: `${OUT}/exam-adobe.png`, fullPage: false });

// 5. Former placeholder exam with generated fallback quiz (normal purchasable product)
await page.goto(BASE + '/exam/h11-831', { waitUntil: 'networkidle' });
await page.waitForSelector('.quiz-shell .quiz-option');
console.log('generated-quiz exam h1:', await page.locator('.exam-hero h1').innerText());
console.log('generated-quiz exam dots:', await page.locator('.quiz-dot').count(), '| on-demand UI:', await page.locator('.ondemand-layout, .ondemand-form-card, .pill-ondemand').count());
await page.screenshot({ path: `${OUT}/exam-generated-quiz.png`, fullPage: false });

// 5b. Revived formerly on-demand exam with live detail
await page.goto(BASE + '/exam/databricks-machine-learning-professional', { waitUntil: 'networkidle' });
await page.waitForSelector('.exam-hero h1');
await page.waitForSelector('.quiz-shell .quiz-option');
console.log('revived exam h1:', await page.locator('.exam-hero h1').innerText(), '| dots:', await page.locator('.quiz-dot').count(), '| on-demand UI:', await page.locator('.ondemand-layout, .ondemand-form-card, .pill-ondemand').count());
await page.screenshot({ path: `${OUT}/exam-revived.png`, fullPage: false });

// 6. Empty vendor
await page.goto(BASE + '/vendor/cloudera', { waitUntil: 'networkidle' });
await page.waitForSelector('.empty-state');
console.log('empty vendor:', (await page.locator('.empty-state').innerText()).replace(/\n+/g, ' | ').slice(0, 160));

// 7. Vendors search results
await page.goto(BASE + '/vendors?search=AB-100', { waitUntil: 'networkidle' });
await page.waitForSelector('.vendor-search-exams');
console.log('vendors search AB-100:', (await page.locator('.vendor-search-exams').innerText()).replace(/\n+/g, ' | ').slice(0, 220));
await page.screenshot({ path: `${OUT}/vendors-search.png`, fullPage: false });

console.log('console/page errors:', errors.length ? errors : 'none');
await browser.close();
