// Parses raw demo-question HTML from braindumpsstore.com into catalog quiz
// questions, keeping stem figures and image/lettered answer choices intact.

import {
  PLACEHOLDER_RE,
  PLACEHOLDER_META_RE,
  answerKeys,
  detectDefects,
  isValidQuizQuestion,
} from './quiz-rules.mjs';

export function decodeHtml(s = '') {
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

export function htmlToParagraphs(s = '') {
  return decodeHtml(
    String(s)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|h\d|li|div|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** Extract the raw question fields from one demo-question HTML response. */
export function extractRawQuestion(html) {
  if (typeof html !== 'string' || !html) return null;
  const qStart = html.indexOf('<p class="question_text">');
  if (qStart === -1) return null;
  const boxStart = html.indexOf('<div class="answerBox">', qStart);
  const qEnd = boxStart === -1 ? html.indexOf('<div class="correctAnswers', qStart) : boxStart;
  if (qEnd === -1) return null;
  const stemHtml = html.slice(qStart + '<p class="question_text">'.length, qEnd).trim();

  const optionsRaw = [];
  const radioBlocks = html.split('<div class="radio">').slice(1);
  for (const block of radioBlocks) {
    const letter = (block.match(/value="([A-Z])"/) || [])[1];
    if (!letter) continue;
    if (optionsRaw.some((o) => o.key === letter)) continue;
    const textMatch = block.match(
      /<span class="checkmark">[^<]*<\/span>\s*<span>([\s\S]*?)<\/span>\s*(?:<!--|<\/label>)/
    );
    if (!textMatch) continue;
    optionsRaw.push({ key: letter, html: textMatch[1].trim() });
  }

  const rawAnswer =
    (html.match(/id="correctAnswer"\s+value="([^"]+)"/) || [])[1] ||
    htmlToParagraphs(
      (html.match(/class="mainAnswer"[^>]*>\s*<span class="AnsTxt">Answer:<\/span>\s*([\s\S]*?)<\/div>/) || [])[1] || ''
    ).join(' ') ||
    htmlToParagraphs(
      (html.match(/<span class="AnsTxt">Answer:<\/span>\s*<span>([^<]+)<\/span>/) || [])[1] || ''
    ).join(' ');

  let explanation = [];
  const expStart = html.indexOf('<div class="explainarea">');
  if (expStart !== -1) {
    const expEnd = html.indexOf('</div>', expStart);
    const inner = html.slice(expStart, expEnd === -1 ? expStart + 16000 : expEnd);
    explanation = htmlToParagraphs(
      inner.replace(/<span class="AnsTxt">Explanation:<\/span>/, '').replace(/<div class="explainarea">/, '')
    );
  }
  const qid = (html.match(/id="current_qid" value="([^"]+)"/) || [])[1] || '';
  return {
    stemHtml,
    images: [...stemHtml.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)].map((m) => decodeHtml(m[1])),
    optionsRaw,
    rawAnswer: String(rawAnswer || '').trim(),
    explanation,
    qid,
  };
}

/** Tokenizes stem HTML into ordered text paragraphs and image references. */
export function tokenizeStem(stemHtml = '') {
  const images = [];
  const marked = String(stemHtml).replace(/<img\b[^>]*>/gi, (tag) => {
    const m = tag.match(/\bsrc\s*=\s*['"]([^'"]+)['"]/i);
    if (!m) return ' ';
    const src = decodeHtml(m[1]).trim();
    if (!src) return ' ';
    images.push(src);
    return `\n@@IMG${images.length - 1}@@\n`;
  });
  const text = decodeHtml(
    marked
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|h\d|li|div|tr)>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<[^>]+>/g, '')
  );
  const items = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/[ \t]+/g, ' ').trim();
    if (!line) continue;
    const parts = line.split(/@@IMG(\d+)@@/);
    for (let i = 0; i < parts.length; i += 1) {
      if (i % 2 === 0) {
        const part = parts[i].replace(/\s+/g, ' ').trim();
        if (part) items.push({ type: 'text', text: part });
      } else {
        items.push({ type: 'image', src: images[Number(parts[i])] });
      }
    }
  }
  return items;
}

function stripRationale(html = '') {
  const at = String(html).search(
    /<br\s*\/?>\s*(?:Correct\.|Incorrect\.|Business benefits|Expert reasoning|Why (?:this|the)|This is (?:correct|incorrect))/i
  );
  return at === -1 ? String(html) : String(html).slice(0, at);
}

function parseOptionHtml(html = '') {
  const items = tokenizeStem(stripRationale(html));
  const texts = items.filter((i) => i.type === 'text').map((i) => i.text);
  const images = [...new Set(items.filter((i) => i.type === 'image').map((i) => i.src))];
  let text = texts.join(' ').replace(/\s+/g, ' ').trim();
  if (PLACEHOLDER_RE.test(text) && images.length) text = '';
  return { text, images };
}

function matchChoiceMarker(text, inline) {
  const t = String(text || '').trim();
  const standalone = t.match(/^\(?([A-F])[).:]\s*$/);
  if (standalone) return { letter: standalone[1], rest: '' };
  if (inline) {
    const m = t.match(/^\(?([A-F])[).:]\s+(\S[\s\S]*)$/);
    if (m) return { letter: m[1], rest: m[2].trim() };
  }
  return null;
}

/** Finds the best A, B, C... lettered answer-choice run inside stem items. */
function findLetteredChoices(items) {
  const scan = (inline) => {
    let best = null;
    for (let i = 0; i < items.length; i += 1) {
      if (items[i].type !== 'text') continue;
      const first = matchChoiceMarker(items[i].text, inline);
      if (!first || first.letter !== 'A') continue;
      const marks = [{ index: i, letter: 'A', rest: first.rest }];
      let expected = 'B';
      for (let j = i + 1; j < items.length && expected <= 'F'; j += 1) {
        if (items[j].type !== 'text') continue;
        const m = matchChoiceMarker(items[j].text, inline);
        if (m && m.letter === expected) {
          marks.push({ index: j, letter: m.letter, rest: m.rest });
          expected = String.fromCharCode(expected.charCodeAt(0) + 1);
        }
      }
      if (marks.length >= 2) {
        if (
          !best ||
          marks.length > best.marks.length ||
          (marks.length === best.marks.length && i > best.marks[0].index)
        ) {
          best = { marks, inline };
        }
      }
    }
    return best;
  };
  return scan(false) || scan(true);
}

function extractLetteredChoices(items, marks, inline) {
  const start = marks[0].index;
  const stemItems = items.slice(0, start);
  const rawOptions = [];
  for (let m = 0; m < marks.length; m += 1) {
    const mark = marks[m];
    const end = m + 1 < marks.length ? marks[m + 1].index : items.length;
    const texts = [];
    if (mark.rest) texts.push(mark.rest);
    const images = [];
    for (let k = mark.index + 1; k < end; k += 1) {
      const item = items[k];
      if (item.type === 'text') texts.push(item.text);
      else images.push(item.src);
    }
    // With inline markers, strip a following marker that shares the same paragraph.
    if (inline && texts.length) {
      const nextMark = marks[m + 1];
      if (nextMark && nextMark.index === mark.index) texts.pop();
    }
    rawOptions.push({ key: mark.letter, texts, images: [...new Set(images)] });
  }
  return { stemItems, rawOptions };
}

function fail(question, reason) {
  return { question: null, reason };
}

/**
 * Convert a raw extracted question into a catalog quiz question.
 * Returns `{ question, reason }`; `question` is null when unrecoverable or defective.
 */
export function buildQuestionFromRaw(raw, { allowRemoteImages = true } = {}) {
  if (!raw || typeof raw !== 'object') return fail(null, 'missing-raw');
  const items = tokenizeStem(raw.stemHtml || '');
  const keys = answerKeys(raw.rawAnswer);
  if (!keys.length) return fail(null, 'no-answer');

  const radioOptions = [];
  let radioMultiImage = false;
  for (const option of raw.optionsRaw || []) {
    const key = String(option?.key || '').trim().toUpperCase();
    if (!/^[A-Z]$/.test(key) || radioOptions.some((o) => o.key === key)) continue;
    const { text, images } = parseOptionHtml(option.html || '');
    if (images.length > 1) radioMultiImage = true;
    const parsed = { key, text };
    if (images.length === 1) parsed.image = images[0];
    radioOptions.push(parsed);
  }

  const placeholderCount = radioOptions.filter((o) => PLACEHOLDER_RE.test(o.text.trim())).length;
  const usableCount = radioOptions.filter((o) => {
    const text = o.text.trim();
    return Boolean(o.image) || (text && !PLACEHOLDER_RE.test(text) && !PLACEHOLDER_META_RE.test(text));
  }).length;
  const needsChoiceExtraction =
    radioOptions.length >= 1 && (placeholderCount > 0 || usableCount < 2 || radioMultiImage);

  let stemItems = items;
  let options = [];
  let extractionUsed = false;

  if (needsChoiceExtraction) {
    const found = findLetteredChoices(items);
    if (found) {
      const extracted = extractLetteredChoices(items, found.marks, found.inline);
      const built = [];
      let invalid = null;
      for (const ro of extracted.rawOptions) {
        const text = ro.texts.join('\n').replace(/[ \t]+\n/g, '\n').trim();
        if (ro.images.length > 1) {
          invalid = 'multi-image-option';
          break;
        }
        if (!text && !ro.images.length) {
          // Empty choice marker (no content upstream); drop it unless it is the keyed answer.
          if (keys.includes(ro.key)) {
            invalid = 'empty-answer-option';
            break;
          }
          continue;
        }
        const option = { key: ro.key, text: PLACEHOLDER_RE.test(text) && ro.images.length ? '' : text };
        if (ro.images.length === 1) option.image = ro.images[0];
        built.push(option);
      }
      if (invalid) return fail(null, invalid);
      stemItems = extracted.stemItems;
      options = built;
      extractionUsed = true;
    } else {
      // No recoverable lettered choices: keep parsed radios so validation reports the placeholder defect.
      options = radioOptions.filter((o) => !(PLACEHOLDER_RE.test(o.text.trim()) && !o.image));
    }
  } else {
    options = radioOptions;
  }

  if (radioMultiImage && !extractionUsed) return fail(null, 'multi-image-option');

  const questionTexts = stemItems.filter((i) => i.type === 'text').map((i) => i.text.trim()).filter(Boolean);
  const questionImages = [...new Set(stemItems.filter((i) => i.type === 'image').map((i) => i.src).filter(Boolean))];
  if (!questionTexts.length) return fail(null, 'no-question-text');

  const out = {
    question: questionTexts,
    options: options.map((o) => {
      const clean = { key: o.key, text: String(o.text || '').trim() };
      if (o.image) clean.image = o.image;
      return clean;
    }),
    answer: keys.join(','),
    explanation: (raw.explanation || []).map((s) => String(s).trim()).filter(Boolean),
  };
  if (questionImages.length) out.images = questionImages;

  if (!isValidQuizQuestion(out, { allowRemoteImages })) {
    const defects = detectDefects(out);
    return fail(out, defects.length ? defects.join(',') : 'invalid-shape');
  }
  return { question: out, reason: extractionUsed ? 'lettered-extracted' : '' };
}
