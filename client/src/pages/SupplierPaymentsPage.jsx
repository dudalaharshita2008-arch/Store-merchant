import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Wallet, ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { PaymentStatusBadge } from '../components/shared/StockStatusBadge';
import { formatCurrency, formatDate } from '../utils/formatters';

export function SupplierPaymentsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialSupplier = searchParams.get('supplierId') || 'all';

  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierFilter, setSupplierFilter] = useState(initialSupplier);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [purRes, supRes] = await Promise.all([
        api.get('/api/purchases'),
        api.get('/api/suppliers'),
      ]);
      setPurchases(purRes.purchases || []);
      setSuppliers(supRes.suppliers || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load supplier balances.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const outstandingPurchases = purchases.filter((p) => {
    const hasDue = Number(p.outstanding_amount) > 0;
    const matchesSupplier = supplierFilter === 'all' || p.supplier_id === supplierFilter;
    return hasDue && matchesSupplier;
  });

  const totalDue = outstandingPurchases.reduce(
    (sum, p) => sum + Number(p.outstanding_amount || 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">Supplier Payments</h1>
          <p className="text-sm text-stone-600">
            Select an outstanding purchase and pay your supplier securely via UPI, Bank Transfer, or Cash.
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5">
          <p className="text-xs font-semibold text-amber-800">Total Outstanding Due</p>
          <p className="text-lg font-extrabold text-amber-900 tabular-nums">
            {formatCurrency(totalDue)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm font-semibold text-stone-700">Filter by Supplier</span>
        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm text-stone-800"
        >
          <option value="all">All Suppliers with Due Balances</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.supplier_name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : outstandingPurchases.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="All supplier payments are settled!"
          description="You have no pending balances for the selected supplier filter."
          action={
            <button
              type="button"
              onClick={() => navigate('/payment-history')}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-bold text-stone-700 hover:bg-stone-50"
            >
              View Payment History
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {outstandingPurchases.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-stone-900">
                      {p.suppliers?.supplier_name}
                    </p>
                    <p className="text-xs text-stone-500">
                      {p.brands?.name} · {p.bags_quantity} bags · {formatDate(p.purchase_date)}
                    </p>
                  </div>
                  <PaymentStatusBadge status={p.payment_status} />
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 p-3 text-xs">
                  <div>
                    <p className="text-stone-500">Total Bill</p>
                    <p className="font-bold text-stone-900 tabular-nums">
                      {formatCurrency(p.total_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-stone-500">Paid</p>
                    <p className="font-bold text-emerald-700 tabular-nums">
                      {formatCurrency(p.paid_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-stone-500">Remaining</p>
                    <p className="font-extrabold text-amber-700 tabular-nums">
                      {formatCurrency(p.outstanding_amount)}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  navigate(`/payments/checkout?supplierId=${p.supplier_id}&purchaseId=${p.id}`)
                }
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 py-2.5 text-sm font-bold text-white hover:bg-brand-800"
              >
                <Wallet className="h-4 w-4" />
                Pay Now
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
