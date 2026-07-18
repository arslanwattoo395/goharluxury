// src/lib/notifications/send-notification.js
/**
 * Flexible notification hook for future WhatsApp / SMS integration.
 * Currently logs to console – replace with real provider when needed.
 *
 * Supported providers (planned):
 * - WhatsApp Business API (Meta)
 * - Twilio SMS / WhatsApp
 * - Firebase Cloud Messaging (FCM)
 * - External Laravel backend
 */

/**
 * Sends a notification to a customer.
 * @param {Object} params
 * @param {string} params.phone - Customer's phone number (full international format)
 * @param {string} params.message - Text message to send
 * @returns {Promise<Object>} Result object with success flag and optional error
 */
export async function sendNotification({ phone, message }) {
  // Validate required fields
  if (!phone || !message) {
    console.error('Missing required fields: phone or message');
    return { success: false, error: 'Missing phone or message' };
  }

  // ===== PLACEHOLDER: REPLACE WITH ACTUAL PROVIDER =====
  console.log(`📱 NOTIFICATION PLACEHOLDER`);
  console.log(`   To: ${phone}`);
  console.log(`   Msg: ${message}`);
  // =====================================================

  // Example return for success
  return { success: true, provider: 'placeholder' };
}