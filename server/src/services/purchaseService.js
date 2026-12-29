import { AppError } from '../utils/errors.js';

export async function listPurchases(supabase, { supplier_id, brand_id, payment_status } = {}) {
  let query = supabase
    .from('purchases')
    .select('*, suppliers(supplier_name, business_name, phone), brands(name, weight_unit)')
    .order('purchase_date', { ascending: false });

  if (supplier_id) query = query.eq('supplier_id', supplier_id);
  if (brand_id) query = query.eq('brand_id', brand_id);
  if (payment_status && payment_status !== 'all') {
    query = query.eq('payment_status', payment_status);
  }

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, 'PURCHASES_FETCH_FAILED');
  return data || [];
}

export async function getPurchaseById(supabase, id) {
  const { data: purchase, error } = await supabase
    .from('purchases')
    .select('*, suppliers(supplier_name, business_name, phone, email, address), brands(name, weight_unit, price_per_bag)')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new AppError(error.message, 500, 'PURCHASE_FETCH_FAILED');
  if (!purchase) throw new AppError('Purchase record not found', 404, 'PURCHASE_NOT_FOUND');

  const { data: payments, error: payErr } = await supabase
    .from('supplier_payments')
    .select('*')
    .eq('purchase_id', id)
    .order('payment_date', { ascending: false });

  if (payErr) throw new AppError(payErr.message, 500, 'PAYMENTS_FETCH_FAILED');

  return {
    purchase,
    payments: payments || [],
  };
}

export async function createPurchase(supabase, userId, payload) {
  const { data, error } = await supabase.rpc('create_supplier_purchase', {
    p_user_id: userId,
    p_supplier_id: payload.supplier_id,
    p_brand_id: payload.brand_id,
    p_bags_quantity: payload.bags_quantity,
    p_weight_per_bag: payload.weight_per_bag,
    p_purchase_price_per_bag: payload.purchase_price_per_bag,
    p_paid_amount: payload.paid_amount ?? 0,
    p_purchase_date: payload.purchase_date || new Date().toISOString(),
    p_notes: payload.notes || null,
  });

  if (error) {
    throw new AppError(error.message, 400, 'PURCHASE_CREATE_FAILED');
  }

  return data;
}

export async function updatePurchaseNotes(supabase, id, notes) {
  const { data, error } = await supabase
    .from('purchases')
    .update({ notes: notes || null })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw new AppError(error.message, 400, 'PURCHASE_UPDATE_FAILED');
  if (!data) throw new AppError('Purchase record not found', 404, 'PURCHASE_NOT_FOUND');
  return data;
}
