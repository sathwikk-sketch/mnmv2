import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { resolveMediaUrl } from "../api/client";
import { useCart } from "../context/CartContext";
import { formatPrice } from "../utils/whatsapp";
import "./CartDrawer.css";

export function CartDrawer() {
  const {
    items,
    totalQuantity,
    subtotal,
    hasUnavailableItems,
    syncNotice,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
  } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isDrawerOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") closeDrawer();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) return null;

  const handleCheckout = () => {
    closeDrawer();
    navigate("/checkout");
  };

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDrawer();
      }}
    >
      <aside
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <div className="drawer-header">
          <div>
            <span className="eyebrow">Your Bag</span>
            <h2 className="drawer-title">
              {totalQuantity > 0
                ? `${totalQuantity} ${totalQuantity === 1 ? "Item" : "Items"}`
                : "Cart is Empty"}
            </h2>
          </div>
          <button
            type="button"
            className="drawer-close"
            onClick={closeDrawer}
            aria-label="Close cart"
          >
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {syncNotice && (
            <div className="notice-banner" style={{ marginBottom: 14 }}>
              <p>{syncNotice}</p>
            </div>
          )}

          {items.length === 0 ? (
            <div className="drawer-empty">
              <ShoppingBag size={36} strokeWidth={1.4} className="drawer-empty-icon" />
              <p className="drawer-empty-title">Nothing in your order yet.</p>
              <p className="drawer-empty-sub">
                Browse the late-night menu to add freshly prepared meals,
                bowls, snacks, or beverages.
              </p>
              <Link
                to="/menu"
                className="btn btn-primary"
                onClick={closeDrawer}
              >
                Explore Menu
              </Link>
            </div>
          ) : (
            <ul className="drawer-list">
              {items.map((item) => (
                <li key={item.id} className="drawer-item">
                  <img
                    src={resolveMediaUrl(item.image)}
                    alt={item.name}
                    className="drawer-item-img"
                    loading="lazy"
                  />
                  <div className="drawer-item-info">
                    <div className="drawer-item-top">
                      <h3 className="drawer-item-name">{item.name}</h3>
                      <button
                        type="button"
                        className="drawer-remove-btn"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <p className="drawer-item-unit mono">
                      {formatPrice(item.price)} each
                      {item.available === false ? " · Unavailable" : ""}
                    </p>
                    <div className="drawer-item-bottom">
                      <div className="qty-stepper" aria-label={`Quantity for ${item.name}`}>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          <Minus size={14} />
                        </button>
                        <span className="mono">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                          disabled={item.available === false}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <span className="drawer-line-total mono">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer">
            {hasUnavailableItems && (
              <p className="drawer-tax-note" style={{ color: "var(--danger)" }}>
                Remove unavailable items before proceeding to checkout.
              </p>
            )}
            <div className="drawer-summary-row">
              <span>Item Subtotal</span>
              <span className="mono drawer-subtotal">{formatPrice(subtotal)}</span>
            </div>
            <p className="drawer-tax-note">
              Delivery charges and final payable total are confirmed by our
              team on WhatsApp.
            </p>
            <div className="drawer-actions">
              <button
                type="button"
                className="btn btn-primary btn-block"
                onClick={handleCheckout}
                disabled={hasUnavailableItems}
              >
                Proceed to Checkout
                <ArrowRight size={17} />
              </button>
              <Link
                to="/menu"
                className="btn btn-ghost btn-block"
                onClick={closeDrawer}
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
