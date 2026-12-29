import { AppError } from '../utils/errors.js';

export async function listSuppliers(supabase, { search } = {}) {
  let query = supabase.from('suppliers').select('*').order('supplier_name', { ascending: true });

  if (search && search.trim()) {
    const term = search.trim();
    query = query.or(
      `supplier_name.ilike.%${term}%,business_name.ilike.%${term}%,phone.ilike.%${term}%`
    );
  }

  const [suppliersRes, purchasesRes] = await Promise.all([
    query,
    supabase.from('purchases').select('supplier_id, total_amount, paid_amount, outstanding_amount'),
  ]);

  if (suppliersRes.error) throw new AppError(suppliersRes.error.message, 500, 'SUPPLIERS_FETCH_FAILED');
  if (purchasesRes.error) throw new AppError(purchasesRes.error.message, 500, 'PURCHASES_FETCH_FAILED');

  const summaryBySupplier = new Map();
  for (const p of purchasesRes.data || []) {
    const prev = summaryBySupplier.get(p.supplier_id) || {
      total_purchases_amount: 0,
      total_paid_amount: 0,
      outstanding_balance: 0,
      purchases_count: 0,
    };
    prev.total_purchases_amount = Number((prev.total_purchases_amount + Number(p.total_amount || 0)).toFixed(2));
    prev.total_paid_amount = Number((prev.total_paid_amount + Number(p.paid_amount || 0)).toFixed(2));
    prev.outstanding_balance = Number((prev.outstanding_balance + Number(p.outstanding_amount || 0)).toFixed(2));
    prev.purchases_count += 1;
    summaryBySupplier.set(p.supplier_id, prev);
  }

  return (suppliersRes.data || []).map((s) => ({
    ...s,
    ...(summaryBySupplier.get(s.id) || {
      total_purchases_amount: 0,
      total_paid_amount: 0,
      outstanding_balance: 0,
      purchases_count: 0,
    }),
  }));
}

export async function getSupplierById(supabase, id) {
  const { data: supplier, error } = await supabase
    .from('suppliers')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new AppError(error.message, 500, 'SUPPLIER_FETCH_FAILED');
  if (!supplier) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');

  const [purchasesRes, paymentsRes] = await Promise.all([
    supabase
      .from('purchases')
      .select('*, brands(name, weight_per_bag, weight_unit)')
      .eq('supplier_id', id)
      .order('purchase_date', { ascending: false }),
    supabase
      .from('supplier_payments')
      .select('*, purchases(id, purchase_date, total_amount)')
      .eq('supplier_id', id)
      .order('payment_date', { ascending: false }),
  ]);

  if (purchasesRes.error) throw new AppError(purchasesRes.error.message, 500, 'PURCHASES_FETCH_FAILED');
  if (paymentsRes.error) throw new AppError(paymentsRes.error.message, 500, 'PAYMENTS_FETCH_FAILED');

  const purchases = purchasesRes.data || [];
  const totalPurchases = purchases.reduce((sum, p) => sum + Number(p.total_amount || 0), 0);
  const totalPaid = purchases.reduce((sum, p) => sum + Number(p.paid_amount || 0), 0);
  const outstandingBalance = purchases.reduce((sum, p) => sum + Number(p.outstanding_amount || 0), 0);

  return {
    supplier: {
      ...supplier,
      total_purchases_amount: Number(totalPurchases.toFixed(2)),
      total_paid_amount: Number(totalPaid.toFixed(2)),
      outstanding_balance: Number(outstandingBalance.toFixed(2)),
    },
    purchases,
    payments: paymentsRes.data || [],
  };
}

export async function createSupplier(supabase, userId, payload) {
  const { data, error } = await supabase
    .from('suppliers')
    .insert({
      user_id: userId,
      supplier_name: payload.supplier_name,
      business_name: payload.business_name || null,
      phone: payload.phone,
      email: payload.email || null,
      address: payload.address || null,
      gst_number: payload.gst_number || null,
      notes: payload.notes || null,
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'SUPPLIER_CREATE_FAILED');
  return {
    ...data,
    total_purchases_amount: 0,
    total_paid_amount: 0,
    outstanding_balance: 0,
    purchases_count: 0,
  };
}

export async function updateSupplier(supabase, id, payload) {
  const updates = {};
  if (payload.supplier_name !== undefined) updates.supplier_name = payload.supplier_name;
  if (payload.business_name !== undefined) updates.business_name = payload.business_name || null;
  if (payload.phone !== undefined) updates.phone = payload.phone;
  if (payload.email !== undefined) updates.email = payload.email || null;
  if (payload.address !== undefined) updates.address = payload.address || null;
  if (payload.gst_number !== undefined) updates.gst_number = payload.gst_number || null;
  if (payload.notes !== undefined) updates.notes = payload.notes || null;

  const { data, error } = await supabase
    .from('suppliers')
    .update(updates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw new AppError(error.message, 400, 'SUPPLIER_UPDATE_FAILED');
  if (!data) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');
  return data;
}

export async function deleteSupplier(supabase, id) {
  const { data, error } = await supabase
    .from('suppliers')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    throw new AppError(
      error.code === '23503'
        ? 'Cannot delete supplier with existing purchase or payment records.'
        : error.message,
      400,
      'SUPPLIER_DELETE_FAILED'
    );
  }
  if (!data) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');
  return { deletedId: data.id };
}
