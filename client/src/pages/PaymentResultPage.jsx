import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle, Ban, Printer } from 'lucide-react';
import { api } from '../services/api';
import { PaymentReceiptModal } from '../components/payments/PaymentReceiptModal';
import { formatCurrency } from '../utils/formatters';

export function PaymentResultPage() {
  const [searchParams] = useSearchParams();
  const paymentId = searchParams.get('paymentId');
  const statusParam = searchParams.get('status') || 'pending';

  const [payment, setPayment] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  useEffect(() => {
    if (!paymentId) return;
    api
      .get(`/api/supplier-payments/${paymentId}`)
      .then((res) => setPayment(res.payment))
      .catch(() => {});
  }, [paymentId]);

  const status = payment?.payment_status || statusParam;

  const configMap = {
    successful: {
      icon: CheckCircle2,
      iconClass: 'text-emerald-600 bg-emerald-50',
      title: 'Payment Successful',
      message: 'Payment successful! Your supplier balance has been updated.',
    },
    pending: {
      icon: Clock,
      iconClass: 'text-amber-600 bg-amber-50',
      title: 'Payment Pending Verification',
      message: "Your payment is being processed. We'll update the status once confirmed.",
    },
    failed: {
      icon: XCircle,
      iconClass: 'text-red-600 bg-red-50',
      title: 'Payment Failed',
      message: 'Payment could not be completed. Your supplier balance has not been changed.',
    },
    cancelled: {
      icon: Ban,
      iconClass: 'text-stone-600 bg-stone-100',
      title: 'Payment Cancelled',
      message: 'Payment was cancelled. You can try again.',
    },
  };

  const info = configMap[status] || configMap.pending;
  const Icon = info.icon;

  return (
    <div className="mx-auto max-w-lg py-8">
      <div className="rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm">
        <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${info.iconClass}`}>
          <Icon className="h-9 w-9" />
        </div>

        <h1 className="mt-5 text-2xl font-extrabold text-stone-900">{info.title}</h1>
        <p className="mt-2 text-sm text-stone-600">{info.message}</p>

        {payment && (
          <div className="mt-6 space-y-2 rounded-2xl bg-stone-50 p-4 text-left text-sm">
            <div className="flex justify-between">
              <span className="text-stone-500">Amount</span>
              <span className="font-extrabold text-stone-900 tabular-nums">
                {formatCurrency(payment.amount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Supplier</span>
              <span className="font-semibold text-stone-800">
                {payment.suppliers?.supplier_name || '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Method / App</span>
              <span className="font-semibold text-stone-800">
                {payment.payment_app || payment.payment_method}
              </span>
            </div>
            {payment.transaction_reference && (
              <div className="flex justify-between">
                <span className="text-stone-500">Reference</span>
                <span className="font-mono text-xs text-stone-700">
                  {payment.transaction_reference}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {payment && (
            <button
              type="button"
              onClick={() => setReceiptOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-bold text-stone-800 hover:bg-stone-50"
            >
              <Printer className="h-4 w-4" />
              View Receipt
            </button>
          )}
          <Link
            to="/supplier-payments"
            className="rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-800"
          >
            Back to Supplier Payments
          </Link>
        </div>
      </div>

      <PaymentReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        payment={payment}
      />
    </div>
  );
}
