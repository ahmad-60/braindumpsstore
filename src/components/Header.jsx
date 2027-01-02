import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronRight,
  Menu,
  Search,
  ShoppingCart,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import Logo from './Logo.jsx';
import { useFreeQuizPicker } from './FreeQuizPicker.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { PROMO, TOP_VENDOR_LINKS } from '../data/siteData.js';
import { resolveSearchTarget } from '../data/index.js';

const navClass = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link');

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const openQuizPicker = useFreeQuizPicker();
  const { user } = useAuth();
  const { count, lastExamSlug } = useCart();
  const cartPath = `/exam/${lastExamSlug}/cart`;
  const firstName = user?.name?.split(/\s+/)[0] || '';
  const accountLabel = user ? `Hi, ${firstName}` : 'Sign in / Register';
  const mobileAccountLabel = user ? `Hi, ${firstName} — My Account` : 'Sign in / Register';

  const onSearch = (event) => {
    event.preventDefault();
    const q = query.trim();
    if (!q) {
      navigate('/vendors');
      return;
    }
    navigate(resolveSearchTarget(q).to);
    setQuery('');
    closeMenu();
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header-wrap">
      <div className="promo-bar">
        {['a', 'b', 'c', 'd', 'e', 'f'].map((star) => (
          <span key={star} className={`promo-ornament promo-ornament-${star}`} aria-hidden="true">
            {star === 'b' || star === 'e' ? '✧' : '✦'}
          </span>
        ))}
        <div className="container promo-inner">
          <span className="promo-copy">
            <span className="promo-spark" aria-hidden="true">
              <Sparkles size={16} />
            </span>{' '}
            <strong className="promo-highlight">{PROMO.highlight}</strong> – {PROMO.text}{' '}
            <strong>Coupon code:</strong> <span className="promo-code">{PROMO.coupon}</span>
            <span className="promo-spark promo-spark-end" aria-hidden="true">
              <Sparkles size={14} />
            </span>
          </span>
        </div>
      </div>

      <div className="utility-bar">
        <div className="container utility-inner">
          <nav aria-label="Top vendors" className="utility-links">
            {TOP_VENDOR_LINKS.map((item) => (
              <Link key={item.slug} to={`/vendor/${item.slug}`}>
                {item.label}
              </Link>
            ))}
            <Link to="/vendors" className="utility-all">
              See All Products
            </Link>
          </nav>
        </div>
      </div>

      <div className="main-header">
        <div className="container header-inner">
          <Logo onClick={closeMenu} />

          <nav className="main-nav" aria-label="Main navigation">
            <NavLink to="/" end className={navClass}>
              Home
            </NavLink>
            <NavLink to="/vendors" className={navClass}>
              All Vendors
            </NavLink>
            <button
              type="button"
              className="nav-link nav-link-quiz"
              onClick={() => openQuizPicker()}
            >
              <BookOpen size={15} /> Free Quiz
            </button>
            <NavLink to="/faqs" className={navClass}>
              FAQs
            </NavLink>
            <NavLink to="/request-exam" className={navClass}>
              Request an Exam
            </NavLink>
            <NavLink to="/contact" className={navClass}>
              Contact Us
            </NavLink>
          </nav>

          <div className="header-actions">
            <Link to={cartPath} className="cart-link" aria-label={`My cart, ${count} items`}>
              <ShoppingCart size={18} />
              <span className="cart-label">My Cart</span>
              <span className="cart-count">{count}</span>
            </Link>
            <Link
              to="/register"
              className={`signin-link${user ? ' is-user' : ''}`}
              aria-label={user ? `My account, signed in as ${user.name}` : 'Sign in or register'}
            >
              <UserRound size={16} />
              <span>{accountLabel}</span>
            </Link>
            <button
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div className="mobile-menu">
            <nav className="mobile-nav" aria-label="Mobile navigation">
              <Link to="/" onClick={closeMenu}>
                Home <ChevronRight size={16} />
              </Link>
              <Link to="/vendors" onClick={closeMenu}>
                All Vendors <ChevronRight size={16} />
              </Link>
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  openQuizPicker();
                }}
              >
                Free Demo Quiz <ChevronRight size={16} />
              </button>
              <Link to="/faqs" onClick={closeMenu}>
                FAQs <ChevronRight size={16} />
              </Link>
              <Link to="/request-exam" onClick={closeMenu}>
                Request an Exam <ChevronRight size={16} />
              </Link>
              <Link to="/contact" onClick={closeMenu}>
                Contact Us <ChevronRight size={16} />
              </Link>
              <Link to="/register" onClick={closeMenu} className="mobile-account-link">
                <span>
                  <UserRound size={16} /> {mobileAccountLabel}
                </span>
                <ChevronRight size={16} />
              </Link>
              <Link to={cartPath} onClick={closeMenu} className="mobile-cart-link">
                <span>
                  <ShoppingCart size={16} /> My Cart ({count})
                </span>
                <ChevronRight size={16} />
              </Link>
            </nav>
          </div>
        ) : null}
      </div>

      <div className="search-band">
        <div className="container">
          <form className="search-form" onSubmit={onSearch} role="search">
            <Search size={18} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="What are you looking for..."
              aria-label="Search exams or vendors"
            />
            <button type="submit">Search</button>
          </form>
        </div>
      </div>
    </header>
  );
}
