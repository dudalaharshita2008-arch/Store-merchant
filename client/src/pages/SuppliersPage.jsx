import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Eye, Users, ShoppingCart, Wallet } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { ConfirmationDialog } from '../components/shared/ConfirmationDialog';
import { SupplierFormModal } from '../components/suppliers/SupplierFormModal';
import { SupplierDetailsModal } from '../components/suppliers/SupplierDetailsModal';
import { PurchaseFormModal } from '../components/purchases/PurchaseFormModal';
import { formatCurrency } from '../utils/formatters';

export function SuppliersPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [suppliers, setSuppliers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(searchParams.get('action') === 'new');
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [detailsSupplierId, setDetailsSupplierId] = useState(null);
  const [deletingSupplier, setDeletingSupplier] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchaseSupplierId, setPurchaseSupplierId] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [supRes, brandRes] = await Promise.all([
        api.get(`/api/suppliers?search=${encodeURIComponent(search.trim())}`),
        api.get('/api/brands'),
      ]);
      setSuppliers(supRes.suppliers || []);
      setBrands(brandRes.brands || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load suppliers.');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setFormOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleDelete = async () => {
    if (!deletingSupplier) return;
    setDeleting(true);
    try {
      await api.delete(`/api/suppliers/${deletingSupplier.id}`);
      toast.success('Supplier removed.');
      setDeletingSupplier(null);
      loadData();
    } catch (err) {
      toast.error(err.message || 'Could not delete supplier.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">Supplier Management</h1>
          <p className="text-sm text-stone-600">
            Track rice mills, wholesale suppliers, purchase histories, and outstanding balances.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingSupplier(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800"
        >
          <Plus className="h-4 w-4" />
          Add Supplier
        </button>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suppliers by name, mill, or phone..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm focus:border-brand-700 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : suppliers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No suppliers added yet"
          description="Add your rice suppliers to record bag purchases and manage payments."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingSupplier(null);
                setFormOpen(true);
              }}
              className="rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white"
            >
              + Add First Supplier
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((sup) => (
            <div
              key={sup.id}
              className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-stone-900">{sup.supplier_name}</h3>
                    <p className="text-xs font-medium text-stone-500">
                      {sup.business_name || 'Rice Supplier'}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setDetailsSupplierId(sup.id)}
                      title="View History"
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSupplier(sup);
                        setFormOpen(true);
                      }}
                      title="Edit Supplier"
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingSupplier(sup)}
                      title="Delete Supplier"
                      className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-xs text-stone-600">
                  <p>Phone: {sup.phone}</p>
                  {sup.email && <p>Email: {sup.email}</p>}
                  {sup.gst_number && <p>GST: {sup.gst_number}</p>}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-3 text-xs">
                  <div>
                    <p className="text-stone-500">Total Purchased</p>
                    <p className="font-bold text-stone-900 tabular-nums">
                      {formatCurrency(sup.total_purchases_amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-stone-500">Outstanding</p>
                    <p
                      className={`font-extrabold tabular-nums ${
                        sup.outstanding_balance > 0 ? 'text-amber-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatCurrency(sup.outstanding_balance)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPurchaseSupplierId(sup.id);
                    setPurchaseOpen(true);
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-200 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  Record Purchase
                </button>
                {sup.outstanding_balance > 0 && (
                  <button
                    type="button"
                    onClick={() => navigate(`/supplier-payments?supplierId=${sup.id}`)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-grain-600 py-2 text-xs font-bold text-white hover:bg-grain-700"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Pay Now
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <SupplierFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        supplier={editingSupplier}
        onSuccess={loadData}
      />

      <SupplierDetailsModal
        open={Boolean(detailsSupplierId)}
        supplierId={detailsSupplierId}
        onClose={() => setDetailsSupplierId(null)}
        onRecordPurchase={(supId) => {
          setPurchaseSupplierId(supId);
          setPurchaseOpen(true);
        }}
      />

      <PurchaseFormModal
        open={purchaseOpen}
        onClose={() => setPurchaseOpen(false)}
        suppliers={suppliers}
        brands={brands}
        initialSupplierId={purchaseSupplierId}
        onSuccess={loadData}
      />

      <ConfirmationDialog
        open={Boolean(deletingSupplier)}
        onClose={() => setDeletingSupplier(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Supplier"
        message={`Are you sure you want to delete "${deletingSupplier?.supplier_name}"? Suppliers with existing purchases or payments cannot be deleted.`}
        confirmLabel="Delete Supplier"
      />
    </div>
  );
}
