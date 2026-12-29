import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Headset,
  LifeBuoy,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import Icon from '../components/Icon.jsx';
import PageHero from '../components/PageHero.jsx';
import { useFreeQuizPicker } from '../components/FreeQuizPicker.jsx';
import { ABOUT_FORMATS, ABOUT_PILLARS, ABOUT_PROCESS } from '../data/infoPages.js';
import { HERO } from '../data/siteData.js';
import { TOTAL_EXAMS, TOTAL_VENDORS } from '../data/index.js';

const RESOURCE_CARDS = [
  {
    icon: LifeBuoy,
    title: 'Help Center',
    text: 'Quick answers to common questions about formats, updates, payments and security.',
    to: '/faqs',
    cta: 'Browse FAQs',
  },
  {
    icon: ShieldCheck,
    title: 'Guarantee & Refund Policy',
    text: 'See how our money-back promise works, what is covered and how to submit a claim.',
    to: '/guarantee',
    cta: 'Read the policy',
  },
  {
    icon: Headset,
    title: 'Contact Us',
    text: 'Questions about an exam or an order? Our team replies within 4 business hours.',
    to: '/contact',
    cta: 'Get in touch',
  },
];

export default function AboutPage() {
  const openQuizPicker = useFreeQuizPicker();
  const learnerStat = HERO.stats[0];
  const experienceStat = HERO.stats[1];

  return (
    <div className="info-page about-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'About Us' }]} />

        <PageHero
          icon={Sparkles}
          eyebrow="About BrainDumpsStore"
          title="Helping professionals pass,"
          accent="one exam at a time"
          subtitle="Since 2012, BrainDumpsStore has helped over 50,000 learners prepare for certification exams with expert-reviewed questions, realistic practice tests and a free demo quiz on every exam."
          actions={
            <>
              <Link to="/vendors" className="btn btn-accent btn-lg">
                Explore all vendors <ArrowRight size={17} />
              </Link>
              <button type="button" className="btn btn-ghost-light btn-lg" onClick={() => openQuizPicker()}>
                <PlayCircle size={17} /> Start a Free Quiz
              </button>
            </>
          }
          aside={
            <div className="hero-glass">
              <div className="hero-glass-head">
                <span className="hero-glass-icon">
                  <Sparkles size={18} />
                </span>
                <div>
                  <strong>BrainDumpsStore in numbers</strong>
                  <span>Updated for the 2026–27 exam season</span>
                </div>
              </div>
              <div className="hero-stat-grid">
                <div className="hero-stat">
                  <strong>{TOTAL_VENDORS}</strong>
                  <span>Certification vendors</span>
                </div>
                <div className="hero-stat">
                  <strong>{TOTAL_EXAMS.toLocaleString('en-US')}</strong>
                  <span>Exam packs</span>
                </div>
                <div className="hero-stat">
                  <strong>{learnerStat.value}</strong>
                  <span>Satisfied learners</span>
                </div>
                <div className="hero-stat">
                  <strong>{experienceStat.value}</strong>
                  <span>Of exam prep experience</span>
                </div>
              </div>
              <p className="hero-glass-note">
                <CheckCircle2 size={15} /> Every exam includes a free demo quiz before you buy.
              </p>
            </div>
          }
        />

        <section className="about-story">
          <div className="about-story-copy">
            <span className="eyebrow">Who we are</span>
            <h2>Built to replace crowded, outdated question banks</h2>
            <p>
              You can find practice exams from plenty of companies, but too often they are bloated
              with irrelevant questions that waste your study time — and still leave you unsure on
              exam day. BrainDumpsStore takes the opposite approach: focused question sets that are
              written by subject-matter experts and refreshed whenever vendors change their exams.
            </p>
            <p>
              Every question bank starts with an in-depth analysis of the official vendor syllabus.
              We then validate coverage, clarity and difficulty so your preparation feels like the
              real thing, without the noise. Our goal is simple: help you walk into the testing
              centre prepared and confident.
            </p>
            <div className="about-story-actions">
              <Link to="/vendors" className="btn btn-primary">
                Browse the exam catalog <ArrowRight size={16} />
              </Link>
              <Link to="/faqs" className="btn btn-outline">
                Read the FAQs
              </Link>
            </div>
          </div>

          <aside className="about-commit-card">
            <span className="about-commit-glow" aria-hidden="true" />
            <span className="eyebrow eyebrow-light">Our commitment</span>
            <h3>Preparation you can trust — backed by our guarantee.</h3>
            <p>
              Every purchase comes with 90 days of free updates, responsive 24/7 support and a
              clearly published refund policy.
            </p>
            <ul className="about-commit-list">
              {[
                'Expert-reviewed question banks',
                'Free demo quiz on every exam',
                '90 days of free updates included',
                '24/7 support and a transparent refund policy',
              ].map((item) => (
                <li key={item}>
                  <CheckCircle2 size={17} /> {item}
                </li>
              ))}
            </ul>
            <Link to="/guarantee" className="btn btn-accent">
              Read the guarantee <ArrowRight size={16} />
            </Link>
          </aside>
        </section>

        <section className="about-section">
          <div className="section-head section-head-center about-section-head">
            <div>
              <span className="eyebrow">What we stand for</span>
              <h2>Four principles behind every question we publish</h2>
              <p>
                The same standards shape every exam pack in the catalog, from the free demo to the
                full practice test.
              </p>
            </div>
          </div>
          <div className="about-pillar-grid">
            {ABOUT_PILLARS.map((pillar) => (
              <article className="about-pillar-card" key={pillar.title}>
                <span className="icon-circle">
                  <Icon name={pillar.icon} size={21} />
                </span>
                <h3>{pillar.title}</h3>
                <p>{pillar.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="about-section about-formats-panel">
          <div className="section-head">
            <div>
              <span className="eyebrow">What you get</span>
              <h2>Four ways to prepare — pick what fits your routine</h2>
              <p>
                Each exam is available in the formats below. Mix and match, or choose the Bundle for
                the best value on two formats.
              </p>
            </div>
            <Link to="/vendors" className="btn btn-outline">
              Compare on an exam page <ArrowRight size={16} />
            </Link>
          </div>
          <div className="about-format-grid">
            {ABOUT_FORMATS.map((format) => (
              <article
                className={`about-format-card ${format.id === 'bundle' ? 'is-featured' : ''}`}
                key={format.id}
              >
                <div className="about-format-top">
                  <span className={`icon-tile tone-${format.id === 'bundle' ? 'orange' : 'navy'}`}>
                    <Icon name={format.icon} size={20} />
                  </span>
                  <div className="about-format-price">
                    <strong>${format.price}</strong>
                    <span>one-time</span>
                  </div>
                </div>
                {format.id === 'bundle' ? <span className="pill pill-orange">Best value · Save $35</span> : null}
                <h3>{format.name}</h3>
                <span className="about-format-tagline">{format.tagline}</span>
                <p>{format.text}</p>
                <span className="about-format-note">
                  <CheckCircle2 size={14} /> 90 days of free updates included
                </span>
              </article>
            ))}
          </div>
        </section>

        <section className="about-section">
          <div className="section-head section-head-center about-section-head">
            <div>
              <span className="eyebrow">How our content is built</span>
              <h2>From official syllabus to your screen</h2>
              <p>
                A repeatable four-step process keeps our material accurate, current and genuinely
                useful for exam day.
              </p>
            </div>
          </div>
          <div className="about-process-grid">
            {ABOUT_PROCESS.map((item) => (
              <article className="about-process-card" key={item.step}>
                <span className="about-process-number" aria-hidden="true">
                  {item.step}
                </span>
                <span className="about-process-label">Step {item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="about-section">
          <div className="about-resource-grid">
            {RESOURCE_CARDS.map((card) => {
              const CardIcon = card.icon;
              return (
                <Link to={card.to} className="about-resource-card" key={card.to}>
                  <span className="icon-tile tone-orange">
                    <CardIcon size={20} />
                  </span>
                  <h3>{card.title}</h3>
                  <p>{card.text}</p>
                  <span className="text-link">
                    {card.cta} <ArrowRight size={14} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="section cta-section info-cta-section">
          <div className="cta-panel">
            <div className="cta-copy">
              <span className="eyebrow eyebrow-light">Try before you buy</span>
              <h2>See the BrainDumpsStore difference for yourself</h2>
              <p>
                Every exam starts with a free demo quiz and detailed explanations. Pick your
                certification, try the questions, and prepare with confidence.
              </p>
            </div>
            <div className="cta-actions">
              <button type="button" className="btn btn-accent btn-lg" onClick={() => openQuizPicker()}>
                Start a Free Quiz <ArrowRight size={18} />
              </button>
              <Link to="/vendors" className="btn btn-ghost-light">
                Browse All Vendors
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
