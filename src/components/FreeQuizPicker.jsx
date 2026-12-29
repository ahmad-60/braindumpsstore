import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, CalendarDays, FileText, PlayCircle } from 'lucide-react';
import Modal from './Modal.jsx';
import { loadVendorCatalog } from '../data/catalog.js';
import {
  QUIZ_EXAMS,
  getExamBySlug,
  getExamShortName,
  getVendorIndexExams,
  parseUpdated,
  vendors,
} from '../data/index.js';

const FreeQuizPickerContext = createContext(null);

/**
 * Vendors that have at least one exam with a demo quiz, with those exams sorted
 * the same way as the Home "Find Your Exam" form.
 */
const QUIZ_VENDORS = vendors
  .map((vendor) => ({
    slug: vendor.slug,
    name: vendor.name,
    exams: getVendorIndexExams(vendor.slug)
      .filter((exam) => exam.hasQuiz)
      .sort(
        (a, b) =>
          parseUpdated(b.updated) - parseUpdated(a.updated) ||
          a.fullName.localeCompare(b.fullName)
      ),
  }))
  .filter((vendor) => vendor.exams.length > 0)
  .sort((a, b) => a.name.localeCompare(b.name));

function FreeQuizPickerModal({ open, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [vendorSlug, setVendorSlug] = useState('');
  const [examSlug, setExamSlug] = useState('');
  const [quizLength, setQuizLength] = useState(null);

  // When opened from an exam page, start on that exam; otherwise ask the
  // visitor to pick a vendor and an exam first. Adjusting during render (rather
  // than in an effect) avoids a first-frame flash of the empty selects.
  const [pickerSource, setPickerSource] = useState({ open: false, pathname: location.pathname });
  if (open !== pickerSource.open || (open && location.pathname !== pickerSource.pathname)) {
    setPickerSource({ open, pathname: location.pathname });
    const match = location.pathname.match(/^\/exam\/([^/]+)\/?$/);
    const current = match ? getExamBySlug(decodeURIComponent(match[1])) : null;
    if (current && current.hasQuiz) {
      setVendorSlug(current.vendorSlug);
      setExamSlug(current.slug);
    } else {
      setVendorSlug('');
      setExamSlug('');
    }
  }

  const selectedVendor = QUIZ_VENDORS.find((vendor) => vendor.slug === vendorSlug) || null;
  const vendorExams = selectedVendor?.exams || [];
  const selectedExam = vendorExams.find((exam) => exam.slug === examSlug) || null;

  // Resolve the real demo length (some live demos return fewer than 5 questions).
  useEffect(() => {
    let cancelled = false;
    if (!open || !vendorSlug || !examSlug) {
      setQuizLength(null);
      return undefined;
    }
    setQuizLength(null);
    loadVendorCatalog(vendorSlug).then(
      (catalog) => {
        if (cancelled) return;
        const found = catalog.exams.find((exam) => exam.slug === examSlug);
        setQuizLength(found?.quiz?.length || 0);
      },
      () => {
        if (!cancelled) setQuizLength(0);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [open, vendorSlug, examSlug]);

  const goToExam = (hash = '') => {
    if (!selectedExam) return;
    onClose();
    navigate(`/exam/${selectedExam.slug}${hash}`);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    goToExam('#quiz');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Which exam's free quiz?"
      icon={<BookOpen size={26} />}
      tone="accent"
      size="md"
    >
      <p className="modal-lead">
        Choose a vendor and then the exam whose free quiz you want to try. Every exam in the
        catalog includes a free demo quiz.
      </p>
      <form className="quiz-picker-form" onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span>Select Vendor</span>
          <select
            value={vendorSlug}
            onChange={(event) => {
              setVendorSlug(event.target.value);
              setExamSlug('');
            }}
          >
            <option value="">Select Vendor</option>
            {QUIZ_VENDORS.map((vendor) => (
              <option key={vendor.slug} value={vendor.slug}>
                {vendor.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Select Exam</span>
          <select
            value={examSlug}
            onChange={(event) => setExamSlug(event.target.value)}
            disabled={!vendorExams.length}
          >
            <option value="">
              {!vendorSlug ? 'Select Exam' : vendorExams.length ? 'Select Exam' : 'No demo exams available'}
            </option>
            {vendorExams.map((exam) => (
              <option key={exam.slug} value={exam.slug}>
                {exam.examCode ? `${exam.examCode} — ${getExamShortName(exam)}` : exam.fullName}
              </option>
            ))}
          </select>
        </label>

        {selectedExam ? (
          <div className="quiz-picker-preview" aria-live="polite">
            <div className="quiz-picker-preview-head">
              <span className="pill pill-orange">
                {quizLength ? `${quizLength}-Question Free Quiz` : 'Free Demo Quiz'}
              </span>
              {selectedExam.examCode ? (
                <span className="pill pill-muted">{selectedExam.examCode}</span>
              ) : null}
            </div>
            <strong>{selectedExam.fullName}</strong>
            <p>
              <CalendarDays size={13} /> Updated {selectedExam.updated || 'recently'}
              <span>·</span>
              <FileText size={13} />{' '}
              {selectedExam.totalQuestions
                ? `${selectedExam.totalQuestions} questions in the bank`
                : 'Updated question bank'}
            </p>
          </div>
        ) : (
          <p className="quiz-picker-hint">
            Pick a vendor above to see exams with a free demo quiz.
          </p>
        )}

        <div className="modal-actions">
          {selectedExam ? (
            <button type="button" className="btn btn-outline" onClick={() => goToExam('')}>
              View Exam Info
            </button>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={!selectedExam}>
            <PlayCircle size={16} /> Start Free Quiz
          </button>
        </div>
      </form>
      <p className="modal-footnote">
        {QUIZ_EXAMS.toLocaleString('en-US')} free demo quizzes across {QUIZ_VENDORS.length}{' '}
        vendors. Pick any certification exam to start.
      </p>
    </Modal>
  );
}

export function FreeQuizPickerProvider({ children }) {
  const [open, setOpen] = useState(false);
  const openPicker = useCallback(() => setOpen(true), []);
  const closePicker = useCallback(() => setOpen(false), []);
  const value = useMemo(() => openPicker, [openPicker]);

  return (
    <FreeQuizPickerContext.Provider value={value}>
      {children}
      <FreeQuizPickerModal open={open} onClose={closePicker} />
    </FreeQuizPickerContext.Provider>
  );
}

export function useFreeQuizPicker() {
  const openPicker = useContext(FreeQuizPickerContext);
  if (!openPicker) {
    throw new Error('useFreeQuizPicker must be used inside FreeQuizPickerProvider');
  }
  return openPicker;
}
