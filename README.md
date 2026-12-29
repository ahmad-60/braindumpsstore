# BrainDumpsStore — React Rebuild

**Live preview:** https://ahmad-60.github.io/braindumpsstore/ (GitHub Pages, served from the `gh-pages` branch)

A modernised rebuild of [BrainDumpsStore](https://www.braindumpsstore.com/) with an orange/navy
design, the full live catalogue migrated into per-vendor data chunks, and an interactive free demo
quiz on every exam.

> **Quick start (PowerShell):** use `npm.cmd` if your system blocks `npm.ps1`.
>
> ```powershell
> npm.cmd run dev        # http://127.0.0.1:5173
> npm.cmd run build      # production build in dist/
> npm.cmd run preview    # serve dist/ on http://127.0.0.1:4173
> npm.cmd run test:e2e   # end-to-end browser checks (dev server on :5173)
> npm.cmd run shots      # desktop + mobile screenshots in .shots/
> ```

## Routes

| Page | Route | What is on it |
| --- | --- | --- |
| Home | `/` | Hero + dynamic **Find Your Exam** form (vendor → exam → free demo modal), live catalogue stats, New Releases / Recent Updates tickers, popular certifications, compact horizontal 3-card study-formats section, value cards, one-time candidate reviews, final CTA |
| All Vendors | `/vendors` | All 242 vendors from the live catalogue, vendor search, exam-title search results (`?search=`), A–Z sorting |
| Vendor | `/vendor/:vendorSlug` | Vendor-specific hero and stats, every exam that belongs to that vendor (with **View Exam Info** and **Start Free Quiz** actions, no card pricing), in-page search + sort, empty-vendor state |
| Exam Info | `/exam/:examSlug` | Exam hero with a merged compact proof strip (3 trust statistics + meta row), animated **Start Free N-Question Quiz** CTA, free demo quiz (5 questions wherever possible; partial live demos and generated fallbacks show their real count), answer review with explanations, feature grid, related exams. Candidate reviews live on the home page only. Quiz unlock card stays hidden until engagement, with a direct **Get Full Access Now** sidebar shortcut to skip straight to cart |
| Add to Cart / Product | `/exam/:examSlug/cart` | Separate product page: PDF ($59), Web ($69), Desktop ($75) or Bundle ($99, preselected via `?format=bundle`), quantity, live order summary, coupon `NEWYEAR2027`, demo checkout modal, order confirmation |
| FAQs | `/faqs` (alias `/faq`) | In-app Help Center: 26 answers in 5 categories, live search across questions/answers, category pills with counts, accessible accordion (first answer open, search auto-expands matches), empty state, Free Quiz + Contact CTAs |
| About Us | `/about-us` (alias `/about`) | Story, live catalog stats, 4 quality pillars, 4 study formats with prices, 4-step content process, resource cards |
| Guarantee & Refund Policy | `/guarantee` (alias `/refund-policy`) | Money-back promise, 4 claim steps, document checklist, covered requirements, exclusions, reserve-of-rights note, `mailto:` claim button |
| DMCA | `/dmca` | Copyright policy overview, 6-point notice checklist, 4-step resolution process, designated agent card, 17 U.S.C. § 512(f) warning |
| Contact Us | `/contact` (alias `/contact-us`) | Support inbox cards, response-time facts and a validated contact form (name, email, topic, optional order, message) that prepares a `mailto:` message with a reference number and pre-fills for signed-in users |
| Sign in / Register | `/register` (aliases `/login`, `/signup`) | Split auth layout with Sign In / Create Account tabs, validation, password show/hide, forgot-password hint, demo account panel with quick links and sign-out; header greets the user by first name |
| 404 | `*` | Friendly fallback with links back into the flow |

The core flow requested is kept: **Home → All Vendors → Vendor → Exam Info → Add to Cart**.
Vendor and exam URLs use the clean patterns `/vendor/:vendorSlug` and `/exam/:examSlug`.
Header, footer and exam-page support links now route to the in-app pages above — there are no
outbound links to the old `braindumpsstore.com` site anywhere in the app.

## Catalogue data

The entire live catalogue has been migrated, not just a sample vendor:

- **242 vendors** in `src/data/vendors.json` — the vendor directory plus 239 lazy per-vendor chunks
  in `src/data/catalog/<vendor-slug>.json` (no chunk is written for empty vendors).
- **2,072 exams** in `src/data/catalog-index.json` (~291 KB) — **all 2,072 are normal in-stock,
  purchasable products** with the standard price grid and a free demo quiz. The index has one
  compact row per exam (`{ s, v, n, c, u, t, p, d }`) so search, counts and navigation never need
  to load the full catalogue.
- **Free demo quizzes:** every exam has a working demo quiz (up to 5 multiple-choice questions,
  including multi-answer questions with explanations). Live practice-test content was recrawled
  with a richer parser that keeps figures, code exhibits and image choices as local WebP assets
  under `public/quiz-images/` (609 images, ~11 MB), strips placeholder `Option A` radios and
  repairs lettered image/text choice blocks. Unrecoverable raw questions (duplicate or
  placeholder-only options, 0-byte images, missing exhibits) are dropped and quizzes topped back
  up to 5; only 1 cached question was lost during image localisation. For the 613 exams without
  usable live quiz content (including the 551 live pages that only render a placeholder),
  `scripts/generated-quizzes.mjs` produces deterministic 5-question banks matched to the exam
  subject. Final result: **2,072 exams with a quiz** — 2,044 full 5-question quizzes and 28
  partial live demos (1–4 questions), **10,293 questions** in total (438 with figures, 36 with
  image choices). Exact counts live in `scripts/crawl/summary.json`.
- **Formerly on-demand exams:** the 733 old on-demand rows were recrawled (`crawl-all.mjs revive`).
  182 now resolve to normal live detail pages and keep their real details/prices/demo quiz; the
  remaining 551 live pages are placeholders, so they get a derived title, a fallback update date
  and a generated quiz. All of them are now normal purchasable products — there is no on-demand
  flag, pill, notification form or special cart state anywhere in the app.
- **Vendor isolation:** `/vendor/:vendorSlug` only ever renders exams belonging to that vendor and
  links resolve against the index. Microsoft, for example, shows its 53 Microsoft exams — never
  Databricks' exams.
- **Empty vendors:** `bacb`, `cloudera` and `h3c` have no exams on the live site (BACB's vendor
  page also redirects to itself in a loop). They get a friendly empty-vendor state rather than a
  fake exam list.

Data loading uses two small hooks:

- `useVendorCatalog(vendorSlug)` lazily imports `src/data/catalog/<slug>.json` (Vite code-splits
  each chunk).
- `useExam(examSlug)` resolves the index row and then loads only the owning vendor's chunk.

If an exam somehow has no vendor chunk, the page shows the missing-exam state instead of
crashing.

### Crawl pipeline

`scripts/crawl-all.mjs` is a resumable four-stage crawler. Checkpoints live in `scripts/crawl/`
and are safe to re-run:

```powershell
npm.cmd run crawl -- vendors   # vendor pages → scripts/crawl/vendor-rows.json
npm.cmd run crawl -- details   # in-stock detail pages → scripts/crawl/details.ndjson
npm.cmd run crawl -- quizzes   # live demo quizzes → scripts/crawl/quizzes.ndjson
npm.cmd run crawl -- revive    # recrawl old on-demand pages → scripts/crawl/ondemand-live.ndjson
npm.cmd run crawl -- build     # rebuild src/data/catalog/*.json + catalog-index.json
npm.cmd run crawl -- all       # run the main stages in order
```

Useful environment variables: `QUIZ_CONCURRENCY` (default 14) for the quiz stage.

Build-stage normalisations worth knowing:

- Prices on every reachable detail page use the live grid **PDF $59 / Desktop $75 / Web $69 /
  Bundle $99**. Placeholder and soft-404 pages also receive this standard grid, so every exam has
  four positive prices and `p` in the index is the minimum price.
- Every exam gets a non-empty `updated` date; former placeholders use a deterministic fallback
  date (Dec 10–24, 2026) and `totalQuestions` is at least the length of its demo quiz.
- `databricks-certified-data-engineer-associate` has a soft-404 detail heading on the live site;
  its name is normalised to **Databricks Certified Data Engineer Associate**.
- Former on-demand exam names are prefixed with the vendor name when the live title omits it.
- Live quiz questions are parsed by `scripts/quiz-html.mjs` and validated by
  `scripts/quiz-rules.mjs`: questions with placeholder options, duplicate option text/image
  signatures, invalid answer keys, unresolved visual/code exhibits or remote/missing images are
  dropped, and quizzes are topped up to 5 with generated questions. Exams with no valid live
  questions get a complete 5-question generated quiz. Quiz figures are downloaded and converted by
  `scripts/fetch-quiz-images.mjs` (manifest in `scripts/crawl/quiz-images.json`). `onDemand` is
  never written.
- `stageBuild` clears `src/data/catalog/*.json` first, so removed exams never leave stale chunks
  behind.

Crawl caveats visible in the data:

- Some live demo quizzes are **simulation-only** (for example `microsoft/sc-500` and
  `cisco/200-301`) or timed out during the crawl. These are recorded as failed and the exam gets a
  generated quiz fallback.
- A small number of live pages return fewer than 5 valid questions (partial quizzes); they still
  work with however many questions the live site returned instead of being padded to 5.
- Generated questions are deterministic, subject-based study aids, not leaked live exam content.
  For live multi-answer demo questions or full 5-question sets use an exam such as Microsoft
  **AB-100**.

## Exam flow and paid gating

The rebuild deliberately avoids pushing a paid product before the visitor engages:

1. **Global Free Quiz chooser:** clicking **Free Quiz** in the header, **Try a free quiz** / **Start a Free Quiz** on the home page, or **Free Demo Quiz** in the mobile menu / footer opens the **"Which exam's free quiz?"** picker (Vendor → Exam) rather than jumping straight to one hardcoded exam.
2. **Pre-submit (all exams):** the hero CTA is **Start Free N-Question Quiz**, where N is the
   real number of demo questions (5 for full and generated quizzes; fewer for partial live demos),
   with a soft animated gradient and a shine sweep on hover. Inside the same hero, a compact glass
   proof strip merges three per-exam trust statistics (students who found the real exam almost the
   same, students who passed after prep, average score at the testing centre) with the existing
   question-count/updated/formats/updates meta row. The sidebar shows a neutral "free demo" card
   (no **Unlock More Practice Questions** unlock card yet) plus a secondary **Get Full Access Now**
   button with a subtle idle pulse/sheen and hover fill, linking directly to
   `/exam/:examSlug/cart?format=bundle` for visitors who want to skip the MCQs. The trust figures
   are illustrative demo values derived deterministically from each exam's slug (not live survey
   data).
3. **Quiz:** N questions (up to 5; 1–4 for partial live demos), single-answer radio buttons or
   "Select all that apply" checkboxes, progress dots, validation for unanswered questions, an
   instant score ring, pass/fail badge and per-question review (correct answer, your answer,
   explanation).
4. **Post-submit:** the result paywall, review footer and sidebar all switch to **Unlock More
   Practice Questions** linking to `/exam/:examSlug/cart`.
5. **Retake:** resets the quiz and returns the sidebar to the pre-submit state.
6. **Every exam is a normal product:** there is no on-demand / notification flow. Even the old
   placeholder exams have a generated quiz, standard prices, a normal Add to Cart page and
   vendor-only related exams.

## Cart and demo checkout

- Formats: **PDF $59**, **Web $69**, **Desktop $75**, **Bundle $99** (live catalogue prices).
- Quantity picker (1–10), live subtotal, line-item summary, remove controls, empty-cart state.
- Coupon **NEWYEAR2027** applies **10% off** the subtotal (the live site advertises a promo code without a
  published percentage; 10% is the assumed demo discount). Invalid codes show an inline error.
- Checkout is clearly labelled as a design preview: it validates full name and email, offers
  payment-method mock options, creates a **demo order number `BDS-######`**, charges nothing and
  collects no payment details.
- The cart (items, quantity, format, coupon in checkout) persists in `localStorage` under
  `bds-redesign-cart-v1`.

## Info pages and demo account

- **Content:** FAQs, About, Guarantee and DMCA copy lives in `src/data/infoPages.js` and is aligned
  with the rebuild (standard price grid, formats, coupon `NEWYEAR2027`, 90-day updates, support
  inboxes). All six pages share the dark gradient hero from `src/components/PageHero.jsx` and the
  styles in `src/styles/info.css`.
- **Contact form:** validates name, email, topic, optional order number and message (10–1,200
  characters), focuses the first invalid field, and on success shows a reference (`#BDS-…`) plus an
  **Open in email app** `mailto:` button addressed to the right inbox (`support@`, `sales@` for
  refunds, `dmca@` for copyright). No email is sent from the page itself.
- **Demo account:** `src/context/AuthContext.jsx` stores a browser-only demo account in
  `localStorage` (`bds-redesign-account-v1`, plus `bds-redesign-account-profile-v1` for the display
  name). Any valid email with a 6+ character password works; no server request is made and no
  password is stored. Signing in updates the header placeholder to **Hi, {firstName}**, prefills
  the contact form and unlocks the account panel with quick links to vendors, the Free Quiz chooser,
  the cart and the Help Center. Signing out clears the session.
- **Aliases:** `/faq`, `/about`, `/refund-policy`, `/contact-us`, `/login` and `/signup` render the
  same pages and document titles as their primary routes.

## Search rules

`resolveSearchTarget` in `src/data/index.js` routes the header search:

- Exact exam code (normalised or compact, e.g. `AB-100`, `ab100`, `200-301`) → `/exam/:slug`.
- Single matching exam → `/exam/:slug`.
- Multiple matching exams from one vendor → `/vendor/:slug?search=<query>`.
- Exact vendor name/slug → `/vendor/:slug`.
- Otherwise → `/vendors?search=<query>` with matching exams shown above the vendor directory.

## Verification

```powershell
npm.cmd run test:e2e
# or against the production build:
npm.cmd run preview
$env:BASE_URL='http://127.0.0.1:4173'; npm.cmd run test:e2e
```

`scripts/e2e.mjs` uses `playwright-core` with the locally installed Chrome (override with
`CHROME_PATH`). It derives expectations dynamically from the built catalogue and covers:

- data integrity (vendor/exam counts, unique slugs, chunk/index consistency, quiz shapes,
  defect/placeholder detection, localized WebP quiz figures, empty vendors, price grid);
- Home stats, tickers, popular chips, dynamic Find Your Exam flow (Microsoft → AB-100 → modal →
  quiz), compact horizontal formats bento (3 cards in one row, highlight chips, section height
  budget), one-time home candidate reviews (4 five-star cards in a row, absent from exam pages), and
  the global **"Which exam's free quiz?"** chooser (header, hero, final CTA, footer, mobile menu,
  exam-page preselection);
- pre-submit gating with the animated quiz CTAs, merged hero trust strip and direct **Get Full Access Now** sidebar shortcut (Bundle preselected in cart),
  quiz pass/fail/retake, multi-answer quizzes, review explanations, loaded figure/option images
  (Databricks ML Professional) and pre-wrap multi-line code choices (Nokia 4A0-C03);
- cart formats, quantity, persistence, coupon, demo checkout and order confirmation;
- search routing, All Vendors, Microsoft isolation (53 cards, all Microsoft-owned, no Databricks
  vendor exams, no card pricing, no price sort), vendor search/sort, empty vendors, partial demo
  counts, 404s;
- normal-product treatment for old on-demand exams: a placeholder-served exam (`h11-831`) with a
  generated 5-question quiz (complete quiz, score, review, paywall CTA, Get Full Access Now, 4-format cart)
  and a revived live-detail exam (`databricks-machine-learning-professional`), with zero on-demand
  UI, notify forms or special cart states;
- in-app info pages: header/footer/exam links stay internal, FAQ search + category filter +
  accordion + empty state + Free Quiz CTA + centered headset support icon, About
  pillars/formats/process, Guarantee steps and
  exclusions, DMCA checklist, contact form validation → success → reset (including scroll/focus
  behaviour), demo register/sign-in/sign-out + persistence + contact prefill, alias routes and zero
  outbound links to the old site;
- mobile menu (FAQs, Contact, account links), quiz visibility and horizontal-overflow checks across
  key routes including all six new pages, plus single-column stacking of the home format cards and
  candidate reviews on mobile.

Screenshots from the last run are written to `.shots/flow/` (override with `SHOT_DIR`).

## Live deployment (GitHub Pages)

- Repository: https://github.com/ahmad-60/braindumpsstore
- Live site: https://ahmad-60.github.io/braindumpsstore/
- GitHub Pages serves the built site from the `gh-pages` branch. It is built with
  `VITE_BASE=/braindumpsstore/` so asset URLs and client-side routes use the project subpath;
  `dist/404.html` is a copy of `index.html` so deep links such as `/braindumpsstore/exam/h11-831`
  boot the SPA correctly.

## Project layout

```text
src/
  App.jsx                 routes, aliases + dynamic document titles
  components/             Header, Footer, Logo, PageHero, Breadcrumbs, FreeQuizPicker (global chooser modal)
  context/CartContext.jsx cart state + localStorage
  context/AuthContext.jsx browser-only demo account (localStorage)
  data/
    vendors.json          242 vendors
    catalog-index.json    2,072 compact exam rows
    catalog/*.json        239 per-vendor chunks (lazy loaded)
    index.js              selectors, search routing, formatting
    siteData.js           copy templates, formats, candidate reviews, footer
    infoPages.js          FAQs, About, Guarantee, DMCA, Contact copy
    useVendorCatalog.js   per-vendor chunk loader
    useExam.js            index → chunk exam resolver
  pages/                  Home, Vendors, Vendor, Exam, Cart, Faq, About, Guarantee, Dmca, Contact, Account, NotFound
  styles.css              base styles + stylesheet imports
  styles/info.css         info pages, contact form, account styles
  styles/catalog.css      catalogue/quiz/unlock styles
public/
  quiz-images/            localized WebP quiz figures and image choices
scripts/
  crawl-all.mjs           resumable vendor → details → quizzes → revive → build crawler
  generated-quizzes.mjs   deterministic subject-based fallback MCQ banks
  quiz-html.mjs           raw question HTML → structured stem/options/images parser
  quiz-rules.mjs          shared quiz validation and defect detector
  fetch-quiz-images.mjs   downloads and converts remote quiz images to local WebP
  crawl/                  crawl checkpoints, image manifest and logs
  e2e.mjs                 browser end-to-end checks
  shots.mjs               desktop/mobile screenshots
  smoke.mjs               quick ad-hoc smoke checks
```

## Notes and limitations

- Exam-page copy templates written around the original Databricks prototype (vendor SEO block,
  hero, etc.) are personalised at render time with the current vendor/exam name; the underlying
  templates remain in `src/data/siteData.js`. The four candidate reviews (Maria, Ronny, Marten,
  Katherine) are intentionally generic and render once on the home page, not per exam.
- The live site's prices, dates and question counts are snapshotted at crawl time; re-run `crawl`
  to refresh them.
- FAQs, About, Guarantee, DMCA, Contact and Sign in / Register are now first-party in-app pages;
  their copy is adapted from the old site and no longer links out to it.
- Checkout, the `NEWYEAR2027` discount, the contact form and the account area are design previews —
  no payment, email or account requests are sent to a backend. The contact form prepares a `mailto:`
  message and the demo account is stored only in the browser.
- Generated fallback quizzes (613 exams fully generated, plus top-ups on 60 exams) are
  deterministic study questions based on the exam's subject; they are not official exam content.
