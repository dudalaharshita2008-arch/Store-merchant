import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, AlertTriangle, Smartphone, Banknote, Building2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { PaymentAppSelector } from '../components/payments/PaymentAppSelector';
import { formatCurrency, formatDate } from '../utils/formatters';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PaymentCheckoutPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const supplierId = searchParams.get('supplierId') || '';
  const purchaseId = searchParams.get('purchaseId') || '';

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [purchaseData, setPurchaseData] = useState(null);
  const [gateway, setGateway] = useState(null);

  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [selectedApp, setSelectedApp] = useState('Google Pay');
  const [offlineRef, setOfflineRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const idempotencyKey = useMemo(
    () => `pay_${purchaseId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    [purchaseId]
  );

  const loadCheckout = useCallback(async () => {
    if (!purchaseId) {
      setLoading(false);
      return;
    }
    try {
      const [purRes, cfgRes] = await Promise.all([
        api.get(`/api/purchases/${purchaseId}`),
        api.get('/api/payments/config'),
      ]);
      setPurchaseData(purRes.purchase);
      setGateway(cfgRes.gateway);
      setAmount(String(purRes.purchase?.outstanding_amount || 0));
      setDescription(
        `Payment for ${purRes.purchase?.brands?.name || 'rice'} (${purRes.purchase?.bags_quantity || 0} bags)`
      );
      if (!cfgRes.gateway?.configured) {
        setPaymentMethod('Cash');
      }
    } catch (err) {
      toast.error(err.message || 'Could not load payment details.');
    } finally {
      setLoading(false);
    }
  }, [purchaseId, toast]);

  useEffect(() => {
    loadCheckout();
  }, [loadCheckout]);

  const outstanding = Number(purchaseData?.outstanding_amount || 0);
  const numericAmount = Number(amount || 0);
  const isValidAmount =
    Number.isFinite(numericAmount) && numericAmount > 0 && numericAmount <= outstanding;

  const handleContinueToMethods = (e) => {
    e.preventDefault();
    if (!isValidAmount) {
      toast.error(`Enter an amount between ₹1 and ${formatCurrency(outstanding)}.`);
      return;
    }
    setStep(2);
  };

  const handleRazorpayCheckout = async () => {
    if (!gateway?.configured) {
      toast.error('Online payment gateway is not configured yet.');
      return;
    }
    setSubmitting(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Could not load Razorpay Checkout script. Check your internet connection.');
        setSubmitting(false);
        return;
      }

      const orderRes = await api.post('/api/payments/create-order', {
        supplier_id: supplierId || purchaseData.supplier_id,
        purchase_id: purchaseData.id,
        amount: numericAmount,
        payment_method: 'UPI',
        payment_app: selectedApp,
        idempotency_key: idempotencyKey,
        notes: description,
      });

      const paymentRecordId = orderRes.payment.id;

      const options = {
        key: orderRes.gateway.keyId,
        amount: orderRes.order.amount,
        currency: orderRes.order.currency || 'INR',
        name: 'Store Merchant',
        description: `${description} · ${selectedApp}`,
        order_id: orderRes.order.id,
        prefill: {
          name: purchaseData.suppliers?.supplier_name || '',
          contact: purchaseData.suppliers?.phone || '',
          email: purchaseData.suppliers?.email || '',
        },
        notes: {
          payment_app: selectedApp,
          purchase_id: purchaseData.id,
        },
        theme: {
          color: '#15803D',
        },
        handler: async (response) => {
          try {
            const verifyRes = await api.post('/api/payments/verify', {
              payment_id: paymentRecordId,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            navigate(`/payments/result?paymentId=${verifyRes.payment.id}&status=${verifyRes.payment.status}`, {
              replace: true,
            });
          } catch (verifyErr) {
            navigate(`/payments/result?paymentId=${paymentRecordId}&status=pending`, {
              replace: true,
              state: { message: verifyErr.message },
            });
          }
        },
        modal: {
          ondismiss: async () => {
            try {
              await api.post('/api/supplier-payments/cancel', {
                payment_id: paymentRecordId,
                status: 'cancelled',
                reason: 'Checkout cancelled by shopkeeper',
              });
            } catch {
              // ignore
            }
            navigate(`/payments/result?paymentId=${paymentRecordId}&status=cancelled`, {
              replace: true,
            });
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (resp) => {
        try {
          await api.post('/api/supplier-payments/cancel', {
            payment_id: paymentRecordId,
            status: 'failed',
            reason: resp?.error?.description || 'Gateway payment failed',
          });
        } catch {
          // ignore
        }
        navigate(`/payments/result?paymentId=${paymentRecordId}&status=failed`, {
          replace: true,
        });
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message || 'Unable to start payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfflineRecord = async () => {
    if (!isValidAmount) {
      toast.error('Please enter a valid payment amount.');
      return;
    }
    if (paymentMethod === 'Bank Transfer' && !offlineRef.trim()) {
      toast.error('Please enter the bank transfer UTR / reference number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/supplier-payments/record-offline', {
        supplier_id: supplierId || purchaseData.supplier_id,
        purchase_id: purchaseData.id,
        amount: numericAmount,
        payment_method: paymentMethod,
        transaction_reference: offlineRef.trim(),
        idempotency_key: idempotencyKey,
        notes: description,
      });
      toast.success('Payment recorded successfully!');
      navigate(`/payments/result?paymentId=${res.payment.id}&status=${res.payment.status}`, {
        replace: true,
      });
    } catch (err) {
      toast.error(err.message || 'Could not record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  if (!purchaseData) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <p className="text-base font-bold text-stone-900">Purchase record not specified</p>
        <p className="mt-1 text-sm text-stone-500">
          Select an outstanding supplier purchase from Supplier Payments to pay.
        </p>
        <button
          type="button"
          onClick={() => navigate('/supplier-payments')}
          className="mt-4 rounded-xl bg-brand-700 px-4 py-2 text-sm font-bold text-white"
        >
          Go to Supplier Payments
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-5">
          <div>
            <h1 className="text-xl font-extrabold text-stone-900">Supplier Payment Checkout</h1>
            <p className="text-sm text-stone-500">
              {step === 1
                ? 'Step 1 of 2 — Review outstanding balance and amount to pay'
                : 'Step 2 of 2 — Choose payment method and application'}
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            <ShieldCheck className="h-4 w-4" />
            Server-Verified Payment
          </div>
        </div>

        {/* Summary Card */}
        <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl bg-stone-50 p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-stone-500">Supplier</p>
            <p className="font-bold text-stone-900">{purchaseData.suppliers?.supplier_name}</p>
            <p className="text-xs text-stone-500">{purchaseData.suppliers?.phone}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Purchase Reference</p>
            <p className="font-mono text-xs font-bold text-stone-800">
              #{purchaseData.id.slice(0, 8).toUpperCase()}
            </p>
            <p className="text-xs text-stone-500">{formatDate(purchaseData.purchase_date)}</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Outstanding Amount</p>
            <p className="text-lg font-extrabold text-amber-700 tabular-nums">
              {formatCurrency(outstanding)}
            </p>
          </div>
        </div>

        {step === 1 ? (
          <form onSubmit={handleContinueToMethods} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-stone-700">
                Amount to Pay (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                max={outstanding}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-lg font-bold tabular-nums focus:border-brand-700 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAmount(String(outstanding))}
                  className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  Full Balance ({formatCurrency(outstanding)})
                </button>
                {outstanding > 100 && (
                  <button
                    type="button"
                    onClick={() => setAmount(String((outstanding / 2).toFixed(2)))}
                    className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    50% Partial ({formatCurrency(outstanding / 2)})
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-stone-700">
                Payment Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={!isValidAmount || outstanding <= 0}
                className="rounded-xl bg-brand-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
              >
                Continue to Payment
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-4 py-3">
              <span className="text-sm font-semibold text-brand-900">Paying Now</span>
              <span className="text-xl font-extrabold text-brand-800 tabular-nums">
                {formatCurrency(numericAmount)}
              </span>
            </div>

            <div>
              <p className="mb-2.5 text-sm font-bold text-stone-800">Select Payment Method</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('UPI')}
                  className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left ${
                    paymentMethod === 'UPI'
                      ? 'border-brand-700 bg-brand-50'
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <Smartphone className="h-5 w-5 text-brand-700" />
                  <div>
                    <p className="text-sm font-bold text-stone-900">UPI Apps</p>
                    <p className="text-[11px] text-stone-500">Razorpay Gateway</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('Bank Transfer')}
                  className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left ${
                    paymentMethod === 'Bank Transfer'
                      ? 'border-brand-700 bg-brand-50'
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <Building2 className="h-5 w-5 text-sky-700" />
                  <div>
                    <p className="text-sm font-bold text-stone-900">Bank Transfer</p>
                    <p className="text-[11px] text-stone-500">NEFT / IMPS / RTGS</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('Cash')}
                  className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left ${
                    paymentMethod === 'Cash'
                      ? 'border-brand-700 bg-brand-50'
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <Banknote className="h-5 w-5 text-emerald-700" />
                  <div>
                    <p className="text-sm font-bold text-stone-900">Cash</p>
                    <p className="text-[11px] text-stone-500">In-person cash paid</p>
                  </div>
                </button>
              </div>
            </div>

            {paymentMethod === 'UPI' && (
              <div className="space-y-4">
                {!gateway?.configured ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                      <div>
                        <p className="font-bold">Payment Gateway Not Configured</p>
                        <p className="mt-1 text-xs leading-relaxed text-amber-900">
                          {gateway?.setupInstructions}
                        </p>
                        <p className="mt-2 text-xs text-amber-800">
                          For security, online UPI payments cannot be simulated without verified
                          Razorpay gateway credentials. You can still record an offline Cash or
                          Bank Transfer settlement below.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-bold text-stone-800">
                        Choose Your Preferred UPI Application
                      </p>
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-stone-600">
                        Razorpay {gateway.mode} mode
                      </span>
                    </div>
                    <PaymentAppSelector
                      apps={gateway.supportedUpiApps || []}
                      selectedApp={selectedApp}
                      onSelect={setSelectedApp}
                    />
                  </>
                )}
              </div>
            )}

            {(paymentMethod === 'Bank Transfer' || paymentMethod === 'Cash') && (
              <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                <p className="text-xs font-semibold text-stone-700">
                  Record Offline {paymentMethod} Settlement
                </p>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600">
                    {paymentMethod === 'Bank Transfer'
                      ? 'UTR / Bank Reference Number *'
                      : 'Receipt / Voucher Note (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={offlineRef}
                    onChange={(e) => setOfflineRef(e.target.value)}
                    placeholder={
                      paymentMethod === 'Bank Transfer'
                        ? 'e.g., UTR1234567890'
                        : 'e.g., Cash paid at mill counter'
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:border-brand-700 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                Change Amount
              </button>

              {paymentMethod === 'UPI' ? (
                <button
                  type="button"
                  disabled={submitting || !gateway?.configured}
                  onClick={handleRazorpayCheckout}
                  className="rounded-xl bg-brand-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                >
                  {submitting ? 'Opening Checkout...' : `Pay via ${selectedApp}`}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleOfflineRecord}
                  className="rounded-xl bg-brand-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50"
                >
                  {submitting ? 'Recording...' : `Record ${paymentMethod} Payment`}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
