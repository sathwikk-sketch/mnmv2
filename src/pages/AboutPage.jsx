import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MessageCircle } from "lucide-react";
import { useCatalog } from "../context/CatalogContext";
import {
  buildEnquiryWhatsAppUrl,
  isValidIndianWhatsappNumber,
} from "../utils/whatsapp";
import { usePageTitle } from "../utils/usePageTitle";
import "./AboutPage.css";

const PRINCIPLES = [
  {
    index: "01",
    title: "Built Strictly for 10 PM – 6 AM",
    body: "Most kitchens close right when night-shift workers, students, and late risers start looking for real food. Midnight Monk exists exclusively for those after-hours.",
  },
  {
    index: "02",
    title: "Connected to Local Kitchens",
    body: "Instead of centralizing food miles away, we work with neighbourhood kitchens close to where our customers live—keeping prep fresh and delivery routes short.",
  },
  {
    index: "03",
    title: "Freshly Prepared, Never Reheated",
    body: "Orders are checked and sent to the kitchen upon confirmation on WhatsApp, so meals arrive hot rather than sitting on a warmer.",
  },
  {
    index: "04",
    title: "Simple, Honest Ordering",
    body: "No inflated platform markups, no forced app downloads, and no opaque tracking. Just straightforward prices and direct confirmation on WhatsApp.",
  },
];

export function AboutPage() {
  const { settings, reloadCatalogSilent } = useCatalog();

  useEffect(() => {
    reloadCatalogSilent();
  }, [reloadCatalogSilent]);

  const businessName = settings?.businessName || "Midnight Monk";
  const operatingHours = settings?.operatingHours || "10 PM – 6 AM";
  const canWhatsApp = isValidIndianWhatsappNumber(settings?.whatsappNumber);
  const whatsappUrl = buildEnquiryWhatsAppUrl(
    `Hi ${businessName} team, I would like to enquire about late-night food delivery.`,
    settings?.whatsappNumber
  );

  usePageTitle(
    `About — ${businessName} | Neighbourhood Late-Night Kitchens`,
    "Midnight Monk connects customers with neighbourhood kitchens to provide affordable, accessible and freshly prepared food during late-night hours (10 PM – 6 AM)."
  );

  return (
    <div className="about-page">
      <section className="about-header">
        <div className="container about-header-grid">
          <div>
            <span className="eyebrow">About {businessName}</span>
            <h1 className="display-title about-title">
              Real Food When The City Goes Quiet.
            </h1>
            <p className="about-intro">
              Midnight Monk connects customers with neighbourhood kitchens to
              provide affordable, accessible and freshly prepared food during
              late-night hours.
            </p>
            <div className="about-facts">
              <div className="about-fact">
                <span className="mono about-fact-label">SERVICE HOURS</span>
                <span className="mono about-fact-value">{operatingHours}</span>
              </div>
              <div className="about-fact">
                <span className="mono about-fact-label">MODEL</span>
                <span className="about-fact-value">Hyperlocal Kitchens</span>
              </div>
              <div className="about-fact">
                <span className="mono about-fact-label">ORDERING</span>
                <span className="about-fact-value">Direct via WhatsApp</span>
              </div>
            </div>
          </div>

          <div className="about-hero-img">
            <img
              src="/images/about-kitchen.webp"
              alt="Chef plating freshly cooked food in a neighbourhood kitchen at night"
              width="800"
              height="600"
            />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="about-section-head">
            <span className="eyebrow">How We Operate</span>
            <h2 className="section-heading section-title-gap">
              Five Priorities Every Night
            </h2>
          </div>

          <div className="principles-grid">
            {PRINCIPLES.map((item) => (
              <article key={item.index} className="principle-item">
                <span className="principle-index mono">{item.index}</span>
                <h3 className="principle-title">{item.title}</h3>
                <p className="principle-body">{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-tight about-cta-strip">
        <div className="container about-cta-inner">
          <div>
            <h2 className="section-heading">Ready to Order Tonight?</h2>
            <p className="about-cta-sub">
              Browse available dishes or message our team directly to check
              delivery coverage in your area.
            </p>
          </div>
          <div className="about-cta-buttons">
            <Link to="/menu" className="btn btn-primary">
              Explore Menu
              <ArrowRight size={17} />
            </Link>
            {canWhatsApp && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <MessageCircle size={17} />
                Ask on WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
