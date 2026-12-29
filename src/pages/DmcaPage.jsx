import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Bell,
  CheckCircle2,
  Copyright,
  Mail,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import PageHero from '../components/PageHero.jsx';
import { DMCA_REQUIREMENTS, DMCA_STEPS, SUPPORT_CONTACTS } from '../data/infoPages.js';

export default function DmcaPage() {
  const agentEmail = SUPPORT_CONTACTS.dmca;

  return (
    <div className="info-page dmca-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'DMCA & Copyright' }]} />

        <PageHero
          icon={Copyright}
          eyebrow="Legal & Compliance"
          title="DMCA &"
          accent="Copyright Policy"
          subtitle="BrainDumpsStore respects the intellectual property rights of others and responds promptly to valid notices of claimed copyright infringement."
          actions={
            <>
              <a href="#dmca-notice" className="btn btn-accent btn-lg">
                Notice checklist <ArrowDown size={17} />
              </a>
              <a href={`mailto:${agentEmail}`} className="btn btn-ghost-light btn-lg">
                <Mail size={16} /> Email DMCA agent
              </a>
            </>
          }
          aside={
            <div className="hero-glass dmca-agent-hero">
              <div className="hero-glass-head">
                <span className="hero-glass-icon">
                  <Copyright size={18} />
                </span>
                <div>
                  <strong>Designated Copyright Agent</strong>
                  <span>BrainDumpsStore Support</span>
                </div>
              </div>
              <a className="dmca-agent-email" href={`mailto:${agentEmail}`}>
                <Mail size={16} /> {agentEmail}
              </a>
              <ul className="hero-fact-list">
                <li>
                  <span className="hero-fact-icon">
                    <Zap size={16} />
                  </span>
                  <div>
                    <strong>Expedited review</strong>
                    <span>Valid notices are acted on promptly</span>
                  </div>
                </li>
                <li>
                  <span className="hero-fact-icon">
                    <ShieldCheck size={16} />
                  </span>
                  <div>
                    <strong>17 U.S.C. § 512(c)</strong>
                    <span>Notices handled under the DMCA safe harbour</span>
                  </div>
                </li>
              </ul>
            </div>
          }
        />

        <section className="dmca-overview-card">
          <div className="dmca-overview-copy">
            <span className="eyebrow">Our policy</span>
            <h2>We act on valid infringement notices — quickly and fairly.</h2>
            <p>
              BrainDumpsStore is built on user content contributions and respects the intellectual
              property rights of others. Per the Digital Millennium Copyright Act (DMCA), we respond
              expeditiously to claims of copyright infringement submitted to our Copyright Agent.
            </p>
            <p>
              Upon receipt of a notice alleging copyright infringement, BrainDumpsStore will take
              whatever action it deems appropriate within its sole discretion, including removing or
              disabling access to the allegedly infringing material and terminating access for
              repeat infringers of copyright-protected content. We may request additional
              information before removing any material.
            </p>
          </div>
          <ul className="dmca-highlight-list">
            <li>
              <span className="dmca-highlight-icon">
                <Zap size={18} />
              </span>
              <div>
                <strong>Expedited action</strong>
                <span>Valid notices are reviewed and acted on without delay.</span>
              </div>
            </li>
            <li>
              <span className="dmca-highlight-icon">
                <Bell size={18} />
              </span>
              <div>
                <strong>Uploader notified</strong>
                <span>The person responsible is told what was removed and why.</span>
              </div>
            </li>
            <li>
              <span className="dmca-highlight-icon">
                <ShieldCheck size={18} />
              </span>
              <div>
                <strong>Repeat infringers blocked</strong>
                <span>Accounts that repeatedly infringe lose access.</span>
              </div>
            </li>
          </ul>
        </section>

        <section className="info-section dmca-notice-section" id="dmca-notice">
          <div className="section-head">
            <div>
              <span className="eyebrow">Notice checklist</span>
              <h2>What your DMCA notice must include</h2>
              <p>
                To help us process your request quickly, include all six details below and email them
                to our designated Copyright Agent at {agentEmail}.
              </p>
            </div>
          </div>
          <div className="dmca-checklist-grid">
            {DMCA_REQUIREMENTS.map((item, index) => (
              <article className="dmca-check-card" key={item.title}>
                <div className="dmca-check-top">
                  <span className="dmca-check-number">{String(index + 1).padStart(2, '0')}</span>
                  <CheckCircle2 size={20} aria-hidden="true" />
                </div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="info-section dmca-process-section">
          <div className="dmca-process-grid">
            <div className="dmca-process-copy">
              <span className="eyebrow">What happens next</span>
              <h2>From notice to resolution</h2>
              <p className="dmca-process-lead">
                Once your complete notice reaches our Copyright Agent, here is how the process moves
                forward.
              </p>
              <ol className="dmca-steps">
                {DMCA_STEPS.map((step, index) => (
                  <li className="dmca-step" key={step.title}>
                    <span className="dmca-step-number">{index + 1}</span>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <aside className="dmca-agent-panel">
              <span className="dmca-agent-glow" aria-hidden="true" />
              <span className="eyebrow eyebrow-light">Designated agent</span>
              <h3>Send your completed notice to</h3>
              <div className="dmca-agent-block">
                <span className="dmca-agent-avatar">
                  <Copyright size={22} />
                </span>
                <div>
                  <strong>BrainDumpsStore Copyright Agent</strong>
                  <span>BrainDumpsStore Support · DMCA Notices</span>
                </div>
              </div>
              <a className="dmca-agent-mail" href={`mailto:${agentEmail}`}>
                <Mail size={17} /> {agentEmail}
              </a>
              <p className="dmca-agent-note">
                BrainDumpsStore may request additional information before removing any allegedly
                infringing material. If material is removed, we will notify the person responsible
                and may provide them with your email address so they can respond.
              </p>
              <a className="btn btn-accent btn-block" href={`mailto:${agentEmail}?subject=DMCA%20Notice`}>
                <Mail size={16} /> Email your notice
              </a>
            </aside>
          </div>
        </section>

        <section className="dmca-warning-card">
          <span className="dmca-warning-icon">
            <AlertTriangle size={22} />
          </span>
          <div>
            <h2>Please file only good-faith notices</h2>
            <p>
              Under 17 U.S.C. § 512(f), any person who knowingly materially misrepresents that
              material or activity is infringing may be liable for damages, including costs and
              attorneys’ fees. If you are unsure whether material infringes your copyright, we
              recommend speaking with a qualified attorney before filing.
            </p>
          </div>
        </section>

        <section className="section cta-section info-cta-section">
          <div className="cta-panel">
            <div className="cta-copy">
              <span className="eyebrow eyebrow-light">Need something else?</span>
              <h2>Questions about our DMCA process or a product?</h2>
              <p>
                Our support team can help with copyright questions, exam material and orders. Browse
                the FAQs for instant answers or send us a message.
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
