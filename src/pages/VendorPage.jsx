import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  FileText,
  HelpCircle,
  PlayCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import Icon from '../components/Icon.jsx';
import { VENDOR_SEO, VENDOR_TRUST_BADGES } from '../data/siteData.js';
import {
  getExamShortName,
  getVendorBySlug,
  getVendorIndexExams,
  getVendorIndexStats,
  parseUpdated,
  sortExamList,
  vendorExists,
} from '../data/index.js';
import { useVendorCatalog } from '../data/useVendorCatalog.js';

function initials(name = '') {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function TrustStrip() {
  return (
    <div className="trust-strip" aria-label="Why prepare with BrainDumpsStore">
      {VENDOR_TRUST_BADGES.map((badge) => (
        <div className="trust-item" key={badge.title}>
          <span className="trust-icon">
            <Icon name={badge.icon} size={20} />
          </span>
          <div>
            <strong>{badge.title}</strong>
            <span>{badge.sub}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function SeoBlock({ name = 'Certification' }) {
  return (
    <section className="section vendor-seo">
      <div className="vendor-seo-grid">
        <div className="vendor-seo-intro">
          <span className="eyebrow">Exam prep guide</span>
          <h2>{VENDOR_SEO.title.replaceAll('Databricks', name)}</h2>
          <p className="lead">{VENDOR_SEO.intro.replaceAll('Databricks', name)}</p>
          <Link to="/vendors" className="text-link">
            Browse every certification vendor <ArrowRight size={15} />
          </Link>
        </div>
        <div className="vendor-seo-sections">
          {VENDOR_SEO.sections.map((section, index) => (
            <article className="seo-card" key={section.title}>
              <span className="seo-number">0{index + 1}</span>
              <div>
                <h3>{section.title.replaceAll('Databricks', name)}</h3>
                <p>{section.text.replaceAll('Databricks', name)}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ExamSkeleton() {
  return (
    <div className="exam-list" aria-hidden="true">
      {[0, 1, 2, 3].map((item) => (
        <div className="vendor-exam-card skeleton-card" key={item}>
          <div className="vendor-exam-main">
            <span className="skeleton-line w-25" />
            <span className="skeleton-line w-70 tall" />
            <span className="skeleton-line w-55" />
          </div>
          <div className="vendor-exam-side">
            <span className="skeleton-line w-60px tall" />
            <span className="skeleton-line w-140px" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ExamCard({ exam, vendorName }) {
  const shortName = getExamShortName(exam);
  const hasQuiz = Array.isArray(exam.quiz) && exam.quiz.length > 0;

  return (
    <article className="vendor-exam-card">
      <div className="vendor-exam-main">
        <div className="vendor-exam-badges">
          <span className="pill pill-navy">{vendorName}</span>
          {exam.examCode ? <span className="pill pill-muted">{exam.examCode}</span> : null}
        </div>
        <h3>{exam.fullName}</h3>
        <div className="vendor-exam-meta">
          <span>
            <HelpCircle size={15} />
            {exam.totalQuestions
              ? `${exam.totalQuestions} Questions`
              : 'Latest question bank'}
          </span>
          <span>
            <CalendarDays size={15} /> Updated {exam.updated || 'recently'}
          </span>
          <span>
            <FileText size={15} /> PDF, Web, Desktop &amp; Bundle
          </span>
        </div>
      </div>

      <div className="vendor-exam-side">
        <div className="vendor-exam-actions">
          <Link className="btn btn-primary" to={`/exam/${exam.slug}`}>
            View Exam Info <ArrowRight size={16} />
          </Link>
          {hasQuiz ? (
            <Link
              className="btn btn-outline"
              to={`/exam/${exam.slug}#quiz`}
              aria-label={`Start the free ${shortName} quiz`}
            >
              <PlayCircle size={16} /> Start Free Quiz
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function VendorContent({ vendor, searchParam }) {
  const { status, catalog } = useVendorCatalog(vendor.slug);
  const [query, setQuery] = useState(searchParam);
  const [sortBy, setSortBy] = useState('updated');

  useEffect(() => {
    setQuery(searchParam);
  }, [searchParam]);

  const indexExams = useMemo(() => getVendorIndexExams(vendor.slug), [vendor.slug]);
  const stats = useMemo(() => getVendorIndexStats(vendor.slug), [vendor.slug]);

  const demoExam = useMemo(
    () =>
      [...indexExams]
        .filter((exam) => exam.hasQuiz)
        .sort(
          (a, b) =>
            parseUpdated(b.updated) - parseUpdated(a.updated) ||
            a.fullName.localeCompare(b.fullName)
        )[0] || null,
    [indexExams]
  );

  const exams = catalog?.exams || [];
  const filteredExams = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? exams.filter((exam) => {
          const haystack = `${exam.fullName} ${exam.examCode} ${exam.slug}`.toLowerCase();
          return haystack.includes(q);
        })
      : exams;
    return sortExamList(list, sortBy);
  }, [exams, query, sortBy]);

  const hasExams = stats.exams > 0;
  const demoShort = demoExam ? demoExam.examCode || getExamShortName(demoExam) : '';

  return (
    <>
      <section className="vendor-hero">
        <div className="vendor-hero-glow" aria-hidden="true" />
        <div className="vendor-hero-copy">
          <span className="eyebrow eyebrow-light">
            <Sparkles size={14} /> {vendor.name} Certification Program
          </span>
          <div className="vendor-hero-title">
            <span className="vendor-hero-avatar">{initials(vendor.name)}</span>
            <div>
              <h1>{vendor.name} Dumps</h1>
              {hasExams ? (
                <p>
                  Prepare for every {vendor.name} certification with verified questions,
                  expert-written answers and a free demo quiz for every exam.
                </p>
              ) : (
                <p>
                  {vendor.name} certification prep is part of the BrainDumpsStore catalog. Exam
                  listings for this vendor are not available right now.
                </p>
              )}
            </div>
          </div>
          <div className="vendor-hero-actions">
            {hasExams ? (
              <a href="#exam-list" className="btn btn-accent">
                Browse {stats.exams} {vendor.name} {stats.exams === 1 ? 'exam' : 'exams'}{' '}
                <ArrowDown size={17} />
              </a>
            ) : null}
            {demoExam ? (
              <Link to={`/exam/${demoExam.slug}#quiz`} className="btn btn-ghost-light">
                <PlayCircle size={17} /> Try a free {demoShort} quiz
              </Link>
            ) : (
              <Link to="/vendors" className="btn btn-ghost-light">
                Back to All Vendors
              </Link>
            )}
          </div>
        </div>

        <div className="vendor-hero-stats">
          <div>
            <strong>{stats.exams}</strong>
            <span>Exams</span>
          </div>
          <div>
            <strong>{stats.withQuiz}</strong>
            <span>Free demo quizzes</span>
          </div>
          <div>
            <strong>4</strong>
            <span>Study formats</span>
          </div>
          <div>
            <strong>{stats.latestUpdated || '—'}</strong>
            <span>Latest update</span>
          </div>
          {stats.totalQuestions > 0 ? (
            <p className="vendor-hero-note">
              <CheckCircle2 size={15} /> {stats.totalQuestions.toLocaleString()}+ practice
              questions across all {vendor.name} exam packs
            </p>
          ) : null}
        </div>
      </section>

      <TrustStrip />

      {status === 'empty' || (status === 'ready' && !exams.length) ? (
        <section className="section">
          <div className="empty-state">
            <span className="empty-icon">
              <FileText size={26} />
            </span>
            <span className="eyebrow">No exams listed</span>
            <h2>No {vendor.name} exams are available right now</h2>
            <p>
              The live BrainDumpsStore catalog currently doesn&apos;t list any exams for{' '}
              {vendor.name}. Explore other certification vendors while we wait for new{' '}
              {vendor.name} content to be published.
            </p>
            <div className="inline-actions">
              <Link to="/vendors" className="btn btn-primary btn-lg">
                Browse All Vendors <ArrowRight size={17} />
              </Link>
              <Link to="/vendor/microsoft" className="btn btn-outline btn-lg">
                Microsoft Exams
              </Link>
              <Link to="/vendor/cisco" className="btn btn-outline btn-lg">
                Cisco Exams
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {status !== 'empty' && (status === 'loading' || exams.length > 0) ? (
        <section className="section vendor-exams-section" id="exam-list">
          <div className="section-head">
            <div>
              <span className="eyebrow">Latest &amp; most updated</span>
              <h2>{vendor.name} exam dumps</h2>
              <p>
                Choose your exam to open its free demo quiz and exam details. When you are ready
                after the quiz, you can unlock more practice questions on a separate page.
              </p>
            </div>
          </div>

          <div className="vendor-exam-controls">
            <div className="vendor-search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                placeholder={`Search ${vendor.name} exams...`}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label={`Search ${vendor.name} exams`}
              />
              {query ? (
                <button
                  type="button"
                  className="clear-input"
                  onClick={() => setQuery('')}
                  aria-label="Clear exam search"
                >
                  <X size={16} />
                </button>
              ) : null}
            </div>
            <label className="sort-select">
              <span>Sort by</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="updated">Recently updated</option>
                <option value="az">Exam name (A–Z)</option>
              </select>
            </label>
          </div>

          {status === 'loading' ? (
            <ExamSkeleton />
          ) : (
            <>
              <p className="vendor-results-note" role="status">
                Showing <strong>{filteredExams.length}</strong> of{' '}
                <strong>{exams.length}</strong> {vendor.name}{' '}
                {exams.length === 1 ? 'exam' : 'exams'}
                {query.trim() ? ` matching “${query.trim()}”` : ''}
                {query.trim() ? (
                  <>
                    {' · '}
                    <button type="button" className="text-link inline-clear" onClick={() => setQuery('')}>
                      Clear search
                    </button>
                  </>
                ) : null}
              </p>

              {filteredExams.length ? (
                <div className="exam-list">
                  {filteredExams.map((exam) => (
                    <ExamCard exam={exam} vendorName={vendor.name} key={exam.slug} />
                  ))}
                </div>
              ) : (
                <div className="empty-state vendor-empty-filter">
                  <span className="empty-icon">
                    <Search size={26} />
                  </span>
                  <h2>No {vendor.name} exams match “{query.trim()}”</h2>
                  <p>
                    Try a different exam code or name, or clear the search to see all{' '}
                    {exams.length} {vendor.name} exams.
                  </p>
                  <button type="button" className="btn btn-primary" onClick={() => setQuery('')}>
                    Show all {vendor.name} exams
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      ) : null}

      {status === 'error' ? (
        <section className="section">
          <div className="empty-state">
            <span className="empty-icon">
              <HelpCircle size={26} />
            </span>
            <h2>We couldn&apos;t load the {vendor.name} exams</h2>
            <p>Please refresh the page to try loading this vendor catalog again.</p>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Refresh page
            </button>
          </div>
        </section>
      ) : null}

      {hasExams ? <SeoBlock name={vendor.name} /> : null}

      {demoExam ? (
        <section className="section vendor-cta-section">
          <div className="cta-panel">
            <div className="cta-copy">
              <span className="eyebrow eyebrow-light">Start with a free demo</span>
              <h2>Try free {vendor.name} demo questions before you unlock more</h2>
              <p>
                The free quiz mirrors the exam interface and gives you an instant score with
                detailed explanations. After the quiz, unlock more practice questions for your
                chosen exam on its separate page.
              </p>
            </div>
            <div className="cta-actions">
              <Link to={`/exam/${demoExam.slug}#quiz`} className="btn btn-accent btn-lg">
                Start Free {demoShort} Quiz <ArrowRight size={18} />
              </Link>
              <Link to={`/exam/${demoExam.slug}`} className="btn btn-ghost-light">
                View exam details
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}

export default function VendorPage() {
  const { vendorSlug } = useParams();
  const [searchParams] = useSearchParams();
  const searchParam = searchParams.get('search') || '';
  const exists = vendorExists(vendorSlug);
  const vendor = useMemo(() => getVendorBySlug(vendorSlug), [vendorSlug]);

  if (!exists) {
    return (
      <div className="vendor-page">
        <div className="container">
          <Breadcrumbs items={[{ label: 'All Vendors', to: '/vendors' }, { label: vendor.name }]} />
          <div className="empty-state">
            <span className="empty-icon">
              <HelpCircle size={26} />
            </span>
            <h1>We couldn&apos;t find that vendor</h1>
            <p>
              The vendor “{vendorSlug}” isn&apos;t in the catalog. Head back to All Vendors to browse
              every certification vendor.
            </p>
            <div className="inline-actions">
              <Link to="/vendors" className="btn btn-primary">
                Browse All Vendors
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vendor-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'All Vendors', to: '/vendors' }, { label: vendor.name }]} />
        <VendorContent key={vendorSlug} vendor={vendor} searchParam={searchParam} />
      </div>
    </div>
  );
}
