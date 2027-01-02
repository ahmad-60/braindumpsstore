import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Award, CalendarDays, FileText, PlayCircle, Search, X } from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import {
  TOTAL_EXAMS,
  TOTAL_VENDORS,
  searchExams,
  vendors,
  vendorCatalogCounts,
} from '../data/index.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const EXAM_SEARCH_LIMIT = 48;

function firstLetter(name = '') {
  const match = name.trim().match(/[A-Za-z]/);
  return match ? match[0].toUpperCase() : '#';
}

function initials(name = '') {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const TONE_COUNT = 6;

export default function VendorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const [query, setQuery] = useState(initialSearch);
  const [letter, setLetter] = useState('ALL');

  useEffect(() => {
    setQuery(initialSearch);
  }, [initialSearch]);

  const clearSearchParam = () => {
    if (!searchParams.has('search')) return;
    const next = new URLSearchParams(searchParams);
    next.delete('search');
    setSearchParams(next, { replace: true });
  };

  const clearSearch = () => {
    setQuery('');
    clearSearchParam();
  };

  const totals = useMemo(
    () =>
      vendors.reduce(
        (acc, vendor) => ({
          certifications: acc.certifications + (vendor.certifications || 0),
        }),
        { certifications: 0 }
      ),
    []
  );

  const availableLetters = useMemo(() => new Set(vendors.map((v) => firstLetter(v.name))), []);

  const trimmedQuery = query.trim();

  const filtered = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    return vendors.filter((vendor) => {
      const matchesQuery =
        !q || vendor.name.toLowerCase().includes(q) || vendor.slug.toLowerCase().includes(q);
      const matchesLetter = letter === 'ALL' || firstLetter(vendor.name) === letter;
      return matchesQuery && matchesLetter;
    });
  }, [trimmedQuery, letter]);

  const examMatches = useMemo(() => {
    if (!trimmedQuery) return { total: 0, items: [] };
    const all = searchExams(trimmedQuery);
    return { total: all.length, items: all.slice(0, EXAM_SEARCH_LIMIT) };
  }, [trimmedQuery]);

  const hasFilters = trimmedQuery !== '' || letter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setLetter('ALL');
    clearSearchParam();
  };

  const selectLetter = (targetLetter) => {
    const q = trimmedQuery.toLowerCase();
    const hasMatchInLetter = vendors.some((vendor) => {
      const matchesQuery =
        !q || vendor.name.toLowerCase().includes(q) || vendor.slug.toLowerCase().includes(q);
      const matchesLetter = targetLetter === 'ALL' || firstLetter(vendor.name) === targetLetter;
      return matchesQuery && matchesLetter;
    });
    // If the current search has no matches under this letter, treat the click as
    // a fresh browse action: clear the dead search and show that letter's vendors.
    if (!hasMatchInLetter) clearSearch();
    setLetter(targetLetter);
  };

  return (
    <div className="vendors-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'All Vendors' }]} />

        <section className="vendors-hero">
          <div className="vendors-hero-copy">
            <span className="eyebrow">Browse the catalog</span>
            <h1>
              All Vendors <span className="count-badge">{TOTAL_VENDORS}</span>
            </h1>
            <p>
              Explore certification vendors and jump straight to the exam dumps you need. Every vendor
              page lists its own exams with updated dates, question counts, and free demo quizzes.
            </p>
          </div>
          <div className="vendors-hero-stats">
            <div>
              <strong>{TOTAL_VENDORS}</strong>
              <span>Vendors</span>
            </div>
            <div>
              <strong>{TOTAL_EXAMS.toLocaleString()}</strong>
              <span>Exams</span>
            </div>
            <div>
              <strong>{totals.certifications.toLocaleString()}</strong>
              <span>Certifications</span>
            </div>
          </div>
        </section>

        <section className="vendor-controls" aria-label="Filter vendors">
          <div className="vendor-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search vendors, exam names or exam codes..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search vendors and exams"
            />
            {query ? (
              <button
                type="button"
                className="clear-input"
                onClick={clearSearch}
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            ) : null}
          </div>

          <div className="letter-filter" role="group" aria-label="Filter by first letter">
            <button
              type="button"
              className={`letter-btn ${letter === 'ALL' ? 'active' : ''}`}
              onClick={() => selectLetter('ALL')}
            >
              All
            </button>
            {LETTERS.map((item) => (
              <button
                key={item}
                type="button"
                className={`letter-btn ${letter === item ? 'active' : ''}`}
                onClick={() => selectLetter(item)}
                disabled={!availableLetters.has(item)}
                aria-label={`Vendors starting with ${item}`}
              >
                {item}
              </button>
            ))}
          </div>

          <div className="vendor-results-row">
            <span>
              Showing <strong>{filtered.length}</strong> of {TOTAL_VENDORS} vendors
              {trimmedQuery && examMatches.total
                ? ` · ${examMatches.total.toLocaleString()} matching exams`
                : ''}
            </span>
            {hasFilters ? (
              <button type="button" className="text-link" onClick={resetFilters}>
                Clear filters
              </button>
            ) : null}
          </div>
        </section>

        {trimmedQuery && examMatches.items.length ? (
          <section className="vendor-search-exams" aria-label="Matching exams">
            <div className="section-head section-head-compact">
              <div>
                <span className="eyebrow">Exam results</span>
                <h2>
                  Matching exams for “{trimmedQuery}”
                </h2>
              </div>
              {examMatches.total > examMatches.items.length ? (
                <span className="count-pill">
                  Top {examMatches.items.length} of {examMatches.total.toLocaleString()}
                </span>
              ) : (
                <span className="count-pill">
                  {examMatches.total} {examMatches.total === 1 ? 'exam' : 'exams'}
                </span>
              )}
            </div>
            <div className="search-exam-list">
              {examMatches.items.map((exam) => (
                <Link
                  className="search-exam-card"
                  key={exam.slug}
                  to={`/exam/${exam.slug}#quiz`}
                >
                  <div className="search-exam-main">
                    <div className="vendor-exam-badges">
                      <span className="pill pill-navy">{exam.vendorName}</span>
                      {exam.examCode ? (
                        <span className="pill pill-muted">{exam.examCode}</span>
                      ) : null}
                    </div>
                    <h3>{exam.fullName}</h3>
                    <div className="vendor-exam-meta">
                      <span>
                        <CalendarDays size={14} /> Updated {exam.updated || 'recently'}
                      </span>
                      {exam.totalQuestions ? (
                        <span>
                          <FileText size={14} /> {exam.totalQuestions} Questions
                        </span>
                      ) : null}
                      {exam.hasQuiz ? (
                        <span>
                          <PlayCircle size={14} /> Free demo quiz
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="search-exam-side">
                    <span className="related-arrow">
                      <ArrowRight size={17} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {filtered.length ? (
          <section className="vendor-grid" aria-label="Vendor list">
            {filtered.map((vendor, index) => {
              const examCount = vendorCatalogCounts[vendor.slug] ?? 0;
              return (
                <Link
                  to={`/vendor/${vendor.slug}`}
                  className="vendor-card"
                  key={vendor.slug}
                >
                  <div className="vendor-card-top">
                    <span className={`vendor-avatar avatar-tone-${index % TONE_COUNT}`}>
                      {initials(vendor.name)}
                    </span>
                    <span className="vendor-arrow">
                      <ArrowUpRight size={17} />
                    </span>
                  </div>
                  <h2>{vendor.name}</h2>
                  <div className="vendor-card-stats">
                    <span>
                      <Award size={14} /> {vendor.certifications} Certifications
                    </span>
                    <span>
                      <FileText size={14} /> {examCount} {examCount === 1 ? 'Exam' : 'Exams'}
                    </span>
                  </div>
                  <span className="vendor-card-footer">
                    See All <ArrowRight size={15} />
                  </span>
                </Link>
              );
            })}
          </section>
        ) : null}

        {!filtered.length && !(trimmedQuery && examMatches.items.length) ? (
          <div className="empty-state">
            <span className="empty-icon">
              <Search size={26} />
            </span>
            <h2>No matches found</h2>
            <p>
              We couldn&apos;t find a vendor or exam matching your search. Try another exam code,
              vendor name or clear the filters - or ask us to add the exam you need.
            </p>
            <div className="inline-actions empty-state-actions">
              <Link
                className="btn btn-accent"
                to={`/request-exam${
                  trimmedQuery ? `?exam=${encodeURIComponent(trimmedQuery)}` : ''
                }`}
              >
                Request an Exam <ArrowRight size={16} />
              </Link>
              <button type="button" className="btn btn-outline" onClick={resetFilters}>
                Reset filters
              </button>
            </div>
          </div>
        ) : null}

        {filtered.length === 0 && trimmedQuery && examMatches.items.length ? (
          <p className="vendor-no-vendor-hint">
            No vendors match “{trimmedQuery}”, but matching exams are shown above.
          </p>
        ) : null}
      </div>
    </div>
  );
}
