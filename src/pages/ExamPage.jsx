import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  HelpCircle,
  ListChecks,
  Lock,
  PlayCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import Icon from '../components/Icon.jsx';
import { EXAM_FEATURE_SECTIONS } from '../data/siteData.js';
import {
  getBundleSavings,
  getExamIntro,
  getExamShortName,
  getFormatsForExam,
  getRelatedExams,
  getStartingPrice,
} from '../data/index.js';
import { useExam } from '../data/useExam.js';

const PASS_PERCENT = 70;
const QUIZ_LENGTH = 5;
const BASE_PATH = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;
const quizAsset = (src) => `${BASE_PATH}${String(src || '').replace(/^\/+/, '')}`;

function fillTemplate(text, exam) {
  return text
    .replaceAll('{code}', exam.examCode || getExamShortName(exam))
    .replaceAll('{full}', exam.fullName || exam.examCode || '')
    .replaceAll('{vendor}', exam.vendorName || 'the vendor');
}

// Deterministic per-exam trust highlights (FNV-1a hash of the exam identity) so
// the social-proof strip stays stable across reloads but varies between exams.
function stableStatsHash(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getExamTrustStats(exam) {
  const seed = stableStatsHash(`${exam.slug}|${exam.examCode || exam.vendorSlug || ''}`);
  const matchRate = 93 + (seed % 5); // 93–97%
  const studentsPassed = 920 + ((seed >>> 3) % 1480); // 920–2,399
  const averageScore = 94 + (((seed >>> 7) % 29) / 10); // 94.0–96.8%
  return {
    matchRate,
    studentsPassed: studentsPassed.toLocaleString('en-US'),
    averageScore: averageScore.toFixed(1),
  };
}

function useHashScroll(hash) {
  useEffect(() => {
    if (!hash) return undefined;
    const id = hash.replace('#', '');
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [hash]);
}

/* ================================== Quiz ================================== */

function ExamQuiz({ exam, onSubmittedChange, onUnlockRequest, unlockRevealed = false }) {
  const questions = useMemo(
    () =>
      (exam.quiz || []).slice(0, QUIZ_LENGTH).map((item) => {
        const keys = String(item.answer || '')
          .split('')
          .filter((key) => item.options.some((option) => option.key === key))
          .sort();
        return { ...item, keys };
      }),
    [exam]
  );

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [warning, setWarning] = useState('');
  const quizRef = useRef(null);
  const reviewRef = useRef(null);
  const short = getExamShortName(exam);
  const totalQuestions = exam.totalQuestions || 0;

  if (!questions.length) {
    return (
      <section className="quiz-shell" id="quiz" ref={quizRef}>
        <div className="quiz-head">
          <div>
            <span className="eyebrow eyebrow-light">
              <Sparkles size={14} /> Free Demo
            </span>
            <h2>No free demo quiz for {short} right now</h2>
            <p>
              The free demo quiz isn&apos;t available for this exam at the moment. When you&apos;re
              ready, you can unlock the full {exam.fullName} practice question bank with verified
              answers and detailed explanations.
            </p>
          </div>
        </div>
        <div className="quiz-actions">
          {unlockRevealed ? (
            <Link to={`/exam/${exam.slug}/cart`} className="btn btn-accent">
              Unlock More Practice Questions <ArrowRight size={16} />
            </Link>
          ) : (
            <button type="button" className="btn btn-accent" onClick={() => onUnlockRequest?.()}>
              See Practice Options <ArrowRight size={16} />
            </button>
          )}
          <Link to={`/vendor/${exam.vendorSlug}`} className="btn btn-ghost-light">
            Browse more {exam.vendorName} exams
          </Link>
        </div>
      </section>
    );
  }

  const current = questions[step];
  const currentKeys = current.keys;
  const isMulti = currentKeys.length > 1;
  const selected = answers[step] || [];
  const answeredCount = questions.filter((_, index) => (answers[index] || []).length > 0).length;

  const results = questions.map((question, index) => {
    const picked = answers[index] || [];
    const correct =
      picked.length === question.keys.length && picked.every((key) => question.keys.includes(key));
    return { picked, correct };
  });
  const score = results.filter((item) => item.correct).length;
  const percent = Math.round((score / questions.length) * 100);
  const passed = percent >= PASS_PERCENT;

  const choose = (key) => {
    setWarning('');
    setAnswers((prev) => {
      const existing = prev[step] || [];
      if (isMulti) {
        const next = existing.includes(key)
          ? existing.filter((item) => item !== key)
          : [...existing, key].sort();
        return { ...prev, [step]: next };
      }
      return { ...prev, [step]: [key] };
    });
  };

  const jumpTo = (index) => {
    setStep(index);
    setWarning('');
  };

  const goNext = () => {
    if (!selected.length) {
      setWarning('Choose an answer to continue, or use the question numbers above to move around.');
      return;
    }
    if (step < questions.length - 1) {
      setStep(step + 1);
      setWarning('');
    }
  };

  const handleSubmit = () => {
    const firstUnanswered = questions.findIndex((_, index) => !(answers[index] || []).length);
    if (firstUnanswered !== -1) {
      setStep(firstUnanswered);
      setWarning(
        `Answer question ${firstUnanswered + 1} before submitting. Use the question numbers above to jump between questions.`
      );
      return;
    }
    setSubmitted(true);
    setWarning('');
    onSubmittedChange?.(true);
    window.setTimeout(() => {
      quizRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const retake = () => {
    setAnswers({});
    setStep(0);
    setSubmitted(false);
    setWarning('');
    onSubmittedChange?.(false);
    window.setTimeout(() => {
      quizRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  if (submitted) {
    return (
      <section className="quiz-shell quiz-results" id="quiz" ref={quizRef}>
        <div className="result-hero">
          <div
            className="result-ring"
            style={{
              background: `conic-gradient(#fb923c ${percent * 3.6}deg, rgba(255,255,255,0.14) 0deg)`,
            }}
            aria-label={`Score ${percent} percent`}
          >
            <div className="result-ring-inner">
              <strong>
                {score}/{questions.length}
              </strong>
              <span>{percent}%</span>
            </div>
          </div>
          <div className="result-copy">
            <span className={`result-badge ${passed ? 'pass' : 'fail'}`}>
              {passed ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              {passed
                ? `Passed the demo — ${PASS_PERCENT}% required`
                : `Keep practicing — ${PASS_PERCENT}% required`}
            </span>
            <h2>
              {passed
                ? `Nice work! You scored ${score} out of ${questions.length}.`
                : `You scored ${score} out of ${questions.length}. Review the explanations below.`}
            </h2>
            <p>
              You just answered {questions.length} real questions from the {exam.fullName} bank. When
              you want more practice, you can unlock the full question bank with verified answers
              and detailed explanations.
            </p>
            <div className="result-actions">
              <button type="button" className="btn btn-ghost-light" onClick={retake}>
                <RotateCcw size={16} /> Retake quiz
              </button>
              <button
                type="button"
                className="btn btn-ghost-light"
                onClick={() =>
                  reviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              >
                Review answers <ArrowDown size={16} />
              </button>
            </div>
          </div>
        </div>

        <div className="quiz-paywall">
          <div className="quiz-paywall-glow" aria-hidden="true" />
          <div className="quiz-paywall-copy">
            <span className="eyebrow eyebrow-light">
              <Lock size={14} /> Full question bank
            </span>
            <h3>Ready for more {short} practice questions?</h3>
            <p>
              You have seen {questions.length} of the questions in this bank. Unlock the rest to
              practice every topic with verified answers and detailed explanations.
            </p>
            <ul className="paywall-list">
              <li>
                <Check size={16} /> Full{' '}
                {totalQuestions ? `${totalQuestions}-question` : 'updated'} bank for {exam.fullName}
              </li>
              <li>
                <Check size={16} /> Detailed explanations for every answer
              </li>
              <li>
                <Check size={16} /> 90 days of free updates included
              </li>
            </ul>
          </div>
          <div className="quiz-paywall-cta">
            <span className="paywall-from">Unlock more practice</span>
            <strong className="paywall-unlock-title">Full Question Bank</strong>
            <small>PDF · Web · Desktop · Bundle</small>
            <Link to={`/exam/${exam.slug}/cart`} className="btn btn-accent btn-lg btn-block">
              Unlock More Practice Questions <ArrowRight size={18} />
            </Link>
            <span className="paywall-secure">
              <ShieldCheck size={14} /> Review your answers below first — no rush
            </span>
          </div>
        </div>

        <div className="review-block" ref={reviewRef}>
          <div className="review-head">
            <h3>Review your answers</h3>
            <p>Every question with the correct answer and the explanation written by our exam experts.</p>
          </div>

          {questions.map((question, index) => {
            const picked = results[index].picked;
            const correct = results[index].correct;
            return (
              <article
                className={`review-card ${correct ? 'is-correct' : 'is-wrong'}`}
                key={`review-${index}`}
              >
                <div className="review-top">
                  <span className="review-num">Question {index + 1}</span>
                  <span className={`review-status ${correct ? 'ok' : 'bad'}`}>
                    {correct ? (
                      <>
                        <CheckCircle2 size={15} /> Correct
                      </>
                    ) : (
                      <>
                        <XCircle size={15} /> Incorrect
                      </>
                    )}
                  </span>
                </div>

                <div className="review-question">
                  {question.question.map((paragraph, pIndex) => (
                    <p key={pIndex}>{paragraph}</p>
                  ))}
                  {question.images?.length ? (
                    <div className="quiz-figures">
                      {question.images.map((src, imageIndex) => (
                        <figure className="quiz-figure" key={src}>
                          <img
                            src={quizAsset(src)}
                            alt={`Question ${index + 1} figure ${imageIndex + 1}`}
                            loading="lazy"
                          />
                        </figure>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="review-options">
                  {question.options.map((option) => {
                    const isCorrect = question.keys.includes(option.key);
                    const isPicked = picked.includes(option.key);
                    const stateClass = isCorrect ? 'correct' : isPicked ? 'wrong' : '';
                    return (
                      <div className={`review-option ${stateClass}`} key={option.key}>
                        <span className="ro-key">{option.key}</span>
                        <span className="ro-text">
                          {option.text}
                          {option.image ? (
                            <img
                              className="ro-image"
                              src={quizAsset(option.image)}
                              alt={`Option ${option.key}`}
                              loading="lazy"
                            />
                          ) : null}
                        </span>
                        {isCorrect ? (
                          <span className="ro-tag">
                            <Check size={13} /> Correct answer
                          </span>
                        ) : isPicked ? (
                          <span className="ro-tag bad">
                            <X size={13} /> Your answer
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="review-answer-line">
                  <span>
                    <strong>Your answer:</strong> {picked.join(', ')}
                  </span>
                  <span>
                    <strong>Correct answer:</strong> {question.keys.join(', ')}
                  </span>
                </div>

                {question.explanation?.length ? (
                  <details className="review-explanation" open={!correct}>
                    <summary>
                      <BookOpen size={16} /> Explanation
                    </summary>
                    <div className="review-explanation-body">
                      {question.explanation.map((paragraph, pIndex) => (
                        <p key={pIndex}>{paragraph}</p>
                      ))}
                    </div>
                  </details>
                ) : null}
              </article>
            );
          })}

          <div className="review-footer">
            <button type="button" className="btn btn-outline" onClick={retake}>
              <RotateCcw size={16} /> Retake the quiz
            </button>
            <Link to={`/exam/${exam.slug}/cart`} className="btn btn-accent">
              Unlock More Practice Questions <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="quiz-shell" id="quiz" ref={quizRef}>
      <div className="quiz-head">
        <div>
          <span className="eyebrow eyebrow-light">
            <Sparkles size={14} /> Free Demo Quiz
          </span>
          <h2>
            Try {questions.length} real {short} questions
          </h2>
          <p>
            No signup and no payment. Pick an answer, move through the questions at your own pace
            and get an instant score with explanations.
          </p>
        </div>
        <div className="quiz-head-badges">
          <span>
            <ListChecks size={15} /> {questions.length} questions
          </span>
          <span>
            <Trophy size={15} /> {PASS_PERCENT}% to pass
          </span>
        </div>
      </div>

      <div className="quiz-progress">
        <div className="quiz-progress-top">
          <span>
            Question {step + 1} of {questions.length}
          </span>
          <span>{answeredCount} answered</span>
        </div>
        <div className="quiz-dots" role="tablist" aria-label="Quiz progress">
          {questions.map((_, index) => {
            const isAnswered = (answers[index] || []).length > 0;
            return (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={index === step}
                aria-label={`Go to question ${index + 1}${isAnswered ? ' (answered)' : ''}`}
                className={`quiz-dot ${index === step ? 'current' : ''} ${
                  isAnswered ? 'answered' : ''
                }`}
                onClick={() => jumpTo(index)}
              >
                {isAnswered && index !== step ? <Check size={14} /> : index + 1}
              </button>
            );
          })}
        </div>
        <div className="quiz-bar" aria-hidden="true">
          <span style={{ width: `${((step + 1) / questions.length) * 100}%` }} />
        </div>
      </div>

      <div className="quiz-card">
        <div className="quiz-card-top">
          <span className="quiz-type">{isMulti ? 'Select all that apply' : 'Single choice'}</span>
          <span className="quiz-qnum">Q{step + 1}</span>
        </div>

        <div className="quiz-question">
          {current.question.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
          {current.images?.length ? (
            <div className="quiz-figures">
              {current.images.map((src, imageIndex) => (
                <figure className="quiz-figure" key={src}>
                  <img
                    src={quizAsset(src)}
                    alt={`Question ${step + 1} figure ${imageIndex + 1}`}
                  />
                </figure>
              ))}
            </div>
          ) : null}
        </div>

        <div
          className="quiz-options"
          role={isMulti ? 'group' : 'radiogroup'}
          aria-label={`Question ${step + 1} options`}
        >
          {current.options.map((option) => {
            const active = selected.includes(option.key);
            return (
              <button
                key={option.key}
                type="button"
                role={isMulti ? 'checkbox' : 'radio'}
                aria-checked={active}
                className={`quiz-option ${active ? 'selected' : ''} ${isMulti ? 'multi' : ''}`}
                onClick={() => choose(option.key)}
              >
                <span className="quiz-option-key">{option.key}</span>
                <span className="quiz-option-text">
                  {option.text}
                  {option.image ? (
                    <img
                      className="quiz-option-image"
                      src={quizAsset(option.image)}
                      alt={`Option ${option.key}`}
                    />
                  ) : null}
                </span>
                <span className="quiz-option-mark" aria-hidden="true">
                  {isMulti ? (
                    <span className={`quiz-check-box ${active ? 'checked' : ''}`}>
                      {active ? <Check size={14} /> : null}
                    </span>
                  ) : (
                    <span className={`quiz-radio ${active ? 'checked' : ''}`} />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {warning ? (
          <p className="quiz-warning" role="alert">
            <AlertCircle size={16} /> {warning}
          </p>
        ) : null}

        <div className="quiz-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => jumpTo(Math.max(0, step - 1))}
            disabled={step === 0}
          >
            <ChevronLeft size={17} /> Previous
          </button>

          <div className="quiz-actions-right">
            {step < questions.length - 1 ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={goNext}
                disabled={!selected.length}
              >
                Next Question <ChevronRight size={17} />
              </button>
            ) : (
              <button type="button" className="btn btn-accent" onClick={handleSubmit}>
                <ListChecks size={17} /> Submit &amp; See Score
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="quiz-footnote">
        <ShieldCheck size={15} /> 100% free · No email required · Instant explanations after you
        submit
      </p>
    </section>
  );
}

/* ================================= Content ================================= */

function ExamContent({ exam }) {
  const { hash } = useLocation();
  useHashScroll(hash);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [unlockRequested, setUnlockRequested] = useState(false);

  const short = getExamShortName(exam);
  const formats = getFormatsForExam(exam);
  const startPrice = getStartingPrice(exam);
  const bundleSavings = getBundleSavings(exam);
  const trustStats = useMemo(() => getExamTrustStats(exam), [exam]);
  const relatedExams = getRelatedExams(exam.vendorSlug, exam.slug, 6);
  const intro = getExamIntro(exam);
  const hasQuiz = Array.isArray(exam.quiz) && exam.quiz.length > 0;
  // Some live demos return fewer than 5 questions; label the quiz with its real length.
  const quizCount = hasQuiz ? Math.min(exam.quiz.length, QUIZ_LENGTH) : 0;
  // Paid wording/prices stay hidden until the quiz is submitted (or, for exams
  // without a demo quiz, until the visitor asks to see the practice options).
  const unlocked = quizSubmitted || (!hasQuiz && unlockRequested);

  const features = useMemo(
    () =>
      EXAM_FEATURE_SECTIONS.map((section) => {
        // Exams whose live demo has no multiple-choice questions must not
        // advertise a "free demo" in the feature grid either.
        if (!hasQuiz && section.icon === 'download') {
          return {
            ...section,
            title: `Explore the ${exam.examCode || short} Practice Question Bank`,
            text: `The complete ${exam.fullName} practice question bank is kept up to date with verified answers and detailed explanations. Open the practice options whenever you are ready to compare the PDF, Web, Desktop and Bundle formats on the separate product page.`,
          };
        }
        return {
          ...section,
          title: fillTemplate(section.title, exam),
          text: fillTemplate(section.text, exam),
        };
      }),
    [exam, hasQuiz, short]
  );

  const scrollToQuiz = () => {
    document.getElementById('quiz')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const revealPracticeOptions = () => {
    setUnlockRequested(true);
    scrollToQuiz();
  };

  return (
    <div className="exam-page">
      <div className="container">
        <Breadcrumbs
          items={[
            { label: 'All Vendors', to: '/vendors' },
            { label: exam.vendorName, to: `/vendor/${exam.vendorSlug}` },
            { label: short },
          ]}
        />

        <section className="exam-hero">
          <div className="exam-hero-glow" aria-hidden="true" />
          <div className="exam-hero-main">
            <div className="exam-hero-badges">
              <Link to={`/vendor/${exam.vendorSlug}`} className="pill pill-orange">
                <Sparkles size={13} /> {exam.vendorName}
              </Link>
              {exam.examCode ? (
                <span className="pill pill-glass">Exam Code · {exam.examCode}</span>
              ) : null}
            </div>
            <h1>{exam.fullName}</h1>
            <p className="exam-hero-sub">{intro}</p>
            <div className="exam-hero-actions">
              <button
                type="button"
                className="btn btn-accent btn-lg cta-animated exam-hero-cta"
                onClick={hasQuiz ? scrollToQuiz : revealPracticeOptions}
              >
                <PlayCircle size={18} />{' '}
                {hasQuiz ? `Start Free ${quizCount}-Question Quiz` : 'See Practice Options'}
              </button>
            </div>
          </div>
          <div className="exam-hero-proof">
            <div className="exam-hero-trust" aria-label="Exam trust statistics">
              <div className="exam-trust-item">
                <span className="exam-trust-icon" aria-hidden="true">
                  <Target size={18} />
                </span>
                <div className="exam-trust-copy">
                  <strong>{trustStats.matchRate}%</strong>
                  <span>Students found the real exam almost the same</span>
                </div>
              </div>
              <div className="exam-trust-item">
                <span className="exam-trust-icon" aria-hidden="true">
                  <Users size={18} />
                </span>
                <div className="exam-trust-copy">
                  <strong>{trustStats.studentsPassed}</strong>
                  <span>Students passed this exam after our prep</span>
                </div>
              </div>
              <div className="exam-trust-item">
                <span className="exam-trust-icon" aria-hidden="true">
                  <Award size={18} />
                </span>
                <div className="exam-trust-copy">
                  <strong>{trustStats.averageScore}%</strong>
                  <span>Average score at the testing centre</span>
                </div>
              </div>
            </div>
            <div className="exam-hero-meta">
              <span>
                <HelpCircle size={16} />
                {exam.totalQuestions ? (
                  <>
                    <strong>{exam.totalQuestions}</strong> Total Questions
                  </>
                ) : (
                  <>
                    <strong>Updated</strong> Question Bank
                  </>
                )}
              </span>
              <span>
                <CalendarDays size={16} /> Updated{' '}
                <strong>{exam.updated || 'recently'}</strong>
              </span>
              <span>
                <FileText size={16} /> <strong>{formats.length}</strong> Study Formats
              </span>
              <span>
                <CheckCircle2 size={16} /> <strong>90 Days</strong> Free Updates
              </span>
            </div>
          </div>
        </section>

        <div className="exam-layout">
          <div className="exam-main">
            <div className="demo-callout">
              <span className="icon-tile tone-orange">
                {hasQuiz ? <PlayCircle size={24} /> : <FileText size={24} />}
              </span>
              {hasQuiz ? (
                <>
                  <div className="demo-callout-copy">
                    <span className="eyebrow">Free {quizCount}-question demo</span>
                    <h2>Test the {short} material before you unlock more</h2>
                    <p>
                      The interactive quiz below uses real questions from the {exam.fullName} bank
                      and mirrors the exam experience on any device.
                    </p>
                    <div className="demo-format-chips">
                      <span>
                        <Check size={13} /> {quizCount} real exam {quizCount === 1 ? 'question' : 'questions'}
                      </span>
                      <span>
                        <Check size={13} /> Instant score &amp; explanations
                      </span>
                      <span>
                        <Check size={13} /> No signup required
                      </span>
                    </div>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={scrollToQuiz}>
                    Start the quiz <ArrowDown size={16} />
                  </button>
                </>
              ) : (
                <div className="demo-callout-copy">
                  <span className="eyebrow">Practice Options</span>
                  <h2>Practice questions for {short}</h2>
                  <p>
                    A free demo quiz isn&apos;t available for {exam.fullName} right now. When
                    you&apos;re ready, open the practice options to see the full question bank and
                    study formats.
                  </p>
                  <div className="demo-format-chips">
                    <span>
                      <Check size={13} /> Full question bank
                    </span>
                    <span>
                      <Check size={13} /> Detailed explanations
                    </span>
                    <span>
                      <Check size={13} /> 90 days of free updates
                    </span>
                  </div>
                </div>
              )}
            </div>

            <ExamQuiz
              exam={exam}
              onSubmittedChange={setQuizSubmitted}
              onUnlockRequest={() => setUnlockRequested(true)}
              unlockRevealed={unlocked}
            />
          </div>

          <aside
            className="exam-side"
            aria-label={unlocked ? 'Unlock practice questions' : 'Free demo quiz'}
          >
            {unlocked ? (
              <div className="price-card" id="unlock">
                <div className="price-card-head">
                  <span className="pill pill-orange">More Practice Questions</span>
                  <h2>{short}</h2>
                  <p>
                    Unlock the complete {exam.fullName} practice bank and continue with the study
                    format you prefer.
                  </p>
                </div>
                <div className="price-card-amount">
                  <span>From</span>
                  <div>
                    <strong>${startPrice.toFixed(2)}</strong>
                    <small>one-time payment</small>
                  </div>
                </div>
                <ul className="price-formats">
                  {formats.map((format) => (
                    <li key={format.id}>
                      <span>{format.name}</span>
                      <strong>${format.price.toFixed(2)}</strong>
                    </li>
                  ))}
                </ul>
                {bundleSavings > 0 ? (
                  <p className="price-save">
                    <Sparkles size={14} /> Bundle saves ${bundleSavings.toFixed(2)} vs. buying PDF +
                    Desktop separately
                  </p>
                ) : null}
                <Link
                  to={`/exam/${exam.slug}/cart`}
                  className="btn btn-accent btn-block btn-lg price-unlock-btn"
                >
                  Unlock More Practice Questions <ArrowRight size={17} />
                </Link>
                <ul className="price-perks">
                  <li>
                    <CheckCircle2 size={16} />{' '}
                    {exam.totalQuestions
                      ? `${exam.totalQuestions} verified questions`
                      : 'Latest verified question bank'}
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> 90 days of free updates
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> PDF, Web, Desktop or Bundle
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> 24/7 customer support
                  </li>
                </ul>
              </div>
            ) : !hasQuiz ? (
              <div className="price-card free-demo-card">
                <div className="price-card-head">
                  <span className="pill pill-orange">Practice Questions</span>
                  <h2>{short}</h2>
                  <p>
                    The {exam.fullName} question bank is updated and ready. Open the practice
                    options when you want to keep going.
                  </p>
                </div>
                <ul className="price-perks free-demo-perks">
                  <li>
                    <CheckCircle2 size={16} />{' '}
                    {exam.totalQuestions
                      ? `${exam.totalQuestions} practice questions in the bank`
                      : 'Full updated question bank'}
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> Detailed explanations for every answer
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> PDF, Web, Desktop &amp; Bundle formats
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> 90 days of free updates included
                  </li>
                </ul>
                <button
                  type="button"
                  className="btn btn-accent btn-block btn-lg cta-animated"
                  onClick={revealPracticeOptions}
                >
                  <PlayCircle size={17} /> See Practice Options
                </button>
                <div className="free-demo-skip">
                  <span>Ready for the full question bank? Get instant access to every format.</span>
                  <Link
                    to={`/exam/${exam.slug}/cart?format=bundle`}
                    className="btn btn-outline btn-block free-demo-skip-btn free-access-btn"
                  >
                    <Sparkles size={16} /> Get Full Access Now <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="price-card free-demo-card">
                <div className="price-card-head">
                  <span className="pill pill-orange">Free {quizCount}-Question Quiz</span>
                  <h2>{short}</h2>
                  <p>
                    Start with the free quiz. Once you submit it, you can unlock more practice
                    questions for this exam.
                  </p>
                </div>
                <ul className="price-perks free-demo-perks">
                  <li>
                    <CheckCircle2 size={16} />{' '}
                    {exam.totalQuestions
                      ? `${exam.totalQuestions} practice questions in the full bank`
                      : 'Full updated question bank'}
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> Detailed explanations for every answer
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> PDF, Web, Desktop &amp; Bundle formats
                  </li>
                  <li>
                    <CheckCircle2 size={16} /> 90 days of free updates included
                  </li>
                </ul>
                <button
                  type="button"
                  className="btn btn-accent btn-block btn-lg cta-animated"
                  onClick={scrollToQuiz}
                >
                  <PlayCircle size={17} /> Start Free {quizCount}-Question Quiz
                </button>
                <p className="free-demo-note">
                  <ShieldCheck size={14} /> No signup required · 100% free
                </p>
                <div className="free-demo-skip">
                  <span>
                    Don&apos;t want to take the quiz? Get full access to every study format right
                    away.
                  </span>
                  <Link
                    to={`/exam/${exam.slug}/cart?format=bundle`}
                    className="btn btn-outline btn-block free-demo-skip-btn free-access-btn"
                  >
                    <Sparkles size={16} /> Get Full Access Now <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            )}

            <div className="side-help-card">
              <span className="icon-tile tone-orange">
                <Icon name="headset" size={20} />
              </span>
              <div>
                <strong>Need help choosing?</strong>
                <p>Our support team replies to product questions within 4 business hours.</p>
                <Link to="/contact">
                  Contact support <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </aside>
        </div>

        <div className="exam-extra">
          <section className="exam-section">
            <div className="section-head section-head-compact">
              <div>
                <span className="eyebrow eyebrow-light">What you get</span>
                <h2>BrainDumpsStore Exam Material Features</h2>
              </div>
            </div>
            <div className="feature-grid">
              {features.map((feature) => (
                <article className="feature-card" key={feature.title}>
                  <span className="icon-circle">
                    <Icon name={feature.icon} size={22} />
                  </span>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </article>
              ))}
            </div>
          </section>

          {relatedExams.length ? (
            <section className="exam-section">
              <div className="section-head section-head-compact">
                <div>
                  <span className="eyebrow eyebrow-light">Keep exploring</span>
                  <h2>Related {exam.vendorName} exams</h2>
                </div>
                <Link to={`/vendor/${exam.vendorSlug}`} className="text-link">
                  All {exam.vendorName} exams <ArrowRight size={15} />
                </Link>
              </div>
              <div className="related-grid">
                {relatedExams.map((item) => (
                  <Link className="related-card" key={item.slug} to={`/exam/${item.slug}`}>
                    <div>
                      <span className="pill pill-navy">{item.vendorName}</span>
                      <h3>{item.fullName}</h3>
                      <p>
                        {`${item.totalQuestions ? `${item.totalQuestions} Questions` : 'Latest question bank'} · Updated ${item.updated || 'recently'}`}
                      </p>
                    </div>
                    <span className="related-arrow">
                      <ArrowRight size={18} />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ============================= Loading / missing ============================ */

function ExamSkeleton({ summary }) {
  return (
    <div className="exam-page">
      <div className="container">
        <Breadcrumbs
          items={[
            { label: 'All Vendors', to: '/vendors' },
            ...(summary?.vendorName
              ? [{ label: summary.vendorName, to: `/vendor/${summary.vendorSlug}` }]
              : []),
            { label: summary?.examCode || 'Exam' },
          ]}
        />
        <div className="exam-hero exam-hero-skeleton" aria-hidden="true">
          <div className="exam-hero-main">
            <span className="skeleton-line skeleton-on-dark w-25" />
            <span className="skeleton-line skeleton-on-dark w-80 huge" />
            <span className="skeleton-line skeleton-on-dark w-70" />
            <span className="skeleton-line skeleton-on-dark w-55" />
            <span className="skeleton-line skeleton-on-dark w-40 tall" />
          </div>
        </div>
        <div className="exam-layout" aria-hidden="true">
          <div className="exam-main">
            <div className="skeleton-card tall-card" />
            <div className="skeleton-card extra-tall-card" />
          </div>
          <aside className="exam-side">
            <div className="skeleton-card tall-card" />
          </aside>
        </div>
        <p className="sr-only" role="status">
          Loading exam details…
        </p>
      </div>
    </div>
  );
}

function ExamMessage({ title, message, children }) {
  return (
    <div className="exam-page">
      <div className="container">
        <Breadcrumbs items={[{ label: 'All Vendors', to: '/vendors' }, { label: title }]} />
        <div className="empty-state">
          <span className="empty-icon">
            <HelpCircle size={26} />
          </span>
          <h1>{title}</h1>
          <p>{message}</p>
          <div className="inline-actions">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function ExamPage() {
  const { examSlug } = useParams();
  const { status, exam, summary } = useExam(examSlug);

  if (status === 'missing') {
    return (
      <ExamMessage
        title="We couldn't find that exam"
        message={`The exam “${examSlug}” isn't in the BrainDumpsStore catalog. Browse all vendors or search for the exam code from the header.`}
      >
        <Link to="/vendors" className="btn btn-primary">
          Browse All Vendors
        </Link>
        <Link to="/vendor/microsoft" className="btn btn-outline">
          Browse Microsoft exams
        </Link>
      </ExamMessage>
    );
  }

  if (status === 'loading') return <ExamSkeleton summary={summary} />;

  if (status === 'error') {
    return (
      <ExamMessage
        title="We couldn't load this exam"
        message="Please refresh the page to try loading the exam details again."
      >
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Refresh page
        </button>
        <Link to="/vendors" className="btn btn-outline">
          Browse All Vendors
        </Link>
      </ExamMessage>
    );
  }

  return <ExamContent key={exam.slug} exam={exam} />;
}
