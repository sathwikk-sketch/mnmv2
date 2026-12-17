import { AlertTriangle, Clock, MapPin, MessageCircle } from "lucide-react";
import { BUSINESS, isPlaceholderWhatsappNumber } from "../config/business";
import { buildEnquiryWhatsAppUrl } from "../utils/whatsapp";
import { usePageTitle } from "../utils/usePageTitle";
import "./ContactPage.css";

const ENQUIRY_TOPICS = [
  {
    title: "Check Delivery Coverage",
    description:
      "Confirm if Midnight Monk currently delivers to your street, hostel, or neighbourhood.",
    message: `Hi ${BUSINESS.name} team, could you confirm if you deliver to my area tonight?`,
  },
  {
    title: "Order Support & Timing",
    description:
      "Follow up on an order reference (MM-XXXXXX) or ask about tonight's preparation time.",
    message: `Hi ${BUSINESS.name} team, I have a question regarding an order.`,
  },
  {
    title: "Kitchen & General Enquiries",
    description:
      "Reach out regarding bulk late-night orders, local kitchen partnerships, or feedback.",
    message: `Hi ${BUSINESS.name} team, I'd like to connect with you regarding a general enquiry.`,
  },
];

export function ContactPage() {
  usePageTitle(
    "Contact — Midnight Monk | WhatsApp Ordering & Support",
    "Contact Midnight Monk on WhatsApp for late-night orders, delivery area checks, and customer enquiries between 10 PM and 6 AM."
  );

  const hasPlaceholderNumber = isPlaceholderWhatsappNumber();

  return (
    <div className="contact-page">
      <section className="contact-header">
        <div className="container">
          <span className="eyebrow">Direct Desk</span>
          <h1 className="display-title contact-title">Contact Midnight Monk</h1>
          <p className="contact-subtitle">
            All orders, delivery checks, and customer enquiries are handled
            directly by our team on WhatsApp during operating hours.
          </p>

          {hasPlaceholderNumber && (
            <div className="notice-banner contact-config-notice">
              <AlertTriangle size={18} className="notice-icon" aria-hidden="true" />
              <p>
                <strong>Configuration Notice:</strong> The business WhatsApp
                number is currently set to the placeholder{" "}
                <code className="mono">{BUSINESS.whatsappNumber}</code> in{" "}
                <code className="mono">src/config/business.js</code>. Replace it
                with your live WhatsApp number before publishing.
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
                  <p className="contact-detail-value">
                    Nightly, {BUSINESS.operatingHoursDisplay}
                  </p>
                </div>
              </div>

              <div className="contact-detail-row">
                <MapPin size={18} className="contact-detail-icon" aria-hidden="true" />
                <div>
                  <span className="contact-detail-label mono">SERVICE AREA</span>
                  <p className="contact-detail-value">{BUSINESS.serviceArea}</p>
                </div>
              </div>
            </div>

            <div className="contact-cta-wrap">
              <a
                href={buildEnquiryWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <MessageCircle size={18} />
                Chat on WhatsApp
              </a>
            </div>
          </div>

          <div className="contact-topics-panel">
            <h3 className="contact-topics-heading">Quick Enquiry Options</h3>
            <div className="contact-topics-list">
              {ENQUIRY_TOPICS.map((topic) => (
                <div key={topic.title} className="contact-topic-row">
                  <div>
                    <h4 className="contact-topic-title">{topic.title}</h4>
                    <p className="contact-topic-desc">{topic.description}</p>
                  </div>
                  <a
                    href={buildEnquiryWhatsAppUrl(topic.message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <MessageCircle size={15} />
                    Message
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
