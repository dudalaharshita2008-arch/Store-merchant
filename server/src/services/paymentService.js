import crypto from 'crypto';
import {
  env,
  isRazorpayConfigured,
  isRazorpayWebhookConfigured,
} from '../config/env.js';
import { getPaymentGatewayStatus, getRazorpayClient } from '../config/paymentGateway.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';

export function formatPaymentResponse(payment) {
  return {
    success: payment.payment_status === 'successful',
    payment: {
      id: payment.id,
      supplier_id: payment.supplier_id,
      purchase_id: payment.purchase_id,
      amount: Number(payment.amount),
      currency: payment.currency || 'INR',
      payment_method: payment.payment_method,
      payment_app: payment.payment_app || null,
      gateway_order_id: payment.gateway_order_id || null,
      gateway_payment_id: payment.gateway_payment_id || null,
      status: payment.payment_status,
      transaction_reference: payment.transaction_reference || null,
      payment_date: payment.payment_date,
    },
  };
}

export function verifyHmacSignature(payload, expectedSignature, secret) {
  if (!payload || !expectedSignature || !secret) return false;
  const computed = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const computedBuf = Buffer.from(computed, 'utf8');
  const expectedBuf = Buffer.from(String(expectedSignature), 'utf8');
  if (computedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(computedBuf, expectedBuf);
}

export async function listPayments(supabase, { supplier_id, purchase_id, status, from, to, search } = {}) {
  let query = supabase
    .from('supplier_payments')
    .select('*, suppliers(supplier_name, business_name, phone), purchases(id, total_amount, outstanding_amount, purchase_date)')
    .order('payment_date', { ascending: false });

  if (supplier_id) query = query.eq('supplier_id', supplier_id);
  if (purchase_id) query = query.eq('purchase_id', purchase_id);
  if (status && status !== 'all') query = query.eq('payment_status', status);
  if (from) query = query.gte('payment_date', from);
  if (to) query = query.lte('payment_date', to);

  const { data, error } = await query;
  if (error) throw new AppError(error.message, 500, 'PAYMENTS_FETCH_FAILED');

  let rows = data || [];
  if (search && search.trim()) {
    const term = search.trim().toLowerCase();
    rows = rows.filter(
      (p) =>
        p.id.toLowerCase().includes(term) ||
        (p.transaction_reference || '').toLowerCase().includes(term) ||
        (p.gateway_payment_id || '').toLowerCase().includes(term) ||
        (p.payment_app || '').toLowerCase().includes(term) ||
        (p.suppliers?.supplier_name || '').toLowerCase().includes(term)
    );
  }
  return rows;
}

export async function getPaymentById(supabase, id) {
  const { data, error } = await supabase
    .from('supplier_payments')
    .select('*, suppliers(supplier_name, business_name, phone, email, address, gst_number), purchases(id, purchase_date, bags_quantity, total_amount, paid_amount, outstanding_amount, brands(name))')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new AppError(error.message, 500, 'PAYMENT_FETCH_FAILED');
  if (!data) throw new AppError('Payment record not found', 404, 'PAYMENT_NOT_FOUND');
  return data;
}

export async function createPaymentOrder(supabase, userId, payload) {
  if (!isRazorpayConfigured()) {
    throw new AppError(
      'Payment gateway credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env to initiate online UPI payments.',
      503,
      'PAYMENT_GATEWAY_NOT_CONFIGURED'
    );
  }

  // Validate supplier & purchase ownership via RLS-scoped Supabase client
  const { data: purchase, error: purErr } = await supabase
    .from('purchases')
    .select('*, suppliers(supplier_name, phone, email)')
    .eq('id', payload.purchase_id)
    .maybeSingle();

  if (purErr) throw new AppError(purErr.message, 500, 'PURCHASE_FETCH_FAILED');
  if (!purchase) throw new AppError('Purchase record not found', 404, 'PURCHASE_NOT_FOUND');
  if (purchase.supplier_id !== payload.supplier_id) {
    throw new AppError('Purchase does not belong to the selected supplier', 400, 'SUPPLIER_MISMATCH');
  }

  const outstanding = Number(purchase.outstanding_amount || 0);
  const requestedAmount = Number(Number(payload.amount).toFixed(2));

  if (outstanding <= 0) {
    throw new AppError('This purchase is already fully paid.', 400, 'PURCHASE_ALREADY_PAID');
  }
  if (requestedAmount > outstanding) {
    throw new AppError(
      `Payment amount (${requestedAmount}) cannot exceed the outstanding balance (${outstanding}).`,
      400,
      'AMOUNT_EXCEEDS_OUTSTANDING'
    );
  }

  const idempotencyKey =
    payload.idempotency_key ||
    `order_${userId}_${payload.purchase_id}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  if (payload.idempotency_key) {
    const { data: existing } = await supabase
      .from('supplier_payments')
      .select('*')
      .eq('idempotency_key', payload.idempotency_key)
      .maybeSingle();

    if (existing) {
      if (existing.payment_status === 'successful') {
        throw new AppError('This payment has already been completed.', 409, 'DUPLICATE_PAYMENT');
      }
      return {
        gateway: getPaymentGatewayStatus(),
        order: {
          id: existing.gateway_order_id,
          amount: Math.round(Number(existing.amount) * 100),
          currency: existing.currency || 'INR',
        },
        payment: existing,
      };
    }
  }

  const razorpay = getRazorpayClient();
  const amountInPaise = Math.round(requestedAmount * 100);
  const receipt = `sm_${payload.purchase_id.slice(0, 8)}_${Date.now().toString().slice(-8)}`;

  let order;
  try {
    order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt,
      notes: {
        user_id: userId,
        supplier_id: payload.supplier_id,
        purchase_id: payload.purchase_id,
        payment_app: payload.payment_app || 'UPI',
      },
    });
  } catch (err) {
    throw new AppError(
      err?.error?.description || err?.message || 'Unable to create Razorpay payment order',
      502,
      'GATEWAY_ORDER_FAILED'
    );
  }

  const { data: paymentRow, error: insertErr } = await supabase
    .from('supplier_payments')
    .insert({
      user_id: userId,
      supplier_id: payload.supplier_id,
      purchase_id: payload.purchase_id,
      amount: requestedAmount,
      currency: 'INR',
      payment_method: payload.payment_method,
      payment_app: payload.payment_app || null,
      gateway_order_id: order.id,
      idempotency_key: idempotencyKey,
      payment_status: 'pending',
      notes: payload.notes || null,
    })
    .select('*')
    .single();

  if (insertErr) {
    throw new AppError(insertErr.message, 500, 'PAYMENT_RECORD_FAILED');
  }

  await supabase.from('notifications').insert({
    user_id: userId,
    title: 'Supplier Payment Pending',
    message: `Payment of ${requestedAmount} to ${purchase.suppliers?.supplier_name || 'supplier'} is awaiting gateway confirmation.`,
    notification_type: 'payment_pending',
    reference_id: paymentRow.id,
  });

  return {
    gateway: getPaymentGatewayStatus(),
    order: {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
    },
    payment: paymentRow,
  };
}

export async function verifyGatewayPayment(supabase, userId, payload) {
  if (!isRazorpayConfigured()) {
    throw new AppError('Payment gateway is not configured.', 503, 'PAYMENT_GATEWAY_NOT_CONFIGURED');
  }

  const { data: paymentRow, error: findErr } = await supabase
    .from('supplier_payments')
    .select('*')
    .eq('id', payload.payment_id)
    .maybeSingle();

  if (findErr) throw new AppError(findErr.message, 500, 'PAYMENT_FETCH_FAILED');
  if (!paymentRow) throw new AppError('Payment record not found', 404, 'PAYMENT_NOT_FOUND');

  if (paymentRow.payment_status === 'successful') {
    return formatPaymentResponse(paymentRow);
  }

  if (paymentRow.gateway_order_id !== payload.razorpay_order_id) {
    throw new AppError('Payment order ID mismatch', 400, 'ORDER_ID_MISMATCH');
  }

  const signaturePayload = `${payload.razorpay_order_id}|${payload.razorpay_payment_id}`;
  const isValidSignature = verifyHmacSignature(
    signaturePayload,
    payload.razorpay_signature,
    env.razorpayKeySecret
  );

  if (!isValidSignature) {
    await supabase
      .from('supplier_payments')
      .update({ payment_status: 'failed', notes: 'Signature verification failed' })
      .eq('id', paymentRow.id)
      .eq('payment_status', 'pending');

    throw new AppError('Payment signature verification failed.', 400, 'INVALID_PAYMENT_SIGNATURE');
  }

  // Server-side gateway fetch to independently verify amount, currency, and captured status
  const razorpay = getRazorpayClient();
  let gatewayPayment;
  try {
    gatewayPayment = await razorpay.payments.fetch(payload.razorpay_payment_id);
  } catch (err) {
    throw new AppError(
      'Could not verify payment details with Razorpay gateway.',
      502,
      'GATEWAY_VERIFICATION_FAILED'
    );
  }

  const expectedPaise = Math.round(Number(paymentRow.amount) * 100);
  if (
    gatewayPayment.order_id !== payload.razorpay_order_id ||
    Number(gatewayPayment.amount) !== expectedPaise ||
    gatewayPayment.currency !== (paymentRow.currency || 'INR')
  ) {
    throw new AppError('Verified payment details do not match order.', 400, 'PAYMENT_DATA_MISMATCH');
  }

  if (gatewayPayment.status !== 'captured' && gatewayPayment.status !== 'authorized') {
    if (gatewayPayment.status === 'failed') {
      await supabase
        .from('supplier_payments')
        .update({
          payment_status: 'failed',
          gateway_payment_id: gatewayPayment.id,
          transaction_reference: gatewayPayment.acquirer_data?.upi_transaction_id || gatewayPayment.id,
        })
        .eq('id', paymentRow.id);
    }
    return formatPaymentResponse({
      ...paymentRow,
      payment_status: gatewayPayment.status === 'failed' ? 'failed' : 'pending',
    });
  }

  const txRef =
    gatewayPayment.acquirer_data?.upi_transaction_id ||
    gatewayPayment.acquirer_data?.rrn ||
    gatewayPayment.id;

  const dbClient = getSupabaseAdmin() || supabase;
  const { data: result, error: rpcErr } = await dbClient.rpc('complete_supplier_payment', {
    p_payment_id: paymentRow.id,
    p_gateway_payment_id: gatewayPayment.id,
    p_transaction_reference: txRef,
  });

  if (rpcErr) {
    throw new AppError(rpcErr.message, 400, 'PAYMENT_COMPLETION_FAILED');
  }

  return formatPaymentResponse(result.payment);
}

export async function recordOfflinePayment(supabase, userId, payload) {
  const { data: purchase, error: purErr } = await supabase
    .from('purchases')
    .select('*')
    .eq('id', payload.purchase_id)
    .maybeSingle();

  if (purErr) throw new AppError(purErr.message, 500, 'PURCHASE_FETCH_FAILED');
  if (!purchase) throw new AppError('Purchase record not found', 404, 'PURCHASE_NOT_FOUND');
  if (purchase.supplier_id !== payload.supplier_id) {
    throw new AppError('Purchase does not belong to the selected supplier', 400, 'SUPPLIER_MISMATCH');
  }

  const outstanding = Number(purchase.outstanding_amount || 0);
  const amount = Number(Number(payload.amount).toFixed(2));
  if (outstanding <= 0) {
    throw new AppError('This purchase is already fully paid.', 400, 'PURCHASE_ALREADY_PAID');
  }
  if (amount > outstanding) {
    throw new AppError(
      `Payment amount (${amount}) cannot exceed outstanding balance (${outstanding}).`,
      400,
      'AMOUNT_EXCEEDS_OUTSTANDING'
    );
  }

  if (payload.idempotency_key) {
    const { data: existing } = await supabase
      .from('supplier_payments')
      .select('*')
      .eq('idempotency_key', payload.idempotency_key)
      .maybeSingle();

    if (existing) {
      return formatPaymentResponse(existing);
    }
  }

  const txRef =
    payload.transaction_reference?.trim() ||
    `${payload.payment_method.toUpperCase().replace(/\s+/g, '')}-${Date.now()}`;

  const { data: paymentRow, error: insertErr } = await supabase
    .from('supplier_payments')
    .insert({
      user_id: userId,
      supplier_id: payload.supplier_id,
      purchase_id: payload.purchase_id,
      amount,
      currency: 'INR',
      payment_method: payload.payment_method,
      payment_app: null,
      transaction_reference: txRef,
      idempotency_key: payload.idempotency_key || `offline_${userId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      payment_status: 'pending',
      notes: payload.notes || `Recorded offline ${payload.payment_method} payment`,
    })
    .select('*')
    .single();

  if (insertErr) {
    throw new AppError(insertErr.message, 400, 'PAYMENT_RECORD_FAILED');
  }

  const dbClient = getSupabaseAdmin() || supabase;
  const { data: result, error: rpcErr } = await dbClient.rpc('complete_supplier_payment', {
    p_payment_id: paymentRow.id,
    p_gateway_payment_id: null,
    p_transaction_reference: txRef,
  });

  if (rpcErr) {
    throw new AppError(rpcErr.message, 400, 'PAYMENT_COMPLETION_FAILED');
  }

  return formatPaymentResponse(result.payment);
}

export async function markPaymentCancelledOrFailed(supabase, userId, { payment_id, status, reason }) {
  const { data: paymentRow, error: findErr } = await supabase
    .from('supplier_payments')
    .select('*')
    .eq('id', payment_id)
    .maybeSingle();

  if (findErr) throw new AppError(findErr.message, 500, 'PAYMENT_FETCH_FAILED');
  if (!paymentRow) throw new AppError('Payment record not found', 404, 'PAYMENT_NOT_FOUND');

  if (paymentRow.payment_status === 'successful') {
    throw new AppError('A verified successful payment cannot be cancelled.', 409, 'ALREADY_SUCCESSFUL');
  }

  const { data: updated, error: updErr } = await supabase
    .from('supplier_payments')
    .update({
      payment_status: status,
      notes: reason || paymentRow.notes,
    })
    .eq('id', payment_id)
    .select('*')
    .single();

  if (updErr) throw new AppError(updErr.message, 400, 'PAYMENT_UPDATE_FAILED');

  if (status === 'failed') {
    await supabase.from('notifications').insert({
      user_id: userId,
      title: 'Supplier Payment Failed',
      message: `Payment of ${updated.amount} could not be completed. Your supplier balance was not changed.`,
      notification_type: 'payment_failed',
      reference_id: updated.id,
    });
  }

  return formatPaymentResponse(updated);
}

export async function processRazorpayWebhook({ rawBody, signature, eventId }) {
  if (!isRazorpayWebhookConfigured()) {
    throw new AppError('Razorpay webhook secret is not configured.', 503, 'WEBHOOK_NOT_CONFIGURED');
  }

  const rawString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
  const valid = verifyHmacSignature(rawString, signature, env.razorpayWebhookSecret);
  if (!valid) {
    throw new AppError('Invalid webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    throw new AppError('SUPABASE_SERVICE_ROLE_KEY is required for webhook processing.', 503, 'SUPABASE_ADMIN_REQUIRED');
  }

  const payload = JSON.parse(rawString);
  const resolvedEventId =
    eventId ||
    `${payload.event}_${payload.payload?.payment?.entity?.id || payload.created_at || Date.now()}`;

  // Idempotency: check if this webhook event was already processed
  const { data: existingEvent } = await admin
    .from('payment_webhook_events')
    .select('*')
    .eq('gateway_event_id', resolvedEventId)
    .maybeSingle();

  if (existingEvent && existingEvent.processing_status === 'processed') {
    return { duplicate: true, eventId: resolvedEventId };
  }

  if (!existingEvent) {
    await admin.from('payment_webhook_events').insert({
      gateway_event_id: resolvedEventId,
      event_type: payload.event || 'unknown',
      processing_status: 'processing',
      payload,
    });
  }

  const paymentEntity = payload.payload?.payment?.entity;
  if (paymentEntity?.order_id) {
    const { data: paymentRow } = await admin
      .from('supplier_payments')
      .select('*')
      .eq('gateway_order_id', paymentEntity.order_id)
      .maybeSingle();

    if (paymentRow) {
      if (payload.event === 'payment.captured' || payload.event === 'order.paid') {
        const expectedPaise = Math.round(Number(paymentRow.amount) * 100);
        if (Number(paymentEntity.amount) === expectedPaise) {
          const txRef =
            paymentEntity.acquirer_data?.upi_transaction_id ||
            paymentEntity.acquirer_data?.rrn ||
            paymentEntity.id;
          await admin.rpc('complete_supplier_payment', {
            p_payment_id: paymentRow.id,
            p_gateway_payment_id: paymentEntity.id,
            p_transaction_reference: txRef,
          });
        }
      } else if (payload.event === 'payment.failed') {
        if (paymentRow.payment_status === 'pending') {
          await admin
            .from('supplier_payments')
            .update({
              payment_status: 'failed',
              gateway_payment_id: paymentEntity.id,
              notes: paymentEntity.error_description || 'Payment failed at gateway',
            })
            .eq('id', paymentRow.id);

          await admin.from('notifications').insert({
            user_id: paymentRow.user_id,
            title: 'Payment Failed',
            message: `Payment of ${paymentRow.amount} failed at the payment gateway. Supplier balance remains unchanged.`,
            notification_type: 'payment_failed',
            reference_id: paymentRow.id,
          });
        }
      } else if (payload.event === 'refund.processed') {
        await admin
          .from('supplier_payments')
          .update({ payment_status: 'refunded' })
          .eq('id', paymentRow.id);
      }
    }
  }

  await admin
    .from('payment_webhook_events')
    .update({ processing_status: 'processed', processed_at: new Date().toISOString() })
    .eq('gateway_event_id', resolvedEventId);

  return { duplicate: false, eventId: resolvedEventId };
}
