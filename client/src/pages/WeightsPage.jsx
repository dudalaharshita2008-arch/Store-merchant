import { useCallback, useEffect, useState } from 'react';
import { Scale, Search } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { formatNumber } from '../utils/formatters';

export function WeightsPage() {
  const toast = useToast();
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState('weight_desc');
  const [displayUnit, setDisplayUnit] = useState('kg');

  const loadBrands = useCallback(async () => {
    try {
      const res = await api.get('/api/brands');
      setBrands(res.brands || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load weight inventory.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBrands();
  }, [loadBrands]);

  const filtered = brands
    .filter((b) => b.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => {
      if (sortOrder === 'weight_desc') return b.total_weight_kg - a.total_weight_kg;
      if (sortOrder === 'weight_asc') return a.total_weight_kg - b.total_weight_kg;
      return a.name.localeCompare(b.name);
    });

  const totalWarehouseKg = brands.reduce((sum, b) => sum + Number(b.total_weight_kg || 0), 0);
  const totalWarehouseLb = brands.reduce((sum, b) => sum + Number(b.total_weight_lb || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">Weight Management</h1>
          <p className="text-sm text-stone-600">
            Track bag weights and total warehouse rice weight across kg and lb units.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setDisplayUnit('kg')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              displayUnit === 'kg' ? 'bg-brand-700 text-white' : 'text-stone-600'
            }`}
          >
            Display in kg
          </button>
          <button
            type="button"
            onClick={() => setDisplayUnit('lb')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              displayUnit === 'lb' ? 'bg-brand-700 text-white' : 'text-stone-600'
            }`}
          >
            Display in lb
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-stone-500">Total Warehouse Weight (kg)</p>
          <p className="mt-2 text-2xl font-extrabold text-stone-900 tabular-nums">
            {formatNumber(totalWarehouseKg, 2)} kg
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-stone-500">Total Warehouse Weight (lb)</p>
          <p className="mt-2 text-2xl font-extrabold text-stone-900 tabular-nums">
            {formatNumber(totalWarehouseLb, 2)} lb
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-stone-500">Metric Tonnes</p>
          <p className="mt-2 text-2xl font-extrabold text-brand-700 tabular-nums">
            {formatNumber(totalWarehouseKg / 1000, 3)} t
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by rice brand..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm focus:border-brand-700 focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700"
        >
          <option value="weight_desc">Total Weight (High–Low)</option>
          <option value="weight_asc">Total Weight (Low–High)</option>
          <option value="name_asc">Brand Name (A–Z)</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Scale}
          title="No matching rice brands"
          description="Add rice brands with bag weights to calculate your warehouse weight."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Weight / Bag</th>
                  <th className="px-4 py-3">Available Bags</th>
                  <th className="px-4 py-3">Native Total Weight</th>
                  <th className="px-4 py-3">Converted ({displayUnit})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3.5 font-bold text-stone-900">{b.name}</td>
                    <td className="px-4 py-3.5 tabular-nums text-stone-700">
                      {b.weight_per_bag} {b.weight_unit}
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-stone-900">
                      {b.available_quantity}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-stone-700">
                      {formatNumber(b.total_weight, 2)} {b.weight_unit}
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-brand-700">
                      {displayUnit === 'kg'
                        ? `${formatNumber(b.total_weight_kg, 2)} kg`
                        : `${formatNumber(b.total_weight_lb, 2)} lb`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
