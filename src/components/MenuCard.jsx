import { Minus, Plus } from "lucide-react";
import { useCart } from "../context/CartContext";
import { formatPrice } from "../utils/whatsapp";
import "./MenuCard.css";

export function MenuCard({ item }) {
  const { addItem, updateQuantity, getItemQuantity } = useCart();
  const qty = getItemQuantity(item.id);

  return (
    <article className={`menu-card ${!item.available ? "is-unavailable" : ""}`}>
      <div className="menu-card-media">
        <img
          src={item.image}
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
          {item.available ? "Available" : "Unavailable"}
        </span>
      </div>

      <div className="menu-card-body">
        <div className="menu-card-meta">
          <span className="menu-card-category mono">{item.category}</span>
          <span className="menu-card-price mono">{formatPrice(item.price)}</span>
        </div>

        <h3 className="menu-card-title">{item.name}</h3>
        <p className="menu-card-desc">{item.description}</p>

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
                {formatPrice(item.price * qty)} in bag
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
