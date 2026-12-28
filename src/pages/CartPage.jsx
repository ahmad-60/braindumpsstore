import { useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  HelpCircle,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { useCart } from '../context/CartContext.jsx';
import {
  getBundleSavings,
  getExamShortName,
  getFormatsForExam,
} from '../data/index.js';
import { PROMO } from '../data/siteData.js';
import { useExam } from '../data/useExam.js';

const COUPON_CODE = PROMO.coupon;
const COUPON_RATE = 0.1;
const MAX_QTY = 10;

const money = (value) => `$${Number(value || 0).toFixed(2)}`;

function initials(name = '') {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function clampQty(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 1;
  return Math.max(1, Math.min(MAX_QTY, Math.round(number)));
}

function CheckoutForm({ subtotal, discount, total, itemCount, couponCode, onPlace, onCancel }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [method, setMethod] = useState('card');
  const [error, setError] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    onPlace({ name: name.trim(), email: email.trim(), method });
  };

  return (
    <form className="checkout-form" onSubmit={handleSubmit} noValidate>
      <div className="checkout-demo-note">
        <Sparkles size={17} />
        <p>
          <strong>Design preview:</strong> this checkout is for demonstration only. No payment
          details are collected and no order is charged.
        </p>
      </div>

      <div className="checkout-fields">
        <label className="field">
          <span>Full name</span>
          <input
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            placeholder="Alex Morgan"
            autoComplete="name"
          />
        </label>
        <label className="field">
          <span>Email address</span>
          <input
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError('');
            }}
            placeholder="alex@example.com"
            autoComplete="email"
          />
        </label>
      </div>

      <fieldset className="checkout-methods">
        <legend>Payment method</legend>
        <label className={`checkout-method ${method === 'card' ? 'selected' : ''}`}>
          <input
            type="radio"
            name="payment-method"
            value="card"
            checked={method === 'card'}
            onChange={() => setMethod('card')}
          />
          <CreditCard size={18} />
          <span>
            <strong>Credit / Debit Card</strong>
            <small>Demo card checkout — no card fields required</small>
          </span>
        </label>
        <label className={`checkout-method ${method === 'paypal' ? 'selected' : ''}`}>
          <input
            type="radio"
            name="payment-method"
            value="paypal"
            checked={method === 'paypal'}
            onChange={() => setMethod('paypal')}
          />
          <Sparkles size={18} />
          <span>
            <strong>PayPal</strong>
            <small>Demo PayPal checkout</small>
          </span>
        </label>
      </fieldset>

      <div className="checkout-summary">
        <div>
          <span>Items ({itemCount})</span>
          <strong>{money(subtotal)}</strong>
        </div>
        {discount > 0 ? (
          <div className="discount-row">
            <span>Coupon ({couponCode})</span>
            <strong>−{money(discount)}</strong>
          </div>
        ) : null}
        <div className="grand-total">
          <span>Total due today</span>
          <strong>{money(total)}</strong>
        </div>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="modal-actions">
        <button type="button" className="btn btn-outline" onClick={onCancel}>
          Back to cart
        </button>
        <button type="submit" className="btn btn-accent btn-lg">
          <Lock size={16} /> Place Demo Order — {money(total)}
        </button>
      </div>
    </form>
  );
}

function CartContent({ exam }) {
  const { cart, count, addItem, updateQty, removeItem, clearCart } = useCart();
  const [searchParams] = useSearchParams();
  const short = getExamShortName(exam);
  const vendorName = exam.vendorName;
  const vendorSlug = exam.vendorSlug;
  const formats = useMemo(() => getFormatsForExam(exam), [exam]);
  const bundleSavings = getBundleSavings(exam);
  const requestedFormat = searchParams.get('format');

  const [formatId, setFormatId] = useState(
    formats.some((format) => format.id === requestedFormat)
      ? requestedFormat
      : formats[0]?.id || 'pdf'
  );
  const [qty, setQty] = useState(1);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState({ applied: false, code: '', error: '' });
  const [notice, setNotice] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [order, setOrder] = useState(null);
  const summaryRef = useRef(null);

  const selectedFormat = formats.find((format) => format.id === formatId) || formats[0];

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discount = coupon.applied ? subtotal * COUPON_RATE : 0;
  const total = Math.max(0, subtotal - discount);
  const selectedInCart = cart.some((item) => item.id === `${exam.slug}:${selectedFormat.id}`);

  const handleAddToCart = () => {
    addItem(
      {
        id: `${exam.slug}:${selectedFormat.id}`,
        slug: exam.slug,
        vendorSlug,
        vendorName,
        examName: exam.fullName,
        formatId: selectedFormat.id,
        formatName: selectedFormat.name,
        price: selectedFormat.price,
      },
      qty
    );
    setNotice({
      tone: 'success',
      text: `${selectedFormat.name} × ${qty} added to your cart.`,
    });
  };

  const applyCoupon = (event) => {
    event.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCoupon({ applied: false, code: '', error: 'Enter a coupon code first.' });
      return;
    }
    if (code === COUPON_CODE) {
      setCoupon({ applied: true, code, error: '' });
      return;
    }
    setCoupon({
      applied: false,
      code: '',
      error: `That coupon code isn’t valid. Try ${COUPON_CODE} for the current offer.`,
    });
  };

  const removeCoupon = () => {
    setCoupon({ applied: false, code: '', error: '' });
    setCouponInput('');
  };

  const openCheckout = () => {
    if (!cart.length) return;
    setCheckoutOpen(true);
  };

  const placeOrder = (details) => {
    const placedOrder = {
      id: `BDS-${Date.now().toString().slice(-6)}`,
      ...details,
      items: cart,
      subtotal,
      discount,
      total,
      couponCode: coupon.applied ? coupon.code : '',
      placedAt: new Date().toLocaleString(),
    };
    setOrder(placedOrder);
    setCheckoutOpen(false);
    clearCart();
    setNotice(null);
    setCoupon({ applied: false, code: '', error: '' });
    setCouponInput('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (order) {
    const orderQty = order.items.reduce((sum, item) => sum + item.qty, 0);
    return (
      <div className="cart-page">
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'All Vendors', to: '/vendors' },
              { label: vendorName, to: `/vendor/${vendorSlug}` },
              { label: short, to: `/exam/${exam.slug}` },
              { label: 'Order confirmed' },
            ]}
          />

          <section className="order-success">
            <span className="success-icon">
              <CheckCircle2 size={40} />
            </span>
            <span className="eyebrow">Demo order confirmed</span>
            <h1>Thanks, {order.name.split(' ')[0]} — your order preview is ready!</h1>
            <p className="success-lead">
              We&apos;ve prepared your order summary for <strong>{order.email}</strong>. This was a
              design preview, so no payment was processed and no files were sent.
            </p>

            <div className="success-card">
              <div className="success-meta">
                <div>
                  <span>Order number</span>
                  <strong>{order.id}</strong>
                </div>
                <div>
                  <span>Placed</span>
                  <strong>{order.placedAt}</strong>
                </div>
                <div>
                  <span>Payment</span>
                  <strong>{order.method === 'paypal' ? 'PayPal (demo)' : 'Card (demo)'}</strong>
                </div>
              </div>

              <ul className="success-items">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <div>
                      <strong>{item.formatName}</strong>
                      <span>
                        {item.examName} · Qty {item.qty}
                      </span>
                    </div>
                    <strong>{money(item.price * item.qty)}</strong>
                  </li>
                ))}
              </ul>

              <div className="success-totals">
                <div>
                  <span>Subtotal</span>
                  <strong>{money(order.subtotal)}</strong>
                </div>
                {order.discount > 0 ? (
                  <div className="discount-row">
                    <span>Coupon ({order.couponCode})</span>
                    <strong>−{money(order.discount)}</strong>
                  </div>
                ) : null}
                <div className="grand-total">
                  <span>Total ({orderQty} {orderQty === 1 ? 'item' : 'items'})</span>
                  <strong>{money(order.total)}</strong>
                </div>
              </div>
            </div>

            <p className="success-next">
              <Download size={16} /> In the live store, download links and practice-test access
              would appear here and in your account inbox right after payment.
            </p>

            <div className="inline-actions">
              <Link to="/vendors" className="btn btn-primary btn-lg">
                Back to All Vendors <ArrowRight size={17} />
              </Link>
              <Link to={`/exam/${exam.slug}`} className="btn btn-outline btn-lg">
                Return to exam info
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <div className="container">
        <Breadcrumbs
          items={[
            { label: 'All Vendors', to: '/vendors' },
            { label: vendorName, to: `/vendor/${vendorSlug}` },
            { label: short, to: `/exam/${exam.slug}` },
            { label: 'Add to Cart' },
          ]}
        />

        <div className="cart-heading">
          <div>
            <span className="eyebrow">Secure checkout</span>
            <h1>Add to Cart</h1>
            <p>
              Choose the study format that fits you best, add it to your cart and review your order
              before checkout.
            </p>
          </div>
          <ol className="cart-steps" aria-label="Purchase progress">
            <li className="done">
              <span>
                <Check size={14} />
              </span>
              Exam info
            </li>
            <li className="active">
              <span>2</span>
              Add to Cart
            </li>
            <li>
              <span>3</span>
              Checkout
            </li>
          </ol>
        </div>

        <div className="cart-layout">
          <div className="cart-main">
            <section className="cart-product-card" aria-label="Choose product format">
              <div className="cart-product-head">
                <span className="cart-product-avatar">{initials(vendorName)}</span>
                <div className="cart-product-title">
                  <span className="pill pill-navy">{vendorName}</span>
                  <h2>{exam.fullName}</h2>
                  <div className="cart-product-meta">
                    <span>
                      <HelpCircle size={14} />
                      {exam.totalQuestions
                        ? `${exam.totalQuestions} Questions`
                        : 'Latest question bank'}
                    </span>
                    <span>
                      <CalendarDays size={14} /> Updated {exam.updated || 'recently'}
                    </span>
                    <span>
                      <FileText size={14} /> Exam Code: {exam.examCode || '—'}
                    </span>
                  </div>
                </div>
                <Link to={`/exam/${exam.slug}`} className="text-link cart-back-link">
                  <ArrowLeft size={15} /> Exam info
                </Link>
              </div>

              <div className="format-picker-head">
                <h3>1. Choose your format</h3>
                <span>All formats include 90 days of free updates</span>
              </div>

              <div className="format-picker" role="radiogroup" aria-label="Study format">
                {formats.map((format) => {
                  const active = format.id === selectedFormat.id;
                  return (
                    <label
                      key={format.id}
                      className={`format-option ${active ? 'selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="study-format"
                        value={format.id}
                        checked={active}
                        onChange={() => {
                          setFormatId(format.id);
                          setNotice(null);
                        }}
                      />
                      <span className="format-option-radio" aria-hidden="true" />
                      <span className="format-option-icon">
                        <Icon
                          name={format.id === 'bundle' ? 'package' : format.id}
                          size={22}
                        />
                      </span>
                      <span className="format-option-body">
                        <span className="format-option-title">
                          {format.name}
                          {format.badge ? (
                            <span
                              className={`format-badge ${
                                format.id === 'bundle' ? 'badge-green' : 'badge-orange'
                              }`}
                            >
                              {format.badge}
                            </span>
                          ) : null}
                        </span>
                        <span className="format-option-tagline">{format.tagline}</span>
                        <span className="format-option-desc">{format.description}</span>
                      </span>
                      <span className="format-option-price">
                        <strong>{money(format.price)}</strong>
                        {format.id === 'bundle' && bundleSavings > 0 ? (
                          <small className="save-small">Save {money(bundleSavings)}</small>
                        ) : format.id === 'pdf' && format.price === Math.min(...formats.map((f) => f.price)) ? (
                          <small>Lowest price</small>
                        ) : (
                          <small>One-time</small>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="format-details">
                <div>
                  <h3>Included with {selectedFormat.name}</h3>
                  <ul className="check-list">
                    {selectedFormat.features.map((feature) => (
                      <li key={feature}>
                        <CheckCircle2 size={16} /> {feature}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="format-details-badges">
                  <span>
                    <RefreshCw size={15} /> 90-day free updates
                  </span>
                  <span>
                    <Download size={15} /> Instant access
                  </span>
                  <span>
                    <ShieldCheck size={15} /> Secure checkout
                  </span>
                </div>
              </div>

              <div className="cart-add-row">
                <div className="qty-control" aria-label="Quantity">
                  <button
                    type="button"
                    onClick={() => setQty((value) => Math.max(1, value - 1))}
                    disabled={qty <= 1}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={MAX_QTY}
                    value={qty}
                    onChange={(event) => setQty(clampQty(event.target.value))}
                    aria-label="Quantity"
                  />
                  <button
                    type="button"
                    onClick={() => setQty((value) => Math.min(MAX_QTY, value + 1))}
                    disabled={qty >= MAX_QTY}
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-accent btn-lg cart-add-btn"
                  onClick={handleAddToCart}
                >
                  <ShoppingCart size={18} /> Add to Cart — {money(selectedFormat.price * qty)}
                </button>
              </div>

              {selectedInCart ? (
                <p className="cart-inline-hint">
                  <CheckCircle2 size={15} /> This format is already in your cart. Clicking Add to
                  Cart adds more licenses.
                </p>
              ) : null}

              {notice ? (
                <div className={`cart-notice ${notice.tone}`} role="status">
                  <CheckCircle2 size={17} />
                  <span>{notice.text}</span>
                  <button
                    type="button"
                    className="notice-link"
                    onClick={() =>
                      summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                  >
                    View order summary <ArrowRight size={14} />
                  </button>
                </div>
              ) : null}
            </section>

            <div className="cart-assurance">
              <div>
                <span className="icon-tile tone-blue">
                  <RefreshCw size={19} />
                </span>
                <div>
                  <strong>90 days of free updates</strong>
                  <span>New questions land in your account automatically.</span>
                </div>
              </div>
              <div>
                <span className="icon-tile tone-green">
                  <ShieldCheck size={19} />
                </span>
                <div>
                  <strong>100% satisfaction promise</strong>
                  <span>Backed by 10+ years and 50,000+ certified customers.</span>
                </div>
              </div>
              <div>
                <span className="icon-tile tone-orange">
                  <Icon name="headset" size={19} />
                </span>
                <div>
                  <strong>24/7 customer support</strong>
                  <span>Product questions answered within 4 business hours.</span>
                </div>
              </div>
            </div>
          </div>

          <aside className="cart-side" ref={summaryRef} aria-label="Order summary">
            <div className="summary-card">
              <div className="summary-head">
                <h2>Order Summary</h2>
                <span className="count-pill">
                  {count} {count === 1 ? 'item' : 'items'}
                </span>
              </div>

              {cart.length ? (
                <ul className="summary-items">
                  {cart.map((item) => (
                    <li className="summary-item" key={item.id}>
                      <div className="summary-item-top">
                        <div>
                          <strong>{item.formatName}</strong>
                          <span>{item.examName}</span>
                        </div>
                        <strong>{money(item.price * item.qty)}</strong>
                      </div>
                      <div className="summary-item-controls">
                        <div className="qty-control small">
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, item.qty - 1)}
                            disabled={item.qty <= 1}
                            aria-label={`Decrease quantity of ${item.formatName}`}
                          >
                            <Minus size={14} />
                          </button>
                          <span>{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.id, item.qty + 1)}
                            disabled={item.qty >= MAX_QTY}
                            aria-label={`Increase quantity of ${item.formatName}`}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="remove-btn"
                          onClick={() => removeItem(item.id)}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="summary-empty">
                  <span className="empty-icon">
                    <ShoppingCart size={22} />
                  </span>
                  <strong>Your cart is empty</strong>
                  <p>
                    Pick a format on the left and click <em>Add to Cart</em> to start your order.
                  </p>
                </div>
              )}

              <form className="coupon-form" onSubmit={applyCoupon}>
                <label htmlFor="coupon">Coupon code</label>
                <div className="coupon-row">
                  <div className="input-with-icon">
                    <Tag size={16} aria-hidden="true" />
                    <input
                      id="coupon"
                      type="text"
                      value={couponInput}
                      onChange={(event) => {
                        setCouponInput(event.target.value);
                        if (coupon.error) setCoupon((prev) => ({ ...prev, error: '' }));
                      }}
                      placeholder={`e.g. ${COUPON_CODE}`}
                      autoComplete="off"
                    />
                  </div>
                  <button type="submit" className="btn btn-outline">
                    Apply
                  </button>
                </div>
                {coupon.applied ? (
                  <p className="coupon-success">
                    <CheckCircle2 size={15} /> {coupon.code} applied — {Math.round(COUPON_RATE * 100)}%
                    off your order.{' '}
                    <button type="button" onClick={removeCoupon}>
                      Remove
                    </button>
                  </p>
                ) : null}
                {coupon.error ? (
                  <p className="coupon-error" role="alert">
                    <AlertCircle size={15} /> {coupon.error}
                  </p>
                ) : null}
                {!coupon.applied && !coupon.error ? (
                  <p className="coupon-hint">
                    {PROMO.highlight} offer: use{' '}
                    <button
                      type="button"
                      className="inline-code"
                      onClick={() => setCouponInput(COUPON_CODE)}
                    >
                      {COUPON_CODE}
                    </button>{' '}
                    for {Math.round(COUPON_RATE * 100)}% off.
                  </p>
                ) : null}
              </form>

              <div className="summary-totals">
                <div>
                  <span>Subtotal</span>
                  <strong>{money(subtotal)}</strong>
                </div>
                {coupon.applied ? (
                  <div className="discount-row">
                    <span>Coupon ({coupon.code})</span>
                    <strong>−{money(discount)}</strong>
                  </div>
                ) : null}
                <div>
                  <span>90 days of updates</span>
                  <strong className="free-tag">Included</strong>
                </div>
                <div className="grand-total">
                  <span>Total</span>
                  <strong>{money(total)}</strong>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-block btn-lg"
                onClick={openCheckout}
                disabled={!cart.length}
              >
                <Lock size={16} /> Proceed to Secure Checkout <ArrowRight size={17} />
              </button>
              <p className="summary-note">
                <ShieldCheck size={14} /> 256-bit SSL secured · This preview does not process real
                payments.
              </p>

              <div className="summary-trust">
                <span>
                  <CheckCircle2 size={15} /> 100% satisfaction guarantee
                </span>
                <span>
                  <CheckCircle2 size={15} /> Instant access after checkout
                </span>
                <span>
                  <CheckCircle2 size={15} /> 90 days of free updates
                </span>
              </div>
            </div>

            <Link to="/vendors" className="text-link cart-continue">
              <ArrowLeft size={15} /> Continue browsing vendors
            </Link>
          </aside>
        </div>
      </div>

      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title="Secure Checkout"
        icon={<CreditCard size={26} />}
        size="lg"
        tone="accent"
      >
        <CheckoutForm
          subtotal={subtotal}
          discount={discount}
          total={total}
          itemCount={count}
          couponCode={coupon.applied ? coupon.code : ''}
          onCancel={() => setCheckoutOpen(false)}
          onPlace={placeOrder}
        />
      </Modal>
    </div>
  );
}

function CartSkeleton({ summary }) {
  return (
    <div className="cart-page">
      <div className="container">
        <Breadcrumbs
          items={[
            { label: 'All Vendors', to: '/vendors' },
            ...(summary?.vendorName
              ? [{ label: summary.vendorName, to: `/vendor/${summary.vendorSlug}` }]
              : []),
            { label: 'Add to Cart' },
          ]}
        />
        <div className="cart-heading">
          <div>
            <span className="skeleton-line w-25" />
            <span className="skeleton-line w-40 huge" />
            <span className="skeleton-line w-70" />
          </div>
        </div>
        <div className="cart-layout" aria-hidden="true">
          <div className="cart-main">
            <div className="skeleton-card extra-tall-card" />
          </div>
          <aside className="cart-side">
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

function CartMessage({ title, eyebrow, children, icon }) {
  return (
    <div className="cart-page">
      <div className="container">
        <Breadcrumbs
          items={[{ label: 'All Vendors', to: '/vendors' }, { label: 'Add to Cart' }]}
        />
        <div className="empty-state">
          <span className="empty-icon">{icon || <HelpCircle size={26} />}</span>
          {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
          <h1>{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}

export default function CartPage() {
  const { examSlug } = useParams();
  const { status, exam, summary } = useExam(examSlug);

  if (status === 'loading') return <CartSkeleton summary={summary} />;

  if (status === 'missing') {
    return (
      <CartMessage title="We couldn't find that product">
        <p>
          The exam “{examSlug}” isn&apos;t part of the BrainDumpsStore catalog. Browse all vendors
          to find the exam you were looking for.
        </p>
        <div className="inline-actions">
          <Link to="/vendors" className="btn btn-primary btn-lg">
            Browse All Vendors
          </Link>
        </div>
      </CartMessage>
    );
  }

  if (status === 'error') {
    return (
      <CartMessage title="We couldn't load this product">
        <p>Please refresh the page to try loading the exam details again.</p>
        <div className="inline-actions">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => window.location.reload()}
          >
            Refresh page
          </button>
        </div>
      </CartMessage>
    );
  }

  return <CartContent key={exam.slug} exam={exam} />;
}
