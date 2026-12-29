import { AppError } from '../utils/errors.js';
import { enrichBrand } from './inventoryService.js';

export async function getDashboardSummary(supabase) {
  const [brandsRes, purchasesRes, paymentsRes, txRes, notifRes] = await Promise.all([
    supabase.from('brands').select('*').order('name', { ascending: true }),
    supabase.from('purchases').select('id, total_amount, paid_amount, outstanding_amount, payment_status'),
    supabase.from('supplier_payments').select('id, amount, payment_status'),
    supabase
      .from('transactions')
      .select('*, brands(name), suppliers(supplier_name)')
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('notifications')
      .select('*')
      .eq('is_read', false)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  if (brandsRes.error) throw new AppError(brandsRes.error.message, 500, 'DASHBOARD_BRANDS_FAILED');
  if (purchasesRes.error) throw new AppError(purchasesRes.error.message, 500, 'DASHBOARD_PURCHASES_FAILED');
  if (paymentsRes.error) throw new AppError(paymentsRes.error.message, 500, 'DASHBOARD_PAYMENTS_FAILED');
  if (txRes.error) throw new AppError(txRes.error.message, 500, 'DASHBOARD_TX_FAILED');

  const enrichedBrands = (brandsRes.data || []).map(enrichBrand);

  const totalBrands = enrichedBrands.length;
  const totalAvailableBags = enrichedBrands.reduce((s, b) => s + Number(b.available_quantity || 0), 0);
  const totalSoldBags = enrichedBrands.reduce((s, b) => s + Number(b.sold_quantity || 0), 0);
  const totalWarehouseWeightKg = Number(
    enrichedBrands.reduce((s, b) => s + Number(b.total_weight_kg || 0), 0).toFixed(2)
  );
  const totalWarehouseWeightLb = Number((totalWarehouseWeightKg * 2.20462262).toFixed(2));
  const totalInventoryValue = Number(
    enrichedBrands.reduce((s, b) => s + Number(b.stock_value || 0), 0).toFixed(2)
  );

  const lowStockBrands = enrichedBrands.filter(
    (b) => b.available_quantity <= b.low_stock_threshold
  );

  const purchases = purchasesRes.data || [];
  const totalSupplierPurchases = Number(
    purchases.reduce((s, p) => s + Number(p.total_amount || 0), 0).toFixed(2)
  );
  const pendingSupplierPayments = Number(
    purchases.reduce((s, p) => s + Number(p.outstanding_amount || 0), 0).toFixed(2)
  );

  const payments = paymentsRes.data || [];
  const totalSupplierPayments = Number(
    payments
      .filter((p) => p.payment_status === 'successful')
      .reduce((s, p) => s + Number(p.amount || 0), 0)
      .toFixed(2)
  );

  return {
    stats: {
      totalBrands,
      totalAvailableBags,
      totalSoldBags,
      totalWarehouseWeightKg,
      totalWarehouseWeightLb,
      totalInventoryValue,
      totalSupplierPurchases,
      totalSupplierPayments,
      pendingSupplierPayments,
      lowStockCount: lowStockBrands.length,
    },
    lowStockAlerts: lowStockBrands,
    recentTransactions: txRes.data || [],
    unreadNotifications: notifRes.data || [],
  };
}

export async function listAllTransactions(supabase, { type, supplier_id, brand_id, status, from, to, search } = {}) {
  let query = supabase
    .from('transactions')
    .select('*, brands(name), suppliers(supplier_name)')
    .order('created_at', { ascending: false })
    .limit(300);

  if (type && type !== 'all') query = query.eq('transaction_type', type);
  if (supplier_id) query = query.eq('supplier_id', supplier_id);
  if (brand_id) query = query.eq('brand_id', brand_id);
  if (status && status !== 'all') query = query.eq('status', status);
  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, 'TRANSACTIONS_FETCH_FAILED');

  let rows = data || [];
  if (search && search.trim()) {
    const term = search.trim().toLowerCase();
    rows = rows.filter(
      (t) =>
        t.id.toLowerCase().includes(term) ||
        (t.description || '').toLowerCase().includes(term) ||
        (t.brands?.name || '').toLowerCase().includes(term) ||
        (t.suppliers?.supplier_name || '').toLowerCase().includes(term)
    );
  }
  return rows;
}

export async function getTransactionById(supabase, id) {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, brands(name, weight_per_bag, weight_unit), suppliers(supplier_name, business_name, phone)')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new AppError(error.message, 500, 'TRANSACTION_FETCH_FAILED');
  if (!data) throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  return data;
}

export async function getSalesReport(supabase, { from, to } = {}) {
  let query = supabase
    .from('transactions')
    .select('*, brands(name, price_per_bag)')
    .eq('transaction_type', 'stock_sale')
    .order('created_at', { ascending: false });

  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);

  const [salesRes, purchasesRes] = await Promise.all([
    query,
    supabase.from('purchases').select('brand_id, bags_quantity, purchase_price_per_bag'),
  ]);

  if (salesRes.error) throw new AppError(salesRes.error.message, 500, 'SALES_REPORT_FAILED');

  const rows = salesRes.data || [];
  const dailyMap = new Map();
  const monthlyMap = new Map();

  // Compute average cost per bag per brand where purchase cost records exist
  const costTotals = new Map();
  for (const p of purchasesRes.data || []) {
    const prev = costTotals.get(p.brand_id) || { bags: 0, totalCost: 0 };
    prev.bags += Number(p.bags_quantity || 0);
    prev.totalCost += Number(p.bags_quantity || 0) * Number(p.purchase_price_per_bag || 0);
    costTotals.set(p.brand_id, prev);
  }

  let totalRevenue = 0;
  let totalBagsSold = 0;
  let estimatedCostOfGoods = 0;
  let hasCompleteCostData = rows.length > 0;

  for (const tx of rows) {
    const amount = Number(tx.amount || 0);
    const qty = Number(tx.quantity || 0);
    totalRevenue += amount;
    totalBagsSold += qty;

    const dayKey = tx.created_at.slice(0, 10);
    const monthKey = tx.created_at.slice(0, 7);

    const d = dailyMap.get(dayKey) || { date: dayKey, bags_sold: 0, sales_revenue: 0, count: 0 };
    d.bags_sold += qty;
    d.sales_revenue = Number((d.sales_revenue + amount).toFixed(2));
    d.count += 1;
    dailyMap.set(dayKey, d);

    const m = monthlyMap.get(monthKey) || { month: monthKey, bags_sold: 0, sales_revenue: 0, count: 0 };
    m.bags_sold += qty;
    m.sales_revenue = Number((m.sales_revenue + amount).toFixed(2));
    m.count += 1;
    monthlyMap.set(monthKey, m);

    const brandCost = costTotals.get(tx.brand_id);
    if (brandCost && brandCost.bags > 0) {
      const avgUnitCost = brandCost.totalCost / brandCost.bags;
      estimatedCostOfGoods += avgUnitCost * qty;
    } else {
      hasCompleteCostData = false;
    }
  }

  return {
    summary: {
      total_sales_revenue: Number(totalRevenue.toFixed(2)),
      total_bags_sold: totalBagsSold,
      transactions_count: rows.length,
      estimated_gross_profit: hasCompleteCostData
        ? Number((totalRevenue - estimatedCostOfGoods).toFixed(2))
        : null,
      cost_data_complete: hasCompleteCostData,
    },
    daily: Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
    monthly: Array.from(monthlyMap.values()).sort((a, b) => b.month.localeCompare(a.month)),
    records: rows,
  };
}

export async function getPurchaseReport(supabase, { from, to } = {}) {
  let query = supabase
    .from('purchases')
    .select('*, suppliers(supplier_name, business_name), brands(name)')
    .order('purchase_date', { ascending: false });

  if (from) query = query.gte('purchase_date', from);
  if (to) query = query.lte('purchase_date', to);

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, 'PURCHASE_REPORT_FAILED');

  const rows = data || [];
  return {
    summary: {
      total_purchases_amount: Number(rows.reduce((s, r) => s + Number(r.total_amount || 0), 0).toFixed(2)),
      total_paid_amount: Number(rows.reduce((s, r) => s + Number(r.paid_amount || 0), 0).toFixed(2)),
      total_outstanding_amount: Number(rows.reduce((s, r) => s + Number(r.outstanding_amount || 0), 0).toFixed(2)),
      total_bags_purchased: rows.reduce((s, r) => s + Number(r.bags_quantity || 0), 0),
      purchases_count: rows.length,
    },
    records: rows,
  };
}

export async function getSupplierBalanceReport(supabase) {
  const [suppliersRes, purchasesRes, paymentsRes] = await Promise.all([
    supabase.from('suppliers').select('*').order('supplier_name', { ascending: true }),
    supabase.from('purchases').select('supplier_id, total_amount, paid_amount, outstanding_amount'),
    supabase.from('supplier_payments').select('supplier_id, amount, payment_status'),
  ]);

  if (suppliersRes.error) throw new AppError(suppliersRes.error.message, 500, 'SUPPLIER_REPORT_FAILED');

  const rows = (suppliersRes.data || []).map((s) => {
    const supPurchases = (purchasesRes.data || []).filter((p) => p.supplier_id === s.id);
    const supPayments = (paymentsRes.data || []).filter((p) => p.supplier_id === s.id);
    const totalPurchases = supPurchases.reduce((sum, p) => sum + Number(p.total_amount || 0), 0);
    const totalPaid = supPurchases.reduce((sum, p) => sum + Number(p.paid_amount || 0), 0);
    const outstandingBalance = supPurchases.reduce((sum, p) => sum + Number(p.outstanding_amount || 0), 0);
    const pendingPaymentsCount = supPayments.filter((p) => p.payment_status === 'pending').length;

    return {
      supplier_id: s.id,
      supplier_name: s.supplier_name,
      business_name: s.business_name,
      phone: s.phone,
      total_purchases_amount: Number(totalPurchases.toFixed(2)),
      total_paid_amount: Number(totalPaid.toFixed(2)),
      outstanding_balance: Number(outstandingBalance.toFixed(2)),
      pending_payments_count: pendingPaymentsCount,
    };
  });

  return {
    summary: {
      total_suppliers: rows.length,
      total_outstanding_balance: Number(rows.reduce((s, r) => s + r.outstanding_balance, 0).toFixed(2)),
      total_paid: Number(rows.reduce((s, r) => s + r.total_paid_amount, 0).toFixed(2)),
    },
    records: rows,
  };
}

export async function getInventoryReport(supabase) {
  const { data, error } = await supabase.from('brands').select('*').order('name', { ascending: true });
  if (error) throw new AppError(error.message, 500, 'INVENTORY_REPORT_FAILED');

  const brands = (data || []).map(enrichBrand);
  return {
    summary: {
      total_brands: brands.length,
      total_available_bags: brands.reduce((s, b) => s + Number(b.available_quantity || 0), 0),
      total_sold_bags: brands.reduce((s, b) => s + Number(b.sold_quantity || 0), 0),
      total_weight_kg: Number(brands.reduce((s, b) => s + Number(b.total_weight_kg || 0), 0).toFixed(2)),
      total_stock_valuation: Number(brands.reduce((s, b) => s + Number(b.stock_value || 0), 0).toFixed(2)),
    },
    records: brands,
  };
}

export async function listNotifications(supabase) {
  const [notifRes, brandsRes, purchasesRes] = await Promise.all([
    supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
    supabase.from('brands').select('id, name, available_quantity, low_stock_threshold'),
    supabase
      .from('purchases')
      .select('id, outstanding_amount, suppliers(supplier_name)')
      .gt('outstanding_amount', 0),
  ]);

  if (notifRes.error) throw new AppError(notifRes.error.message, 500, 'NOTIFICATIONS_FETCH_FAILED');

  const lowStockLive = (brandsRes.data || [])
    .filter((b) => b.available_quantity <= b.low_stock_threshold)
    .map((b) => ({
      id: `live-low-stock-${b.id}`,
      title: b.available_quantity === 0 ? `Out of Stock: ${b.name}` : `Low Stock: ${b.name}`,
      message: `${b.name} has ${b.available_quantity} bags remaining (threshold: ${b.low_stock_threshold}).`,
      notification_type: 'low_stock',
      reference_id: b.id,
      is_read: false,
      is_live_alert: true,
      created_at: new Date().toISOString(),
    }));

  const dueSuppliersLive = (purchasesRes.data || []).slice(0, 5).map((p) => ({
    id: `live-due-${p.id}`,
    title: 'Supplier Payment Reminder',
    message: `Outstanding balance of ${p.outstanding_amount} due to ${p.suppliers?.supplier_name || 'supplier'}.`,
    notification_type: 'payment_reminder',
    reference_id: p.id,
    is_read: false,
    is_live_alert: true,
    created_at: new Date().toISOString(),
  }));

  return {
    notifications: notifRes.data || [],
    liveAlerts: [...lowStockLive, ...dueSuppliersLive],
  };
}

export async function markNotificationRead(supabase, id) {
  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw new AppError(error.message, 400, 'NOTIFICATION_UPDATE_FAILED');
  if (!data) throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
  return data;
}

export async function globalSearch(supabase, queryText) {
  const term = (queryText || '').trim();
  if (!term) {
    return { brands: [], suppliers: [], purchases: [], payments: [], transactions: [] };
  }

  const [brandsRes, suppliersRes, purchasesRes, paymentsRes, txRes] = await Promise.all([
    supabase.from('brands').select('id, name, available_quantity, price_per_bag, weight_per_bag, weight_unit').ilike('name', `%${term}%`).limit(6),
    supabase.from('suppliers').select('id, supplier_name, business_name, phone').or(`supplier_name.ilike.%${term}%,business_name.ilike.%${term}%,phone.ilike.%${term}%`).limit(6),
    supabase.from('purchases').select('id, purchase_date, total_amount, outstanding_amount, suppliers(supplier_name), brands(name)').limit(20),
    supabase.from('supplier_payments').select('id, amount, payment_method, payment_app, payment_status, transaction_reference, suppliers(supplier_name)').limit(20),
    supabase.from('transactions').select('id, transaction_type, description, amount, created_at').ilike('description', `%${term}%`).order('created_at', { ascending: false }).limit(6),
  ]);

  const lower = term.toLowerCase();
  const purchases = (purchasesRes.data || [])
    .filter(
      (p) =>
        p.id.toLowerCase().includes(lower) ||
        (p.suppliers?.supplier_name || '').toLowerCase().includes(lower) ||
        (p.brands?.name || '').toLowerCase().includes(lower)
    )
    .slice(0, 6);

  const payments = (paymentsRes.data || [])
    .filter(
      (p) =>
        p.id.toLowerCase().includes(lower) ||
        (p.transaction_reference || '').toLowerCase().includes(lower) ||
        (p.payment_app || '').toLowerCase().includes(lower) ||
        (p.suppliers?.supplier_name || '').toLowerCase().includes(lower)
    )
    .slice(0, 6);

  return {
    brands: brandsRes.data || [],
    suppliers: suppliersRes.data || [],
    purchases,
    payments,
    transactions: txRes.data || [],
  };
}
