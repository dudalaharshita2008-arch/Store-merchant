import { useCallback, useEffect, useState } from 'react';
import { Download, BarChart3 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../contexts/ToastContext';
import { LoadingSkeleton } from '../components/shared/LoadingSkeleton';
import { exportToCsv, formatCurrency, formatNumber } from '../utils/formatters';

export function ReportsPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('sales');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);

  const [salesReport, setSalesReport] = useState(null);
  const [purchaseReport, setPurchaseReport] = useState(null);
  const [supplierReport, setSupplierReport] = useState(null);
  const [inventoryReport, setInventoryReport] = useState(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (fromDate) params.set('from', new Date(`${fromDate}T00:00:00Z`).toISOString());
      if (toDate) params.set('to', new Date(`${toDate}T23:59:59Z`).toISOString());
      const qs = params.toString() ? `?${params.toString()}` : '';

      const [salesRes, purRes, supRes, invRes] = await Promise.all([
        api.get(`/api/reports/sales${qs}`),
        api.get(`/api/reports/purchases${qs}`),
        api.get('/api/reports/supplier-balances'),
        api.get('/api/reports/inventory'),
      ]);
      setSalesReport(salesRes);
      setPurchaseReport(purRes);
      setSupplierReport(supRes);
      setInventoryReport(invRes);
    } catch (err) {
      toast.error(err.message || 'Unable to generate reports.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, toast]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleCsvExport = () => {
    if (activeTab === 'sales' && salesReport) {
      exportToCsv(
        'store-merchant-sales-report.csv',
        ['Date', 'Bags Sold', 'Sales Revenue (INR)', 'Sale Transactions'],
        (salesReport.daily || []).map((d) => [d.date, d.bags_sold, d.sales_revenue, d.count])
      );
    } else if (activeTab === 'purchases' && purchaseReport) {
      exportToCsv(
        'store-merchant-purchases-report.csv',
        ['Purchase Date', 'Supplier', 'Brand', 'Bags', 'Total (INR)', 'Paid (INR)', 'Outstanding (INR)', 'Status'],
        (purchaseReport.records || []).map((p) => [
          p.purchase_date,
          p.suppliers?.supplier_name || '',
          p.brands?.name || '',
          p.bags_quantity,
          p.total_amount,
          p.paid_amount,
          p.outstanding_amount,
          p.payment_status,
        ])
      );
    } else if (activeTab === 'suppliers' && supplierReport) {
      exportToCsv(
        'store-merchant-supplier-balances.csv',
        ['Supplier', 'Business', 'Phone', 'Total Purchases (INR)', 'Total Paid (INR)', 'Outstanding Balance (INR)'],
        (supplierReport.records || []).map((s) => [
          s.supplier_name,
          s.business_name || '',
          s.phone,
          s.total_purchases_amount,
          s.total_paid_amount,
          s.outstanding_balance,
        ])
      );
    } else if (activeTab === 'inventory' && inventoryReport) {
      exportToCsv(
        'store-merchant-inventory-report.csv',
        ['Brand', 'Weight/Bag', 'Unit', 'Price/Bag (INR)', 'Available Bags', 'Sold Bags', 'Total Weight (kg)', 'Stock Valuation (INR)'],
        (inventoryReport.records || []).map((b) => [
          b.name,
          b.weight_per_bag,
          b.weight_unit,
          b.price_per_bag,
          b.available_quantity,
          b.sold_quantity,
          b.total_weight_kg,
          b.stock_value,
        ])
      );
    }
    toast.success('CSV report exported!');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-stone-900">Business Reports</h1>
          <p className="text-sm text-stone-600">
            Analyze sales revenue, supplier purchases, outstanding balances, and stock valuation.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCsvExport}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      {/* Filters & Tabs */}
      <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'sales', label: 'Sales & Gross Margin' },
            { id: 'purchases', label: 'Purchases' },
            { id: 'suppliers', label: 'Supplier Balances' },
            { id: 'inventory', label: 'Inventory Valuation' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                activeTab === tab.id
                  ? 'bg-brand-700 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border border-stone-200 px-3 py-1.5 text-xs"
          />
          <span className="text-xs text-stone-400">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border border-stone-200 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : (
        <>
          {activeTab === 'sales' && salesReport && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">
                    Total Sales Revenue
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-stone-900 tabular-nums">
                    {formatCurrency(salesReport.summary.total_sales_revenue)}
                  </p>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">Total Bags Sold</p>
                  <p className="mt-2 text-2xl font-extrabold text-stone-900 tabular-nums">
                    {formatNumber(salesReport.summary.total_bags_sold)}
                  </p>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">
                    Estimated Gross Profit
                  </p>
                  {salesReport.summary.cost_data_complete &&
                  salesReport.summary.estimated_gross_profit !== null ? (
                    <p className="mt-2 text-2xl font-extrabold text-brand-700 tabular-nums">
                      {formatCurrency(salesReport.summary.estimated_gross_profit)}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs font-medium text-stone-500">
                      Record supplier purchase costs for all sold brands to estimate gross profit
                      separately from sales revenue.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-900">
                    <BarChart3 className="h-4 w-4 text-brand-700" />
                    Daily Sales Breakdown
                  </h3>
                  {salesReport.daily.length === 0 ? (
                    <p className="py-6 text-center text-xs text-stone-500">No sales in this range.</p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-2">Date</th>
                          <th className="py-2">Bags</th>
                          <th className="py-2 text-right">Sales Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {salesReport.daily.map((d) => (
                          <tr key={d.date}>
                            <td className="py-2 font-semibold text-stone-800">{d.date}</td>
                            <td className="py-2 tabular-nums">{d.bags_sold}</td>
                            <td className="py-2 text-right font-bold tabular-nums">
                              {formatCurrency(d.sales_revenue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <h3 className="mb-3 text-sm font-bold text-stone-900">Monthly Sales Summary</h3>
                  {salesReport.monthly.length === 0 ? (
                    <p className="py-6 text-center text-xs text-stone-500">No monthly data yet.</p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 text-stone-500">
                          <th className="py-2">Month</th>
                          <th className="py-2">Bags</th>
                          <th className="py-2 text-right">Sales Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {salesReport.monthly.map((m) => (
                          <tr key={m.month}>
                            <td className="py-2 font-semibold text-stone-800">{m.month}</td>
                            <td className="py-2 tabular-nums">{m.bags_sold}</td>
                            <td className="py-2 text-right font-bold tabular-nums">
                              {formatCurrency(m.sales_revenue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'purchases' && purchaseReport && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">Total Purchases</p>
                  <p className="mt-2 text-2xl font-extrabold text-stone-900 tabular-nums">
                    {formatCurrency(purchaseReport.summary.total_purchases_amount)}
                  </p>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">Paid to Suppliers</p>
                  <p className="mt-2 text-2xl font-extrabold text-emerald-700 tabular-nums">
                    {formatCurrency(purchaseReport.summary.total_paid_amount)}
                  </p>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">Outstanding</p>
                  <p className="mt-2 text-2xl font-extrabold text-amber-700 tabular-nums">
                    {formatCurrency(purchaseReport.summary.total_outstanding_amount)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'suppliers' && supplierReport && (
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                    <tr>
                      <th className="px-4 py-3">Supplier</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Total Purchased</th>
                      <th className="px-4 py-3">Total Paid</th>
                      <th className="px-4 py-3">Outstanding Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {supplierReport.records.map((r) => (
                      <tr key={r.supplier_id}>
                        <td className="px-4 py-3 font-bold text-stone-900">{r.supplier_name}</td>
                        <td className="px-4 py-3 text-stone-600">{r.phone}</td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatCurrency(r.total_purchases_amount)}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-emerald-700">
                          {formatCurrency(r.total_paid_amount)}
                        </td>
                        <td className="px-4 py-3 font-bold tabular-nums text-amber-700">
                          {formatCurrency(r.outstanding_balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'inventory' && inventoryReport && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">
                    Total Stock Valuation
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-brand-700 tabular-nums">
                    {formatCurrency(inventoryReport.summary.total_stock_valuation)}
                  </p>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">Available Bags</p>
                  <p className="mt-2 text-2xl font-extrabold text-stone-900 tabular-nums">
                    {formatNumber(inventoryReport.summary.total_available_bags)}
                  </p>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-white p-5">
                  <p className="text-xs font-semibold uppercase text-stone-500">
                    Total Weight (kg)
                  </p>
                  <p className="mt-2 text-2xl font-extrabold text-stone-900 tabular-nums">
                    {formatNumber(inventoryReport.summary.total_weight_kg, 2)} kg
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-stone-200 bg-stone-50 text-xs font-semibold uppercase text-stone-500">
                      <tr>
                        <th className="px-4 py-3">Brand</th>
                        <th className="px-4 py-3">Available</th>
                        <th className="px-4 py-3">Sold</th>
                        <th className="px-4 py-3">Weight (kg)</th>
                        <th className="px-4 py-3">Stock Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {inventoryReport.records.map((b) => (
                        <tr key={b.id}>
                          <td className="px-4 py-3 font-bold text-stone-900">{b.name}</td>
                          <td className="px-4 py-3 tabular-nums">{b.available_quantity}</td>
                          <td className="px-4 py-3 tabular-nums">{b.sold_quantity}</td>
                          <td className="px-4 py-3 tabular-nums">
                            {formatNumber(b.total_weight_kg, 2)} kg
                          </td>
                          <td className="px-4 py-3 font-bold tabular-nums">
                            {formatCurrency(b.stock_value)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
