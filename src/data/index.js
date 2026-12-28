import vendorsData from './vendors.json';
import catalogIndexData from './catalog-index.json';
import { PRODUCT_FORMATS, EXAM_REVIEWS, POPULAR_CERTS } from './siteData.js';

export const vendors = vendorsData;
export const TOTAL_VENDORS = vendorsData.length;

const vendorMap = new Map(vendorsData.map((vendor) => [vendor.slug, vendor]));

/**
 * Lightweight, synchronously available view of every exam in the catalog.
 * Full exam content (intro, prices, quiz) lives in per-vendor JSON chunks that
 * are loaded lazily with loadVendorCatalog().
 */
export const examIndex = catalogIndexData.map((entry) => {
  const vendor = vendorMap.get(entry.v);
  return {
    slug: entry.s,
    vendorSlug: entry.v,
    vendorName: vendor?.name || entry.v,
    fullName: entry.n,
    examCode: entry.c || '',
    updated: entry.u || '',
    totalQuestions: entry.t || 0,
    startPrice: entry.p || 0,
    hasQuiz: Boolean(entry.d),
  };
});

export const TOTAL_EXAMS = examIndex.length;
export const QUIZ_EXAMS = examIndex.filter((exam) => exam.hasQuiz).length;

/**
 * Featured exam used by the empty-cart fallback. Global "Free Quiz" links open
 * the exam chooser instead, so visitors pick which exam's free quiz they want.
 */
export const FEATURED_EXAM_SLUG = (() => {
  const preferred = examIndex.find((exam) => exam.slug === 'ab-100');
  if (preferred && preferred.hasQuiz) return preferred.slug;
  const demo = [...examIndex]
    .filter((exam) => exam.hasQuiz)
    .sort((a, b) => parseUpdated(b.updated) - parseUpdated(a.updated))[0];
  return demo?.slug || preferred?.slug || 'ab-100';
})();

const examBySlug = new Map();
const indexByVendor = new Map();
for (const exam of examIndex) {
  if (!examBySlug.has(exam.slug)) examBySlug.set(exam.slug, exam);
  if (!indexByVendor.has(exam.vendorSlug)) indexByVendor.set(exam.vendorSlug, []);
  indexByVendor.get(exam.vendorSlug).push(exam);
}

export function prettifySlug(slug = '') {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function parseUpdated(value = '') {
  const ts = Date.parse(value);
  return Number.isFinite(ts) ? ts : 0;
}

/* --------------------------------- vendors -------------------------------- */

export function vendorExists(slug) {
  return vendorMap.has(slug);
}

export function getVendorBySlug(slug) {
  if (vendorMap.has(slug)) return vendorMap.get(slug);
  return {
    slug,
    name: prettifySlug(slug),
    certifications: 0,
    exams: 0,
    fallback: true,
  };
}

export function getVendorIndexExams(vendorSlug) {
  return indexByVendor.get(vendorSlug) || [];
}

export function getVendorIndexStats(vendorSlug) {
  const list = getVendorIndexExams(vendorSlug);
  let withQuiz = 0;
  let totalQuestions = 0;
  let latestTs = 0;
  let latestUpdated = '';
  for (const exam of list) {
    if (exam.hasQuiz) withQuiz += 1;
    totalQuestions += exam.totalQuestions || 0;
    const ts = parseUpdated(exam.updated);
    if (ts > latestTs) {
      latestTs = ts;
      latestUpdated = exam.updated;
    }
  }
  return {
    exams: list.length,
    withQuiz,
    totalQuestions,
    latestUpdated,
  };
}

/** Vendor cards: real catalog counts (the live vendor list has a few stale counts). */
export const vendorCatalogCounts = vendors.reduce((acc, vendor) => {
  acc[vendor.slug] = getVendorIndexExams(vendor.slug).length;
  return acc;
}, {});

/* ---------------------------------- exams --------------------------------- */

export function getExamBySlug(slug) {
  return examBySlug.get(slug) || null;
}

export function getExamPath(examOrSlug) {
  const slug = typeof examOrSlug === 'string' ? examOrSlug : examOrSlug?.slug;
  return `/exam/${slug}`;
}

export function getCartPath(examOrSlug) {
  const slug = typeof examOrSlug === 'string' ? examOrSlug : examOrSlug?.slug;
  return `/exam/${slug}/cart`;
}

export function getVendorPath(vendorSlug) {
  return `/vendor/${vendorSlug}`;
}

export function getExamShortName(exam) {
  if (!exam) return '';
  const full = (exam.fullName || exam.examCode || exam.slug || '').trim();
  let name = full;
  if (exam.vendorName) {
    const prefix = `${exam.vendorName} `;
    if (name.toLowerCase().startsWith(prefix.toLowerCase())) name = name.slice(prefix.length);
  }
  name = name.replace(/\s+Exam$/i, '').trim();
  return name || exam.examCode || full;
}

export function getExamIntro(exam) {
  if (!exam) return '';
  if (exam.intro) return exam.intro;
  const vendor = exam.vendorName || 'the certification vendor';
  const name = exam.fullName || exam.examCode;
  return `${name} is part of the ${vendor} certification program. Prepare with recently updated exam questions, verified answers and a free demo quiz before you unlock the complete question bank.`;
}

export function getFormatsForExam(exam) {
  return PRODUCT_FORMATS.map((format) => ({
    ...format,
    price: Number(exam?.prices?.[format.priceKey] || 0),
  }));
}

export function getStartingPrice(exam) {
  if (!exam) return 0;
  const values = PRODUCT_FORMATS.map((format) => Number(exam.prices?.[format.priceKey] || 0)).filter(
    (n) => n > 0
  );
  if (values.length) return Math.min(...values);
  return Number(exam.startPrice || 0);
}

export function getBundleSavings(exam) {
  const pdf = Number(exam?.prices?.pdf || 0);
  const desktop = Number(exam?.prices?.desktop || 0);
  const bundle = Number(exam?.prices?.bundle || 0);
  if (!pdf || !desktop || !bundle) return 0;
  return Math.max(0, pdf + desktop - bundle);
}

export function getExamReviews(exam) {
  const label = exam?.fullName || '';
  return EXAM_REVIEWS.map((review) => ({
    ...review,
    text: review.text.replaceAll('Databricks Context Engineer Associate', label),
  }));
}

export function hasDemoQuiz(exam) {
  if (!exam) return false;
  if (Array.isArray(exam.quiz)) return exam.quiz.length > 0;
  return Boolean(exam.hasQuiz);
}

/** Other exams from the same vendor, demo-ready exams first, then most recently updated. */
export function getRelatedExams(vendorSlug, currentSlug, limit = 6) {
  const list = getVendorIndexExams(vendorSlug).filter((exam) => exam.slug !== currentSlug);
  const sorted = [...list].sort((a, b) => {
    const aReady = a.hasQuiz ? 1 : 0;
    const bReady = b.hasQuiz ? 1 : 0;
    return (
      bReady - aReady ||
      parseUpdated(b.updated) - parseUpdated(a.updated) ||
      a.fullName.localeCompare(b.fullName)
    );
  });
  return sorted.slice(0, limit);
}

export function sortExamList(list, sortBy = 'updated') {
  const copy = [...list];
  const priceOf = (exam) => {
    const value = getStartingPrice(exam);
    return value > 0 ? value : Number.POSITIVE_INFINITY;
  };
  if (sortBy === 'az') {
    copy.sort((a, b) => a.fullName.localeCompare(b.fullName));
  } else if (sortBy === 'price') {
    copy.sort(
      (a, b) =>
        priceOf(a) - priceOf(b) ||
        parseUpdated(b.updated) - parseUpdated(a.updated) ||
        a.fullName.localeCompare(b.fullName)
    );
  } else {
    copy.sort(
      (a, b) =>
        parseUpdated(b.updated) - parseUpdated(a.updated) || a.fullName.localeCompare(b.fullName)
    );
  }
  return copy;
}

/* --------------------------------- search --------------------------------- */

const normalizeText = (value = '') => value.toLowerCase().replace(/\s+/g, ' ').trim();
const compactText = (value = '') => value.toLowerCase().replace(/[^a-z0-9]/g, '');

export function searchExams(query, { limit = 0 } = {}) {
  const q = normalizeText(query);
  if (!q) return [];
  const qCompact = compactText(q);
  const scored = [];
  for (const exam of examIndex) {
    const code = exam.examCode.toLowerCase();
    const name = exam.fullName.toLowerCase();
    const vendor = exam.vendorName.toLowerCase();
    const slug = exam.slug.toLowerCase();
    let score = 0;
    if (code === q) score = 130;
    else if (qCompact.length >= 2 && compactText(code) === qCompact) score = 120;
    else if (code.startsWith(q)) score = 105;
    else if (qCompact.length >= 3 && compactText(code).startsWith(qCompact)) score = 98;
    else if (name.includes(q)) score = 78;
    else if (slug.includes(q.replace(/\s+/g, '-'))) score = 66;
    else if (code.includes(q)) score = 60;
    else if (vendor.includes(q)) score = 42;
    if (score) scored.push({ exam, score });
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      Number(b.exam.hasQuiz) - Number(a.exam.hasQuiz) ||
      parseUpdated(b.exam.updated) - parseUpdated(a.exam.updated) ||
      a.exam.fullName.localeCompare(b.exam.fullName)
  );
  const results = scored.map((item) => item.exam);
  return limit > 0 ? results.slice(0, limit) : results;
}

export function searchVendors(query) {
  const q = normalizeText(query);
  if (!q) return [];
  return vendors.filter(
    (vendor) =>
      vendor.name.toLowerCase().includes(q) ||
      vendor.slug.toLowerCase().includes(q) ||
      compactText(vendor.name) === compactText(q)
  );
}

/**
 * Header / page search routing:
 *  - exact vendor name ("microsoft") -> vendor page
 *  - single exam match -> exam page
 *  - several exam matches from one vendor -> that vendor page with ?search=
 *  - otherwise -> All Vendors with ?search= (shows matching vendors + exams)
 */
export function resolveSearchTarget(query) {
  const q = normalizeText(query);
  if (!q) return { to: '/vendors', type: 'vendors' };
  const qCompact = compactText(q);

  const vendorExact = vendors.find(
    (vendor) => vendor.slug === q || vendor.name.toLowerCase() === q || compactText(vendor.name) === qCompact
  );
  if (vendorExact) return { to: `/vendor/${vendorExact.slug}`, type: 'vendor' };

  const matches = searchExams(q);
  if (!matches.length) return { to: `/vendors?search=${encodeURIComponent(q)}`, type: 'vendors' };

  // An exact exam code ("AB-100", "200-301") or a single exam match opens that exam directly.
  const exactExam =
    matches.find((exam) => normalizeText(exam.examCode) === q) ||
    matches.find((exam) => compactText(exam.examCode) === qCompact);
  if (exactExam) return { to: `/exam/${exactExam.slug}`, type: 'exam' };
  if (matches.length === 1) return { to: `/exam/${matches[0].slug}`, type: 'exam' };

  const vendorSlugs = new Set(matches.map((exam) => exam.vendorSlug));
  if (vendorSlugs.size === 1) {
    const onlyVendor = matches[0].vendorSlug;
    return { to: `/vendor/${onlyVendor}?search=${encodeURIComponent(q)}`, type: 'vendor-results' };
  }

  const vendorMatches = searchVendors(q);
  if (vendorMatches.length && matches.length <= 2) {
    return { to: `/vendor/${vendorMatches[0].slug}`, type: 'vendor' };
  }
  return { to: `/vendors?search=${encodeURIComponent(q)}`, type: 'mixed-results' };
}

/* --------------------- live-site lists resolved to exams ---------------------- */

export function findExamForListEntry(entry) {
  const list = getVendorIndexExams(entry.vendor);
  if (!list.length) return null;
  const name = normalizeText(entry.name);
  const nameCompact = compactText(entry.name);
  return (
    list.find((exam) => normalizeText(exam.examCode) === name) ||
    list.find((exam) => compactText(exam.examCode) === nameCompact) ||
    list.find((exam) => compactText(exam.slug) === nameCompact) ||
    list.find((exam) => normalizeText(exam.fullName).includes(name)) ||
    list.find((exam) => normalizeText(exam.examCode).includes(name)) ||
    null
  );
}

export function resolveTickerItems(items = []) {
  return items.map((item) => {
    const exam = findExamForListEntry(item);
    return {
      ...item,
      slug: exam?.slug || null,
      vendorSlug: item.vendor,
      to: exam ? `/exam/${exam.slug}` : `/vendor/${item.vendor}`,
      examName: exam?.fullName || item.name,
    };
  });
}

/** Resolve the homepage "Popular certification" chips to real catalog exams. */
export function resolvePopularCerts() {
  return POPULAR_CERTS.map((group) => {
    const list = getVendorIndexExams(group.slug);
    const exams = group.exams
      .map((code) => {
        const lower = code.toLowerCase();
        const hit =
          list.find((exam) => exam.examCode.toLowerCase() === lower) ||
          list.find((exam) => exam.fullName.toLowerCase().includes(lower));
        return hit ? { code, slug: hit.slug, to: `/exam/${hit.slug}`, title: hit.fullName } : null;
      })
      .filter(Boolean);
    return { ...group, exams };
  }).filter((group) => group.exams.length);
}

/** Footer "Updated Exam Dumps" pulls the freshest demo-ready exams from the live catalog. */
export function getRecentUpdatedExams(limit = 5) {
  return [...examIndex]
    .filter((exam) => exam.hasQuiz)
    .sort(
      (a, b) =>
        parseUpdated(b.updated) - parseUpdated(a.updated) || a.fullName.localeCompare(b.fullName)
    )
    .slice(0, limit);
}

export { PRODUCT_FORMATS } from './siteData.js';
