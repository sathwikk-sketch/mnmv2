import { useEffect } from "react";
import { AlertTriangle, Clock, Mail, MapPin, MessageCircle, Phone, RefreshCw } from "lucide-react";
import { useCatalog } from "../context/CatalogContext";
import {
  buildEnquiryWhatsAppUrl,
  isValidIndianWhatsappNumber,
} from "../utils/whatsapp";
import { usePageTitle } from "../utils/usePageTitle";
import "./ContactPage.css";

export function ContactPage() {
  const { settings, error, loading, refreshCatalog, reloadCatalogSilent } =
    useCatalog();

  useEffect(() => {
    reloadCatalogSilent();
  }, [reloadCatalogSilent]);

  const businessName = settings?.businessName || "Midnight Monk";
  const operatingHours = settings?.operatingHours || "10 PM – 6 AM";
  const whatsappNumber = settings?.whatsappNumber || "";
  const canWhatsApp = isValidIndianWhatsappNumber(whatsappNumber);

  usePageTitle(
    `Contact — ${businessName} | WhatsApp Ordering & Support`,
    "Contact Midnight Monk on WhatsApp for late-night orders, delivery area checks, and customer enquiries between 10 PM and 6 AM."
  );

  const enquiryTopics = [
    {
      title: "Check Delivery Coverage",
      description:
        "Confirm if Midnight Monk currently delivers to your street, hostel, or neighbourhood.",
      message: `Hi ${businessName} team, could you confirm if you deliver to my area tonight?`,
    },
    {
      title: "Order Support & Timing",
      description:
        "Follow up on an order reference (MM-XXXXXX) or ask about tonight's preparation time.",
      message: `Hi ${businessName} team, I have a question regarding an order.`,
    },
    {
      title: "Kitchen & General Enquiries",
      description:
        "Reach out regarding bulk late-night orders, local kitchen partnerships, or feedback.",
      message: `Hi ${businessName} team, I'd like to connect with you regarding a general enquiry.`,
    },
  ];

  return (
    <div className="contact-page">
      <section className="contact-header">
        <div className="container">
          <span className="eyebrow">Direct Desk</span>
          <h1 className="display-title contact-title">Contact {businessName}</h1>
          <p className="contact-subtitle">
            All orders, delivery checks, and customer enquiries are handled
            directly by our team on WhatsApp during operating hours.
          </p>

          {error && (
            <div
              className="notice-banner contact-config-notice"
              style={{ borderLeftColor: "var(--danger)" }}
            >
              <AlertTriangle size={18} className="notice-icon" style={{ color: "var(--danger)" }} />
              <div style={{ flex: 1 }}>
                <strong>Unable to load live business contact settings:</strong>{" "}
                {error}
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={refreshCatalog}
              >
                <RefreshCw size={14} />
                Retry
              </button>
            </div>
          )}

          {!loading && !error && !canWhatsApp && (
            <div className="notice-banner contact-config-notice">
              <AlertTriangle size={18} className="notice-icon" aria-hidden="true" />
              <p>
                <strong>WhatsApp Number Pending Verification:</strong> The
                configured WhatsApp number is missing or invalid. Orders and
                enquiries via WhatsApp will unlock once a valid Indian WhatsApp
                number is saved in business settings.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container contact-layout">
          <div className="contact-primary-panel">
            <span className="eyebrow">Primary Channel</span>
            <h2 className="section-heading section-title-gap">
              Message Us on WhatsApp
            </h2>
            <p className="contact-panel-text">
              Tap below to start a WhatsApp chat with our dispatch desk. We
              respond to delivery checks, order confirmations, and support
              messages throughout our night shift.
            </p>

            <div className="contact-details-list">
              <div className="contact-detail-row">
                <Clock size={18} className="contact-detail-icon" aria-hidden="true" />
                <div>
                  <span className="contact-detail-label mono">OPERATING HOURS</span>
                  <p className="contact-detail-value">Nightly, {operatingHours}</p>
                </div>
              </div>

              <div className="contact-detail-row">
                <MapPin size={18} className="contact-detail-icon" aria-hidden="true" />
                <div>
                  <span className="contact-detail-label mono">SERVICE AREA</span>
                  <p className="contact-detail-value">
                    {settings?.deliveryAreas || "Confirmed via WhatsApp"}
                  </p>
                </div>
              </div>

              {settings?.contactNumber && (
                <div className="contact-detail-row">
                  <Phone size={18} className="contact-detail-icon" aria-hidden="true" />
                  <div>
                    <span className="contact-detail-label mono">CONTACT NUMBER</span>
                    <p className="contact-detail-value mono">{settings.contactNumber}</p>
                  </div>
                </div>
              )}

              {settings?.businessEmail && (
                <div className="contact-detail-row">
                  <Mail size={18} className="contact-detail-icon" aria-hidden="true" />
                  <div>
                    <span className="contact-detail-label mono">EMAIL</span>
                    <p className="contact-detail-value">{settings.businessEmail}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="contact-cta-wrap">
              {canWhatsApp ? (
                <a
                  href={buildEnquiryWhatsAppUrl(undefined, whatsappNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  <MessageCircle size={18} />
                  Chat on WhatsApp
                </a>
              ) : (
                <button type="button" className="btn btn-secondary" disabled>
                  <MessageCircle size={18} />
                  WhatsApp Unavailable
                </button>
              )}
            </div>
          </div>

          <div className="contact-topics-panel">
            <h3 className="contact-topics-heading">Quick Enquiry Options</h3>
            <div className="contact-topics-list">
              {enquiryTopics.map((topic) => (
                <div key={topic.title} className="contact-topic-row">
                  <div>
                    <h4 className="contact-topic-title">{topic.title}</h4>
                    <p className="contact-topic-desc">{topic.description}</p>
                  </div>
                  {canWhatsApp ? (
                    <a
                      href={buildEnquiryWhatsAppUrl(topic.message, whatsappNumber)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      <MessageCircle size={15} />
                      Message
                    </a>
                  ) : (
                    <button type="button" className="btn btn-secondary btn-sm" disabled>
                      Unavailable
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
