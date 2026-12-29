import { useCallback, useEffect, useState } from 'react';
import { Receipt, Search, Printer } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { PaymentStatusBadge } from '../components/shared/StockStatusBadge';
import { PaymentReceiptModal } from '../components/payments/PaymentReceiptModal';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function PaymentHistoryPage() {
  const toast = useToast();
  const [payments, setPayments] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [receiptPayment, setReceiptPayment] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (supplierFilter !== 'all') params.set('supplier_id', supplierFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (fromDate) params.set('from', new Date(`${fromDate}T00:00:00Z`).toISOString());
      if (toDate) params.set('to', new Date(`${toDate}T23:59:59Z`).toISOString());
      if (search.trim()) params.set('search', search.trim());

      const [payRes, supRes] = await Promise.all([
        api.get(`/api/supplier-payments?${params.toString()}`),
        api.get('/api/suppliers'),
      ]);
      setPayments(payRes.payments || []);
      setSuppliers(supRes.suppliers || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load payment history.');
    } finally {
      setLoading(false);
    }
  }, [supplierFilter, statusFilter, fromDate, toDate, search, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-stone-900">Payment History</h1>
        <p className="text-sm text-stone-600">
          Review every supplier payment, status, transaction reference, and printable receipt.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search supplier, app, or reference..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm focus:border-brand-700 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700"
        >
          <option value="all">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.supplier_name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700"
        >
          <option value="all">All Statuses</option>
          <option value="successful">Successful</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
          <option value="refunded">Refunded</option>
        </select>

        <div className="flex gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-1/2 rounded-xl border border-stone-200 px-2 py-2 text-xs"
            title="From date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-1/2 rounded-xl border border-stone-200 px-2 py-2 text-xs"
            title="To date"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No payment records found"
          description="Payments made to suppliers will appear here with downloadable receipts."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Purchase Ref</th>
                  <th className="px-4 py-3">Method / App</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3.5 text-xs text-stone-600">
                      {formatDateTime(p.payment_date)}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-stone-900">
                      {p.suppliers?.supplier_name || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-stone-600">
                      #{p.purchase_id?.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="px-4 py-3.5 text-stone-800">
                      {p.payment_method}
                      {p.payment_app ? ` · ${p.payment_app}` : ''}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-stone-600">
                      {p.transaction_reference || p.gateway_payment_id || '—'}
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-stone-900">
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <PaymentStatusBadge status={p.payment_status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PaymentReceiptModal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        payment={receiptPayment}
      />
    </div>
  );
}
