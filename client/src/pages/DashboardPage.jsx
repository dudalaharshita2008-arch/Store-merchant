import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Wheat,
  Boxes,
  ShoppingBag,
  Scale,
  IndianRupee,
  ShoppingCart,
  Wallet,
  Clock,
  AlertTriangle,
  Plus,
  TrendingDown,
  ArrowRight,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { StockStatusBadge } from '../components/shared/StockStatusBadge';
import { BrandFormModal } from '../components/brands/BrandFormModal';
import { RecordSaleModal } from '../components/stock/RecordSaleModal';
import { RestockModal } from '../components/stock/RestockModal';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

export function DashboardPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState(null);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showAddBrand, setShowAddBrand] = useState(false);
  const [showRecordSale, setShowRecordSale] = useState(false);
  const [showRestock, setShowRestock] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [dashRes, brandsRes] = await Promise.all([
        api.get('/api/reports/dashboard'),
        api.get('/api/brands'),
      ]);
      setDashboard(dashRes);
      setBrands(brandsRes.brands || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <LoadingSkeleton rows={5} />;
  }

  const stats = dashboard?.stats || {
    totalBrands: 0,
    totalAvailableBags: 0,
    totalSoldBags: 0,
    totalWarehouseWeightKg: 0,
    totalInventoryValue: 0,
    totalSupplierPurchases: 0,
    totalSupplierPayments: 0,
    pendingSupplierPayments: 0,
    lowStockCount: 0,
  };

  const statCards = [
    {
      label: 'Total Rice Brands',
      value: formatNumber(stats.totalBrands),
      icon: Wheat,
      tone: 'bg-brand-50 text-brand-700',
    },
    {
      label: 'Available Rice Bags',
      value: formatNumber(stats.totalAvailableBags),
      icon: Boxes,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Total Sold Bags',
      value: formatNumber(stats.totalSoldBags),
      icon: ShoppingBag,
      tone: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Warehouse Weight',
      value: `${formatNumber(stats.totalWarehouseWeightKg, 1)} kg`,
      icon: Scale,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Inventory Value',
      value: formatCurrency(stats.totalInventoryValue),
      icon: IndianRupee,
      tone: 'bg-brand-50 text-brand-800',
    },
    {
      label: 'Supplier Purchases',
      value: formatCurrency(stats.totalSupplierPurchases),
      icon: ShoppingCart,
      tone: 'bg-stone-100 text-stone-700',
    },
    {
      label: 'Supplier Payments Made',
      value: formatCurrency(stats.totalSupplierPayments),
      icon: Wallet,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Pending Supplier Balance',
      value: formatCurrency(stats.pendingSupplierPayments),
      icon: Clock,
      tone: stats.pendingSupplierPayments > 0 ? 'bg-amber-50 text-amber-700' : 'bg-stone-100 text-stone-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            {profile?.shop_name || 'Rice Shop Dashboard'}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600">
            Welcome back! Here&apos;s how your store is doing today.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAddBrand(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-800"
          >
            <Plus className="h-4 w-4" />
            Add Brand
          </button>
          <button
            type="button"
            onClick={() => setShowRecordSale(true)}
            disabled={brands.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
          >
            <TrendingDown className="h-4 w-4 text-brand-700" />
            Record Sale
          </button>
          <button
            type="button"
            onClick={() => setShowRestock(true)}
            disabled={brands.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
          >
            <Boxes className="h-4 w-4 text-emerald-700" />
            Update Stock
          </button>
          <button
            type="button"
            onClick={() => navigate('/suppliers?action=new')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            Add Supplier
          </button>
          <button
            type="button"
            onClick={() => navigate('/purchases?action=new')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            Record Purchase
          </button>
          <button
            type="button"
            onClick={() => navigate('/supplier-payments')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-grain-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-grain-700"
          >
            Make Supplier Payment
          </button>
        </div>
      </div>

      {brands.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-brand-200 bg-brand-50 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-brand-900">
              Let&apos;s add your first rice brand.
            </h2>
            <p className="mt-0.5 text-sm text-brand-800">
              Add your rice varieties with bag weight, selling price, and opening bags to start
              tracking sales and supplier stock.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddBrand(true)}
            className="shrink-0 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800"
          >
            + Add First Brand
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  {card.label}
                </p>
                <div className={`rounded-xl p-2 ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-stone-900 tabular-nums">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Low Stock Alerts */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h2 className="text-base font-bold text-stone-900">Low-Stock Alerts</h2>
            </div>
            <Link to="/stock" className="text-xs font-semibold text-brand-700 hover:underline">
              Manage Stock
            </Link>
          </div>

          {dashboard?.lowStockAlerts?.length === 0 ? (
            <p className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
              All rice brands have healthy stock levels.
            </p>
          ) : (
            <div className="space-y-2.5">
              {dashboard?.lowStockAlerts?.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/50 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-bold text-stone-900">{b.name}</p>
                    <p className="text-xs text-stone-600 tabular-nums">
                      {b.available_quantity} bags left (Alert at {b.low_stock_threshold})
                    </p>
                  </div>
                  <StockStatusBadge status={b.stock_status} />
                </div>
              ))}
            </div>
          )}

          {/* Supplier Balance Card */}
          <div className="mt-5 rounded-xl border border-stone-200 bg-stone-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Supplier Balance Summary
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-sm text-stone-600">Outstanding Payable</span>
              <span className="text-lg font-extrabold text-stone-900 tabular-nums">
                {formatCurrency(stats.pendingSupplierPayments)}
              </span>
            </div>
            <Link
              to="/supplier-payments"
              className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
            >
              Pay Outstanding Suppliers <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900">Recent Transactions</h2>
            <Link
              to="/transactions"
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              View All
            </Link>
          </div>

          {dashboard?.recentTransactions?.length === 0 ? (
            <p className="py-10 text-center text-sm text-stone-500">
              No transactions recorded yet. Add a brand, purchase, or sale to get started.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {dashboard?.recentTransactions?.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-stone-900">{tx.description}</p>
                    <p className="text-xs text-stone-500">
                      <span className="capitalize">
                        {tx.transaction_type.replace(/_/g, ' ')}
                      </span>{' '}
                      · {formatDateTime(tx.created_at)}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    {tx.amount !== null && tx.amount !== undefined && (
                      <p className="text-sm font-bold text-stone-900 tabular-nums">
                        {formatCurrency(tx.amount)}
                      </p>
                    )}
                    {tx.quantity !== null && tx.quantity !== undefined && (
                      <p className="text-xs font-medium text-stone-500 tabular-nums">
                        {tx.quantity} bags
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inventory Summary */}
      {brands.length > 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900">Inventory Summary</h2>
            <Link to="/brands" className="text-xs font-semibold text-brand-700 hover:underline">
              All Brands
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs font-semibold uppercase text-stone-500">
                  <th className="py-2.5 pr-4">Rice Brand</th>
                  <th className="py-2.5 pr-4">Bag Weight</th>
                  <th className="py-2.5 pr-4">Price / Bag</th>
                  <th className="py-2.5 pr-4">Available</th>
                  <th className="py-2.5 pr-4">Sold</th>
                  <th className="py-2.5 pr-4">Total Weight</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {brands.slice(0, 6).map((b) => (
                  <tr key={b.id} className="hover:bg-stone-50/70">
                    <td className="py-3 pr-4 font-semibold text-stone-900">{b.name}</td>
                    <td className="py-3 pr-4 text-stone-600 tabular-nums">
                      {b.weight_per_bag} {b.weight_unit}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-stone-800 tabular-nums">
                      {formatCurrency(b.price_per_bag)}
                    </td>
                    <td className="py-3 pr-4 font-bold text-stone-900 tabular-nums">
                      {b.available_quantity}
                    </td>
                    <td className="py-3 pr-4 text-stone-600 tabular-nums">{b.sold_quantity}</td>
                    <td className="py-3 pr-4 text-stone-600 tabular-nums">
                      {formatNumber(b.total_weight, 1)} {b.weight_unit}
                    </td>
                    <td className="py-3">
                      <StockStatusBadge status={b.stock_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <BrandFormModal
        open={showAddBrand}
        onClose={() => setShowAddBrand(false)}
        onSuccess={loadData}
      />
      <RecordSaleModal
        open={showRecordSale}
        onClose={() => setShowRecordSale(false)}
        brands={brands}
        onSuccess={loadData}
      />
      <RestockModal
        open={showRestock}
        onClose={() => setShowRestock(false)}
        brands={brands}
        onSuccess={loadData}
      />
    </div>
  );
}
