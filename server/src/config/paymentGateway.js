import Razorpay from 'razorpay';
import {
  env,
  isRazorpayConfigured,
  isRazorpayWebhookConfigured,
  isSupabaseConfigured,
} from './env.js';

let razorpayInstance = null;

export const SUPPORTED_UPI_APPS = [
  {
    id: 'gpay',
    name: 'Google Pay',
    method: 'UPI',
    gatewaySupported: true,
    description: 'Pay instantly via Google Pay UPI intent or collect request',
  },
  {
    id: 'phonepe',
    name: 'PhonePe',
    method: 'UPI',
    gatewaySupported: true,
    description: 'Pay securely using PhonePe UPI',
  },
  {
    id: 'paytm',
    name: 'Paytm',
    method: 'UPI',
    gatewaySupported: true,
    description: 'Pay via Paytm UPI app',
  },
  {
    id: 'bhim',
    name: 'BHIM UPI',
    method: 'UPI',
    gatewaySupported: true,
    description: 'Pay using NPCI BHIM UPI app',
  },
  {
    id: 'other_upi',
    name: 'Other UPI Apps',
    method: 'UPI',
    gatewaySupported: true,
    description: 'Enter any valid UPI ID / VPA or choose another installed UPI app',
  },
];

export function getRazorpayClient() {
  if (!isRazorpayConfigured()) {
    return null;
  }
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayInstance;
}

export function getPaymentGatewayStatus() {
  const configured = isRazorpayConfigured();
  const webhookConfigured = isRazorpayWebhookConfigured();
  const mode = !configured
    ? 'unconfigured'
    : env.razorpayKeyId.startsWith('rzp_live_')
      ? 'live'
      : 'test';

  return {
    provider: 'razorpay',
    configured,
    webhookConfigured,
    mode,
    keyId: configured ? env.razorpayKeyId : null,
    edgeWebhookUrl: isSupabaseConfigured()
      ? `${env.supabaseUrl}/functions/v1/razorpay-webhook`
      : null,
    supportedMethods: configured
      ? ['UPI', 'Bank Transfer', 'Cash', 'Other']
      : ['Bank Transfer', 'Cash'],
    supportedUpiApps: configured ? SUPPORTED_UPI_APPS : [],
    setupInstructions: configured
      ? null
      : 'Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in server/.env to enable online UPI & payment-app checkout.',
  };
}
