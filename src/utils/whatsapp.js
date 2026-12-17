export const CURRENCY_CODE = "INR";
export const CURRENCY_SYMBOL = "₹";

/**
 * Strips non-digit characters from a phone number string.
 */
export function sanitizeWhatsappNumber(raw) {
  return String(raw || "").replace(/\D/g, "");
}

/**
 * Validates an Indian WhatsApp number in international click-to-chat format:
 * '91' followed by a 10-digit Indian mobile number starting with 6-9 (12 digits total).
 */
export function isValidIndianWhatsappNumber(raw) {
  const str = String(raw || "").trim();
  if (!str || /[a-z]/i.test(str)) return false;
  const digits = sanitizeWhatsappNumber(str);
  return /^91[6-9]\d{9}$/.test(digits);
}

/**
 * Formats an amount in INR (e.g., ₹249).
 */
export function formatPrice(amount) {
  const numeric = Number(amount) || 0;
  return `${CURRENCY_SYMBOL}${numeric.toLocaleString("en-IN")}`;
}

/**
 * Builds the WhatsApp order message including delivery fee & total if applicable.
 */
export function buildOrderMessage({
  orderRef,
  customer,
  items,
  subtotal,
  deliveryFee = 0,
  total = subtotal,
}) {
  const itemLines = items
    .map((item, index) => {
      const lineTotal = item.price * item.quantity;
      return `${index + 1}. ${item.name} x ${item.quantity}\n   Price: ${CURRENCY_CODE} ${lineTotal} (${CURRENCY_SYMBOL}${item.price} each)`;
    })
    .join("\n\n");

  const instructions = customer.instructions?.trim() || "None";
  const feeLines =
    Number(deliveryFee) > 0
      ? [
          `ITEM SUBTOTAL: ${CURRENCY_CODE} ${subtotal}`,
          `DELIVERY FEE: ${CURRENCY_CODE} ${deliveryFee}`,
          `ESTIMATED TOTAL: ${CURRENCY_CODE} ${total}`,
        ]
      : [`ITEM SUBTOTAL: ${CURRENCY_CODE} ${subtotal}`];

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
    ...feeLines,
    "",
    `PAYMENT PREFERENCE: ${customer.paymentMethod}`,
    "",
    `SPECIAL INSTRUCTIONS: ${instructions}`,
    "",
    "Please confirm item availability, delivery charges and final payable amount.",
  ].join("\n");
}

/**
 * Generates a WhatsApp click-to-chat URL using ONLY a valid backend-configured number.
 * Returns "" if the number is missing or invalid.
 */
export function buildOrderWhatsAppUrl(orderPayload, whatsappNumber) {
  if (!isValidIndianWhatsappNumber(whatsappNumber)) return "";
  const phone = sanitizeWhatsappNumber(whatsappNumber);
  const message = buildOrderMessage(orderPayload);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates a WhatsApp click-to-chat URL for enquiries using ONLY a valid backend-configured number.
 * Returns "" if the number is missing or invalid.
 */
export function buildEnquiryWhatsAppUrl(
  customMessage = "Hi Midnight Monk team, I would like to enquire about late-night food delivery.",
  whatsappNumber
) {
  if (!isValidIndianWhatsappNumber(whatsappNumber)) return "";
  const phone = sanitizeWhatsappNumber(whatsappNumber);
  return `https://wa.me/${phone}?text=${encodeURIComponent(customMessage)}`;
}
