import { Link, useLocation } from "react-router-dom";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { useCart } from "../context/CartContext";
import { formatPrice } from "../utils/whatsapp";
import "./MobileCartBar.css";

export function MobileCartBar() {
  const { totalQuantity, subtotal, openDrawer } = useCart();
  const location = useLocation();

  if (totalQuantity === 0 || location.pathname === "/checkout") {
    return null;
  }

  return (
    <div className="mobile-cart-bar" role="region" aria-label="Cart summary">
      <button type="button" className="mobile-cart-summary" onClick={openDrawer}>
        <ShoppingBag size={18} className="mobile-cart-icon" />
        <div className="mobile-cart-text">
          <span className="mobile-cart-count">
            {totalQuantity} {totalQuantity === 1 ? "item" : "items"}
          </span>
          <span className="mobile-cart-sub mono">{formatPrice(subtotal)}</span>
        </div>
      </button>

      <Link to="/checkout" className="btn btn-primary btn-sm">
        Checkout
        <ArrowRight size={15} />
      </Link>
    </div>
  );
}
