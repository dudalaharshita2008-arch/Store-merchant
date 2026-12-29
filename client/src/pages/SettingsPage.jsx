import { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';

export function SettingsPage() {
  const { user, profile, refreshProfile } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [shopName, setShopName] = useState(profile?.shop_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setShopName(profile?.shop_name || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  useEffect(() => {
    api
      .get('/api/health')
      .then((res) => setHealth(res))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/auth/profile', {
        full_name: fullName,
        shop_name: shopName,
        phone,
      });
      await refreshProfile();
      toast.success('Shop profile updated!');
    } catch (err) {
      toast.error(err.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-stone-900">Store Settings</h1>
        <p className="text-sm text-stone-600">
          Manage your rice shop profile and check Supabase & payment gateway integration status.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6"
      >
        <h2 className="text-base font-bold text-stone-900">Shopkeeper Profile</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">Shop Name</label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">Email</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-500"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Integration Status */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-stone-900">System Integration Status</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-stone-200 p-4">
            <div className="flex items-center gap-2">
              {health?.supabaseConfigured ? (
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              )}
              <p className="text-sm font-bold text-stone-900">Supabase Database & Auth</p>
            </div>
            <p className="mt-1 text-xs text-stone-600">
              {health?.supabaseConfigured
                ? 'Connected and protected with Row Level Security.'
                : 'Not configured on server/.env yet.'}
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 p-4">
            <div className="flex items-center gap-2">
              {health?.paymentGateway?.configured ? (
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              )}
              <p className="text-sm font-bold text-stone-900">Razorpay UPI Payment Gateway</p>
            </div>
            <p className="mt-1 text-xs text-stone-600">
              {health?.paymentGateway?.configured
                ? `Configured in ${health.paymentGateway.mode} mode (Webhook ${
                    health.paymentGateway.webhookConfigured ? 'enabled' : 'pending'
                  }).`
                : health?.paymentGateway?.setupInstructions ||
                  'Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in server/.env.'}
            </p>
            {health?.paymentGateway?.edgeWebhookUrl && (
              <p className="mt-1.5 break-all font-mono text-[11px] text-stone-500">
                Edge Webhook: {health.paymentGateway.edgeWebhookUrl}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
