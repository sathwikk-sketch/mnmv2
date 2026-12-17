import { Link } from "react-router-dom";
import { ArrowRight, Clock, MessageCircle } from "lucide-react";
import { BUSINESS } from "../config/business";
import { MENU_ITEMS } from "../data/menu";
import { MenuCard } from "../components/MenuCard";
import { buildEnquiryWhatsAppUrl } from "../utils/whatsapp";
import { usePageTitle } from "../utils/usePageTitle";
import "./HomePage.css";

const PILLARS = [
  {
    code: "01",
    title: "Late-Night Availability",
    text: "Operating strictly when regular kitchens shut down — from 10 PM through 6 AM every night.",
  },
  {
    code: "02",
    title: "Local Neighbourhood Kitchens",
    text: "We partner directly with nearby kitchens so your food travels short distances and stays hot.",
  },
  {
    code: "03",
    title: "Freshly Prepared to Order",
    text: "No reheated warehouse stock. Dishes are cooked after your order is confirmed on WhatsApp.",
  },
  {
    code: "04",
    title: "Direct WhatsApp Ordering",
    text: "Zero app downloads, zero account sign-ups, and direct communication with our dispatch desk.",
  },
];

const ORDER_STEPS = [
  {
    step: "STEP 01",
    title: "Choose Your Food",
    detail:
      "Browse meals, bowls, snacks, fast food, and beverages. Add items to your bag with live INR pricing.",
  },
  {
    step: "STEP 02",
    title: "Enter Delivery Details",
    detail:
      "Provide your name, mobile number, address, area, landmark, and preferred payment method.",
  },
  {
    step: "STEP 03",
    title: "Send & Confirm on WhatsApp",
    detail:
      "Press Send in WhatsApp with your pre-filled order. Our team replies to confirm availability and delivery charges.",
  },
];

export function HomePage() {
  usePageTitle(
    "Midnight Monk — Good Food. After Hours. (10 PM – 6 AM)",
    "Midnight Monk connects neighbourhoods with freshly prepared late-night food from 10 PM to 6 AM. Browse the menu and order directly on WhatsApp."
  );

  const featuredItems = MENU_ITEMS.filter((item) => item.available).slice(0, 4);

  return (
    <div className="home-page">
      {/* HERO */}
      <section className="hero">
        <div className="hero-media" aria-hidden="true">
          <img
            src="/images/hero-feast.webp"
            alt=""
            width="1600"
            height="900"
            fetchPriority="high"
          />
          <div className="hero-scrim" />
        </div>

        <div className="container hero-content">
          <div className="hero-copy">
            <div className="hero-window-badge">
              <Clock size={14} aria-hidden="true" />
              <span className="mono">NIGHTLY SERVICE &middot; {BUSINESS.operatingHoursDisplay}</span>
            </div>

            <h1 className="display-title hero-title">
              GOOD FOOD.
              <br />
              <span className="hero-title-accent">AFTER HOURS.</span>
            </h1>

            <p className="hero-subtitle">
              Freshly prepared meals, rice bowls, street snacks, and late-night
              beverages delivered from neighbourhood kitchens when the city slows
              down.
            </p>

            <div className="hero-ctas">
              <Link to="/menu" className="btn btn-primary">
                Explore Menu
                <ArrowRight size={17} />
              </Link>
              <a
                href={buildEnquiryWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <MessageCircle size={17} />
                Order on WhatsApp
              </a>
            </div>
          </div>

          <div className="hero-meta-bar">
            <div className="hero-meta-cell">
              <span className="hero-meta-label mono">OPERATING WINDOW</span>
              <span className="hero-meta-value mono">{BUSINESS.operatingHoursDisplay}</span>
            </div>
            <div className="hero-meta-cell">
              <span className="hero-meta-label mono">ORDER CHANNEL</span>
              <span className="hero-meta-value">Direct WhatsApp Dispatch</span>
            </div>
            <div className="hero-meta-cell">
              <span className="hero-meta-label mono">PAYMENT</span>
              <span className="hero-meta-value">
                UPI{BUSINESS.enableCashOnDelivery ? " or Cash on Delivery" : " via WhatsApp"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED MENU PREVIEW */}
      <section className="section menu-preview-section">
        <div className="container">
          <div className="section-header-row">
            <div>
              <span className="eyebrow">Late-Night Selection</span>
              <h2 className="section-heading section-title-gap">
                Tonight&apos;s Sample Menu
              </h2>
            </div>
            <Link to="/menu" className="btn btn-ghost">
              Full Menu
              <ArrowRight size={16} />
            </Link>
          </div>

          <p className="menu-preview-note">
            Showing sample menu items for preview. Dishes, availability, and INR
            prices are confirmed by our kitchen team on WhatsApp.
          </p>

          <div className="menu-preview-grid">
            {featuredItems.map((item) => (
              <MenuCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      </section>

      {/* ABOUT MIDNIGHT MONK */}
      <section className="section about-band">
        <div className="container about-band-grid">
          <div className="about-band-media">
            <img
              src="/images/about-kitchen.webp"
              alt="Freshly plated late-night meal in a neighbourhood kitchen"
              loading="lazy"
              width="800"
              height="600"
            />
          </div>

          <div className="about-band-copy">
            <span className="eyebrow">About Midnight Monk</span>
            <h2 className="section-heading section-title-gap">
              Neighbourhood Kitchens. Built For The Night Shift.
            </h2>
            <p className="about-lead">
              Midnight Monk connects customers with neighbourhood kitchens to
              provide affordable, accessible and freshly prepared food during
              late-night hours.
            </p>

            <div className="pillars-list">
              {PILLARS.map((pillar) => (
                <div key={pillar.code} className="pillar-row">
                  <span className="pillar-code mono">{pillar.code}</span>
                  <div>
                    <h3 className="pillar-title">{pillar.title}</h3>
                    <p className="pillar-text">{pillar.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="about-band-actions">
              <Link to="/about" className="btn btn-secondary">
                Read Our Story
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* HOW WHATSAPP ORDERING WORKS */}
      <section className="section-tight workflow-section">
        <div className="container">
          <div className="workflow-header">
            <span className="eyebrow">Zero Friction</span>
            <h2 className="section-heading section-title-gap">
              How Ordering Works
            </h2>
          </div>

          <div className="workflow-grid">
            {ORDER_STEPS.map((item) => (
              <div key={item.step} className="workflow-step">
                <span className="workflow-step-label mono">{item.step}</span>
                <h3 className="workflow-step-title">{item.title}</h3>
                <p className="workflow-step-detail">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CLOSING CTA */}
      <section className="section-tight cta-band">
        <div className="container cta-band-inner">
          <div>
            <span className="eyebrow">Open {BUSINESS.operatingHoursDisplay}</span>
            <h2 className="section-heading section-title-gap">
              Hungry After 10 PM?
            </h2>
            <p className="cta-band-text">
              Build your order in under a minute and send it straight to our
              kitchen team on WhatsApp.
            </p>
          </div>
          <div className="cta-band-actions">
            <Link to="/menu" className="btn btn-primary">
              Browse Menu
              <ArrowRight size={17} />
            </Link>
            <Link to="/contact" className="btn btn-ghost">
              Contact &amp; Service Hours
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
