// Shared quiz question validation and defect detection rules.
// Used by the crawler/build pipeline and by audit tooling so the catalog can
// never ship questions whose figures, code blocks or answer choices are missing.

export const PLACEHOLDER_RE = /^Option\s+[A-Z][.):]?$/i;
export const BARE_LINE_RE = /^\(?[A-F][).:]$/;
export const SINGLE_LETTER_OPT_RE = /^\(?[A-Z][).:]?$/;
export const PLACEHOLDER_META_RE =
  /^(?:see the explanation(?:\s+for\s+both\s+solutions(?:\s+in\s+detail)?)?|see explanation|refer to the explanation|n\/a)$/i;
export const LOCAL_IMAGE_RE = /^\/quiz-images\/[A-Za-z0-9._\-\/]+\.(?:webp|png|jpe?g|gif|svg)$/i;
export const REMOTE_IMAGE_RE = /^https?:\/\/\S+$/i;

export function isAllowedImage(src, { allowRemoteImages = false } = {}) {
  if (typeof src !== 'string' || !src.trim()) return false;
  if (LOCAL_IMAGE_RE.test(src)) return true;
  return allowRemoteImages && REMOTE_IMAGE_RE.test(src);
}

export function codeEvidence(question) {
  const lines = (question.question || []).map((s) => String(s).trim()).filter(Boolean);
  let strong = 0;
  let hits = 0;
  let yamlLines = 0;
  for (const line of lines) {
    let isCode = false;
    let isStrong = false;
    if (/(?:=>|->|::|==|!=|<=|>=|&&|\|\||[{};]|<\/?[a-z][\w-]*[^>]*>)/.test(line)) isCode = true;
    if (/^(?:\$|#|>|PS[^>]*>|SQL>|mysql>|sqlite>|mariadb>|postgres[=#]|redis[^>]*>)\s*\S/.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (
      /^(?:show|ping|traceroute|alias|grep|cat|ls|cd|mkdir|rm|cp|mv|chmod|chown|echo|export|set|ip|ifconfig|netstat|ps|kill|docker|kubectl|git|npm|python|node|curl|wget|ssh|scp|tar|apt|yum|systemctl|service|mount|umount|df|du|find|sed|awk|sort|uniq|head|tail|vi|nano|crontab|iptables|firewall-cmd|nmcli|virsh|zypper|rpm|dpkg)\s+\S/.test(
        line
      )
    ) {
      isCode = true;
      isStrong = true;
    }
    if (/\b(?:var|let|const)\s+[A-Za-z_$][\w$]*\s*[:=]/.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (/^```/.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (
      /^(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|MERGE\s+INTO|CREATE\s+(?:TABLE|INDEX|VIEW|DATABASE|SCHEMA)|ALTER\s+TABLE|DROP\s+TABLE|COPY\s+INTO|FROM|WHERE|GROUP\s+BY|ORDER\s+BY|HAVING|VALUES|JOIN)\b/i.test(
        line
      )
    ) {
      isCode = true;
      isStrong = true;
    }
    if (/\b(?:SELECT\b[^.]*\bFROM\b|INSERT\s+INTO\b|DELETE\s+FROM\b|UPDATE\s+\S+\s+SET\b|WHERE\b[^.]{0,80}=)/i.test(line)) {
      isCode = true;
      isStrong = true;
    }
    {
      const call = line.match(/^[A-Za-z_][\w.]*\(([^)]*)\)\s*;?\s*$/);
      if (call && /[@'",]/.test(call[1])) {
        isCode = true;
        isStrong = true;
      }
    }
    if (/^\s*\[\s*(?:'[^']*'|"[^"]*"|\d+)(?:\s*,\s*(?:'[^']*'|"[^"]*"|\d+))+\s*\]\s*,?\s*$/.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (/^(?:GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\s+\S+\s+HTTP\/\d/i.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (/^[A-Za-z][\w-]*:\s+\S/.test(line) && /(?:HTTP|application\/|text\/|keep-alive|gzip|deflate|Mozilla\/|JSESSIONID|session)/i.test(line)) {
      isCode = true;
    }
    if (
      /\?\s+\S/.test(line) &&
      /\b(?:code|command|script|query|output|program|snippet|statement|function|expression|configuration|template|alias)\b/i.test(line) &&
      line.split('?').slice(1).join('?').trim().length >= 3
    ) {
      isCode = true;
    }
    if (/^[A-Za-z_][\w.-]*\s*:\s+\S/.test(line) || /^\s*-\s+\S/.test(line)) yamlLines += 1;
    if (
      /^[A-Za-z][\w.-]*(?:\([^)]*\))?[#>]\s*\S/.test(line) &&
      /[#>]\s*(?:show|ping|logging|interface|ip|no |enable|conf|exit|end|display|set |delete|edit|commit|run|debug|trace|clear|request|system|get|describe|kubectl|docker|git|sudo|apt|yum|dnf|cd|ls|cat|echo|grep|awk|sed|chmod|mkdir|rm|cp|mv|tar|curl|wget|ssh|scp|python|node|npm|pip|terraform|ansible|vault|aws|gcloud|az)\b/i.test(
        line
      )
    ) {
      isCode = true;
      isStrong = true;
    }
    if (/^\S+@\S+(?:[:~][^\s]*)?[$#]\s+\S/.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (/^\s*(?:#include|#define|#pragma|#ifdef|#ifndef|#endif|#else)\b/.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (
      /^\s*(?:def|class|import|from\s+\S+\s+import|return|yield|lambda|async\s+def|public|private|protected|static|final|abstract|void|int|float|double|char|long|short|bool|boolean|string|String|const|let|var|function|export|module|package|namespace|using\s+(?:System|namespace|std)|template\s*<|typedef|struct|enum|union|@Override|@interface|@implementation|interface|extends|implements|SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|GRANT|REVOKE|MERGE|WITH|proc\s+\w+|data\s+\w+|libname|dim\s+\w+|sub\s+\w+|echo\s+|printf?\s*\(|console\.|print\s*\(|puts\s|fn\s+\w+|func\s+\w+|alias\s+\w+|export\s+[A-Z_]+\s*=|resource\s+"|provider\s+"|variable\s+"|output\s+"|locals\s*\{|module\s+")\b/i.test(
        line
      )
    ) {
      isCode = true;
      isStrong = true;
    }
    if (/^[a-z][\w.-]*\s+(?:.*\s)?--?[A-Za-z]/.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (
      /^[A-Za-z_][\w.-]*\s*(?:=|\+=|-=|\*=|\/=)\s*\S/.test(line) &&
      !/^[A-Z][a-z]+\s/.test(line) &&
      !/^(?:Answer|Correct|Note|Question|Option|Select|Choose)\b/i.test(line)
    ) {
      isCode = true;
    }
    if (/^\.[A-Za-z_][\w.]*\([^)]*\)/.test(line)) {
      isCode = true;
      isStrong = true;
    }
    if (isCode) {
      hits += 1;
      if (isStrong) strong += 1;
    }
  }
  if (yamlLines >= 2) strong += 1;
  return strong >= 1 || hits >= 2 || (hits >= 1 && lines.length <= 8 && hits / lines.length >= 0.25);
}

const VISUAL_NOUN =
  '(?:exhibits?|figures?|diagrams?|images?|illustrations?|screenshots?|tables?|charts?|graphs?|topology|pictures?|photos?|flowcharts?)';
const VISUAL_MEDIA =
  '(?:exhibits?|figures?|diagrams?|images?|illustrations?|screenshots?|charts?|graphs?|topology|pictures?|photos?|flowcharts?)';

export const VISUAL_RULES = {
  defMedia: (q) =>
    q.question.some((l) =>
      /\b(?:following|below|above)\s+(?:[a-z]+\s+)?(?:table|chart|graph|diagram|flowchart)\b|\bthe\s+following\s+(?:table|chart|graph)\b|\bthis\s+(?:chart|graph|diagram|figure|screenshot)\b/i.test(
        l
      )
    ),
  exhibitLine: (q) =>
    q.question.some((l) => /^[\s\-–—]*exhibits?(?:\s+\d+)?\s*[:.\-–—]*$/i.test(String(l).trim())),
  exhibitButton: (q) =>
    q.question.some(
      (l) =>
        /\bexhibit\s+button\b/i.test(l) ||
        /\b(?:click|push|press|select|view)\s+(?:on\s+)?(?:the\s+)?exhibit\b/i.test(l)
    ),
  referVisual: (q) =>
    q.question.some((l) =>
      new RegExp(
        `\\b(?:refer(?:ring)?|according|relating|relate|per)\\s+to\\s+(?:the\\s+|this\\s+|following\\s+)?${VISUAL_NOUN}\\b`,
        'i'
      ).test(l)
    ),
  shownInVisual: (q) =>
    q.question.some((l) =>
      new RegExp(
        `\\b(?:shown|illustrated|depicted|displayed|pictured|seen)\\s+(?:in|on|below|above)\\s+(?:the\\s+|this\\s+|that\\s+)?(?:${VISUAL_MEDIA.slice(3, -1)}|output|console)\\b(?!\\s+(?:format|view|mode|settings?)\\b)`,
        'i'
      ).test(l)
    ),
  defVisual: (q) =>
    q.question.some(
      (l) =>
        /\b(?:the|this|following)\s+(?:exhibits?|diagrams?|screenshots?|illustration|flowchart)\b/i.test(l) ||
        /\b(?:the|this|following)\s+(?:figure|topology)\s+(?:below|above|shown|provided|depicted|illustrated)\b/i.test(l)
    ),
  imageCue: (q) =>
    q.question.some((l) =>
      /\b(?:(?:the|this)\s+(?:image|picture|photo|graph|chart|screenshot|table)\s+(?:below|above|shown|provided|here)|(?:image|picture|photo|graph|chart|exhibit|figure|diagram|screenshot|table)\s+(?:below|above|shown here|provided below|provided above)|(?:in|from|of|on|within)\s+(?:the|this)\s+(?:image|picture|photo|exhibit|figure|diagram|screenshot|illustration)\b|(?:below|above)\s+(?:image|picture|photo|exhibit|figure|diagram|screenshot|chart|graph)\b)/i.test(
        l
      )
    ),
  asShown: (q) => q.question.some((l) => /\bas\s+(?:shown|illustrated|depicted|pictured)\b/i.test(l)),
  lookAtVisual: (q) =>
    q.question.some((l) =>
      new RegExp(
        `\\b(?:see|check|review|study|examine|look at|based on|using the info(?:rmation)? (?:in|from))\\s+(?:the|this|following|below|above)?\\s*${VISUAL_MEDIA}\\b`,
        'i'
      ).test(l)
    ),
  arrowCue: (q) =>
    q.question.some(
      (l) =>
        /\b(?:arrow|arrows)\b/i.test(l) ||
        new RegExp(
          `\\b(?:circled|highlighted|marked|indicated|annotated|labeled|labelled)\\b[^.]{0,50}\\b(?:exhibits?|figures?|diagrams?|screenshots?|illustrations?|pictures?|photos?|topology|(?:image|exhibit|figure|diagram)\\s+(?:below|above|shown)|(?:the|this)\\s+(?:image|exhibit|figure|diagram|screenshot))\\b`,
          'i'
        ).test(l)
    ),
};

export function codeRules(question) {
  const lines = (question.question || []).map(String);
  const text = lines.join('\n');
  const flat = text.replace(/\s+/g, ' ');
  const strongNoun =
    '(?:code(?:\\s+(?:block|snippet|segment|sample|example|below|above))?|snippets?|scripts?|pseudocode|pseudo-code|programs?|queries|query|SQL\\s+(?:query|statement|commands?)s?|output|HTML|XML|JSON|YAML|Dockerfile)';
  const softNoun =
    '(?:functions?|methods?|classes?|configurations?|configs?|templates?|manifests?|pseudocodes?|commands?)';
  const hits = [];
  if (new RegExp(`\\b(?:the\\s+)?(?:following|below|above|given)\\s+(?:the\\s+)?${strongNoun}\\b`, 'i').test(text)) {
    hits.push('codeIntro');
  }
  if (
    /\b(?:run|running|execute|executing|output of|result of|results of|outcome of|happens when (?:you |one )?runs?)\s+(?:this|the)\s+(?:code|script|query|program)\b|\bwhat\s+(?:does|will|would)\s+this\s+(?:code|script|query|program)\b|\bthis\s+(?:code|script|query)\s+(?:will|does|produces|returns|prints|displays|outputs)\b|\bthis\s+output\b/i.test(
      text
    )
  ) {
    hits.push('thisCode');
  }
  if (
    new RegExp(
      `\\b(?:examine|consider|review|study|analyze|refer(?:ring)?\\s+to|look\\s+at)\\s+(?:(?:the|this|these|following)\\s+)+${strongNoun}\\b`,
      'i'
    ).test(text)
  ) {
    hits.push('codeShow');
  }
  if (
    new RegExp(
      `\\b(?:code(?:\\s+(?:block|snippet|segment|sample))?|snippets?|scripts?|programs?|queries|query|output)\\s+(?:shown\\s+|listed\\s+|given\\s+)?(?:below|above|here|as\\s+follows|that\\s+follows|provided)\\b`,
      'i'
    ).test(text)
  ) {
    hits.push('codePost');
  }
  const flatNoOf = flat.replace(/\bof\s+the\s+following\b/gi, 'of such');
  if (new RegExp(`\\b(?:the\\s+)?(?:following|below|above|given)\\s+(?:the\\s+)?${softNoun}\\b`, 'i').test(flatNoOf)) {
    hits.push('codeIntroSoft');
  }
  if (
    new RegExp(
      `\\b(?:examine|consider|review|study|analyze|refer(?:ring)?\\s+to|look\\s+at)\\s+(?:(?:the|this|these|following)\\s+)+${softNoun}\\b`,
      'i'
    ).test(text)
  ) {
    hits.push('codeShowSoft');
  }
  if (
    new RegExp(
      `\\b(?:functions?|methods?|classes?|configurations?|configs?|templates?|manifests?|commands?)\\s+(?:shown\\s+|listed\\s+|given\\s+)?(?:below|above|here|as\\s+follows|that\\s+follows|provided)\\b`,
      'i'
    ).test(text)
  ) {
    hits.push('codePostSoft');
  }
  if (
    /\b(?:following|given)\s+output\b|\bthis\s+output\b|\bthe\s+output\s+(?:below|above|shown|provided|here)\b/i.test(
      text
    )
  ) {
    hits.push('outputRef');
  }
  if (/\boutput\s+(?:shown\s+)?(?:below|above|here)\b/i.test(text)) hits.push('outputRef2');
  if (
    /\bwhat\s+(?:is|will\s+be|would\s+be|should\s+be|does|will)\s+(?:the\s+)?output\s+(?:of|for|from)\s+(?:the\s+|this\s+|these\s+|following\s+|given\s+)?(?:code|command|script|query|program|snippet|expression|function|method|statement|console|logger|tool|process|following|above|below)\b/i.test(
      text
    )
  ) {
    hits.push('outputQuestion');
  }
  return hits;
}

function hasImages(q) {
  return (
    (Array.isArray(q.images) && q.images.length > 0) ||
    (q.options || []).some((o) => typeof o?.image === 'string' && o.image.trim())
  );
}

export function detectDefects(question) {
  const d = [];
  const opts = question.options || [];
  const lines = (question.question || []).map(String);
  if (opts.some((o) => PLACEHOLDER_RE.test(String(o?.text || '').trim()))) d.push('placeholderOpt');
  if (lines.some((l) => BARE_LINE_RE.test(l.trim()))) d.push('bareLetterLine');
  if (opts.length >= 2 && opts.every((o) => SINGLE_LETTER_OPT_RE.test(String(o?.text || '').trim())))
    d.push('allSingleLetterOpts');
  if (opts.some((o) => PLACEHOLDER_META_RE.test(String(o?.text || '').trim()))) d.push('placeholderMetaOpt');
  const stemText = lines.join(' ');
  if (opts.length >= 2 && /\?\s*$/.test(String(opts[0]?.text || '').trim()) && !/\?/.test(stemText)) {
    d.push('optionLooksLikeQuestion');
  }
  if (!hasImages(question)) {
    const inline =
      hasInlineExhibit(lines) ||
      hasInlineData(lines) ||
      codeEvidence({ question: lines });
    if (!inline) {
      for (const [name, fn] of Object.entries(VISUAL_RULES)) {
        if (fn({ ...question, question: lines })) d.push(name);
      }
      for (const hit of codeRules({ question: lines })) d.push(hit);
    }
  }
  return [...new Set(d)];
}

// Code fences and markdown-style tables pasted directly into the stem mean the
// data the question refers to is already present and no figure is missing.
function hasInlineData(lines) {
  const trimmed = lines.map((l) => String(l).trim());
  if (trimmed.some((l) => /^```/.test(l))) return true;
  const tableRows = trimmed.filter((l) => /^\|.*\|\s*$/.test(l) && (l.match(/\|/g) || []).length >= 3);
  return tableRows.length >= 2;
}

// Some questions paste the exhibit itself as a text table under a "Refer to the
// exhibit" heading; those are self-contained and must not be flagged as missing figures.
function hasInlineExhibit(lines) {
  const trimmed = lines.map((l) => String(l).trim()).filter(Boolean);
  if (trimmed.length < 4) return false;
  const cue = trimmed.findIndex((l) =>
    /^(?:refer to (?:the )?exhibit\.?|exhibits?(?:\s+\d+)?[:.]?|click the exhibit button\.?)$/i.test(l)
  );
  if (cue === -1) return false;
  const payload = trimmed.slice(cue + 1, -1);
  if (payload.length < 2) return false;
  const joined = payload.join(' ');
  return joined.length >= 80 && /[\\|]/.test(joined);
}

export function answerKeys(answer) {
  const raw = String(answer || '')
    .toUpperCase()
    .replace(/^\s*(?:THE\s+)?(?:CORRECT\s+)?ANSWER\s*[:\-]?\s*/, '')
    .trim();
  if (/^[A-Z](?:\s*[,&/]\s*[A-Z])*$/.test(raw)) {
    return [...new Set(raw.match(/[A-Z]/g))].sort();
  }
  const tokens = raw.match(/\b[A-Z]\b/g) || [];
  return [...new Set(tokens)].sort();
}

export function isValidQuizQuestion(question, { allowRemoteImages = false } = {}) {
  if (!question || !Array.isArray(question.question)) return false;
  if (!question.question.some((part) => typeof part === 'string' && part.trim())) return false;

  if (question.images !== undefined) {
    if (!Array.isArray(question.images)) return false;
    for (const src of question.images) {
      if (!isAllowedImage(src, { allowRemoteImages })) return false;
    }
  }

  if (!Array.isArray(question.options) || question.options.length < 2) return false;
  const keys = new Set();
  const signatures = new Set();
  for (const option of question.options) {
    if (!option || typeof option.key !== 'string' || typeof option.text !== 'string') return false;
    const key = option.key.trim();
    const text = option.text.trim();
    const image = typeof option.image === 'string' ? option.image.trim() : '';
    if (option.image !== undefined && !isAllowedImage(option.image, { allowRemoteImages })) return false;
    if (!/^[A-Z]$/.test(key) || keys.has(key)) return false;
    if (!text && !image) return false;
    const signature = `${text.toLowerCase()}\u0000${image}`;
    if (signatures.has(signature)) return false;
    keys.add(key);
    signatures.add(signature);
  }

  const letters = String(question.answer || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  if (!letters.length || ![...letters].every((letter) => keys.has(letter))) return false;

  return detectDefects(question).length === 0;
}
