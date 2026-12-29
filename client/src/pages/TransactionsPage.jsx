import { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, Search, Eye } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { EmptyState } from '../components/shared/EmptyState';
import { PaymentStatusBadge } from '../components/shared/StockStatusBadge';
import { Modal } from '../components/shared/Modal';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function TransactionsPage() {
  const toast = useToast();
  const [transactions, setTransactions] = useState([]);
  const [brands, setBrands] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [type, setType] = useState('all');
  const [brandId, setBrandId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [selectedTx, setSelectedTx] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (type !== 'all') params.set('type', type);
      if (brandId) params.set('brand_id', brandId);
      if (supplierId) params.set('supplier_id', supplierId);
      if (status !== 'all') params.set('status', status);
      if (fromDate) params.set('from', new Date(`${fromDate}T00:00:00Z`).toISOString());
      if (toDate) params.set('to', new Date(`${toDate}T23:59:59Z`).toISOString());
      if (search.trim()) params.set('search', search.trim());

      const [txRes, brandRes, supRes] = await Promise.all([
        api.get(`/api/transactions?${params.toString()}`),
        api.get('/api/brands'),
        api.get('/api/suppliers'),
      ]);
      setTransactions(txRes.transactions || []);
      setBrands(brandRes.brands || []);
      setSuppliers(supRes.suppliers || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [type, brandId, supplierId, status, fromDate, toDate, search, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-stone-900">Transaction History</h1>
        <p className="text-sm text-stone-600">
          Central ledger of stock purchases, sales, restocks, supplier payments, and price updates.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description, brand, supplier..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-sm focus:border-brand-700 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
        >
          <option value="all">All Types</option>
          <option value="stock_purchase">Stock Purchase</option>
          <option value="stock_sale">Stock Sale</option>
          <option value="restock">Restock</option>
          <option value="supplier_payment">Supplier Payment</option>
          <option value="price_update">Price Update</option>
          <option value="inventory_adjustment">Inventory Adjustment</option>
        </select>

        <select
          value={brandId}
          onChange={(e) => setBrandId(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={supplierId}
          onChange={(e) => setSupplierId(e.target.value)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.supplier_name}
            </option>
          ))}
        </select>

        <div className="flex gap-1.5">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-1/2 rounded-xl border border-stone-200 px-2 py-2 text-xs"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-1/2 rounded-xl border border-stone-200 px-2 py-2 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="No transactions match your filters"
          description="As you record sales, restocks, purchases, and supplier payments, every entry appears here."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Related Brand / Supplier</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3.5 text-xs text-stone-600">
                      {formatDateTime(tx.created_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-lg bg-stone-100 px-2 py-1 text-xs font-semibold capitalize text-stone-800">
                        {tx.transaction_type.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-stone-800">
                      {tx.brands?.name || tx.suppliers?.supplier_name || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-stone-700">{tx.description}</td>
                    <td className="px-4 py-3.5 tabular-nums text-stone-700">
                      {tx.quantity !== null && tx.quantity !== undefined ? `${tx.quantity} bags` : '—'}
                    </td>
                    <td className="px-4 py-3.5 font-bold tabular-nums text-stone-900">
                      {tx.amount !== null && tx.amount !== undefined ? formatCurrency(tx.amount) : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <PaymentStatusBadge status={tx.status} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                        title="View Transaction Details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title="Transaction Details"
      >
        {selectedTx && (
          <div className="space-y-2.5 rounded-2xl bg-stone-50 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-stone-500">Transaction ID</span>
              <span className="font-mono text-xs text-stone-800">{selectedTx.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Type</span>
              <span className="font-semibold capitalize text-stone-900">
                {selectedTx.transaction_type.replace(/_/g, ' ')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Description</span>
              <span className="font-medium text-stone-800 text-right">{selectedTx.description}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Quantity</span>
              <span className="tabular-nums text-stone-800">
                {selectedTx.quantity !== null && selectedTx.quantity !== undefined
                  ? `${selectedTx.quantity} bags`
                  : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Amount</span>
              <span className="font-bold tabular-nums text-stone-900">
                {selectedTx.amount !== null && selectedTx.amount !== undefined
                  ? formatCurrency(selectedTx.amount)
                  : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Recorded At</span>
              <span className="text-stone-700">{formatDateTime(selectedTx.created_at)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
