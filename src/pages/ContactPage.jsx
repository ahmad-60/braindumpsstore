import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock3,
  Copyright,
  Headset,
  LifeBuoy,
  Mail,
  Send,
  Sparkles,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import PageHero from '../components/PageHero.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { CONTACT_TOPICS, SUPPORT_CONTACTS } from '../data/infoPages.js';
import { TOTAL_EXAMS, TOTAL_VENDORS } from '../data/index.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TOPIC_EMAILS = {
  general: SUPPORT_CONTACTS.support,
  product: SUPPORT_CONTACTS.support,
  order: SUPPORT_CONTACTS.support,
  technical: SUPPORT_CONTACTS.support,
  refund: SUPPORT_CONTACTS.sales,
  dmca: SUPPORT_CONTACTS.dmca,
};

const CHANNELS = [
  {
    icon: LifeBuoy,
    tone: 'orange',
    label: 'Customer support',
    email: SUPPORT_CONTACTS.support,
    text: 'Product questions, downloads, updates and order help.',
  },
  {
    icon: Award,
    tone: 'green',
    label: 'Refunds & guarantees',
    email: SUPPORT_CONTACTS.sales,
    text: 'Refund claims, exam swaps and multi-exam quotes.',
  },
  {
    icon: Copyright,
    tone: 'blue',
    label: 'DMCA & copyright',
    email: SUPPORT_CONTACTS.dmca,
    text: 'Copyright notices and takedown requests.',
    extra: { label: 'Read DMCA policy', to: '/dmca' },
  },
];

function validateContact(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Please enter your full name.';
  if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter a valid email address, like name@example.com.';
  if (!form.topic) errors.topic = 'Choose a topic so we can route your message.';
  if (form.message.trim().length < 10) errors.message = 'Please add a little more detail (at least 10 characters).';
  else if (form.message.trim().length > 1200) errors.message = 'Please keep your message under 1,200 characters.';
  return errors;
}

function topicLabelOf(value) {
  return CONTACT_TOPICS.find((topic) => topic.value === value)?.label || 'General question';
}

function buildMailto(message) {
  const subject = `[${topicLabelOf(message.topic)}] Message from ${message.name}${
    message.order ? ` — Order ${message.order}` : ''
  }`;
  const body = `${message.message}\n\n— ${message.name}\n${message.email}${
    message.order ? `\nOrder number: ${message.order}` : ''
  }`;
  return `mailto:${message.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function ContactPage() {
  const { user } = useAuth();
  const initialForm = {
    name: user?.name || '',
    email: user?.email || '',
    topic: 'general',
    order: '',
    message: '',
  };
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(null);
  const successHeadingRef = useRef(null);

  // When the tall form is replaced by the shorter success panel, bring the
  // confirmation back into view and move focus to its heading.
  useEffect(() => {
    if (!submitted) return;
    const card = document.getElementById('contact-form');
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
    const element = document.getElementById(`contact-${field}`);
    if (element) element.focus();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validateContact(form);
    const errorFields = Object.keys(nextErrors);
    if (errorFields.length) {
      setErrors({ ...nextErrors, form: 'Please fix the highlighted fields and try again.' });
      focusField(errorFields[0]);
      return;
    }

    const to = TOPIC_EMAILS[form.topic] || SUPPORT_CONTACTS.support;
    const reference = `BDS-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    setSubmitted({
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      order: form.order.trim(),
      message: form.message.trim(),
      to,
      reference,
    });
    setErrors({});
  };

  const resetForm = () => {
    setSubmitted(null);
    setErrors({});
    setForm({
      name: user?.name || '',
      email: user?.email || '',
      topic: 'general',
      order: '',
      message: '',
    });
  };

  const errorCount = Object.keys(errors).filter((key) => key !== 'form').length;

  return (
    <div className="info-page contact-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Contact Us' }]} />

        <PageHero
          icon={Mail}
          eyebrow="Contact Us"
          title="We’re here to help,"
          accent="around the clock"
          subtitle="Questions about an exam, an order or a refund? Send us a message and our support team will get back to you within 4 business hours."
          actions={
            <>
              <a href="#contact-form" className="btn btn-accent btn-lg">
                Send a message <ArrowDown size={17} />
              </a>
              <Link to="/faqs" className="btn btn-ghost-light btn-lg">
                Read the FAQs <ArrowRight size={17} />
              </Link>
            </>
          }
          aside={
            <div className="hero-glass">
              <div className="hero-glass-head">
                <span className="hero-glass-icon">
                  <Headset size={18} />
                </span>
                <div>
                  <strong>Support hours & response time</strong>
                  <span>Real people, never a bot loop</span>
                </div>
              </div>
              <ul className="hero-fact-list">
                <li>
                  <span className="hero-fact-icon">
                    <Clock3 size={16} />
                  </span>
                  <div>
                    <strong>Mon–Sat · GMT 0:00–15:00</strong>
                    <span>Our working hours</span>
                  </div>
                </li>
                <li>
                  <span className="hero-fact-icon">
                    <Headset size={16} />
                  </span>
                  <div>
                    <strong>24/7 backend support</strong>
                    <span>Product and order queries always welcome</span>
                  </div>
                </li>
                <li>
                  <span className="hero-fact-icon">
                    <Mail size={16} />
                  </span>
                  <div>
                    <strong>Within 4 business hours</strong>
                    <span>Typical reply to every message</span>
                  </div>
                </li>
              </ul>
            </div>
          }
        />

        <div className="contact-layout">
          <aside className="contact-channels" aria-label="Contact options">
            <div className="contact-channels-card">
              <span className="eyebrow">Mail us directly</span>
              <h2>Pick the inbox that fits your question</h2>
              <p className="contact-channels-lead">
                Before you write, our <Link to="/faqs">FAQs</Link> may already have your answer.
                Otherwise, choose the team below and we’ll take it from there.
              </p>
              <ul className="contact-channel-list">
                {CHANNELS.map((channel) => {
                  const ChannelIcon = channel.icon;
                  return (
                    <li className="contact-channel" key={channel.email}>
                      <span className={`icon-tile tone-${channel.tone}`}>
                        <ChannelIcon size={20} />
                      </span>
                      <div className="contact-channel-body">
                        <span className="contact-channel-label">{channel.label}</span>
                        <a className="contact-channel-email" href={`mailto:${channel.email}`}>
                          {channel.email}
                        </a>
                        <p>{channel.text}</p>
                        {channel.extra ? (
                          <Link className="text-link" to={channel.extra.to}>
                            {channel.extra.label} <ArrowRight size={14} />
                          </Link>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="contact-quick-card">
              <span className="contact-quick-icon">
                <Sparkles size={18} />
              </span>
              <div>
                <strong>Looking for a quick answer?</strong>
                <div className="contact-quick-links">
                  <Link to="/faqs">Help Center</Link>
                  <Link to="/guarantee">Guarantee &amp; Refund Policy</Link>
                  <Link to="/vendors">Browse exams</Link>
                </div>
              </div>
            </div>
          </aside>

          <section className="contact-form-card" id="contact-form" aria-labelledby="contact-form-title">
            {submitted ? (
              <div className="contact-success" role="status">
                <span className="contact-success-icon">
                  <CheckCircle2 size={32} />
                </span>
                <span className="eyebrow">Message ready</span>
                <h2 id="contact-form-title" ref={successHeadingRef} tabIndex={-1}>
                  Thanks, {submitted.name.split(' ')[0]} — your message is ready to send
                </h2>
                <p className="contact-success-lead">
                  This design preview does not send email from a server, so we’ve prepared your
                  message and addressed it to <strong>{submitted.to}</strong>. Open it in your email
                  app to send it from your own inbox.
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
                    <dt>Topic</dt>
                    <dd>{topicLabelOf(submitted.topic)}</dd>
                  </div>
                  <div>
                    <dt>Reply to</dt>
                    <dd>{submitted.email}</dd>
                  </div>
                </dl>
                <div className="contact-success-message">
                  <span>Your message</span>
                  <p>{submitted.message}</p>
                </div>
                <div className="inline-actions contact-success-actions">
                  <a className="btn btn-accent btn-lg" href={buildMailto(submitted)}>
                    <Mail size={17} /> Open in email app
                  </a>
                  <button type="button" className="btn btn-outline btn-lg" onClick={resetForm}>
                    Send another message
                  </button>
                </div>
                <p className="contact-success-note">
                  Please check your spam or junk folder if you do not see our reply in your inbox.
                </p>
              </div>
            ) : (
              <>
                <div className="contact-form-head">
                  <span className="contact-form-icon">
                    <Send size={20} />
                  </span>
                  <div>
                    <h2 id="contact-form-title">Send us a message</h2>
                    <p>Fields marked with * are required. We usually reply within 4 business hours.</p>
                  </div>
                </div>

                <div className="contact-demo-note">
                  <Sparkles size={16} aria-hidden="true" />
                  <p>
                    <strong>Design preview:</strong> this form validates your details and prepares an
                    email for you to send — no message is transmitted from this page.
                  </p>
                </div>

                <form className="contact-form" onSubmit={handleSubmit} noValidate>
                  {errors.form ? (
                    <div className="form-error" role="alert">
                      <AlertCircle size={16} aria-hidden="true" />
                      <span>
                        {errors.form} {errorCount ? `(${errorCount} ${errorCount === 1 ? 'field' : 'fields'})` : ''}
                      </span>
                    </div>
                  ) : null}

                  <div className="contact-fields">
                    <label className={`field ${errors.name ? 'has-error' : ''}`}>
                      <span>Full name *</span>
                      <input
                        id="contact-name"
                        type="text"
                        autoComplete="name"
                        placeholder="e.g. Ayesha Khan"
                        value={form.name}
                        onChange={(event) => setField('name', event.target.value)}
                        aria-invalid={errors.name ? 'true' : undefined}
                        aria-describedby={errors.name ? 'contact-name-error' : undefined}
                      />
                      {errors.name ? (
                        <small className="field-error" id="contact-name-error" role="alert">
                          {errors.name}
                        </small>
                      ) : null}
                    </label>

                    <label className={`field ${errors.email ? 'has-error' : ''}`}>
                      <span>Email address *</span>
                      <input
                        id="contact-email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={(event) => setField('email', event.target.value)}
                        aria-invalid={errors.email ? 'true' : undefined}
                        aria-describedby={errors.email ? 'contact-email-error' : undefined}
                      />
                      {errors.email ? (
                        <small className="field-error" id="contact-email-error" role="alert">
                          {errors.email}
                        </small>
                      ) : null}
                    </label>

                    <label className={`field ${errors.topic ? 'has-error' : ''}`}>
                      <span>Topic *</span>
                      <select
                        id="contact-topic"
                        value={form.topic}
                        onChange={(event) => setField('topic', event.target.value)}
                        aria-invalid={errors.topic ? 'true' : undefined}
                      >
                        {CONTACT_TOPICS.map((topic) => (
                          <option value={topic.value} key={topic.value}>
                            {topic.label}
                          </option>
                        ))}
                      </select>
                      {errors.topic ? (
                        <small className="field-error" role="alert">
                          {errors.topic}
                        </small>
                      ) : null}
                    </label>

                    <label className="field">
                      <span>Order number (optional)</span>
                      <input
                        id="contact-order"
                        type="text"
                        placeholder="e.g. BDS-10482"
                        value={form.order}
                        onChange={(event) => setField('order', event.target.value)}
                      />
                    </label>
                  </div>

                  <label className={`field contact-message-field ${errors.message ? 'has-error' : ''}`}>
                    <span>
                      Message *
                      <em>{form.message.length}/1200</em>
                    </span>
                    <textarea
                      id="contact-message"
                      rows={6}
                      maxLength={1200}
                      placeholder="Tell us what you need help with — include the exam name and any order details if relevant."
                      value={form.message}
                      onChange={(event) => setField('message', event.target.value)}
                      aria-invalid={errors.message ? 'true' : undefined}
                      aria-describedby={errors.message ? 'contact-message-error' : undefined}
                    />
                    {errors.message ? (
                      <small className="field-error" id="contact-message-error" role="alert">
                        {errors.message}
                      </small>
                    ) : null}
                  </label>

                  <button type="submit" className="btn btn-accent btn-lg btn-block contact-submit">
                    <Send size={17} /> Send Message
                  </button>
                  <p className="contact-form-foot">
                    Prefer email? Write to{' '}
                    <a href={`mailto:${SUPPORT_CONTACTS.support}`}>{SUPPORT_CONTACTS.support}</a>. Also
                    check your spam or junk folder if you do not see our reply.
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
                Explore {TOTAL_EXAMS.toLocaleString()} exam packs from {TOTAL_VENDORS} certification
                vendors — every exam includes a free demo quiz and detailed explanations.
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
