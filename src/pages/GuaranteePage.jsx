import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  FileText,
  HeartHandshake,
  Mail,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import PageHero from '../components/PageHero.jsx';
import {
  GUARANTEE_DOCUMENTS,
  GUARANTEE_EXCLUSIONS,
  GUARANTEE_REQUIREMENTS,
  GUARANTEE_STEPS,
  SUPPORT_CONTACTS,
} from '../data/infoPages.js';

const STEP_ICONS = {
  study: BookOpen,
  docs: FileText,
  mail: Mail,
  refund: Award,
};

export default function GuaranteePage() {
  return (
    <div className="info-page guarantee-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'Guarantee & Refund Policy' }]} />

        <PageHero
          icon={ShieldCheck}
          eyebrow="Guarantee & Refund Policy"
          title="Pass with confidence,"
          accent="backed by our promise"
          subtitle="If you prepare with BrainDumpsStore material and still do not pass your exam, we will refund your full payment — no questions asked. Here is exactly how our guarantee works."
          actions={
            <>
              <a href="#claim-steps" className="btn btn-accent btn-lg">
                How to claim <ArrowDown size={17} />
              </a>
              <Link to="/contact" className="btn btn-ghost-light btn-lg">
                Contact support <ArrowRight size={17} />
              </Link>
            </>
          }
          aside={
            <div className="hero-glass guarantee-glass">
              <div className="guarantee-seal">
                <span className="guarantee-seal-icon">
                  <ShieldCheck size={28} />
                </span>
                <div>
                  <strong>100% Money-Back Guarantee</strong>
                  <span>Full refund if you don’t pass after preparing with us</span>
                </div>
              </div>
              <div className="hero-stat-grid">
                <div className="hero-stat">
                  <strong>7 days</strong>
                  <span>Minimum study time</span>
                </div>
                <div className="hero-stat">
                  <strong>30 days</strong>
                  <span>Claim window</span>
                </div>
                <div className="hero-stat">
                  <strong>7 days</strong>
                  <span>Refund processing</span>
                </div>
                <div className="hero-stat">
                  <strong>100%</strong>
                  <span>Payment refunded</span>
                </div>
              </div>
            </div>
          }
        />

        <section className="guarantee-promise">
          <span className="guarantee-promise-icon">
            <HeartHandshake size={28} />
          </span>
          <div className="guarantee-promise-copy">
            <span className="eyebrow">Our promise</span>
            <h2>We believe in our material — and we put our money behind it.</h2>
            <p>
              We are so confident that BrainDumpsStore material works that a failed exam after proper
              preparation means a full refund. The guarantee exists to make sure our products contain
              no flaws and deliver exactly what we promise. It does not cover mistakes made by a
              candidate, such as skipping the exam — so we have written a clear, open policy that
              protects genuine learners.
            </p>
          </div>
          <div className="guarantee-promise-tags">
            <span>
              <CheckCircle2 size={15} /> Full payment refund
            </span>
            <span>
              <CheckCircle2 size={15} /> Or swap to another exam
            </span>
            <span>
              <CheckCircle2 size={15} /> No questions asked
            </span>
          </div>
        </section>

        <section className="info-section guarantee-claim-section" id="claim-steps">
          <div className="section-head">
            <div>
              <span className="eyebrow">How to claim</span>
              <h2>Refunds in four simple steps</h2>
              <p>
                Follow the steps below and email your documents to our refunds team. Most claims are
                reviewed and resolved quickly.
              </p>
            </div>
          </div>

          <div className="guarantee-claim-grid">
            <div className="guarantee-steps-grid">
              {GUARANTEE_STEPS.map((step, index) => {
                const StepIcon = STEP_ICONS[step.icon] || FileText;
                return (
                  <article className="guarantee-step-card" key={step.title}>
                    <div className="guarantee-step-top">
                      <span className="guarantee-step-number">Step {index + 1}</span>
                      <span className="icon-circle">
                        <StepIcon size={20} />
                      </span>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </article>
                );
              })}
            </div>

            <aside className="claim-docs-card">
              <span className="claim-docs-glow" aria-hidden="true" />
              <span className="eyebrow eyebrow-light">Before you email</span>
              <h3>What to include in your claim</h3>
              <ul className="claim-docs-list">
                {GUARANTEE_DOCUMENTS.map((document) => (
                  <li key={document}>
                    <span className="claim-docs-check">
                      <CheckCircle2 size={15} />
                    </span>
                    {document}
                  </li>
                ))}
              </ul>
              <a className="btn btn-accent btn-block" href={`mailto:${SUPPORT_CONTACTS.sales}?subject=Refund%20Claim`}>
                <Mail size={16} /> Email {SUPPORT_CONTACTS.sales}
              </a>
              <p className="claim-docs-note">
                Use the subject “Refund Claim – Order #” and send from the email address linked to
                your order so we can verify it faster.
              </p>
            </aside>
          </div>
        </section>

        <section className="info-section guarantee-policy-section">
          <div className="section-head">
            <div>
              <span className="eyebrow">The fine print, made clear</span>
              <h2>What’s covered and what isn’t</h2>
              <p>
                We keep the policy transparent so genuine learners know exactly where they stand
                before they claim.
              </p>
            </div>
          </div>

          <div className="policy-grid">
            <article className="policy-card is-covered">
              <div className="policy-card-head">
                <span className="policy-icon">
                  <CheckCircle2 size={22} />
                </span>
                <div>
                  <h3>You can claim when…</h3>
                  <p>The core requirements for a valid refund request.</p>
                </div>
              </div>
              <ul className="policy-list">
                {GUARANTEE_REQUIREMENTS.map((item) => (
                  <li key={item}>
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="policy-card is-excluded">
              <div className="policy-card-head">
                <span className="policy-icon">
                  <AlertTriangle size={22} />
                </span>
                <div>
                  <h3>Not covered by the guarantee</h3>
                  <p>Claims cannot be accepted in the following situations.</p>
                </div>
              </div>
              <ul className="policy-list">
                {GUARANTEE_EXCLUSIONS.map((item) => (
                  <li key={item}>
                    <XCircle size={18} aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>

          <div className="guarantee-legal-note">
            <AlertCircle size={18} aria-hidden="true" />
            <p>
              <strong>A note on claims:</strong> BrainDumpsStore reserves all rights regarding the
              interpretation and explanation of its guarantee policy. Every claim is reviewed
              individually, and approved refunds are returned to the original payment method within 7
              business days. If you are unsure whether your exam qualifies, contact our support team
              before submitting a claim.
            </p>
          </div>
        </section>

        <section className="section cta-section info-cta-section">
          <div className="cta-panel">
            <div className="cta-copy">
              <span className="eyebrow eyebrow-light">We’re here to help</span>
              <h2>Questions about a refund or your order?</h2>
              <p>
                Our support team can check your order, confirm whether your exam is covered and walk
                you through the claim process step by step.
              </p>
            </div>
            <div className="cta-actions">
              <Link to="/contact" className="btn btn-accent btn-lg">
                Contact Support <ArrowRight size={18} />
              </Link>
              <Link to="/faqs" className="btn btn-ghost-light">
                Read the FAQs
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
