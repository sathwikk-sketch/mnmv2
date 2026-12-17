import { useEffect, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { Menu, ShoppingBag, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useCart } from "../context/CartContext";
import { useCatalog } from "../context/CatalogContext";
import { formatPrice } from "../utils/whatsapp";
import "./Navbar.css";

const NAV_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/menu", label: "Menu" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

export function Navbar() {
  const { totalQuantity, subtotal, openDrawer } = useCart();
  const { settings } = useCatalog();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const topNotice = settings?.isTemporarilyClosed
    ? settings.closureNotice ||
      "Midnight Monk is temporarily closed for orders right now."
    : settings?.announcement;

  return (
    <>
      {topNotice && (
        <div
          className={`site-announcement ${
            settings?.isTemporarilyClosed ? "is-closed" : ""
          }`}
        >
          <div className="container">{topNotice}</div>
        </div>
      )}
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="header-logo" aria-label="Midnight Monk home">
            <BrandLogo
              showHours
              businessName={settings?.businessName || "Midnight Monk"}
              operatingHours={settings?.operatingHours || "10 PM – 6 AM"}
              logoUrl={settings?.logoUrl || ""}
            />
          </Link>

          <nav className="desktop-nav" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `nav-link ${isActive ? "is-active" : ""}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="cart-trigger"
              onClick={openDrawer}
              aria-label={`Open shopping cart with ${totalQuantity} items`}
            >
              <ShoppingBag size={18} strokeWidth={1.8} />
              <span className="cart-trigger-label">
                {totalQuantity > 0 ? formatPrice(subtotal) : "Cart"}
              </span>
              {totalQuantity > 0 && (
                <span className="cart-count mono">{totalQuantity}</span>
              )}
            </button>

            <Link
              to={totalQuantity > 0 ? "/checkout" : "/menu"}
              className="btn btn-primary btn-sm header-order-cta"
            >
              Order Now
            </Link>

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            id="mobile-navigation"
            className="mobile-nav"
            aria-label="Mobile navigation"
          >
            <div className="container mobile-nav-inner">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `mobile-nav-link ${isActive ? "is-active" : ""}`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mobile-nav-cta">
                <Link
                  to={totalQuantity > 0 ? "/checkout" : "/menu"}
                  className="btn btn-primary btn-block"
                >
                  Order Now
                </Link>
              </div>
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
