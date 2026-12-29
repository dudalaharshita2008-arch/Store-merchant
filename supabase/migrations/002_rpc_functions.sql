-- ============================================================================
-- Store Merchant - Atomic Database RPC Functions & Auth Profile Trigger
-- ============================================================================

-- Auto-create profile when a new user registers in Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, shop_name, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'shop_name', 'My Rice Shop'),
    COALESCE(NEW.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- Atomic Sale Recording
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_rice_sale(
  p_user_id UUID,
  p_brand_id UUID,
  p_quantity INTEGER,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_brand public.brands%ROWTYPE;
  v_new_available INTEGER;
  v_new_sold INTEGER;
  v_sale_amount NUMERIC(12,2);
  v_stock_tx_id UUID;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Sale quantity must be a positive integer';
  END IF;

  SELECT * INTO v_brand
  FROM public.brands
  WHERE id = p_brand_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rice brand not found or access denied';
  END IF;

  IF v_brand.available_quantity < p_quantity THEN
    RAISE EXCEPTION 'Insufficient stock: only % bags available for %', v_brand.available_quantity, v_brand.name;
  END IF;

  v_new_available := v_brand.available_quantity - p_quantity;
  v_new_sold := v_brand.sold_quantity + p_quantity;
  v_sale_amount := ROUND(p_quantity * v_brand.price_per_bag, 2);

  UPDATE public.brands
  SET available_quantity = v_new_available,
      sold_quantity = v_new_sold
  WHERE id = p_brand_id AND user_id = p_user_id
  RETURNING * INTO v_brand;

  INSERT INTO public.stock_transactions (user_id, brand_id, transaction_type, quantity, description)
  VALUES (
    p_user_id,
    p_brand_id,
    'sale',
    p_quantity,
    COALESCE(NULLIF(TRIM(p_notes), ''), format('Sold %s bags of %s', p_quantity, v_brand.name))
  )
  RETURNING id INTO v_stock_tx_id;

  INSERT INTO public.transactions (
    user_id, transaction_type, reference_id, brand_id, quantity, amount, status, description
  )
  VALUES (
    p_user_id,
    'stock_sale',
    v_stock_tx_id,
    p_brand_id,
    p_quantity,
    v_sale_amount,
    'completed',
    COALESCE(NULLIF(TRIM(p_notes), ''), format('Sold %s bags of %s', p_quantity, v_brand.name))
  );

  IF v_new_available <= v_brand.low_stock_threshold THEN
    INSERT INTO public.notifications (user_id, title, message, notification_type, reference_id)
    VALUES (
      p_user_id,
      CASE WHEN v_new_available = 0 THEN 'Out of Stock Alert' ELSE 'Low Stock Alert' END,
      format('%s now has %s bags remaining (threshold: %s).', v_brand.name, v_new_available, v_brand.low_stock_threshold),
      'low_stock',
      p_brand_id
    );
  END IF;

  RETURN jsonb_build_object(
    'brand', to_jsonb(v_brand),
    'sale_amount', v_sale_amount,
    'stock_transaction_id', v_stock_tx_id
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- Atomic Restock Recording
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.restock_rice_brand(
  p_user_id UUID,
  p_brand_id UUID,
  p_quantity INTEGER,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_brand public.brands%ROWTYPE;
  v_stock_tx_id UUID;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Restock quantity must be a positive integer';
  END IF;

  SELECT * INTO v_brand
  FROM public.brands
  WHERE id = p_brand_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rice brand not found or access denied';
  END IF;

  UPDATE public.brands
  SET available_quantity = available_quantity + p_quantity
  WHERE id = p_brand_id AND user_id = p_user_id
  RETURNING * INTO v_brand;

  INSERT INTO public.stock_transactions (user_id, brand_id, transaction_type, quantity, description)
  VALUES (
    p_user_id,
    p_brand_id,
    'restock',
    p_quantity,
    COALESCE(NULLIF(TRIM(p_notes), ''), format('Restocked %s bags of %s', p_quantity, v_brand.name))
  )
  RETURNING id INTO v_stock_tx_id;

  INSERT INTO public.transactions (
    user_id, transaction_type, reference_id, brand_id, quantity, status, description
  )
  VALUES (
    p_user_id,
    'restock',
    v_stock_tx_id,
    p_brand_id,
    p_quantity,
    'completed',
    COALESCE(NULLIF(TRIM(p_notes), ''), format('Restocked %s bags of %s', p_quantity, v_brand.name))
  );

  INSERT INTO public.notifications (user_id, title, message, notification_type, reference_id)
  VALUES (
    p_user_id,
    'Stock Updated',
    format('Added %s bags to %s. Available stock is now %s bags.', p_quantity, v_brand.name, v_brand.available_quantity),
    'stock_update',
    p_brand_id
  );

  RETURN jsonb_build_object(
    'brand', to_jsonb(v_brand),
    'stock_transaction_id', v_stock_tx_id
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- Atomic Stock Adjustment
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.adjust_rice_stock(
  p_user_id UUID,
  p_brand_id UUID,
  p_new_quantity INTEGER,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_brand public.brands%ROWTYPE;
  v_diff INTEGER;
  v_stock_tx_id UUID;
BEGIN
  IF p_new_quantity IS NULL OR p_new_quantity < 0 THEN
    RAISE EXCEPTION 'Stock quantity cannot be negative';
  END IF;

  SELECT * INTO v_brand
  FROM public.brands
  WHERE id = p_brand_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rice brand not found or access denied';
  END IF;

  v_diff := p_new_quantity - v_brand.available_quantity;

  UPDATE public.brands
  SET available_quantity = p_new_quantity
  WHERE id = p_brand_id AND user_id = p_user_id
  RETURNING * INTO v_brand;

  INSERT INTO public.stock_transactions (user_id, brand_id, transaction_type, quantity, description)
  VALUES (
    p_user_id,
    p_brand_id,
    'adjustment',
    v_diff,
    COALESCE(NULLIF(TRIM(p_notes), ''), format('Adjusted %s stock to %s bags', v_brand.name, p_new_quantity))
  )
  RETURNING id INTO v_stock_tx_id;

  INSERT INTO public.transactions (
    user_id, transaction_type, reference_id, brand_id, quantity, status, description
  )
  VALUES (
    p_user_id,
    'inventory_adjustment',
    v_stock_tx_id,
    p_brand_id,
    v_diff,
    'completed',
    COALESCE(NULLIF(TRIM(p_notes), ''), format('Adjusted %s stock to %s bags', v_brand.name, p_new_quantity))
  );

  IF v_brand.available_quantity <= v_brand.low_stock_threshold THEN
    INSERT INTO public.notifications (user_id, title, message, notification_type, reference_id)
    VALUES (
      p_user_id,
      'Low Stock Alert',
      format('%s has %s bags remaining (threshold: %s).', v_brand.name, v_brand.available_quantity, v_brand.low_stock_threshold),
      'low_stock',
      p_brand_id
    );
  END IF;

  RETURN jsonb_build_object(
    'brand', to_jsonb(v_brand),
    'stock_transaction_id', v_stock_tx_id
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- Atomic Price Update with History
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_brand_price(
  p_user_id UUID,
  p_brand_id UUID,
  p_new_price NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_brand public.brands%ROWTYPE;
  v_old_price NUMERIC(12,2);
  v_history_id UUID;
BEGIN
  IF p_new_price IS NULL OR p_new_price < 0 THEN
    RAISE EXCEPTION 'Price per bag must be non-negative';
  END IF;

  SELECT * INTO v_brand
  FROM public.brands
  WHERE id = p_brand_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rice brand not found or access denied';
  END IF;

  v_old_price := v_brand.price_per_bag;

  UPDATE public.brands
  SET price_per_bag = ROUND(p_new_price, 2)
  WHERE id = p_brand_id AND user_id = p_user_id
  RETURNING * INTO v_brand;

  IF v_old_price IS DISTINCT FROM v_brand.price_per_bag THEN
    INSERT INTO public.price_history (user_id, brand_id, old_price, new_price)
    VALUES (p_user_id, p_brand_id, v_old_price, v_brand.price_per_bag)
    RETURNING id INTO v_history_id;

    INSERT INTO public.transactions (
      user_id, transaction_type, reference_id, brand_id, amount, status, description
    )
    VALUES (
      p_user_id,
      'price_update',
      v_history_id,
      p_brand_id,
      v_brand.price_per_bag,
      'completed',
      format('Updated %s price from %s to %s', v_brand.name, v_old_price, v_brand.price_per_bag)
    );
  END IF;

  RETURN to_jsonb(v_brand);
END;
$$;

-- ----------------------------------------------------------------------------
-- Atomic Supplier Purchase Creation
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_supplier_purchase(
  p_user_id UUID,
  p_supplier_id UUID,
  p_brand_id UUID,
  p_bags_quantity INTEGER,
  p_weight_per_bag NUMERIC,
  p_purchase_price_per_bag NUMERIC,
  p_paid_amount NUMERIC DEFAULT 0,
  p_purchase_date TIMESTAMPTZ DEFAULT NOW(),
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_supplier public.suppliers%ROWTYPE;
  v_brand public.brands%ROWTYPE;
  v_purchase public.purchases%ROWTYPE;
  v_total NUMERIC(12,2);
  v_paid NUMERIC(12,2);
  v_outstanding NUMERIC(12,2);
  v_status TEXT;
  v_stock_tx_id UUID;
  v_payment_id UUID;
BEGIN
  IF p_bags_quantity IS NULL OR p_bags_quantity <= 0 THEN
    RAISE EXCEPTION 'Purchased bags quantity must be positive';
  END IF;
  IF p_weight_per_bag IS NULL OR p_weight_per_bag <= 0 THEN
    RAISE EXCEPTION 'Weight per bag must be greater than zero';
  END IF;
  IF p_purchase_price_per_bag IS NULL OR p_purchase_price_per_bag < 0 THEN
    RAISE EXCEPTION 'Purchase price per bag cannot be negative';
  END IF;

  SELECT * INTO v_supplier
  FROM public.suppliers
  WHERE id = p_supplier_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier not found or access denied';
  END IF;

  SELECT * INTO v_brand
  FROM public.brands
  WHERE id = p_brand_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rice brand not found or access denied';
  END IF;

  v_total := ROUND(p_bags_quantity * p_purchase_price_per_bag, 2);
  v_paid := ROUND(COALESCE(p_paid_amount, 0), 2);

  IF v_paid < 0 OR v_paid > v_total THEN
    RAISE EXCEPTION 'Paid amount (%) must be between 0 and total amount (%)', v_paid, v_total;
  END IF;

  v_outstanding := v_total - v_paid;
  v_status := CASE
    WHEN v_outstanding = 0 THEN 'paid'
    WHEN v_paid > 0 THEN 'partial'
    ELSE 'unpaid'
  END;

  INSERT INTO public.purchases (
    user_id, supplier_id, brand_id, purchase_date, bags_quantity,
    weight_per_bag, purchase_price_per_bag, total_amount, paid_amount,
    outstanding_amount, payment_status, notes
  )
  VALUES (
    p_user_id, p_supplier_id, p_brand_id, COALESCE(p_purchase_date, NOW()), p_bags_quantity,
    p_weight_per_bag, ROUND(p_purchase_price_per_bag, 2), v_total, v_paid,
    v_outstanding, v_status, p_notes
  )
  RETURNING * INTO v_purchase;

  -- Increase available stock
  UPDATE public.brands
  SET available_quantity = available_quantity + p_bags_quantity
  WHERE id = p_brand_id AND user_id = p_user_id
  RETURNING * INTO v_brand;

  -- Stock transaction
  INSERT INTO public.stock_transactions (user_id, brand_id, transaction_type, quantity, reference_id, description)
  VALUES (
    p_user_id,
    p_brand_id,
    'purchase',
    p_bags_quantity,
    v_purchase.id,
    format('Purchased %s bags of %s from %s', p_bags_quantity, v_brand.name, v_supplier.supplier_name)
  )
  RETURNING id INTO v_stock_tx_id;

  -- Central transaction
  INSERT INTO public.transactions (
    user_id, transaction_type, reference_id, brand_id, supplier_id, quantity, amount, status, description
  )
  VALUES (
    p_user_id,
    'stock_purchase',
    v_purchase.id,
    p_brand_id,
    p_supplier_id,
    p_bags_quantity,
    v_total,
    'completed',
    format('Purchased %s bags of %s from %s', p_bags_quantity, v_brand.name, v_supplier.supplier_name)
  );

  -- Record initial cash payment if paid_amount > 0
  IF v_paid > 0 THEN
    INSERT INTO public.supplier_payments (
      user_id, supplier_id, purchase_id, amount, currency, payment_method,
      payment_status, transaction_reference, notes, payment_date
    )
    VALUES (
      p_user_id, p_supplier_id, v_purchase.id, v_paid, 'INR', 'Cash',
      'successful', 'INITIAL-' || LEFT(v_purchase.id::TEXT, 8),
      'Initial payment recorded with purchase', COALESCE(p_purchase_date, NOW())
    )
    RETURNING id INTO v_payment_id;

    INSERT INTO public.transactions (
      user_id, transaction_type, reference_id, supplier_id, amount, status, description
    )
    VALUES (
      p_user_id,
      'supplier_payment',
      v_payment_id,
      p_supplier_id,
      v_paid,
      'completed',
      format('Initial payment to %s for purchase %s', v_supplier.supplier_name, LEFT(v_purchase.id::TEXT, 8))
    );
  END IF;

  INSERT INTO public.notifications (user_id, title, message, notification_type, reference_id)
  VALUES (
    p_user_id,
    'Purchase Recorded',
    format('Added %s bags of %s from %s. Available stock: %s bags.', p_bags_quantity, v_brand.name, v_supplier.supplier_name, v_brand.available_quantity),
    'stock_update',
    v_purchase.id
  );

  IF v_outstanding > 0 THEN
    INSERT INTO public.notifications (user_id, title, message, notification_type, reference_id)
    VALUES (
      p_user_id,
      'Supplier Balance Pending',
      format('Outstanding balance of %s remains for %s.', v_outstanding, v_supplier.supplier_name),
      'payment_reminder',
      v_purchase.id
    );
  END IF;

  RETURN jsonb_build_object(
    'purchase', to_jsonb(v_purchase),
    'brand', to_jsonb(v_brand),
    'stock_transaction_id', v_stock_tx_id
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- Atomic & Idempotent Supplier Payment Completion
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_supplier_payment(
  p_payment_id UUID,
  p_gateway_payment_id TEXT DEFAULT NULL,
  p_transaction_reference TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payment public.supplier_payments%ROWTYPE;
  v_purchase public.purchases%ROWTYPE;
  v_supplier public.suppliers%ROWTYPE;
  v_new_paid NUMERIC(12,2);
  v_new_outstanding NUMERIC(12,2);
  v_new_status TEXT;
BEGIN
  SELECT * INTO v_payment
  FROM public.supplier_payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier payment record not found';
  END IF;

  -- Idempotency check: if already successful, do not double-credit
  IF v_payment.payment_status = 'successful' THEN
    SELECT * INTO v_purchase FROM public.purchases WHERE id = v_payment.purchase_id;
    RETURN jsonb_build_object(
      'already_processed', true,
      'payment', to_jsonb(v_payment),
      'purchase', to_jsonb(v_purchase)
    );
  END IF;

  SELECT * INTO v_purchase
  FROM public.purchases
  WHERE id = v_payment.purchase_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Related purchase record not found';
  END IF;

  SELECT * INTO v_supplier
  FROM public.suppliers
  WHERE id = v_payment.supplier_id;

  v_new_paid := ROUND(v_purchase.paid_amount + v_payment.amount, 2);
  IF v_new_paid > v_purchase.total_amount THEN
    RAISE EXCEPTION 'Verified payment exceeds remaining purchase balance';
  END IF;

  v_new_outstanding := ROUND(v_purchase.total_amount - v_new_paid, 2);
  v_new_status := CASE
    WHEN v_new_outstanding = 0 THEN 'paid'
    WHEN v_new_paid > 0 THEN 'partial'
    ELSE 'unpaid'
  END;

  UPDATE public.supplier_payments
  SET payment_status = 'successful',
      gateway_payment_id = COALESCE(p_gateway_payment_id, gateway_payment_id),
      transaction_reference = COALESCE(p_transaction_reference, transaction_reference, p_gateway_payment_id),
      payment_date = NOW()
  WHERE id = p_payment_id
  RETURNING * INTO v_payment;

  UPDATE public.purchases
  SET paid_amount = v_new_paid,
      outstanding_amount = v_new_outstanding,
      payment_status = v_new_status
  WHERE id = v_purchase.id
  RETURNING * INTO v_purchase;

  INSERT INTO public.transactions (
    user_id, transaction_type, reference_id, supplier_id, amount, status, description
  )
  VALUES (
    v_payment.user_id,
    'supplier_payment',
    v_payment.id,
    v_payment.supplier_id,
    v_payment.amount,
    'completed',
    format('Payment to %s (%s)', COALESCE(v_supplier.supplier_name, 'Supplier'), COALESCE(v_payment.payment_app, v_payment.payment_method))
  );

  INSERT INTO public.notifications (user_id, title, message, notification_type, reference_id)
  VALUES (
    v_payment.user_id,
    'Payment Recorded Successfully',
    format('Payment of %s to %s is confirmed. Remaining balance: %s.', v_payment.amount, COALESCE(v_supplier.supplier_name, 'Supplier'), v_new_outstanding),
    'payment_success',
    v_payment.id
  );

  RETURN jsonb_build_object(
    'already_processed', false,
    'payment', to_jsonb(v_payment),
    'purchase', to_jsonb(v_purchase)
  );
END;
$$;
