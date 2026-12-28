import { Link } from 'react-router-dom';
import { Clock3, Mail, ShieldCheck } from 'lucide-react';
import Logo from './Logo.jsx';
import { useFreeQuizPicker } from './FreeQuizPicker.jsx';
import { BRAND, FOOTER } from '../data/siteData.js';
import { getExamShortName, getRecentUpdatedExams } from '../data/index.js';

export default function Footer() {
  const openQuizPicker = useFreeQuizPicker();
  const latestExams = getRecentUpdatedExams(5);

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo light />
            <p>{BRAND.description}</p>
            <div className="footer-trust">
              <span>
                <ShieldCheck size={15} /> SSL secured checkout
              </span>
              <span>
                <Clock3 size={15} /> 24/7 support
              </span>
            </div>
          </div>

          <div className="footer-col">
            <h3>Updated Exam Dumps</h3>
            <ul className="footer-list footer-updates">
              {latestExams.map((exam) => (
                <li key={exam.slug}>
                  <Link to={`/exam/${exam.slug}`}>{getExamShortName(exam)}</Link>
                  <span>{exam.updated}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h3>Useful Links</h3>
            <ul className="footer-list">
              {FOOTER.usefulLinks.map((link) => (
                <li key={link.label}>
                  {link.to ? (
                    <Link to={link.to}>{link.label}</Link>
                  ) : (
                    <a href={link.href} target="_blank" rel="noreferrer">
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col footer-contact">
            <h3>Contact Us</h3>
            <p>
              <strong>Our Working Time:</strong>
              <br />
              {FOOTER.workingTime}
            </p>
            <p className="footer-support">
              <strong>Support:</strong>{' '}
              <a href="https://www.braindumpsstore.com/contact" target="_blank" rel="noreferrer">
                <Mail size={14} /> Contact now
              </a>
            </p>
            <p>{FOOTER.supportText}</p>
          </div>
        </div>

        <div className="footer-bottom">
          <p>{FOOTER.copyright}</p>
          <div className="footer-bottom-links">
            <Link to="/vendors">All Vendors</Link>
            <button type="button" onClick={() => openQuizPicker()}>
              Free Demo Quiz
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
