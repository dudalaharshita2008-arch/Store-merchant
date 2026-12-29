import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, ShoppingCart, Wallet } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { PaymentStatusBadge } from '../components/shared/StockStatusBadge';
import { PurchaseFormModal } from '../components/purchases/PurchaseFormModal';
import { formatCurrency, formatDate } from '../utils/formatters';

export function PurchasesPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(searchParams.get('action') === 'new');

  const loadData = useCallback(async () => {
    try {
      const [purRes, supRes, brandRes] = await Promise.all([
        api.get(`/api/purchases?payment_status=${statusFilter}`),
        api.get('/api/suppliers'),
        api.get('/api/brands'),
      ]);
      setPurchases(purRes.purchases || []);
      setSuppliers(supRes.suppliers || []);
      setBrands(brandRes.brands || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load supplier purchases.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setFormOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">Supplier Purchases</h1>
          <p className="text-sm text-stone-600">
            Record wholesale rice purchases—stock and supplier balances update automatically.
          </p>
        </div>

        <button
          type="button"
          disabled={suppliers.length === 0 || brands.length === 0}
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Record Purchase
        </button>
      </div>

      {(suppliers.length === 0 || brands.length === 0) && !loading && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Add at least one rice brand and one supplier before recording a purchase.
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-white p-4">
        <span className="text-sm font-semibold text-stone-700">Filter by Payment Status</span>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700"
        >
          <option value="all">All Purchases</option>
          <option value="unpaid">Unpaid</option>
          <option value="partial">Partially Paid</option>
          <option value="paid">Fully Paid</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : purchases.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="No supplier purchases recorded"
          description="Record your rice bag purchases from suppliers to track inventory and payables."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Rice Brand</th>
                  <th className="px-4 py-3">Bags</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Paid</th>
                  <th className="px-4 py-3">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3.5 text-xs text-stone-600">
                      {formatDate(p.purchase_date)}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-stone-900">
                      {p.suppliers?.supplier_name || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-stone-800">{p.brands?.name || '—'}</td>
                    <td className="px-4 py-3.5 tabular-nums text-stone-700">
                      {p.bags_quantity} × {p.weight_per_bag}
                      {p.brands?.weight_unit || 'kg'}
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-stone-900">
                      {formatCurrency(p.total_amount)}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-emerald-700">
                      {formatCurrency(p.paid_amount)}
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-amber-700">
                      {formatCurrency(p.outstanding_amount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <PaymentStatusBadge status={p.payment_status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {Number(p.outstanding_amount) > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/payments/checkout?supplierId=${p.supplier_id}&purchaseId=${p.id}`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-grain-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-grain-700"
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          Pay Now
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PurchaseFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        suppliers={suppliers}
        brands={brands}
        onSuccess={loadData}
      />
    </div>
  );
}
