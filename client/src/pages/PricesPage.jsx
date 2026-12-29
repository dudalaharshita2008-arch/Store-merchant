import { useCallback, useEffect, useState } from 'react';
import { Pencil, Check, X, Percent, Tag } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function PricesPage() {
  const toast = useToast();
  const [brands, setBrands] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState(null);
  const [draftPrice, setDraftPrice] = useState('');
  const [savingId, setSavingId] = useState(null);

  const [bulkPct, setBulkPct] = useState('');
  const [bulkUpdating, setBulkUpdating] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [brandsRes, histRes] = await Promise.all([
        api.get('/api/brands'),
        api.get('/api/brands/price-history'),
      ]);
      setBrands(brandsRes.brands || []);
      setHistory(histRes.history || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load pricing data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const startInlineEdit = (brand) => {
    setEditingId(brand.id);
    setDraftPrice(String(brand.price_per_bag));
  };

  const cancelInlineEdit = () => {
    setEditingId(null);
    setDraftPrice('');
  };

  const saveInlinePrice = async (brandId) => {
    const parsed = Number(draftPrice);
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error('Please enter a valid non-negative price.');
      return;
    }

    setSavingId(brandId);
    try {
      await api.patch(`/api/brands/${brandId}/price`, { price_per_bag: parsed });
      toast.success('Price updated and saved to history!');
      setEditingId(null);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Unable to update price.');
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkUpdate = async (e) => {
    e.preventDefault();
    const pct = Number(bulkPct);
    if (!Number.isFinite(pct) || pct === 0) {
      toast.error('Enter a non-zero percentage change (e.g., 5 or -3).');
      return;
    }
    setBulkUpdating(true);
    try {
      await api.post('/api/brands/bulk-price', { percentage: pct });
      toast.success(`Updated all brand prices by ${pct > 0 ? `+${pct}` : pct}%!`);
      setBulkPct('');
      loadData();
    } catch (err) {
      toast.error(err.message || 'Could not run bulk price update.');
    } finally {
      setBulkUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">Price Management</h1>
          <p className="text-sm text-stone-600">
            Edit prices inline, run bulk percentage updates, and track historical price changes.
          </p>
        </div>

        <form
          onSubmit={handleBulkUpdate}
          className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white p-2"
        >
          <div className="relative">
            <Percent className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
            <input
              type="number"
              step="0.5"
              placeholder="+5 or -3"
              value={bulkPct}
              onChange={(e) => setBulkPct(e.target.value)}
              className="w-28 rounded-xl border border-stone-200 py-1.5 pl-8 pr-2 text-sm tabular-nums focus:border-brand-700 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={bulkUpdating || brands.length === 0}
            className="rounded-xl bg-brand-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-800 disabled:opacity-50"
          >
            {bulkUpdating ? 'Updating...' : 'Bulk Update All'}
          </button>
        </form>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : brands.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No rice brands to price yet"
          description="Add a rice brand first to manage bag prices and view price history."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white lg:col-span-2">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Rice Brand</th>
                    <th className="px-4 py-3">Bag Size</th>
                    <th className="px-4 py-3">Current Price</th>
                    <th className="px-4 py-3">Last Updated</th>
                    <th className="px-4 py-3 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {brands.map((b) => {
                    const isEditing = editingId === b.id;
                    return (
                      <tr key={b.id} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3.5 font-bold text-stone-900">{b.name}</td>
                        <td className="px-4 py-3.5 tabular-nums text-stone-600">
                          {b.weight_per_bag} {b.weight_unit}
                        </td>
                        <td className="px-4 py-3.5">
                          {isEditing ? (
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={draftPrice}
                              onChange={(e) => setDraftPrice(e.target.value)}
                              className="w-32 rounded-lg border border-brand-600 px-2.5 py-1 text-sm font-bold tabular-nums focus:outline-none"
                              autoFocus
                            />
                          ) : (
                            <span className="font-bold text-stone-900 tabular-nums">
                              {formatCurrency(b.price_per_bag)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-stone-500">
                          {formatDateTime(b.updated_at)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={savingId === b.id}
                                onClick={() => saveInlinePrice(b.id)}
                                className="rounded-lg bg-brand-700 p-1.5 text-white hover:bg-brand-800"
                                title="Save"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={cancelInlineEdit}
                                className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                                title="Cancel"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startInlineEdit(b)}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit Price
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="mb-3 text-base font-bold text-stone-900">Price Change History</h2>
            {history.length === 0 ? (
              <p className="py-6 text-center text-xs text-stone-500">
                No price changes recorded yet.
              </p>
            ) : (
              <div className="max-h-[420px] divide-y divide-stone-100 overflow-y-auto">
                {history.map((h) => (
                  <div key={h.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-stone-900">{h.brands?.name || 'Brand'}</span>
                      <span className="font-semibold text-brand-700 tabular-nums">
                        {formatCurrency(h.old_price)} → {formatCurrency(h.new_price)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-stone-400">{formatDateTime(h.changed_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
