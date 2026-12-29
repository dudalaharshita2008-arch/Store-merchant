import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const rawSupabaseUrl = (process.env.SUPABASE_URL || '').trim();

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173,http://localhost:5174',
  supabaseUrl: rawSupabaseUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, ''),
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim().replace(/\*+$/, ''),
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
};

export function isSupabaseConfigured() {
  return Boolean(
    env.supabaseUrl &&
      env.supabaseAnonKey &&
      !env.supabaseUrl.includes('your_supabase') &&
      !env.supabaseAnonKey.includes('your_supabase')
  );
}

export function isSupabaseAdminConfigured() {
  return Boolean(
    isSupabaseConfigured() &&
      env.supabaseServiceRoleKey &&
      !env.supabaseServiceRoleKey.includes('your_supabase')
  );
}

export function isRazorpayConfigured() {
  return Boolean(
    env.razorpayKeyId &&
      env.razorpayKeySecret &&
      !env.razorpayKeyId.includes('your_razorpay') &&
      !env.razorpayKeySecret.includes('your_razorpay')
  );
}

export function isRazorpayWebhookConfigured() {
  return Boolean(
    env.razorpayWebhookSecret &&
      !env.razorpayWebhookSecret.includes('your_razorpay')
  );
}
