import { Link } from "react-router-dom";
import { Clock, MessageCircle } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useCatalog } from "../context/CatalogContext";
import {
  buildEnquiryWhatsAppUrl,
  isValidIndianWhatsappNumber,
} from "../utils/whatsapp";
import "./Footer.css";

export function Footer() {
  const { settings } = useCatalog();
  const year = new Date().getFullYear();

  const businessName = settings?.businessName || "Midnight Monk";
  const operatingHours = settings?.operatingHours || "10 PM – 6 AM";
  const whatsappUrl = buildEnquiryWhatsAppUrl(
    `Hi ${businessName} team, I would like to enquire about late-night food delivery (${operatingHours}).`,
    settings?.whatsappNumber
  );
  const canWhatsApp = isValidIndianWhatsappNumber(settings?.whatsappNumber);

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link to="/" aria-label={`${businessName} home`}>
            <BrandLogo
              businessName={businessName}
              logoUrl={settings?.logoUrl || ""}
            />
          </Link>
          <p className="footer-desc">
            Hyperlocal late-night food delivery connecting customers with
            neighbourhood kitchens for freshly prepared meals after hours.
          </p>
          <div className="footer-hours">
            <Clock size={15} className="footer-accent-icon" aria-hidden="true" />
            <span>
              Operating nightly: <strong className="mono">{operatingHours}</strong>
            </span>
          </div>
        </div>

        <div className="footer-col">
          <h3 className="footer-heading">Navigate</h3>
          <ul className="footer-links">
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/menu">Menu</Link>
            </li>
            <li>
              <Link to="/about">About Midnight Monk</Link>
            </li>
            <li>
              <Link to="/contact">Contact</Link>
            </li>
            <li>
              <Link to="/checkout">Checkout</Link>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h3 className="footer-heading">Order &amp; Support</h3>
          <p className="footer-note">
            Orders are placed directly on WhatsApp and confirmed by our
            kitchen team.
          </p>
          {canWhatsApp ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm footer-wa-btn"
            >
              <MessageCircle size={16} aria-hidden="true" />
              Order on WhatsApp
            </a>
          ) : (
            <Link to="/contact" className="btn btn-secondary btn-sm footer-wa-btn">
              Contact Details
            </Link>
          )}
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>
            &copy; {year} {businessName}. All rights reserved.
          </span>
          <span className="mono footer-hours-tag">
            {operatingHours} &middot; INR
          </span>
        </div>
      </div>
    </footer>
  );
}
