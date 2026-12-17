import { BUSINESS } from "../config/business.js";

/**
 * Strips non-digit characters from a phone number string.
 */
export function sanitizeWhatsappNumber(raw = BUSINESS.whatsappNumber) {
  return String(raw || "").replace(/\D/g, "");
}

/**
 * Generates a unique client-side order reference like MM-7K4P9Q.
 */
export function generateOrderReference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i += 1) {
      code += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `MM-${code}`;
}

/**
 * Formats an amount in INR (e.g., INR 249).
 */
export function formatPrice(amount) {
  const numeric = Number(amount) || 0;
  return `${BUSINESS.currencySymbol}${numeric.toLocaleString("en-IN")}`;
}

/**
 * Builds the exact WhatsApp order message specified for Midnight Monk.
 */
export function buildOrderMessage({ orderRef, customer, items, subtotal }) {
  const itemLines = items
    .map((item, index) => {
      const lineTotal = item.price * item.quantity;
      return `${index + 1}. ${item.name} x ${item.quantity}\n   Price: ${BUSINESS.currency} ${lineTotal} (${BUSINESS.currencySymbol}${item.price} each)`;
    })
    .join("\n\n");

  const instructions = customer.instructions?.trim() || "None";

  return [
    "NEW MIDNIGHT MONK ORDER",
    "",
    `Order Reference: ${orderRef}`,
    "",
    "CUSTOMER DETAILS",
    `Name: ${customer.fullName.trim()}`,
    `Mobile: ${customer.mobile.trim()}`,
    `Address: ${customer.address.trim()}`,
    `Area: ${customer.area.trim()}`,
    `Landmark: ${customer.landmark.trim()}`,
    "",
    "ORDER ITEMS",
    itemLines,
    "",
    `ITEM SUBTOTAL: ${BUSINESS.currency} ${subtotal}`,
    "",
    `PAYMENT PREFERENCE: ${customer.paymentMethod}`,
    "",
    `SPECIAL INSTRUCTIONS: ${instructions}`,
    "",
    "Please confirm item availability, delivery charges and final payable amount.",
  ].join("\n");
}

/**
 * Generates a WhatsApp click-to-chat URL for an order.
 */
export function buildOrderWhatsAppUrl(orderPayload) {
  const phone = sanitizeWhatsappNumber(BUSINESS.whatsappNumber);
  const message = buildOrderMessage(orderPayload);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates a WhatsApp click-to-chat URL for general enquiries or direct ordering.
 */
export function buildEnquiryWhatsAppUrl(
  customMessage = `Hi ${BUSINESS.name} team, I would like to enquire about late-night food delivery (${BUSINESS.operatingHours}).`
) {
  const phone = sanitizeWhatsappNumber(BUSINESS.whatsappNumber);
  return `https://wa.me/${phone}?text=${encodeURIComponent(customMessage)}`;
}
