import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import PageHero from '../components/PageHero.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { SUPPORT_CONTACTS } from '../data/infoPages.js';
import { getExamBySlug, vendors } from '../data/index.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const REQUEST_STORAGE_KEY = 'bds:exam-requests';

export const REQUEST_TIMELINES = [
  { value: '', label: 'Select a timeline (optional)' },
  { value: 'exploring', label: 'Just exploring' },
  { value: '30-days', label: 'Within 30 days' },
  { value: '1-3-months', label: 'In 1-3 months' },
  { value: '3-plus-months', label: 'More than 3 months away' },
];

function timelineLabelOf(value) {
  return REQUEST_TIMELINES.find((item) => item.value === value)?.label || 'Not specified';
}

function resolveExamPrefill(raw = '') {
  const value = raw.trim();
  if (!value) return '';
  const direct = getExamBySlug(value) || getExamBySlug(value.toLowerCase());
  if (!direct) return value;
  const code = direct.examCode && !direct.fullName.toLowerCase().includes(direct.examCode.toLowerCase());
  return code ? `${direct.fullName} (${direct.examCode})` : direct.fullName;
}

function resolveVendorPrefill(raw = '') {
  const value = raw.trim();
  if (!value) return '';
  const match = vendors.find(
    (vendor) =>
      vendor.slug.toLowerCase() === value.toLowerCase() ||
      vendor.name.toLowerCase() === value.toLowerCase()
  );
  return match ? match.name : value;
}

function blankForm(user) {
  return {
    name: user?.name || '',
    email: user?.email || '',
    exam: '',
    vendor: '',
    examDate: '',
    timeline: '',
    blueprint: '',
    notes: '',
    consent: false,
  };
}

function initialFormFromParams(searchParams, user) {
  return {
    ...blankForm(user),
    exam: resolveExamPrefill(searchParams.get('exam') || ''),
    vendor: resolveVendorPrefill(searchParams.get('vendor') || ''),
  };
}

function validateRequest(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Please enter your full name.';
  if (!EMAIL_PATTERN.test(form.email.trim())) {
    errors.email = 'Enter a valid email address, like name@example.com.';
  }
  if (form.exam.trim().length < 2) {
    errors.exam = 'Enter the exam name or code you need.';
  }
  if (form.vendor.trim().length < 2) {
    errors.vendor = 'Enter the vendor or certification body.';
  }
  if (form.blueprint.trim()) {
    let valid = false;
    try {
      const url = new URL(form.blueprint.trim());
      valid = url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      valid = false;
    }
    if (!valid) {
      errors.blueprint = 'Enter a full URL starting with http:// or https://, or leave it blank.';
    }
  }
  if (form.notes.trim().length > 800) {
    errors.notes = 'Please keep notes under 800 characters.';
  }
  if (!form.consent) {
    errors.consent = 'Please confirm we may use these details to respond to your request.';
  }
  return errors;
}

function saveRequest(record) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(REQUEST_STORAGE_KEY);
    const existing = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(existing) ? existing : [];
    const next = [record, ...list].slice(0, 25);
    window.localStorage.setItem(REQUEST_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode / blocked); the on-screen
    // reference and mailto link still let the visitor send the request.
  }
}

function buildMailto(request) {
  const subject = `[Exam Request ${request.reference}] ${request.exam} (${request.vendor})`;
  const body = [
    `Exam request ${request.reference}`,
    '',
    `Name: ${request.name}`,
    `Email: ${request.email}`,
    `Exam: ${request.exam}`,
    `Vendor / certification body: ${request.vendor}`,
    `Preferred exam date: ${request.examDate || 'Not specified'}`,
    `Timeline: ${timelineLabelOf(request.timeline)}`,
    `Official blueprint or exam page: ${request.blueprint || 'Not provided'}`,
    `Notes: ${request.notes || 'None'}`,
    '',
    'Consent: Yes - I agree that BrainDumpsStore may use these details to review and respond to this exam request.',
    `Prepared: ${request.createdAt}`,
  ].join('\n');
  return `mailto:${request.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

const COLLECTED_ITEMS = [
  {
    icon: Mail,
    title: 'Name and email address',
    text: 'We need these to confirm receipt and reply with an update or follow-up questions.',
  },
  {
    icon: FileText,
    title: 'Exam name or code',
    text: 'The exact exam you want added to the catalog, including any version or series.',
  },
  {
    icon: ClipboardList,
    title: 'Vendor or certification body',
    text: 'So we can verify the official exam owner and blueprint before deciding on coverage.',
  },
  {
    icon: Clock3,
    title: 'Preferred date or urgency',
    text: 'Optional, but helpful for prioritizing requests with an upcoming exam date.',
  },
  {
    icon: ShieldCheck,
    title: 'Blueprint link and notes',
    text: 'Optional official links or details that speed up our review of the exam objectives.',
  },
];

export default function RequestExamPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(() => initialFormFromParams(searchParams, user));
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(null);
  const successHeadingRef = useRef(null);

  useEffect(() => {
    if (!submitted) return;
    const card = document.getElementById('request-form');
    if (card) card.scrollIntoView({ block: 'start', behavior: 'instant' });
    successHeadingRef.current?.focus({ preventScroll: true });
  }, [submitted]);

  const setField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field] && !previous.form) return previous;
      const next = { ...previous };
      delete next[field];
      delete next.form;
      return next;
    });
  };

  const focusField = (field) => {
    if (typeof document === 'undefined') return;
    const element = document.getElementById(`request-${field}`);
    if (element) element.focus();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validateRequest(form);
    const errorFields = Object.keys(nextErrors);
    if (errorFields.length) {
      setErrors({ ...nextErrors, form: 'Please fix the highlighted fields and try again.' });
      focusField(errorFields[0]);
      return;
    }

    const reference = `REQ-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    const record = {
      reference,
      createdAt: new Date().toISOString(),
      name: form.name.trim(),
      email: form.email.trim(),
      exam: form.exam.trim(),
      vendor: form.vendor.trim(),
      examDate: form.examDate,
      timeline: form.timeline,
      blueprint: form.blueprint.trim(),
      notes: form.notes.trim(),
      consent: true,
      status: 'ready-to-send',
    };
    saveRequest(record);
    setSubmitted({ ...record, to: SUPPORT_CONTACTS.support });
    setErrors({});
  };

  const resetForm = () => {
    setSubmitted(null);
    setErrors({});
    setForm(blankForm(user));
  };

  const errorCount = Object.keys(errors).filter((key) => key !== 'form').length;

  return (
    <div className="info-page request-exam-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Request an Exam' }]} />

        <PageHero
          icon={ClipboardList}
          eyebrow="Request an Exam"
          title="Can't find your exam?"
          accent="Tell us what you need"
          subtitle="Send us the exam name or code and the certification body. We review every request against the official blueprint and follow up by email with next steps."
          actions={
            <>
              <a href="#request-form" className="btn btn-accent btn-lg">
                Start a request <ArrowDown size={17} />
              </a>
              <Link to="/vendors" className="btn btn-ghost-light btn-lg">
                Browse All Vendors <ArrowRight size={17} />
              </Link>
            </>
          }
          aside={
            <div className="hero-glass">
              <div className="hero-glass-head">
                <span className="hero-glass-icon">
                  <ClipboardList size={18} />
                </span>
                <div>
                  <strong>How exam requests work</strong>
                  <span>Clear details help us respond faster</span>
                </div>
              </div>
              <ul className="hero-fact-list">
                <li>
                  <span className="hero-fact-icon">
                    <Send size={16} />
                  </span>
                  <div>
                    <strong>Share the exam + vendor</strong>
                    <span>One exam per request keeps follow-up clear</span>
                  </div>
                </li>
                <li>
                  <span className="hero-fact-icon">
                    <FileText size={16} />
                  </span>
                  <div>
                    <strong>We check the official blueprint</strong>
                    <span>Topic coverage, question count and exam code</span>
                  </div>
                </li>
                <li>
                  <span className="hero-fact-icon">
                    <Mail size={16} />
                  </span>
                  <div>
                    <strong>We reply by email</strong>
                    <span>You receive a reference number when you submit</span>
                  </div>
                </li>
              </ul>
            </div>
          }
        />

        <div className="contact-layout request-layout">
          <aside className="contact-channels request-info" aria-label="Information we collect">
            <div className="contact-channels-card request-info-card">
              <span className="eyebrow">What we collect &amp; why</span>
              <h2>Details needed to review your request</h2>
              <p className="contact-channels-lead">
                We only ask for the information needed to understand which exam you need and how to
                reach you with an answer. Fields marked with * are required on the form.
              </p>
              <ul className="request-collect-list">
                {COLLECTED_ITEMS.map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <li className="request-collect-item" key={item.title}>
                      <span className="request-collect-icon">
                        <ItemIcon size={17} />
                      </span>
                      <div>
                        <strong>{item.title}</strong>
                        <span>{item.text}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="request-privacy-note">
              <ShieldCheck size={17} aria-hidden="true" />
              <p>
                We use these details only to review and respond to your exam request. We do not
                sell or share them with third parties. Submitting saves the request in this browser
                and prepares an email to <strong>{SUPPORT_CONTACTS.support}</strong> for you to send.
              </p>
            </div>

            <div className="contact-quick-card">
              <span className="contact-quick-icon">
                <Sparkles size={18} />
              </span>
              <div>
                <strong>Already have the exam details?</strong>
                <div className="contact-quick-links">
                  <Link to="/vendors">Browse existing exams</Link>
                  <Link to="/faqs">Read the FAQs</Link>
                </div>
              </div>
            </div>
          </aside>

          <section
            className="contact-form-card request-form-card"
            id="request-form"
            aria-labelledby="request-form-title"
          >
            {submitted ? (
              <div className="contact-success request-success" role="status">
                <span className="contact-success-icon">
                  <CheckCircle2 size={32} />
                </span>
                <span className="eyebrow">Request ready to send</span>
                <h2 id="request-form-title" ref={successHeadingRef} tabIndex={-1}>
                  Thanks, {submitted.name.split(' ')[0]} - your exam request is ready
                </h2>
                <p className="contact-success-lead">
                  This site has no server, so your request was saved in this browser under reference{' '}
                  <strong>#{submitted.reference}</strong> and prepared as an email to{' '}
                  <strong>{submitted.to}</strong>. Open it in your email app and press send so our
                  team receives it and can reply to <strong>{submitted.email}</strong>.
                </p>
                <dl className="contact-success-meta">
                  <div>
                    <dt>Reference</dt>
                    <dd>#{submitted.reference}</dd>
                  </div>
                  <div>
                    <dt>To</dt>
                    <dd>{submitted.to}</dd>
                  </div>
                  <div>
                    <dt>Exam requested</dt>
                    <dd>{submitted.exam}</dd>
                  </div>
                  <div>
                    <dt>Vendor / certification body</dt>
                    <dd>{submitted.vendor}</dd>
                  </div>
                  <div>
                    <dt>Reply to</dt>
                    <dd>{submitted.email}</dd>
                  </div>
                  <div>
                    <dt>Timeline</dt>
                    <dd>{timelineLabelOf(submitted.timeline)}</dd>
                  </div>
                </dl>
                {submitted.notes ? (
                  <div className="contact-success-message">
                    <span>Your notes</span>
                    <p>{submitted.notes}</p>
                  </div>
                ) : null}
                <div className="inline-actions contact-success-actions">
                  <a className="btn btn-accent btn-lg" href={buildMailto(submitted)}>
                    <Mail size={17} /> Open in email app
                  </a>
                  <button type="button" className="btn btn-outline btn-lg" onClick={resetForm}>
                    Send another request
                  </button>
                </div>
                <p className="contact-success-note">
                  Keep your reference #{submitted.reference} handy if you contact support about this
                  request. Check your spam or junk folder if you do not see our reply.
                </p>
              </div>
            ) : (
              <>
                <div className="contact-form-head">
                  <span className="contact-form-icon">
                    <Send size={20} />
                  </span>
                  <div>
                    <h2 id="request-form-title">Request an exam</h2>
                    <p>
                      Fields marked with * are required. Tell us which exam you need and how to reach
                      you.
                    </p>
                  </div>
                </div>

                <div className="contact-demo-note">
                  <Sparkles size={16} aria-hidden="true" />
                  <p>
                    <strong>How this works:</strong> submitting validates your details, saves a
                    reference in this browser, and prepares an email to support. No request is
                    transmitted until you send that email from your own inbox.
                  </p>
                </div>

                <form className="contact-form request-form" onSubmit={handleSubmit} noValidate>
                  {errors.form ? (
                    <div className="form-error" role="alert">
                      <AlertCircle size={16} aria-hidden="true" />
                      <span>
                        {errors.form}{' '}
                        {errorCount ? `(${errorCount} ${errorCount === 1 ? 'field' : 'fields'})` : ''}
                      </span>
                    </div>
                  ) : null}

                  <div className="contact-fields">
                    <label className={`field ${errors.name ? 'has-error' : ''}`}>
                      <span>Full name *</span>
                      <input
                        id="request-name"
                        type="text"
                        autoComplete="name"
                        placeholder="e.g. Ayesha Khan"
                        value={form.name}
                        onChange={(event) => setField('name', event.target.value)}
                        aria-invalid={errors.name ? 'true' : undefined}
                        aria-describedby={errors.name ? 'request-name-error' : undefined}
                      />
                      {errors.name ? (
                        <small className="field-error" id="request-name-error" role="alert">
                          {errors.name}
                        </small>
                      ) : null}
                    </label>

                    <label className={`field ${errors.email ? 'has-error' : ''}`}>
                      <span>Email address *</span>
                      <input
                        id="request-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={(event) => setField('email', event.target.value)}
                        aria-invalid={errors.email ? 'true' : undefined}
                        aria-describedby={errors.email ? 'request-email-error' : undefined}
                      />
                      {errors.email ? (
                        <small className="field-error" id="request-email-error" role="alert">
                          {errors.email}
                        </small>
                      ) : null}
                    </label>

                    <label className={`field ${errors.exam ? 'has-error' : ''}`}>
                      <span>Exam name or code *</span>
                      <input
                        id="request-exam"
                        type="text"
                        placeholder="e.g. CPT or Certified Penetration Tester"
                        value={form.exam}
                        onChange={(event) => setField('exam', event.target.value)}
                        aria-invalid={errors.exam ? 'true' : undefined}
                        aria-describedby={errors.exam ? 'request-exam-error' : undefined}
                      />
                      {errors.exam ? (
                        <small className="field-error" id="request-exam-error" role="alert">
                          {errors.exam}
                        </small>
                      ) : null}
                    </label>

                    <label className={`field ${errors.vendor ? 'has-error' : ''}`}>
                      <span>Vendor / certification body *</span>
                      <input
                        id="request-vendor"
                        type="text"
                        placeholder="e.g. ISC2, PMI or CompTIA"
                        value={form.vendor}
                        onChange={(event) => setField('vendor', event.target.value)}
                        aria-invalid={errors.vendor ? 'true' : undefined}
                        aria-describedby={errors.vendor ? 'request-vendor-error' : undefined}
                      />
                      {errors.vendor ? (
                        <small className="field-error" id="request-vendor-error" role="alert">
                          {errors.vendor}
                        </small>
                      ) : null}
                    </label>

                    <label className="field">
                      <span>Preferred exam date (optional)</span>
                      <input
                        id="request-examDate"
                        type="date"
                        value={form.examDate}
                        onChange={(event) => setField('examDate', event.target.value)}
                      />
                    </label>

                    <label className="field">
                      <span>Timeline / urgency (optional)</span>
                      <select
                        id="request-timeline"
                        value={form.timeline}
                        onChange={(event) => setField('timeline', event.target.value)}
                      >
                        {REQUEST_TIMELINES.map((item) => (
                          <option value={item.value} key={item.value || 'none'}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className={`field ${errors.blueprint ? 'has-error' : ''}`}>
                    <span>
                      Official blueprint or exam page URL (optional)
                      <em>http:// or https://</em>
                    </span>
                    <input
                      id="request-blueprint"
                      type="url"
                      placeholder="https://www.vendor.com/certifications/exam-code"
                      value={form.blueprint}
                      onChange={(event) => setField('blueprint', event.target.value)}
                      aria-invalid={errors.blueprint ? 'true' : undefined}
                      aria-describedby={errors.blueprint ? 'request-blueprint-error' : undefined}
                    />
                    {errors.blueprint ? (
                      <small className="field-error" id="request-blueprint-error" role="alert">
                        {errors.blueprint}
                      </small>
                    ) : null}
                  </label>

                  <label className={`field contact-message-field ${errors.notes ? 'has-error' : ''}`}>
                    <span>
                      Anything else we should know? (optional)
                      <em>{form.notes.length}/800</em>
                    </span>
                    <textarea
                      id="request-notes"
                      rows={4}
                      maxLength={800}
                      placeholder="Share the exam version, number of questions in the official outline, or any details that help us review your request."
                      value={form.notes}
                      onChange={(event) => setField('notes', event.target.value)}
                      aria-invalid={errors.notes ? 'true' : undefined}
                      aria-describedby={errors.notes ? 'request-notes-error' : undefined}
                    />
                    {errors.notes ? (
                      <small className="field-error" id="request-notes-error" role="alert">
                        {errors.notes}
                      </small>
                    ) : null}
                  </label>

                  <label className={`request-consent ${errors.consent ? 'has-error' : ''}`}>
                    <input
                      id="request-consent"
                      type="checkbox"
                      checked={form.consent}
                      onChange={(event) => setField('consent', event.target.checked)}
                      aria-invalid={errors.consent ? 'true' : undefined}
                      aria-describedby={errors.consent ? 'request-consent-error' : undefined}
                    />
                    <span>
                      I agree that BrainDumpsStore may use the details above to review and respond to
                      my exam request. *
                    </span>
                  </label>
                  {errors.consent ? (
                    <small className="field-error request-consent-error" id="request-consent-error" role="alert">
                      {errors.consent}
                    </small>
                  ) : null}

                  <button type="submit" className="btn btn-accent btn-lg btn-block contact-submit">
                    <Send size={17} /> Prepare Exam Request
                  </button>
                  <p className="contact-form-foot">
                    Prefer email? Write to{' '}
                    <a href={`mailto:${SUPPORT_CONTACTS.support}`}>{SUPPORT_CONTACTS.support}</a>. We
                    only use your details to answer this request.
                  </p>
                </form>
              </>
            )}
          </section>
        </div>

        <section className="section cta-section info-cta-section">
          <div className="cta-panel">
            <div className="cta-copy">
              <span className="eyebrow eyebrow-light">While you wait</span>
              <h2>Try a free demo quiz or browse the full catalog</h2>
              <p>
                Search hundreds of certification vendors and thousands of exam packs - every exam
                includes a free demo quiz and detailed explanations.
              </p>
            </div>
            <div className="cta-actions">
              <Link to="/vendors" className="btn btn-accent btn-lg">
                Browse All Vendors <ArrowRight size={18} />
              </Link>
              <Link to="/faqs" className="btn btn-ghost-light">
                Visit the Help Center
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
