/**
 * Central Business Configuration for Midnight Monk.
 *
 * IMPORTANT: Update `whatsappNumber`, `serviceArea`, and `enableCashOnDelivery`
 * before deploying to production. Do not hardcode WhatsApp numbers elsewhere.
 */
export const BUSINESS = {
  name: "Midnight Monk",
  tagline: "Good Food. After Hours.",
  // Format: country code + 10-digit mobile number without '+' or spaces (e.g., "919876543210")
  whatsappNumber: "91XXXXXXXXXX",
  operatingHours: "10 PM - 6 AM",
  operatingHoursDisplay: "10 PM – 6 AM",
  currency: "INR",
  currencySymbol: "₹",
  // Replace with your confirmed hyperlocal delivery zones before launch
  serviceArea: "Local Neighbourhood Zones (Confirmed via WhatsApp)",
  // Set to false to offer UPI confirmation only
  enableCashOnDelivery: true,
};

/**
 * Returns true if the configured WhatsApp number is still a placeholder.
 */
export function isPlaceholderWhatsappNumber(number = BUSINESS.whatsappNumber) {
  return !number || /x/i.test(number) || number.replace(/\D/g, "").length < 10;
}
