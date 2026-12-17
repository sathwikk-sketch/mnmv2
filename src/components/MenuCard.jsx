import { Clock, Minus, Plus } from "lucide-react";
import { resolveMediaUrl } from "../api/client";
import { useCart } from "../context/CartContext";
import { formatPrice } from "../utils/whatsapp";
import "./MenuCard.css";

export function MenuCard({ item }) {
  const { addItem, updateQuantity, getItemQuantity } = useCart();
  const qty = getItemQuantity(item.id);

  const sellingPrice =
    typeof item.sellingPrice === "number" ? item.sellingPrice : item.price;
  const effectivePrice =
    typeof item.effectivePrice === "number" ? item.effectivePrice : sellingPrice;
  const hasDiscount = effectivePrice < sellingPrice;

  const isLowStock =
    item.available &&
    item.stockCount !== null &&
    item.stockCount !== undefined &&
    item.stockCount > 0 &&
    item.stockCount <= (item.lowStockThreshold ?? 5);

  return (
    <article className={`menu-card ${!item.available ? "is-unavailable" : ""}`}>
      <div className="menu-card-media">
        <img
          src={resolveMediaUrl(item.image)}
          alt={item.name}
          loading="lazy"
          decoding="async"
          width="640"
          height="480"
        />
        <span
          className={`availability-tag ${
            item.available ? "is-available" : "is-soldout"
          }`}
        >
          {item.available ? "Available" : "Sold Out"}
        </span>
        {item.isFeatured && item.available && (
          <span className="featured-tag mono">Popular</span>
        )}
      </div>

      <div className="menu-card-body">
        <div className="menu-card-meta">
          <div className="menu-card-meta-left">
            <span
              className={`diet-dot ${item.isVeg ? "is-veg" : "is-nonveg"}`}
              title={item.isVeg ? "Vegetarian" : "Non-Vegetarian"}
              aria-label={item.isVeg ? "Vegetarian" : "Non-Vegetarian"}
            />
            <span className="menu-card-category mono">
              {item.categoryName || item.category}
            </span>
          </div>

          <div className="menu-card-prices">
            {hasDiscount && (
              <span className="menu-card-strike mono">
                {formatPrice(sellingPrice)}
              </span>
            )}
            <span className="menu-card-price mono">
              {formatPrice(effectivePrice)}
            </span>
          </div>
        </div>

        <h3 className="menu-card-title">{item.name}</h3>
        <p className="menu-card-desc">{item.description}</p>

        <div className="menu-card-submeta">
          {item.kitchenName && (
            <span className="menu-card-kitchen">{item.kitchenName}</span>
          )}
          {item.prepTimeMinutes && (
            <span className="menu-card-prep mono">
              <Clock size={12} aria-hidden="true" />
              {item.prepTimeMinutes}m
            </span>
          )}
        </div>

        {isLowStock && (
          <p className="menu-card-lowstock mono">
            Only {item.stockCount} left tonight
          </p>
        )}

        <div className="menu-card-actions">
          {!item.available ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-block"
              disabled
            >
              Currently Unavailable
            </button>
          ) : qty > 0 ? (
            <div className="card-qty-row">
              <div className="qty-stepper card-qty-stepper">
                <button
                  type="button"
                  onClick={() => updateQuantity(item.id, -1)}
                  aria-label={`Decrease quantity of ${item.name}`}
                >
                  <Minus size={15} />
                </button>
                <span className="mono">{qty}</span>
                <button
                  type="button"
                  onClick={() => updateQuantity(item.id, 1)}
                  aria-label={`Increase quantity of ${item.name}`}
                >
                  <Plus size={15} />
                </button>
              </div>
              <span className="card-in-bag mono">
                {formatPrice(effectivePrice * qty)} in bag
              </span>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm btn-block"
              onClick={() => addItem(item)}
            >
              Add to Cart
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
