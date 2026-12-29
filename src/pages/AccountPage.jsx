import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Headset,
  LifeBuoy,
  Lock,
  LogIn,
  LogOut,
  Mail,
  PlayCircle,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  UserPlus,
  UserRound,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import { useFreeQuizPicker } from '../components/FreeQuizPicker.jsx';
import { useAuth, nameFromEmail, initialsOf } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { TOTAL_EXAMS, TOTAL_VENDORS } from '../data/index.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BENEFITS = [
  {
    icon: BookOpen,
    title: 'Free demo quizzes',
    text: 'Jump into any exam’s practice quiz in one click.',
  },
  {
    icon: FileText,
    title: 'Every study format in one place',
    text: 'PDF, Desktop, Web and Bundle access whenever you unlock an exam.',
  },
  {
    icon: RefreshCw,
    title: '90 days of free updates',
    text: 'Grab the latest version of every product you own.',
  },
  {
    icon: Headset,
    title: 'Faster support',
    text: 'Your name and email are prefilled when you contact us.',
  },
];

function focusById(id) {
  if (typeof document === 'undefined') return;
  const element = document.getElementById(id);
  if (element) element.focus();
}

function SignInForm({ onDone, onSwitch }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [forgotHint, setForgotHint] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address, like name@example.com.';
    }
    if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }
    setErrors(nextErrors);
    if (nextErrors.email) {
      focusById('auth-signin-email');
      return;
    }
    if (nextErrors.password) {
      focusById('auth-signin-password');
      return;
    }
    signIn({ email, name: nameFromEmail(email) });
    onDone('signin');
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <p className="auth-panel-lead">
        Welcome back! Sign in to manage your products, updates and support requests.
      </p>

      <div className={`auth-field ${errors.email ? 'has-error' : ''}`}>
        <label htmlFor="auth-signin-email">Email address</label>
        <div className="auth-input-wrap">
          <Mail size={16} aria-hidden="true" />
          <input
            id="auth-signin-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            aria-invalid={errors.email ? 'true' : undefined}
            aria-describedby={errors.email ? 'auth-signin-email-error' : undefined}
          />
        </div>
        {errors.email ? (
          <small className="field-error" id="auth-signin-email-error" role="alert">
            {errors.email}
          </small>
        ) : null}
      </div>

      <div className={`auth-field ${errors.password ? 'has-error' : ''}`}>
        <label htmlFor="auth-signin-password">
          Password
          <button
            type="button"
            className="auth-inline-link"
            onClick={() => setForgotHint((previous) => !previous)}
          >
            Forgot password?
          </button>
        </label>
        <div className="auth-input-wrap has-toggle">
          <Lock size={16} aria-hidden="true" />
          <input
            id="auth-signin-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="At least 6 characters"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            aria-invalid={errors.password ? 'true' : undefined}
            aria-describedby={errors.password ? 'auth-signin-password-error' : undefined}
          />
          <button
            type="button"
            className="auth-toggle"
            onClick={() => setShowPassword((previous) => !previous)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        {errors.password ? (
          <small className="field-error" id="auth-signin-password-error" role="alert">
            {errors.password}
          </small>
        ) : null}
      </div>

      {forgotHint ? (
        <div className="form-hint auth-hint" role="status">
          Password recovery is disabled in this design preview. Sign in with any email and a password
          of 6 or more characters — nothing is sent to a server.
        </div>
      ) : null}

      <button type="submit" className="btn btn-accent btn-lg btn-block auth-submit">
        <LogIn size={17} /> Sign In
      </button>

      <p className="auth-switch">
        New to BrainDumpsStore?{' '}
        <button type="button" className="auth-inline-link" onClick={onSwitch}>
          Create a free account
        </button>
      </p>
    </form>
  );
}

function RegisterForm({ onDone, onSwitch }) {
  const { signIn } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [updates, setUpdates] = useState(true);
  const [errors, setErrors] = useState({});

  const clearError = (field) => {
    if (!errors[field]) return;
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (name.trim().length < 2) nextErrors.name = 'Please enter your full name.';
    if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address, like name@example.com.';
    }
    if (password.length < 6) nextErrors.password = 'Use at least 6 characters for your password.';
    if (confirm !== password || !confirm) nextErrors.confirm = 'Passwords do not match.';

    setErrors(nextErrors);
    const order = ['name', 'email', 'password', 'confirm'];
    const firstError = order.find((field) => nextErrors[field]);
    if (firstError) {
      focusById(`auth-register-${firstError}`);
      return;
    }

    signIn({ email, name });
    onDone('signup');
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <p className="auth-panel-lead">
        Create your free account in under a minute and keep your prep, updates and orders together.
      </p>

      <div className={`auth-field ${errors.name ? 'has-error' : ''}`}>
        <label htmlFor="auth-register-name">Full name</label>
        <div className="auth-input-wrap">
          <UserRound size={16} aria-hidden="true" />
          <input
            id="auth-register-name"
            type="text"
            autoComplete="name"
            placeholder="e.g. Ayesha Khan"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError('name');
            }}
            aria-invalid={errors.name ? 'true' : undefined}
            aria-describedby={errors.name ? 'auth-register-name-error' : undefined}
          />
        </div>
        {errors.name ? (
          <small className="field-error" id="auth-register-name-error" role="alert">
            {errors.name}
          </small>
        ) : null}
      </div>

      <div className={`auth-field ${errors.email ? 'has-error' : ''}`}>
        <label htmlFor="auth-register-email">Email address</label>
        <div className="auth-input-wrap">
          <Mail size={16} aria-hidden="true" />
          <input
            id="auth-register-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearError('email');
            }}
            aria-invalid={errors.email ? 'true' : undefined}
            aria-describedby={errors.email ? 'auth-register-email-error' : undefined}
          />
        </div>
        {errors.email ? (
          <small className="field-error" id="auth-register-email-error" role="alert">
            {errors.email}
          </small>
        ) : null}
      </div>

      <div className="auth-fields-row">
        <div className={`auth-field ${errors.password ? 'has-error' : ''}`}>
          <label htmlFor="auth-register-password">Password</label>
          <div className="auth-input-wrap has-toggle">
            <Lock size={16} aria-hidden="true" />
            <input
              id="auth-register-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="6+ characters"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearError('password');
              }}
              aria-invalid={errors.password ? 'true' : undefined}
              aria-describedby={errors.password ? 'auth-register-password-error' : undefined}
            />
            <button
              type="button"
              className="auth-toggle"
              onClick={() => setShowPassword((previous) => !previous)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {errors.password ? (
            <small className="field-error" id="auth-register-password-error" role="alert">
              {errors.password}
            </small>
          ) : null}
        </div>

        <div className={`auth-field ${errors.confirm ? 'has-error' : ''}`}>
          <label htmlFor="auth-register-confirm">Confirm password</label>
          <div className="auth-input-wrap">
            <Lock size={16} aria-hidden="true" />
            <input
              id="auth-register-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repeat password"
              value={confirm}
              onChange={(event) => {
                setConfirm(event.target.value);
                clearError('confirm');
              }}
              aria-invalid={errors.confirm ? 'true' : undefined}
              aria-describedby={errors.confirm ? 'auth-register-confirm-error' : undefined}
            />
          </div>
          {errors.confirm ? (
            <small className="field-error" id="auth-register-confirm-error" role="alert">
              {errors.confirm}
            </small>
          ) : null}
        </div>
      </div>

      <label className="auth-check">
        <input type="checkbox" checked={updates} onChange={(event) => setUpdates(event.target.checked)} />
        <span>Email me study tips, new exam releases and seasonal offers (optional).</span>
      </label>

      <button type="submit" className="btn btn-accent btn-lg btn-block auth-submit">
        <UserPlus size={17} /> Create Account
      </button>

      <p className="auth-switch">
        Already have an account?{' '}
        <button type="button" className="auth-inline-link" onClick={onSwitch}>
          Sign in instead
        </button>
      </p>
    </form>
  );
}

function SignedInPanel({ notice, onSignOut }) {
  const { user } = useAuth();
  const openQuizPicker = useFreeQuizPicker();
  const { count, lastExamSlug } = useCart();
  const firstName = user.name.split(/\s+/)[0];

  return (
    <div className="auth-signed-in">
      {notice ? (
        <div className="auth-notice" role="status">
          <CheckCircle2 size={17} />
          {notice === 'signup'
            ? 'Account created — welcome to BrainDumpsStore!'
            : 'Signed in successfully — welcome back!'}
        </div>
      ) : null}

      <div className="auth-welcome">
        <span className="auth-avatar" aria-hidden="true">
          {initialsOf(user.name)}
        </span>
        <div>
          <span className="eyebrow">Signed in</span>
          <h2 id="auth-title">Welcome back, {firstName}!</h2>
          <p className="auth-welcome-email">
            <Mail size={14} /> {user.email}
          </p>
        </div>
      </div>

      <span className="auth-demo-badge">
        <Sparkles size={14} /> Demo account — stored only in this browser
      </span>

      <div className="auth-quick-grid">
        <Link to="/vendors" className="auth-quick-card">
          <span className="icon-tile tone-orange">
            <BookOpen size={19} />
          </span>
          <strong>Browse exam dumps</strong>
          <span>
            {TOTAL_VENDORS} vendors · {TOTAL_EXAMS.toLocaleString('en-US')} exams
          </span>
          <ArrowRight size={16} className="auth-quick-arrow" />
        </Link>

        <button type="button" className="auth-quick-card" onClick={() => openQuizPicker()}>
          <span className="icon-tile tone-blue">
            <PlayCircle size={19} />
          </span>
          <strong>Start a free quiz</strong>
          <span>Pick any exam and try 5 questions</span>
          <ArrowRight size={16} className="auth-quick-arrow" />
        </button>

        <Link to={`/exam/${lastExamSlug}/cart`} className="auth-quick-card">
          <span className="icon-tile tone-green">
            <ShoppingCart size={19} />
          </span>
          <strong>Open my cart</strong>
          <span>
            {count} {count === 1 ? 'item' : 'items'} saved automatically
          </span>
          <ArrowRight size={16} className="auth-quick-arrow" />
        </Link>

        <Link to="/faqs" className="auth-quick-card">
          <span className="icon-tile tone-purple">
            <LifeBuoy size={19} />
          </span>
          <strong>Help Center</strong>
          <span>Formats, updates, refunds and support</span>
          <ArrowRight size={16} className="auth-quick-arrow" />
        </Link>
      </div>

      <div className="auth-signed-foot">
        <button type="button" className="btn btn-outline" onClick={onSignOut}>
          <LogOut size={16} /> Sign out
        </button>
        <p>
          Need to reach us? Visit the <Link to="/contact">Contact page</Link> or read the{' '}
          <Link to="/guarantee">Guarantee &amp; Refund Policy</Link>.
        </p>
      </div>
    </div>
  );
}

export default function AccountPage() {
  const { user, signOut } = useAuth();
  const [mode, setMode] = useState('signin');
  const [notice, setNotice] = useState('');

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setNotice('');
  };

  const handleDone = (kind) => {
    setNotice(kind);
  };

  const handleSignOut = () => {
    signOut();
    setMode('signin');
    setNotice('');
  };

  return (
    <div className="info-page auth-page">
      <div className="container">
        <Breadcrumbs items={[{ label: user ? 'My Account' : 'Sign in / Register' }]} />

        <div className="auth-layout">
          <aside className="auth-showcase">
            <span className="auth-showcase-glow" aria-hidden="true" />
            <span className="auth-showcase-ring" aria-hidden="true" />
            <div className="auth-showcase-copy">
              <span className="eyebrow eyebrow-light">
                <Sparkles size={14} /> BrainDumpsStore Account
              </span>
              <h1>
                Your exam prep,
                <span className="info-hero-accent">saved in one place</span>
              </h1>
              <p>
                Keep your free demo quizzes, purchased study formats, updates and support requests
                together — on every device you study from.
              </p>
              <ul className="auth-benefit-list">
                {BENEFITS.map((benefit) => {
                  const BenefitIcon = benefit.icon;
                  return (
                    <li key={benefit.title}>
                      <span className="auth-benefit-icon">
                        <BenefitIcon size={18} />
                      </span>
                      <div>
                        <strong>{benefit.title}</strong>
                        <span>{benefit.text}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
            <p className="auth-showcase-note">
              <Sparkles size={14} /> Design preview: this account is stored only in your browser —
              no password or personal data leaves this device.
            </p>
          </aside>

          <section className="auth-card" aria-labelledby={user ? 'auth-title' : 'auth-tabs-heading'}>
            {user ? (
              <SignedInPanel notice={notice} onSignOut={handleSignOut} />
            ) : (
              <>
                <h2 id="auth-tabs-heading" className="sr-only">
                  Sign in or create an account
                </h2>
                <div className="auth-tabs" role="tablist" aria-label="Account access">
                  <button
                    type="button"
                    role="tab"
                    id="auth-tab-signin"
                    aria-selected={mode === 'signin'}
                    aria-controls="auth-panel"
                    className={`auth-tab ${mode === 'signin' ? 'active' : ''}`}
                    onClick={() => switchMode('signin')}
                  >
                    <LogIn size={16} /> Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    id="auth-tab-register"
                    aria-selected={mode === 'register'}
                    aria-controls="auth-panel"
                    className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
                    onClick={() => switchMode('register')}
                  >
                    <UserPlus size={16} /> Create Account
                  </button>
                </div>

                <div
                  className="auth-panel"
                  id="auth-panel"
                  role="tabpanel"
                  aria-labelledby={mode === 'signin' ? 'auth-tab-signin' : 'auth-tab-register'}
                >
                  <div className="auth-demo-note">
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>
                      Demo mode: use any email and a password with 6+ characters. Nothing is sent to a
                      server.
                    </span>
                  </div>
                  {mode === 'signin' ? (
                    <SignInForm onDone={handleDone} onSwitch={() => switchMode('register')} />
                  ) : (
                    <RegisterForm onDone={handleDone} onSwitch={() => switchMode('signin')} />
                  )}
                </div>
              </>
            )}
          </section>
        </div>

        <div className="auth-help-strip">
          <div>
            <span className="icon-tile tone-orange">
              <Headset size={19} />
            </span>
            <div>
              <strong>Trouble signing in?</strong>
              <p>Our support team can help with account access, orders and downloads.</p>
            </div>
          </div>
          <Link to="/contact" className="btn btn-outline">
            Contact Support <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </div>
  );
}
