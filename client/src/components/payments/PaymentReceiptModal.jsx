import { Printer, Wheat } from 'lucide-react';
import { Modal } from '../shared/Modal';
import { PaymentStatusBadge } from '../shared/StockStatusBadge';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export function PaymentReceiptModal({ open, onClose, payment }) {
  if (!payment) return null;

  return (
    <Modal open={open} onClose={onClose} title="Supplier Payment Receipt" size="md">
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white">
              <Wheat className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-stone-900">Store Merchant</p>
              <p className="text-xs text-stone-500">Official Payment Receipt</p>
            </div>
          </div>
          <PaymentStatusBadge status={payment.payment_status || payment.status} />
        </div>

        <div className="space-y-2.5 rounded-2xl bg-stone-50 p-4 text-sm">
          <div className="flex justify-between">
            <span className="text-stone-500">Payment ID</span>
            <span className="font-mono text-xs font-semibold text-stone-800">{payment.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Supplier</span>
            <span className="font-bold text-stone-900">
              {payment.suppliers?.supplier_name || payment.supplier_name || '—'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Purchase Ref</span>
            <span className="font-mono text-xs text-stone-800">
              {payment.purchase_id?.slice(0, 8).toUpperCase()}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Payment Method</span>
            <span className="font-semibold text-stone-800">
              {payment.payment_method}
              {payment.payment_app ? ` (${payment.payment_app})` : ''}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Transaction Ref</span>
            <span className="font-mono text-xs font-semibold text-stone-800">
              {payment.transaction_reference || payment.gateway_payment_id || 'Pending'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Date & Time</span>
            <span className="text-stone-700">{formatDateTime(payment.payment_date)}</span>
          </div>
          <div className="flex justify-between border-t border-stone-200 pt-2.5">
            <span className="font-bold text-stone-800">Amount</span>
            <span className="text-lg font-extrabold text-brand-700 tabular-nums">
              {formatCurrency(payment.amount)}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-3 no-print">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800"
          >
            <Printer className="h-4 w-4" />
            Print Receipt
          </button>
        </div>
      </div>
    </Modal>
  );
}
