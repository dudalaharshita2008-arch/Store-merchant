import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye, Wheat } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { StockStatusBadge } from '../components/shared/StockStatusBadge';
import { ConfirmationDialog } from '../components/shared/ConfirmationDialog';
import { BrandFormModal } from '../components/brands/BrandFormModal';
import { BrandDetailsModal } from '../components/brands/BrandDetailsModal';
import { formatCurrency, formatDate, formatNumber } from '../utils/formatters';

export function BrandsPage() {
  const toast = useToast();
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sort, setSort] = useState('name_asc');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState(null);
  const [detailsBrandId, setDetailsBrandId] = useState(null);
  const [deletingBrand, setDeletingBrand] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBrands = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (sort) params.set('sort', sort);
      const res = await api.get(`/api/brands?${params.toString()}`);
      setBrands(res.brands || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load rice brands.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sort, toast]);

  useEffect(() => {
    loadBrands();
  }, [loadBrands]);

  const handleDelete = async () => {
    if (!deletingBrand) return;
    setDeleting(true);
    try {
      await api.delete(`/api/brands/${deletingBrand.id}`);
      toast.success(`${deletingBrand.name} deleted.`);
      setDeletingBrand(null);
      loadBrands();
    } catch (err) {
      toast.error(err.message || 'Could not delete rice brand.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">Rice Brand Management</h1>
          <p className="text-sm text-stone-600">
            Add, edit, search, and monitor every rice variety in your shop.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingBrand(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-800"
        >
          <Plus className="h-4 w-4" />
          Add Rice Brand
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search brands by name..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm focus:border-brand-700 focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700 focus:border-brand-700 focus:outline-none"
        >
          <option value="all">All Stock Statuses</option>
          <option value="in_stock">In Stock</option>
          <option value="low_stock">Low Stock</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700 focus:border-brand-700 focus:outline-none"
        >
          <option value="name_asc">Name (A–Z)</option>
          <option value="name_desc">Name (Z–A)</option>
          <option value="price_asc">Price (Low–High)</option>
          <option value="price_desc">Price (High–Low)</option>
          <option value="stock_asc">Available Bags (Low–High)</option>
          <option value="stock_desc">Available Bags (High–Low)</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : brands.length === 0 ? (
        <EmptyState
          icon={Wheat}
          title="Let's add your first rice brand."
          description="Keep track of bag weights, prices, available bags, and low-stock thresholds."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingBrand(null);
                setFormOpen(true);
              }}
              className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800"
            >
              + Add Brand
            </button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Bag Weight</th>
                  <th className="px-4 py-3">Price / Bag</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Sold</th>
                  <th className="px-4 py-3">Total Weight</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {brands.map((brand) => (
                  <tr key={brand.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-stone-900">{brand.name}</p>
                      {brand.description && (
                        <p className="max-w-xs truncate text-xs text-stone-500">
                          {brand.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-stone-700">
                      {brand.weight_per_bag} {brand.weight_unit}
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-stone-900">
                      {formatCurrency(brand.price_per_bag)}
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-stone-900">
                      {brand.available_quantity}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-stone-600">
                      {brand.sold_quantity}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-stone-700">
                      {formatNumber(brand.total_weight, 1)} {brand.weight_unit}
                    </td>
                    <td className="px-4 py-3.5">
                      <StockStatusBadge status={brand.stock_status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-stone-500">
                      {formatDate(brand.updated_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailsBrandId(brand.id)}
                          title="View Details"
                          className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBrand(brand);
                            setFormOpen(true);
                          }}
                          title="Edit Brand"
                          className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-brand-700"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingBrand(brand)}
                          title="Delete Brand"
                          className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <BrandFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        brand={editingBrand}
        onSuccess={loadBrands}
      />

      <BrandDetailsModal
        open={Boolean(detailsBrandId)}
        brandId={detailsBrandId}
        onClose={() => setDetailsBrandId(null)}
      />

      <ConfirmationDialog
        open={Boolean(deletingBrand)}
        onClose={() => setDeletingBrand(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Rice Brand"
        message={`Are you sure you want to delete "${deletingBrand?.name}"? Brands with existing supplier purchase records cannot be deleted.`}
        confirmLabel="Delete Brand"
      />
    </div>
  );
}
