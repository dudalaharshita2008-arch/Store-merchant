import { AppError } from '../utils/errors.js';

export function computeStockStatus(brand) {
  if (brand.available_quantity <= 0) return 'Out of Stock';
  if (brand.available_quantity <= brand.low_stock_threshold) return 'Low Stock';
  return 'In Stock';
}

export function normalizeWeightToKg(weight, unit) {
  const numeric = Number(weight) || 0;
  return unit === 'lb' ? numeric * 0.45359237 : numeric;
}

export function enrichBrand(brand) {
  const available = Number(brand.available_quantity) || 0;
  const weightPerBag = Number(brand.weight_per_bag) || 0;
  const totalWeight = Number((available * weightPerBag).toFixed(3));
  const totalWeightKg = Number(normalizeWeightToKg(totalWeight, brand.weight_unit).toFixed(3));
  const totalWeightLb = Number((totalWeightKg * 2.20462262).toFixed(3));
  const stockValue = Number((available * Number(brand.price_per_bag || 0)).toFixed(2));

  return {
    ...brand,
    stock_status: computeStockStatus(brand),
    total_weight: totalWeight,
    total_weight_kg: totalWeightKg,
    total_weight_lb: totalWeightLb,
    stock_value: stockValue,
  };
}

export async function listBrands(supabase, { search, status, sort } = {}) {
  let query = supabase.from('brands').select('*');

  if (search && search.trim()) {
    query = query.ilike('name', `%${search.trim()}%`);
  }

  switch (sort) {
    case 'name_desc':
      query = query.order('name', { ascending: false });
      break;
    case 'price_asc':
      query = query.order('price_per_bag', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('price_per_bag', { ascending: false });
      break;
    case 'stock_asc':
      query = query.order('available_quantity', { ascending: true });
      break;
    case 'stock_desc':
      query = query.order('available_quantity', { ascending: false });
      break;
    case 'weight_desc':
      query = query.order('weight_per_bag', { ascending: false });
      break;
    default:
      query = query.order('name', { ascending: true });
  }

  const { data, error } = await query;
  if (error) {
    throw new AppError(error.message, 500, 'BRANDS_FETCH_FAILED');
  }

  let enriched = (data || []).map(enrichBrand);
  if (status && status !== 'all') {
    enriched = enriched.filter((b) => b.stock_status.toLowerCase().replace(/\s+/g, '_') === status.toLowerCase());
  }
  return enriched;
}

export async function getBrandById(supabase, id) {
  const { data: brand, error } = await supabase
    .from('brands')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new AppError(error.message, 500, 'BRAND_FETCH_FAILED');
  }
  if (!brand) {
    throw new AppError('Rice brand not found', 404, 'BRAND_NOT_FOUND');
  }

  const [stockTxRes, priceHistRes] = await Promise.all([
    supabase
      .from('stock_transactions')
      .select('*')
      .eq('brand_id', id)
      .order('created_at', { ascending: false })
      .limit(25),
    supabase
      .from('price_history')
      .select('*')
      .eq('brand_id', id)
      .order('changed_at', { ascending: false })
      .limit(25),
  ]);

  return {
    brand: enrichBrand(brand),
    stock_transactions: stockTxRes.data || [],
    price_history: priceHistRes.data || [],
  };
}

export async function createBrand(supabase, userId, payload) {
  const { data, error } = await supabase
    .from('brands')
    .insert({
      user_id: userId,
      name: payload.name,
      price_per_bag: payload.price_per_bag,
      weight_per_bag: payload.weight_per_bag,
      weight_unit: payload.weight_unit || 'kg',
      available_quantity: payload.available_quantity ?? 0,
      sold_quantity: payload.sold_quantity ?? 0,
      low_stock_threshold: payload.low_stock_threshold ?? 10,
      description: payload.description || null,
    })
    .select('*')
    .single();

  if (error) {
    throw new AppError(error.message, 400, 'BRAND_CREATE_FAILED');
  }

  if (data.available_quantity > 0) {
    await supabase.from('stock_transactions').insert({
      user_id: userId,
      brand_id: data.id,
      transaction_type: 'restock',
      quantity: data.available_quantity,
      description: `Opening stock for ${data.name}`,
    });
    await supabase.from('transactions').insert({
      user_id: userId,
      transaction_type: 'restock',
      reference_id: data.id,
      brand_id: data.id,
      quantity: data.available_quantity,
      status: 'completed',
      description: `Opening stock for ${data.name}`,
    });
  }

  return enrichBrand(data);
}

export async function updateBrand(supabase, userId, id, payload) {
  const { data: existing, error: findErr } = await supabase
    .from('brands')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (findErr) throw new AppError(findErr.message, 500, 'BRAND_FETCH_FAILED');
  if (!existing) throw new AppError('Rice brand not found', 404, 'BRAND_NOT_FOUND');

  const updates = {};
  if (payload.name !== undefined) updates.name = payload.name;
  if (payload.weight_per_bag !== undefined) updates.weight_per_bag = payload.weight_per_bag;
  if (payload.weight_unit !== undefined) updates.weight_unit = payload.weight_unit;
  if (payload.available_quantity !== undefined) updates.available_quantity = payload.available_quantity;
  if (payload.sold_quantity !== undefined) updates.sold_quantity = payload.sold_quantity;
  if (payload.low_stock_threshold !== undefined) updates.low_stock_threshold = payload.low_stock_threshold;
  if (payload.description !== undefined) updates.description = payload.description || null;
  if (payload.price_per_bag !== undefined) updates.price_per_bag = payload.price_per_bag;

  const { data: updated, error } = await supabase
    .from('brands')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) {
    throw new AppError(error.message, 400, 'BRAND_UPDATE_FAILED');
  }

  if (
    payload.price_per_bag !== undefined &&
    Number(existing.price_per_bag) !== Number(updated.price_per_bag)
  ) {
    const { data: hist } = await supabase
      .from('price_history')
      .insert({
        user_id: userId,
        brand_id: id,
        old_price: existing.price_per_bag,
        new_price: updated.price_per_bag,
      })
      .select('id')
      .single();

    await supabase.from('transactions').insert({
      user_id: userId,
      transaction_type: 'price_update',
      reference_id: hist?.id || id,
      brand_id: id,
      amount: updated.price_per_bag,
      status: 'completed',
      description: `Updated ${updated.name} price from ${existing.price_per_bag} to ${updated.price_per_bag}`,
    });
  }

  return enrichBrand(updated);
}

export async function deleteBrand(supabase, id) {
  const { data: deleted, error } = await supabase
    .from('brands')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    throw new AppError(
      error.code === '23503'
        ? 'This brand has existing purchase records and cannot be deleted.'
        : error.message,
      400,
      'BRAND_DELETE_FAILED'
    );
  }
  if (!deleted) {
    throw new AppError('Rice brand not found', 404, 'BRAND_NOT_FOUND');
  }
  return { deletedId: deleted.id };
}

export async function updateBrandPrice(supabase, userId, id, newPrice) {
  const { data, error } = await supabase.rpc('update_brand_price', {
    p_user_id: userId,
    p_brand_id: id,
    p_new_price: newPrice,
  });

  if (error) {
    throw new AppError(error.message, 400, 'PRICE_UPDATE_FAILED');
  }

  return enrichBrand(data);
}

export async function bulkUpdatePrices(supabase, userId, { percentage, brand_ids }) {
  let query = supabase.from('brands').select('*');
  if (brand_ids && brand_ids.length > 0) {
    query = query.in('id', brand_ids);
  }

  const { data: brands, error } = await query;
  if (error) throw new AppError(error.message, 500, 'BRANDS_FETCH_FAILED');
  if (!brands || brands.length === 0) {
    throw new AppError('No matching brands found to update.', 404, 'NO_BRANDS_FOUND');
  }

  const multiplier = 1 + Number(percentage) / 100;
  const updatedBrands = [];

  for (const brand of brands) {
    const newPrice = Math.max(0, Number((Number(brand.price_per_bag) * multiplier).toFixed(2)));
    const updated = await updateBrandPrice(supabase, userId, brand.id, newPrice);
    updatedBrands.push(updated);
  }

  return updatedBrands;
}

export async function listPriceHistory(supabase, brandId = null) {
  let query = supabase
    .from('price_history')
    .select('*, brands(name, weight_per_bag, weight_unit)')
    .order('changed_at', { ascending: false })
    .limit(100);

  if (brandId) {
    query = query.eq('brand_id', brandId);
  }

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, 'PRICE_HISTORY_FETCH_FAILED');
  return data || [];
}

export async function recordSale(supabase, userId, { brand_id, quantity, notes }) {
  const { data, error } = await supabase.rpc('record_rice_sale', {
    p_user_id: userId,
    p_brand_id: brand_id,
    p_quantity: quantity,
    p_notes: notes || null,
  });

  if (error) {
    throw new AppError(error.message, 400, 'SALE_RECORD_FAILED');
  }

  return {
    ...data,
    brand: enrichBrand(data.brand),
  };
}

export async function restockBrand(supabase, userId, { brand_id, quantity, notes }) {
  const { data, error } = await supabase.rpc('restock_rice_brand', {
    p_user_id: userId,
    p_brand_id: brand_id,
    p_quantity: quantity,
    p_notes: notes || null,
  });

  if (error) {
    throw new AppError(error.message, 400, 'RESTOCK_FAILED');
  }

  return {
    ...data,
    brand: enrichBrand(data.brand),
  };
}

export async function adjustStock(supabase, userId, { brand_id, new_quantity, notes }) {
  const { data, error } = await supabase.rpc('adjust_rice_stock', {
    p_user_id: userId,
    p_brand_id: brand_id,
    p_new_quantity: new_quantity,
    p_notes: notes || null,
  });

  if (error) {
    throw new AppError(error.message, 400, 'STOCK_ADJUST_FAILED');
  }

  return {
    ...data,
    brand: enrichBrand(data.brand),
  };
}

export async function listStockTransactions(supabase, { brand_id, transaction_type } = {}) {
  let query = supabase
    .from('stock_transactions')
    .select('*, brands(name, weight_per_bag, weight_unit)')
    .order('created_at', { ascending: false })
    .limit(150);

  if (brand_id) query = query.eq('brand_id', brand_id);
  if (transaction_type && transaction_type !== 'all') {
    query = query.eq('transaction_type', transaction_type);
  }

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, 'STOCK_TRANSACTIONS_FETCH_FAILED');
  return data || [];
}
