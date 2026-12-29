import { useCallback, useEffect, useState } from 'react';
import { Plus, TrendingDown, SlidersHorizontal, Boxes } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { StockStatusBadge } from '../components/shared/StockStatusBadge';
import { Modal } from '../components/shared/Modal';
import { RecordSaleModal } from '../components/stock/RecordSaleModal';
import { RestockModal } from '../components/stock/RestockModal';
import { formatDateTime } from '../utils/formatters';

export function StockPage() {
  const toast = useToast();
  const [brands, setBrands] = useState([]);
  const [stockTx, setStockTx] = useState([]);
  const [loading, setLoading] = useState(true);
  const [txTypeFilter, setTxTypeFilter] = useState('all');

  const [saleBrandId, setSaleBrandId] = useState('');
  const [showSaleModal, setShowSaleModal] = useState(false);

  const [restockBrandId, setRestockBrandId] = useState('');
  const [showRestockModal, setShowRestockModal] = useState(false);

  const [adjustBrand, setAdjustBrand] = useState(null);
  const [adjustQty, setAdjustQty] = useState('0');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [stockRes, txRes] = await Promise.all([
        api.get('/api/stock'),
        api.get(`/api/stock/transactions?transaction_type=${txTypeFilter}`),
      ]);
      setBrands(stockRes.stock || []);
      setStockTx(txRes.transactions || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load stock records.');
    } finally {
      setLoading(false);
    }
  }, [txTypeFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    const newQuantity = Number(adjustQty);
    if (!Number.isInteger(newQuantity) || newQuantity < 0) {
      toast.error('Quantity must be a non-negative whole number.');
      return;
    }
    setAdjusting(true);
    try {
      const res = await api.post('/api/stock/adjust', {
        brand_id: adjustBrand.id,
        new_quantity: newQuantity,
        notes: adjustNotes,
      });
      toast.success(res.message || 'Great! Your stock is updated.');
      setAdjustBrand(null);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Could not adjust stock.');
    } finally {
      setAdjusting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">Stock & Sales Management</h1>
          <p className="text-sm text-stone-600">
            Track available bags, sold bags, restocks, and daily rice sales.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={brands.length === 0}
            onClick={() => {
              setSaleBrandId(brands[0]?.id || '');
              setShowSaleModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            <TrendingDown className="h-4 w-4" />
            Record Sale
          </button>
          <button
            type="button"
            disabled={brands.length === 0}
            onClick={() => {
              setRestockBrandId(brands[0]?.id || '');
              setShowRestockModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
          >
            <Plus className="h-4 w-4 text-emerald-700" />
            Restock Bags
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : brands.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No rice brands in stock yet"
          description="Add a rice brand first to manage available bags, restocks, and sales."
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Brand</th>
                    <th className="px-4 py-3">Available Bags</th>
                    <th className="px-4 py-3">Sold Bags</th>
                    <th className="px-4 py-3">Total Handled</th>
                    <th className="px-4 py-3">Threshold</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {brands.map((b) => (
                    <tr key={b.id} className="hover:bg-stone-50/70">
                      <td className="px-4 py-3.5 font-bold text-stone-900">{b.name}</td>
                      <td className="px-4 py-3.5 font-extrabold text-stone-900 tabular-nums">
                        {b.available_quantity}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-stone-700">{b.sold_quantity}</td>
                      <td className="px-4 py-3.5 tabular-nums text-stone-500">
                        {b.available_quantity + b.sold_quantity}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-stone-500">
                        {b.low_stock_threshold}
                      </td>
                      <td className="px-4 py-3.5">
                        <StockStatusBadge status={b.stock_status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSaleBrandId(b.id);
                              setShowSaleModal(true);
                            }}
                            className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                          >
                            Sale
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRestockBrandId(b.id);
                              setShowRestockModal(true);
                            }}
                            className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800 hover:bg-brand-100"
                          >
                            Restock
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAdjustBrand(b);
                              setAdjustQty(String(b.available_quantity));
                              setAdjustNotes('');
                            }}
                            title="Adjust Stock Count"
                            className="rounded-lg border border-stone-200 p-1 text-stone-500 hover:bg-stone-100"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-bold text-stone-900">Stock & Restock History</h2>
              <select
                value={txTypeFilter}
                onChange={(e) => setTxTypeFilter(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700"
              >
                <option value="all">All Movements</option>
                <option value="sale">Sales</option>
                <option value="restock">Restocks</option>
                <option value="purchase">Supplier Purchases</option>
                <option value="adjustment">Adjustments</option>
              </select>
            </div>

            {stockTx.length === 0 ? (
              <p className="py-6 text-center text-sm text-stone-500">
                No stock movements match this filter.
              </p>
            ) : (
              <div className="divide-y divide-stone-100">
                {stockTx.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-stone-900">
                        {tx.brands?.name || 'Brand'} ·{' '}
                        <span className="capitalize">{tx.transaction_type}</span>
                      </p>
                      <p className="text-xs text-stone-500">{tx.description}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          tx.transaction_type === 'sale' ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {tx.transaction_type === 'sale' ? `-${tx.quantity}` : `+${tx.quantity}`} bags
                      </span>
                      <span className="text-xs text-stone-400">
                        {formatDateTime(tx.created_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <RecordSaleModal
        open={showSaleModal}
        onClose={() => setShowSaleModal(false)}
        brands={brands}
        initialBrandId={saleBrandId}
        onSuccess={loadData}
      />

      <RestockModal
        open={showRestockModal}
        onClose={() => setShowRestockModal(false)}
        brands={brands}
        initialBrandId={restockBrandId}
        onSuccess={loadData}
      />

      <Modal
        open={Boolean(adjustBrand)}
        onClose={() => setAdjustBrand(null)}
        title={`Adjust Stock — ${adjustBrand?.name || ''}`}
        subtitle="Set the physical bag count after a manual warehouse audit."
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Verified Available Bags
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={adjustQty}
              onChange={(e) => setAdjustQty(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-stone-700">
              Reason / Notes
            </label>
            <input
              type="text"
              value={adjustNotes}
              onChange={(e) => setAdjustNotes(e.target.value)}
              placeholder="e.g., Physical stock count correction"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-brand-700 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setAdjustBrand(null)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={adjusting}
              className="rounded-xl bg-brand-700 px-5 py-2 text-sm font-bold text-white hover:bg-brand-800"
            >
              {adjusting ? 'Saving...' : 'Update Count'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
