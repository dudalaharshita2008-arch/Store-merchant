import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../shared/Modal';
import { PaymentStatusBadge } from '../shared/StockStatusBadge';
import { api } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

export function SupplierDetailsModal({ supplierId, open, onClose, onRecordPurchase }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !supplierId) return;
    setLoading(true);
    api
      .get(`/api/suppliers/${supplierId}`)
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [open, supplierId]);

  const supplier = data?.supplier;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={supplier?.supplier_name || 'Supplier Details'}
      subtitle={supplier?.business_name || supplier?.phone || ''}
      size="xl"
    >
      {loading ? (
        <p className="py-10 text-center text-sm text-stone-500">Loading supplier history...</p>
      ) : !supplier ? (
        <p className="py-10 text-center text-sm text-stone-500">Supplier details unavailable.</p>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-stone-50 p-3.5">
              <p className="text-xs text-stone-500">Total Purchases</p>
              <p className="mt-1 text-lg font-extrabold text-stone-900 tabular-nums">
                {formatCurrency(supplier.total_purchases_amount)}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3.5">
              <p className="text-xs text-emerald-700">Total Paid</p>
              <p className="mt-1 text-lg font-extrabold text-emerald-800 tabular-nums">
                {formatCurrency(supplier.total_paid_amount)}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3.5">
              <p className="text-xs text-amber-800">Outstanding Balance</p>
              <p className="mt-1 text-lg font-extrabold text-amber-900 tabular-nums">
                {formatCurrency(supplier.outstanding_balance)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 p-3.5 text-xs text-stone-600">
            <div>
              <span className="font-semibold text-stone-800">Phone:</span> {supplier.phone} ·{' '}
              <span className="font-semibold text-stone-800">Email:</span>{' '}
              {supplier.email || '—'} · <span className="font-semibold text-stone-800">GST:</span>{' '}
              {supplier.gst_number || '—'}
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRecordPurchase?.(supplier.id);
              }}
              className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-800"
            >
              + Record Purchase
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 text-sm font-bold text-stone-900">Purchase History</h4>
              <div className="max-h-64 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200">
                {data.purchases.length === 0 ? (
                  <p className="p-4 text-xs text-stone-500">No purchases from this supplier yet.</p>
                ) : (
                  data.purchases.map((p) => (
                    <div key={p.id} className="p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-stone-900">
                          {p.brands?.name || 'Rice'} · {p.bags_quantity} bags
                        </span>
                        <PaymentStatusBadge status={p.payment_status} />
                      </div>
                      <div className="mt-1 flex items-center justify-between text-stone-600">
                        <span>{formatDate(p.purchase_date)}</span>
                        <span className="tabular-nums">
                          Total {formatCurrency(p.total_amount)} · Due{' '}
                          <strong className="text-stone-900">
                            {formatCurrency(p.outstanding_amount)}
                          </strong>
                        </span>
                      </div>
                      {Number(p.outstanding_amount) > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            navigate(
                              `/payments/checkout?supplierId=${supplier.id}&purchaseId=${p.id}`
                            );
                          }}
                          className="mt-2 rounded-lg bg-grain-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-grain-700"
                        >
                          Pay Now
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-sm font-bold text-stone-900">Payment History</h4>
              <div className="max-h-64 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200">
                {data.payments.length === 0 ? (
                  <p className="p-4 text-xs text-stone-500">No payments recorded yet.</p>
                ) : (
                  data.payments.map((pay) => (
                    <div key={pay.id} className="flex items-center justify-between p-3 text-xs">
                      <div>
                        <p className="font-bold text-stone-900">
                          {pay.payment_app || pay.payment_method}
                        </p>
                        <p className="text-stone-500">
                          {formatDate(pay.payment_date)} · Ref: {pay.transaction_reference || '—'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-stone-900 tabular-nums">
                          {formatCurrency(pay.amount)}
                        </p>
                        <PaymentStatusBadge status={pay.payment_status} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
