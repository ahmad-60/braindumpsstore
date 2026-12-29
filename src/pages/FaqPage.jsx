import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Clock3,
  Compass,
  CreditCard,
  Layers,
  LifeBuoy,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import PageHero from '../components/PageHero.jsx';
import { useFreeQuizPicker } from '../components/FreeQuizPicker.jsx';
import { FAQ_CATEGORIES, FAQ_ITEMS } from '../data/infoPages.js';

const CATEGORY_ICONS = {
  general: Compass,
  support: RefreshCw,
  payment: CreditCard,
  security: ShieldCheck,
  misc: Sparkles,
};

function matchesQuery(item, normalizedQuery) {
  if (!normalizedQuery) return true;
  const category = FAQ_CATEGORIES.find((entry) => entry.id === item.category);
  const haystack = `${item.q} ${item.a} ${category?.label || ''}`.toLowerCase();
  return normalizedQuery
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term));
}

function firstItemFor(categoryId) {
  return FAQ_ITEMS.find((item) => categoryId === 'all' || item.category === categoryId) || null;
}

export default function FaqPage() {
  const openQuizPicker = useFreeQuizPicker();
  const [activeCategory, setActiveCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [openIds, setOpenIds] = useState(() => new Set([FAQ_ITEMS[0].id]));

  const normalizedQuery = query.trim().toLowerCase();

  const categoryCounts = useMemo(() => {
    const counts = { all: FAQ_ITEMS.length };
    FAQ_CATEGORIES.forEach((category) => {
      counts[category.id] = FAQ_ITEMS.filter((item) => item.category === category.id).length;
    });
    return counts;
  }, []);

  const filteredItems = useMemo(
    () =>
      FAQ_ITEMS.filter(
        (item) =>
          (activeCategory === 'all' || item.category === activeCategory) &&
          matchesQuery(item, normalizedQuery)
      ),
    [activeCategory, normalizedQuery]
  );

  const groups = useMemo(
    () =>
      FAQ_CATEGORIES.map((category) => ({
        ...category,
        items: filteredItems.filter((item) => item.category === category.id),
      })).filter((group) => group.items.length > 0),
    [filteredItems]
  );

  // While searching, expand every matching answer so the user sees the context.
  useEffect(() => {
    if (!normalizedQuery) return;
    setOpenIds(new Set(filteredItems.map((item) => item.id)));
  }, [filteredItems, normalizedQuery]);

  const resetOpenFor = (categoryId) => {
    const first = firstItemFor(categoryId);
    setOpenIds(new Set(first ? [first.id] : []));
  };

  const selectCategory = (categoryId) => {
    setActiveCategory(categoryId);
    resetOpenFor(categoryId);
  };

  const clearSearch = () => {
    setQuery('');
    resetOpenFor(activeCategory);
  };

  const handleQueryChange = (value) => {
    setQuery(value);
    if (!value.trim()) resetOpenFor(activeCategory);
  };

  const toggleItem = (id) => {
    setOpenIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const hasFilters = activeCategory !== 'all' || normalizedQuery.length > 0;

  return (
    <div className="info-page faq-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'FAQs' }]} />

        <PageHero
          icon={LifeBuoy}
          eyebrow="Help Center"
          title="Frequently Asked"
          accent="Questions"
          subtitle="Everything you need to know about BrainDumpsStore exam prep, formats, updates, payments, security and support — answered in one place."
          actions={
            <>
              <a href="#faq-board" className="btn btn-accent btn-lg">
                Browse answers <ArrowDown size={17} />
              </a>
              <Link to="/contact" className="btn btn-ghost-light btn-lg">
                Contact support <ArrowRight size={17} />
              </Link>
            </>
          }
          aside={
            <div className="hero-glass">
              <div className="hero-glass-head">
                <span className="hero-glass-icon">
                  <LifeBuoy size={18} />
                </span>
                <div>
                  <strong>Support at a glance</strong>
                  <span>Real people, ready to help</span>
                </div>
              </div>
              <ul className="hero-fact-list">
                <li>
                  <span className="hero-fact-icon">
                    <Layers size={16} />
                  </span>
                  <div>
                    <strong>{FAQ_ITEMS.length} answers</strong>
                    <span>Across {FAQ_CATEGORIES.length} help topics</span>
                  </div>
                </li>
                <li>
                  <span className="hero-fact-icon">
                    <Clock3 size={16} />
                  </span>
                  <div>
                    <strong>Within 4 business hours</strong>
                    <span>Typical reply from our support team</span>
                  </div>
                </li>
                <li>
                  <span className="hero-fact-icon">
                    <ShieldCheck size={16} />
                  </span>
                  <div>
                    <strong>24/7 backend support</strong>
                    <span>For product and order questions</span>
                  </div>
                </li>
              </ul>
            </div>
          }
        />

        <section className="faq-board" id="faq-board" aria-label="Search and filter frequently asked questions">
          <div className="faq-search-row">
            <div className="faq-search">
              <Search size={19} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => handleQueryChange(event.target.value)}
                placeholder="Search answers — try “refund”, “updates” or “bundle”"
                aria-label="Search frequently asked questions"
              />
              {query ? (
                <button
                  type="button"
                  className="faq-search-clear"
                  onClick={clearSearch}
                  aria-label="Clear FAQ search"
                >
                  <X size={16} />
                </button>
              ) : null}
            </div>
            <p className="faq-result-count" role="status">
              Showing <strong>{filteredItems.length}</strong> of {FAQ_ITEMS.length} answers
            </p>
          </div>

          <div className="faq-tabs" role="group" aria-label="Filter questions by topic">
            <button
              type="button"
              className={`faq-tab ${activeCategory === 'all' ? 'active' : ''}`}
              aria-pressed={activeCategory === 'all'}
              onClick={() => selectCategory('all')}
            >
              <Layers size={15} /> All topics
              <span className="faq-tab-count">{categoryCounts.all}</span>
            </button>
            {FAQ_CATEGORIES.map((category) => {
              const CategoryIcon = CATEGORY_ICONS[category.id] || Sparkles;
              return (
                <button
                  key={category.id}
                  type="button"
                  className={`faq-tab ${activeCategory === category.id ? 'active' : ''}`}
                  aria-pressed={activeCategory === category.id}
                  onClick={() => selectCategory(category.id)}
                >
                  <CategoryIcon size={15} /> {category.shortLabel}
                  <span className="faq-tab-count">{categoryCounts[category.id]}</span>
                </button>
              );
            })}
          </div>
        </section>

        {filteredItems.length ? (
          <div className="faq-groups">
            {groups.map((group) => {
              const GroupIcon = CATEGORY_ICONS[group.id] || Sparkles;
              return (
                <section className="faq-group" key={group.id} aria-labelledby={`faq-group-${group.id}`}>
                  <div className="faq-group-head">
                    <span className="faq-group-icon">
                      <GroupIcon size={19} />
                    </span>
                    <div className="faq-group-copy">
                      <h2 id={`faq-group-${group.id}`}>{group.label}</h2>
                      <p>{group.blurb}</p>
                    </div>
                    <span className="count-pill">
                      {group.items.length} {group.items.length === 1 ? 'answer' : 'answers'}
                    </span>
                  </div>

                  <div className="faq-list">
                    {group.items.map((item) => {
                      const isOpen = openIds.has(item.id);
                      return (
                        <article className={`faq-item ${isOpen ? 'open' : ''}`} key={item.id}>
                          <h3 className="faq-q-wrap">
                            <button
                              type="button"
                              id={`faq-q-${item.id}`}
                              className="faq-q"
                              aria-expanded={isOpen}
                              aria-controls={`faq-a-${item.id}`}
                              onClick={() => toggleItem(item.id)}
                            >
                              <span className="faq-q-badge" aria-hidden="true">
                                Q
                              </span>
                              <span className="faq-q-text">{item.q}</span>
                              <span className="faq-q-icon" aria-hidden="true">
                                <ChevronDown size={18} />
                              </span>
                            </button>
                          </h3>
                          {isOpen ? (
                            <div
                              className="faq-a"
                              id={`faq-a-${item.id}`}
                              role="region"
                              aria-labelledby={`faq-q-${item.id}`}
                            >
                              <span className="faq-a-badge" aria-hidden="true">
                                A
                              </span>
                              <div className="faq-a-body">
                                <p>{item.a}</p>
                                {item.links?.length ? (
                                  <div className="faq-a-links">
                                    {item.links.map((link) => (
                                      <Link className="text-link" to={link.to} key={link.to + link.label}>
                                        {link.label} <ArrowRight size={14} />
                                      </Link>
                                    ))}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="empty-state faq-empty">
            <span className="empty-icon">
              <Search size={26} />
            </span>
            <span className="eyebrow">No matching answers</span>
            <h2>We couldn’t find an answer for “{query.trim()}”</h2>
            <p>
              Try a shorter phrase or a different topic. If you still need help, our support team will
              get back to you within 4 business hours.
            </p>
            <div className="inline-actions">
              <button type="button" className="btn btn-primary" onClick={clearSearch}>
                Clear search
              </button>
              {activeCategory !== 'all' ? (
                <button type="button" className="btn btn-outline" onClick={() => selectCategory('all')}>
                  View all topics
                </button>
              ) : null}
              <Link to="/contact" className="btn btn-outline">
                Contact support <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        )}

        {hasFilters && filteredItems.length ? (
          <div className="faq-filter-foot">
            <span>
              Filtered to {activeCategory === 'all' ? 'all topics' : FAQ_CATEGORIES.find((c) => c.id === activeCategory)?.label}
              {normalizedQuery ? ` matching “${query.trim()}”` : ''}
            </span>
            {normalizedQuery ? (
              <button type="button" className="text-link" onClick={clearSearch}>
                Clear search
              </button>
            ) : null}
            {activeCategory !== 'all' ? (
              <button type="button" className="text-link" onClick={() => selectCategory('all')}>
                Show all topics
              </button>
            ) : null}
          </div>
        ) : null}

        <section className="section cta-section info-cta-section">
          <div className="cta-panel">
            <div className="cta-copy">
              <span className="eyebrow eyebrow-light">Still need a hand?</span>
              <h2>Can’t find the answer you’re looking for?</h2>
              <p>
                Our support team is available 24/7 and replies to product and order questions within
                4 business hours. Or jump straight into a free demo quiz and see the material for
                yourself.
              </p>
            </div>
            <div className="cta-actions">
              <button type="button" className="btn btn-accent btn-lg" onClick={() => openQuizPicker()}>
                Start a Free Quiz <ArrowRight size={18} />
              </button>
              <Link to="/contact" className="btn btn-ghost-light">
                Contact Support
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
