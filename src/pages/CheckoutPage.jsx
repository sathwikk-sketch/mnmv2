import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { BUSINESS, isPlaceholderWhatsappNumber } from "../config/business";
import { useCart } from "../context/CartContext";
import {
  buildEnquiryWhatsAppUrl,
  buildOrderMessage,
  buildOrderWhatsAppUrl,
  formatPrice,
  generateOrderReference,
} from "../utils/whatsapp";
import { usePageTitle } from "../utils/usePageTitle";
import "./CheckoutPage.css";

const PAYMENT_OPTIONS = [
  {
    id: "UPI",
    value: "UPI — payment instructions confirmed through WhatsApp",
    label: "UPI (Pay after confirmation)",
    description:
      "Payment instructions and UPI ID are shared directly by our team on WhatsApp after availability is verified.",
    enabled: true,
  },
  {
    id: "COD",
    value: "Cash on Delivery",
    label: "Cash on Delivery",
    description:
      "Pay in cash at your doorstep when the order arrives (subject to area availability).",
    enabled: BUSINESS.enableCashOnDelivery,
  },
].filter((opt) => opt.enabled);

function validateMobileNumber(raw) {
  const cleaned = String(raw || "").replace(/[\s\-()]/g, "");
  // Accept 10-digit Indian mobile numbers starting 6-9, optionally prefixed with +91, 91, or 0
  return /^(?:\+?91|0)?[6-9]\d{9}$/.test(cleaned);
}

export function CheckoutPage() {
  usePageTitle(
    "Checkout — Midnight Monk | Place Order on WhatsApp",
    "Enter your delivery details and send your Midnight Monk order directly via WhatsApp."
  );

  const {
    items,
    subtotal,
    updateQuantity,
    removeItem,
    clearCart,
    replaceCart,
  } = useCart();

  const [form, setForm] = useState({
    fullName: "",
    mobile: "",
    address: "",
    area: "",
    landmark: "",
    paymentMethod: PAYMENT_OPTIONS[0].value,
    instructions: "",
  });

  const [errors, setErrors] = useState({});
  const [submittedOrder, setSubmittedOrder] = useState(null);
  const [copied, setCopied] = useState(false);

  const hasPlaceholderNumber = isPlaceholderWhatsappNumber();

  const livePreviewMessage = useMemo(() => {
    if (items.length === 0) return "";
    return buildOrderMessage({
      orderRef: "MM-PREVIEW",
      customer: {
        fullName: form.fullName || "[Your Name]",
        mobile: form.mobile || "[Mobile Number]",
        address: form.address || "[Delivery Address]",
        area: form.area || "[Area / Locality]",
        landmark: form.landmark || "[Landmark]",
        paymentMethod: form.paymentMethod,
        instructions: form.instructions,
      },
      items,
      subtotal,
    });
  }, [form, items, subtotal]);

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (items.length === 0) {
      nextErrors.cart = "Add at least one item to your bag before placing an order.";
    }
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      nextErrors.fullName = "Please enter your full name.";
    }
    if (!validateMobileNumber(form.mobile)) {
      nextErrors.mobile =
        "Enter a valid 10-digit Indian mobile number (e.g. 9876543210).";
    }
    if (!form.address.trim() || form.address.trim().length < 6) {
      nextErrors.address = "Please enter your complete delivery address.";
    }
    if (!form.area.trim()) {
      nextErrors.area = "Please enter your area or locality.";
    }
    if (!form.landmark.trim()) {
      nextErrors.landmark = "Please enter a nearby landmark for our rider.";
    }
    if (!form.paymentMethod) {
      nextErrors.paymentMethod = "Select a preferred payment method.";
    }
    return nextErrors;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstKey = Object.keys(nextErrors)[0];
      const target = document.getElementById(`field-${firstKey}`);
      if (target) target.focus();
      return;
    }

    const orderRef = generateOrderReference();
    const orderPayload = {
      orderRef,
      customer: { ...form },
      items: items.map((entry) => ({ ...entry })),
      subtotal,
    };

    const whatsappUrl = buildOrderWhatsAppUrl(orderPayload);
    const message = buildOrderMessage(orderPayload);

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");

    setSubmittedOrder({
      ...orderPayload,
      whatsappUrl,
      message,
    });
    clearCart();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCopyMessage = async () => {
    if (!submittedOrder?.message) return;
    try {
      await navigator.clipboard.writeText(submittedOrder.message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleModifyOrder = () => {
    if (!submittedOrder) return;
    replaceCart(submittedOrder.items);
    setForm(submittedOrder.customer);
    setSubmittedOrder(null);
  };

  /* POST-SUBMISSION ORDER HANDOFF VIEW */
  if (submittedOrder) {
    return (
      <div className="checkout-page">
        <section className="section">
          <div className="container handoff-container">
            <div className="handoff-card">
              <span className="eyebrow">WhatsApp Order Ready</span>
              <h1 className="display-title handoff-title">
                Send Your Order In WhatsApp
              </h1>

              <div className="handoff-ref-box">
                <span className="handoff-ref-label mono">ORDER REFERENCE</span>
                <strong className="handoff-ref-value mono">
                  {submittedOrder.orderRef}
                </strong>
              </div>

              <div className="notice-banner handoff-honest-notice">
                <MessageCircle
                  size={19}
                  className="notice-icon"
                  aria-hidden="true"
                />
                <p>
                  <strong>
                    Complete your order by pressing Send in WhatsApp. Your order
                    is confirmed only after our team replies.
                  </strong>{" "}
                  This static website does not automatically transmit orders or
                  process payments.
                </p>
              </div>

              {hasPlaceholderNumber && (
                <div className="notice-banner handoff-warning-notice">
                  <AlertTriangle
                    size={18}
                    className="notice-icon"
                    aria-hidden="true"
                  />
                  <p>
                    <strong>Placeholder WhatsApp Number Active:</strong>{" "}
                    <code className="mono">{BUSINESS.whatsappNumber}</code> is
                    configured in{" "}
                    <code className="mono">src/config/business.js</code>.
                    Replace it with the real business number before live orders.
                  </p>
                </div>
              )}

              <div className="handoff-primary-actions">
                <a
                  href={submittedOrder.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  Open WhatsApp Order
                  <ExternalLink size={16} />
                </a>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleCopyMessage}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? "Copied Message" : "Copy Order Text"}
                </button>
              </div>

              <div className="handoff-summary">
                <h2 className="handoff-summary-heading mono">
                  ORDER SUMMARY &middot; {submittedOrder.items.length}{" "}
                  {submittedOrder.items.length === 1 ? "ITEM" : "ITEMS"}
                </h2>
                <ul className="handoff-items">
                  {submittedOrder.items.map((item) => (
                    <li key={item.id} className="handoff-item-row">
                      <span>
                        {item.name}{" "}
                        <span className="mono text-muted">
                          &times; {item.quantity}
                        </span>
                      </span>
                      <span className="mono">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="handoff-subtotal-row">
                  <span>Item Subtotal</span>
                  <span className="mono handoff-subtotal">
                    {formatPrice(submittedOrder.subtotal)}
                  </span>
                </div>
                <p className="handoff-confirm-note">
                  The Midnight Monk team will confirm item availability,
                  applicable delivery charges, and final payable amount on
                  WhatsApp.
                </p>
              </div>

              <div className="handoff-footer-actions">
                <Link to="/menu" className="btn btn-ghost btn-sm">
                  <ArrowLeft size={15} />
                  Return to Menu
                </Link>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleModifyOrder}
                >
                  Edit &amp; Resend Order
                </button>
                <a
                  href={buildEnquiryWhatsAppUrl(
                    `Hi ${BUSINESS.name} support, I need help with order reference ${submittedOrder.orderRef}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost btn-sm"
                >
                  Customer Support on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  /* EMPTY CART STATE */
  if (items.length === 0) {
    return (
      <div className="checkout-page">
        <section className="section">
          <div className="container">
            <div className="checkout-empty">
              <ShoppingBag size={40} strokeWidth={1.4} className="checkout-empty-icon" />
              <h1 className="display-title checkout-empty-title">
                Your Bag Is Empty
              </h1>
              <p className="checkout-empty-text">
                Add at least one item from the menu before entering your
                delivery details.
              </p>
              <Link to="/menu" className="btn btn-primary">
                Explore Menu
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <section className="checkout-header">
        <div className="container">
          <Link to="/menu" className="back-link">
            <ArrowLeft size={15} />
            Back to Menu
          </Link>
          <h1 className="display-title checkout-title">Checkout</h1>
          <p className="checkout-subtitle">
            Enter your delivery details below. Clicking Place Order opens
            WhatsApp with your formatted order ready to send.
          </p>
        </div>
      </section>

      <section className="section-tight">
        <div className="container checkout-grid">
          {/* FORM */}
          <form className="checkout-form" onSubmit={handleSubmit} noValidate>
            {hasPlaceholderNumber && (
              <div className="notice-banner">
                <AlertTriangle size={18} className="notice-icon" aria-hidden="true" />
                <p>
                  <strong>Setup Reminder:</strong> WhatsApp number is currently{" "}
                  <code className="mono">{BUSINESS.whatsappNumber}</code> in{" "}
                  <code className="mono">src/config/business.js</code>.
                </p>
              </div>
            )}

            <div className="form-section">
              <h2 className="form-section-title">1. Customer Details</h2>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="field-fullName">
                    Full Name <span className="req">*</span>
                  </label>
                  <input
                    id="field-fullName"
                    type="text"
                    autoComplete="name"
                    value={form.fullName}
                    onChange={handleChange("fullName")}
                    placeholder="e.g. Aarav Sharma"
                    aria-invalid={Boolean(errors.fullName)}
                  />
                  {errors.fullName && (
                    <span className="field-error" role="alert">
                      {errors.fullName}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="field-mobile">
                    Mobile Number <span className="req">*</span>
                  </label>
                  <input
                    id="field-mobile"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={form.mobile}
                    onChange={handleChange("mobile")}
                    placeholder="10-digit mobile (e.g. 9876543210)"
                    aria-invalid={Boolean(errors.mobile)}
                  />
                  {errors.mobile && (
                    <span className="field-error" role="alert">
                      {errors.mobile}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="form-section">
              <h2 className="form-section-title">2. Delivery Address</h2>

              <div className="form-field">
                <label htmlFor="field-address">
                  Full Delivery Address <span className="req">*</span>
                </label>
                <textarea
                  id="field-address"
                  rows={3}
                  autoComplete="street-address"
                  value={form.address}
                  onChange={handleChange("address")}
                  placeholder="Flat / room number, building or hostel name, street"
                  aria-invalid={Boolean(errors.address)}
                />
                {errors.address && (
                  <span className="field-error" role="alert">
                    {errors.address}
                  </span>
                )}
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="field-area">
                    Area / Locality <span className="req">*</span>
                  </label>
                  <input
                    id="field-area"
                    type="text"
                    value={form.area}
                    onChange={handleChange("area")}
                    placeholder="e.g. Sector 4 / University Road"
                    aria-invalid={Boolean(errors.area)}
                  />
                  {errors.area && (
                    <span className="field-error" role="alert">
                      {errors.area}
                    </span>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="field-landmark">
                    Landmark <span className="req">*</span>
                  </label>
                  <input
                    id="field-landmark"
                    type="text"
                    value={form.landmark}
                    onChange={handleChange("landmark")}
                    placeholder="e.g. Opposite Main Gate"
                    aria-invalid={Boolean(errors.landmark)}
                  />
                  {errors.landmark && (
                    <span className="field-error" role="alert">
                      {errors.landmark}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="form-section">
              <h2 className="form-section-title">3. Preferred Payment Method</h2>
              <div className="payment-options" role="radiogroup" aria-label="Preferred payment method">
                {PAYMENT_OPTIONS.map((option) => (
                  <label
                    key={option.id}
                    className={`payment-option ${
                      form.paymentMethod === option.value ? "is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.value}
                      checked={form.paymentMethod === option.value}
                      onChange={handleChange("paymentMethod")}
                    />
                    <div>
                      <span className="payment-option-label">{option.label}</span>
                      <p className="payment-option-desc">{option.description}</p>
                    </div>
                  </label>
                ))}
              </div>
              {errors.paymentMethod && (
                <span className="field-error" role="alert">
                  {errors.paymentMethod}
                </span>
              )}
            </div>

            <div className="form-section">
              <h2 className="form-section-title">
                4. Special Delivery Instructions
              </h2>
              <div className="form-field">
                <label htmlFor="field-instructions">
                  Instructions for Kitchen or Rider (Optional)
                </label>
                <textarea
                  id="field-instructions"
                  rows={2}
                  value={form.instructions}
                  onChange={handleChange("instructions")}
                  placeholder="e.g. Call on arrival instead of ringing bell, medium spice"
                />
              </div>
            </div>

            <div className="checkout-submit-block">
              <button type="submit" className="btn btn-primary btn-block">
                <MessageCircle size={18} />
                Place Order via WhatsApp
              </button>
              <p className="checkout-submit-note">
                WhatsApp will open in a new tab with your formatted order. Press
                Send in WhatsApp to submit it to our kitchen.
              </p>
            </div>
          </form>

          {/* ORDER SUMMARY SIDEBAR */}
          <aside className="checkout-summary" aria-label="Order summary">
            <div className="summary-card">
              <div className="summary-head">
                <h2 className="summary-title">Your Order</h2>
                <Link to="/menu" className="summary-add-more">
                  + Add items
                </Link>
              </div>

              <ul className="summary-items">
                {items.map((item) => (
                  <li key={item.id} className="summary-item">
                    <div className="summary-item-info">
                      <span className="summary-item-name">{item.name}</span>
                      <span className="summary-item-unit mono">
                        {formatPrice(item.price)} each
                      </span>
                    </div>

                    <div className="summary-item-controls">
                      <div className="qty-stepper summary-stepper">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          <Minus size={13} />
                        </button>
                        <span className="mono">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <span className="summary-line-total mono">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        className="summary-remove"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="summary-totals">
                <div className="summary-row">
                  <span>Item Subtotal</span>
                  <span className="mono summary-subtotal-val">
                    {formatPrice(subtotal)}
                  </span>
                </div>
                <div className="summary-row summary-row-muted">
                  <span>Delivery Charges</span>
                  <span>Confirmed on WhatsApp</span>
                </div>
              </div>

              <details className="message-preview-details">
                <summary>Preview WhatsApp Message</summary>
                <pre className="message-preview-pre mono">
                  {livePreviewMessage}
                </pre>
              </details>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
