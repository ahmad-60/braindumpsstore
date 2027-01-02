import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  LoaderCircle,
  Mail,
  PlayCircle,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { useFreeQuizPicker } from '../components/FreeQuizPicker.jsx';
import {
  CANDIDATE_REVIEWS,
  HOME_SEO,
  HERO,
  NEW_RELEASES,
  RECENT_UPDATES,
  VALUE_CARDS,
} from '../data/siteData.js';
import {
  QUIZ_EXAMS,
  TOTAL_EXAMS,
  TOTAL_VENDORS,
  getExamShortName,
  getVendorIndexExams,
  parseUpdated,
  resolvePopularCerts,
  resolveTickerItems,
  vendors,
} from '../data/index.js';
import { loadVendorCatalog } from '../data/catalog.js';

function ListCard({ title, subtitle, items, icon, tone }) {
  return (
    <div className="list-card">
      <div className="list-card-head">
        <div className="list-card-title">
          <span className={`icon-tile tone-${tone}`}>
            <Icon name={icon} size={20} />
          </span>
          <div>
            <h3>{title}</h3>
            <p>{subtitle}</p>
          </div>
        </div>
        <span className="count-pill">{items.length} exams</span>
      </div>
      <ul className="exam-ticker">
        {items.map((item) => (
          <li key={`${item.vendor}-${item.name}`}>
            <Link to={item.to} className="ticker-link" title={item.examName}>
              <span className={`ticker-dot tone-${tone}`} aria-hidden="true" />
              <span className="ticker-name">{item.name}</span>
              <span className="ticker-date">{item.date}</span>
              <ArrowRight size={14} className="ticker-arrow" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const openQuizPicker = useFreeQuizPicker();
  const [vendorSlug, setVendorSlug] = useState('');
  const [examSlug, setExamSlug] = useState('');
  const [vendorExams, setVendorExams] = useState([]);
  const [examsStatus, setExamsStatus] = useState('idle');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const vendorRequestRef = useRef('');

  const selectedVendor = vendors.find((vendor) => vendor.slug === vendorSlug) || null;
  const selectedExam = vendorExams.find((exam) => exam.slug === examSlug) || null;
  const selectedQuizCount = selectedExam ? Math.min(selectedExam.quiz?.length || 0, 5) : 0;
  const selectedHasQuiz = selectedQuizCount > 0;

  const newReleases = useMemo(() => resolveTickerItems(NEW_RELEASES), []);
  const recentUpdates = useMemo(() => resolveTickerItems(RECENT_UPDATES), []);
  const popularCerts = useMemo(() => resolvePopularCerts(), []);

  const heroStats = useMemo(
    () => [
      { value: TOTAL_VENDORS.toLocaleString(), label: 'Certification vendors' },
      { value: TOTAL_EXAMS.toLocaleString(), label: 'Exams in the catalog' },
      { value: QUIZ_EXAMS.toLocaleString(), label: 'Free demo quizzes' },
      { value: '90 Days', label: 'Free updates included' },
    ],
    []
  );

  const onVendorChange = (event) => {
    const nextVendor = event.target.value;
    vendorRequestRef.current = nextVendor;
    setVendorSlug(nextVendor);
    setExamSlug('');
    setError('');
    setVendorExams([]);

    if (!nextVendor) {
      setExamsStatus('idle');
      return;
    }
    if (!getVendorIndexExams(nextVendor).length) {
      setExamsStatus('empty');
      return;
    }

    setExamsStatus('loading');
    loadVendorCatalog(nextVendor).then(
      (catalog) => {
        if (vendorRequestRef.current !== nextVendor) return;
        const list = [...catalog.exams].sort(
          (a, b) =>
            parseUpdated(b.updated) - parseUpdated(a.updated) ||
            a.fullName.localeCompare(b.fullName)
        );
        setVendorExams(list);
        setExamsStatus(list.length ? 'ready' : 'empty');
      },
      () => {
        if (vendorRequestRef.current !== nextVendor) return;
        setExamsStatus('error');
      }
    );
  };

  const handleDemoSubmit = (event) => {
    event.preventDefault();
    setError('');
    if (!vendorSlug) {
      setError('Please select a vendor.');
      return;
    }
    if (!examSlug || !selectedExam) {
      setError(
        examsStatus === 'empty'
          ? `The live catalog doesn't list free demo exams for ${selectedVendor?.name || 'this vendor'} right now. Try another vendor.`
          : 'Please select an exam.'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setModalOpen(true);
  };

  return (
    <div className="home-page">
      {/* Hero */}
      <section className="hero">
        <div className="hero-glow hero-glow-one" aria-hidden="true" />
        <div className="hero-glow hero-glow-two" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow eyebrow-light">
              <Sparkles size={14} /> Trusted by 50,000+ certification candidates
            </span>
            <h1>
              {HERO.title} <span className="gradient-text">{HERO.titleAccent}</span>
            </h1>
            <p className="hero-sub">{HERO.subtitle}</p>
            <ul className="hero-checks">
              {HERO.checks.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={18} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="hero-actions">
              <Link to="/vendors" className="btn btn-light">
                Browse All Vendors <ArrowRight size={17} />
              </Link>
              <button
                type="button"
                className="btn btn-ghost-light"
                onClick={() => openQuizPicker()}
              >
                Try a free quiz
              </button>
            </div>
          </div>

          <div className="hero-form-wrap">
            <form className="hero-form" onSubmit={handleDemoSubmit} noValidate>
              <div className="hero-form-head">
                <span className="icon-tile tone-orange">
                  <Download size={20} />
                </span>
                <div>
                  <h2>Find Your Exam</h2>
                  <p>Try a free demo quiz before you unlock more.</p>
                </div>
              </div>

              <label className="field">
                <span>Select Vendor</span>
                <select value={vendorSlug} onChange={onVendorChange}>
                  <option value="">Select Vendor</option>
                  {vendors.map((vendor) => (
                    <option key={vendor.slug} value={vendor.slug}>
                      {vendor.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Select Exam</span>
                <select
                  value={examSlug}
                  onChange={(event) => {
                    setExamSlug(event.target.value);
                    setError('');
                  }}
                  disabled={!vendorExams.length}
                >
                  <option value="">
                    {!vendorSlug
                      ? 'Select Exam'
                      : examsStatus === 'loading'
                        ? 'Loading exams…'
                        : vendorExams.length
                          ? 'Select Exam'
                          : 'No demo exams available'}
                  </option>
                  {vendorExams.map((exam) => (
                    <option key={exam.slug} value={exam.slug}>
                      {exam.examCode ? `${exam.examCode} — ${getExamShortName(exam)}` : exam.fullName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Enter Your E-mail...</span>
                <div className="input-with-icon">
                  <Mail size={17} aria-hidden="true" />
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setError('');
                    }}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
              </label>

              {selectedVendor && examsStatus === 'loading' ? (
                <p className="form-hint" role="status">
                  <LoaderCircle size={14} className="spin" /> Loading {selectedVendor.name} exams…
                </p>
              ) : null}

              {selectedVendor && examsStatus === 'empty' ? (
                <p className="form-hint">
                  The live catalog currently doesn&apos;t list free demo exams for{' '}
                  {selectedVendor.name}. Choose another vendor to start a quiz.
                </p>
              ) : null}

              {examsStatus === 'error' ? (
                <p className="form-error" role="alert">
                  We couldn&apos;t load exams for {selectedVendor?.name || 'this vendor'}. Please pick
                  the vendor again.
                </p>
              ) : null}

              {error ? (
                <p className="form-error" role="alert">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                className="btn btn-accent btn-block btn-lg"
                disabled={examsStatus === 'loading'}
              >
                <Download size={18} /> Free Demo Quiz
              </button>
              <p className="form-footnote">
                <Zap size={14} /> Instant access. No credit card required.
              </p>
            </form>

            <div className="hero-floating-card" aria-hidden="true">
              <div className="floating-stars">
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
                <Star size={14} fill="currentColor" />
              </div>
              <div>
                <strong>Free interactive demo quizzes</strong>
                <span>Instant score and detailed explanations</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <div className="container stats-wrap">
        <div className="stats-grid">
          {heroStats.map((stat) => (
            <div className="stat-card" key={stat.label}>
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* New & recent */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Always fresh</span>
              <h2>New &amp; recently updated exam dumps</h2>
              <p>
                Our team checks vendor syllabi and updates questions continuously, so you always practice
                with current content.
              </p>
            </div>
            <Link to="/vendors" className="btn btn-outline">
              View All Vendors <ArrowRight size={16} />
            </Link>
          </div>

          <div className="lists-grid">
            <ListCard
              title="New Release"
              subtitle="Freshly added exam packs"
              items={newReleases}
              icon="sparkles"
              tone="orange"
            />
            <ListCard
              title="Recent Updated Exam Dumps"
              subtitle="Updated in the last few days"
              items={recentUpdates}
              icon="refresh"
              tone="green"
            />
          </div>

          <div className="popular-block">
            <div className="section-head section-head-compact">
              <div>
                <span className="eyebrow">Most requested</span>
                <h2>Popular certification exam dumps</h2>
              </div>
              <Link to="/vendors" className="text-link">
                See all {TOTAL_VENDORS} vendors <ArrowRight size={15} />
              </Link>
            </div>
            <div className="popular-grid">
              {popularCerts.map((group) => (
                <div className="popular-card" key={group.slug}>
                  <div className="popular-head">
                    <div className="popular-vendor">
                      <span className={`vendor-avatar avatar-${group.slug}`}>
                        {group.vendor.charAt(0)}
                      </span>
                      <div>
                        <h3>{group.vendor}</h3>
                        <p>{group.exams.length} popular exams</p>
                      </div>
                    </div>
                    <Link to={`/vendor/${group.slug}`} className="text-link">
                      Explore <ArrowRight size={14} />
                    </Link>
                  </div>
                  <div className="popular-chips">
                    {group.exams.map((exam) => (
                      <Link
                        key={exam.slug}
                        to={exam.to}
                        className="exam-chip"
                        title={exam.title}
                      >
                        {exam.code}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Formats / study material */}
      <section className="section section-soft formats-section">
        <div className="container">
          <div className="formats-head">
            <div className="formats-copy">
              <span className="eyebrow">Study your way</span>
              <h2>{HOME_SEO.formatsTitle}</h2>
            </div>
            <div className="formats-side">
              <p className="lead">{HOME_SEO.formatsIntro}</p>
              <div className="inline-actions">
                <Link to="/vendors" className="btn btn-primary">
                  Browse All Vendors <ArrowRight size={16} />
                </Link>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => openQuizPicker()}
                >
                  <PlayCircle size={16} /> Start a Free Quiz
                </button>
              </div>
            </div>
          </div>

          <div className="formats-row">
            {HOME_SEO.formats.map((format) => (
              <article className={`format-card format-card-${format.id}`} key={format.id}>
                <div className="format-card-top">
                  <span className="format-icon">
                    <Icon name={format.id} size={22} />
                  </span>
                  <span className="format-number" aria-hidden="true">
                    {format.number}
                  </span>
                </div>
                <h3>{format.title}</h3>
                <p>{format.text}</p>
                <ul className="format-tags">
                  {format.tags.map((tag) => (
                    <li key={tag}>
                      <Check size={12} strokeWidth={2.8} aria-hidden="true" /> {tag}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Value cards */}
      <section className="section">
        <div className="container">
          <div className="section-head section-head-center">
            <div>
              <span className="eyebrow">Why BrainDumpsStore</span>
              <h2>Built to help you pass on the first attempt</h2>
            </div>
          </div>
          <div className="values-grid">
            {VALUE_CARDS.map((card) => (
              <article className="value-card" key={card.title}>
                <span className="icon-circle">
                  <Icon name={card.icon} size={24} />
                </span>
                <h3>{card.title}</h3>
                <p>{card.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Candidate reviews (home only) */}
      <section className="section section-soft candidate-reviews-section">
        <div className="container">
          <div className="section-head section-head-center candidate-reviews-head">
            <div>
              <span className="eyebrow">Candidate reviews</span>
              <h2>What certified professionals say</h2>
              <p>
                Real feedback from candidates who prepared with BrainDumpsStore and passed their
                certification exams with confidence.
              </p>
            </div>
          </div>
          <div className="candidate-reviews-grid">
            {CANDIDATE_REVIEWS.map((item) => (
              <article className="candidate-review-card" key={item.name}>
                <div className="stars" aria-label={`${item.stars} out of 5 stars`}>
                  {Array.from({ length: item.stars }).map((_, index) => (
                    <Star key={index} size={16} fill="currentColor" />
                  ))}
                </div>
                <p className="candidate-review-text">“{item.text}”</p>
                <div className="testimonial-person">
                  <span className="person-avatar">{item.initials}</span>
                  <div>
                    <strong>{item.name}</strong>
                    <span>{item.label}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Request an Exam */}
      <section className="section request-exam-section" aria-labelledby="request-exam-title">
        <div className="container">
          <div className="request-exam-panel">
            <div className="request-exam-copy">
              <span className="eyebrow eyebrow-light">Missing an exam?</span>
              <h2 id="request-exam-title">Can&apos;t find the exam you&apos;re preparing for?</h2>
              <p>
                Tell us the exam name or code and the certification body. We review each request
                against the official blueprint and follow up by email with next steps so we can add
                the right exam content to the catalog.
              </p>
              <ul className="request-exam-points">
                <li>
                  <CheckCircle2 size={16} /> Share your email, exam and vendor details
                </li>
                <li>
                  <CheckCircle2 size={16} /> Get a reference number and a prepared email to send
                </li>
                <li>
                  <CheckCircle2 size={16} /> Optional timeline and official blueprint link
                </li>
              </ul>
              <div className="request-exam-actions">
                <Link to="/request-exam" className="btn btn-accent btn-lg">
                  <ClipboardList size={17} /> Request an Exam <ArrowRight size={17} />
                </Link>
                <Link to="/vendors" className="btn btn-ghost-light">
                  Browse All Vendors
                </Link>
              </div>
            </div>
            <div className="request-exam-collect-card">
              <span className="request-exam-collect-icon">
                <Mail size={20} />
              </span>
              <h3>What we collect</h3>
              <ul>
                <li>Full name and email address</li>
                <li>Exam name or code</li>
                <li>Vendor or certification body</li>
                <li>Preferred exam date or urgency</li>
                <li>Optional blueprint URL and notes</li>
              </ul>
              <p>We use these details only to review and respond to your request.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section cta-section">
        <div className="container">
          <div className="cta-panel">
            <div className="cta-copy">
              <span className="eyebrow eyebrow-light">Quality features, secure investment</span>
              <h2>{HOME_SEO.investment.title}</h2>
              <p>{HOME_SEO.investment.text}</p>
            </div>
            <div className="cta-actions">
              <button
                type="button"
                className="btn btn-accent btn-lg"
                onClick={() => openQuizPicker()}
              >
                Start a Free Quiz <ArrowRight size={18} />
              </button>
              <Link to="/vendors" className="btn btn-ghost-light">
                Browse All Vendors
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={selectedHasQuiz ? 'Your free demo is ready!' : 'Your practice options are ready!'}
        icon={<Sparkles size={26} />}
        tone="accent"
      >
        <p className="modal-lead">
          {selectedHasQuiz ? (
            <>
              We&apos;ve prepared a free {selectedQuizCount}-question demo quiz for{' '}
              <strong>{selectedExam?.fullName}</strong>.
            </>
          ) : (
            <>
              A free demo quiz isn&apos;t available for <strong>{selectedExam?.fullName}</strong>{' '}
              right now, but the full practice question bank is ready to explore.
            </>
          )}
        </p>
        <div className="modal-note">
          <Mail size={16} />
          <span>
            Demo access for <strong>{email}</strong>
          </span>
        </div>
        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setModalOpen(false);
              navigate(`/exam/${selectedExam.slug}${selectedHasQuiz ? '#quiz' : ''}`);
            }}
          >
            {selectedHasQuiz ? 'Start the Free Quiz' : 'Open Exam Page'} <ArrowRight size={16} />
          </button>
          {selectedHasQuiz ? (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setModalOpen(false);
                navigate(`/exam/${selectedExam.slug}`);
              }}
            >
              View Exam Details
            </button>
          ) : null}
        </div>
        <p className="modal-footnote">
          {selectedHasQuiz
            ? `The free quiz includes ${selectedQuizCount} ${
                selectedQuizCount === 1 ? 'question' : 'questions'
              }. After you submit it, you can choose to unlock more practice questions for this exam.`
            : 'On the exam page, open the practice options when you are ready to unlock more practice questions.'}
        </p>
      </Modal>
    </div>
  );
}
