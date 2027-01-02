import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Footer from './components/Footer.jsx';
import { FreeQuizPickerProvider } from './components/FreeQuizPicker.jsx';
import Header from './components/Header.jsx';
import ScrollManager from './components/ScrollManager.jsx';
import AboutPage from './pages/AboutPage.jsx';
import AccountPage from './pages/AccountPage.jsx';
import CartPage from './pages/CartPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import DmcaPage from './pages/DmcaPage.jsx';
import ExamPage from './pages/ExamPage.jsx';
import FaqPage from './pages/FaqPage.jsx';
import GuaranteePage from './pages/GuaranteePage.jsx';
import HomePage from './pages/HomePage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import RequestExamPage from './pages/RequestExamPage.jsx';
import VendorPage from './pages/VendorPage.jsx';
import VendorsPage from './pages/VendorsPage.jsx';
import {
  getExamBySlug,
  getVendorBySlug,
  TOTAL_VENDORS,
  vendorExists,
} from './data/index.js';

const DEFAULT_TITLE = 'BrainDumpsStore — Try Free Demo Before Purchase | Exam Dumps & Practice Tests';

const STATIC_TITLES = [
  [/^\/faqs?\/?$/, 'FAQs — Help Center & Support Answers | BrainDumpsStore'],
  [/^\/about(?:-us)?\/?$/, 'About Us — Exam Prep Experts Since 2012 | BrainDumpsStore'],
  [/^\/(?:guarantee|refund-policy)\/?$/, 'Guarantee & Refund Policy | BrainDumpsStore'],
  [/^\/dmca\/?$/, 'DMCA & Copyright Policy | BrainDumpsStore'],
  [/^\/contact(?:-us)?\/?$/, 'Contact Us — 24/7 Support | BrainDumpsStore'],
  [/^\/(?:register|login|signup)\/?$/, 'Sign In or Create Account | BrainDumpsStore'],
  [/^\/request-(?:an-)?exam\/?$/, "Request an Exam — Can't Find Your Exam? | BrainDumpsStore"],
];

function titleForPath(pathname) {
  if (/^\/$/.test(pathname)) return DEFAULT_TITLE;

  const staticTitle = STATIC_TITLES.find(([pattern]) => pattern.test(pathname));
  if (staticTitle) return staticTitle[1];

  if (/^\/vendors\/?$/.test(pathname)) {
    return `All Vendors — ${TOTAL_VENDORS} Certification Vendors | BrainDumpsStore`;
  }

  const cartMatch = pathname.match(/^\/exam\/([^/]+)\/cart\/?$/);
  if (cartMatch) {
    const exam = getExamBySlug(decodeURIComponent(cartMatch[1]));
    return exam
      ? `Add to Cart — ${exam.fullName} | BrainDumpsStore`
      : 'Product Not Found | BrainDumpsStore';
  }

  const examMatch = pathname.match(/^\/exam\/([^/]+)\/?$/);
  if (examMatch) {
    const exam = getExamBySlug(decodeURIComponent(examMatch[1]));
    return exam
      ? `${exam.fullName} Practice Questions & Free Quiz | BrainDumpsStore`
      : 'Exam Not Found | BrainDumpsStore';
  }

  const vendorMatch = pathname.match(/^\/vendor\/([^/]+)\/?$/);
  if (vendorMatch) {
    const vendorSlug = decodeURIComponent(vendorMatch[1]);
    return vendorExists(vendorSlug)
      ? `${getVendorBySlug(vendorSlug).name} Exam Dumps & Free Quizzes | BrainDumpsStore`
      : 'Vendor Not Found | BrainDumpsStore';
  }

  return 'Page Not Found | BrainDumpsStore';
}

export default function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = titleForPath(pathname);
  }, [pathname]);

  return (
    <FreeQuizPickerProvider>
      <div className="app-shell">
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <ScrollManager />
        <Header />
        <main id="main-content">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/vendors" element={<VendorsPage />} />
            <Route path="/vendor/:vendorSlug" element={<VendorPage />} />
            <Route path="/exam/:examSlug" element={<ExamPage />} />
            <Route path="/exam/:examSlug/cart" element={<CartPage />} />
            <Route path="/faqs" element={<FaqPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/about-us" element={<AboutPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/guarantee" element={<GuaranteePage />} />
            <Route path="/refund-policy" element={<GuaranteePage />} />
            <Route path="/dmca" element={<DmcaPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/contact-us" element={<ContactPage />} />
            <Route path="/request-exam" element={<RequestExamPage />} />
            <Route path="/request-an-exam" element={<RequestExamPage />} />
            <Route path="/register" element={<AccountPage />} />
            <Route path="/login" element={<AccountPage />} />
            <Route path="/signup" element={<AccountPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </FreeQuizPickerProvider>
  );
}
