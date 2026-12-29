import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-razorpay-signature, x-razorpay-event-id',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyRazorpaySignature(
  rawBytes: Uint8Array,
  signature: string,
  secret: string
): Promise<boolean> {
  if (!rawBytes.byteLength || !signature || !secret) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, rawBytes);
  const computedHex = Array.from(new Uint8Array(sigBuffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return timingSafeEqualHex(computedHex, signature.trim().toLowerCase());
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ success: false, error: 'Method not allowed' }, 405);
  }

  const webhookSecret = (Deno.env.get('RAZORPAY_WEBHOOK_SECRET') || '').trim();
  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').trim();
  const serviceRoleKey = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '').trim();

  const signature = (req.headers.get('x-razorpay-signature') || '').trim();
  const headerEventId = (req.headers.get('x-razorpay-event-id') || '').trim();

  // Read exact raw request bytes BEFORE parsing JSON
  const rawBytes = new Uint8Array(await req.arrayBuffer());

  // Safe diagnostic logs (presence & lengths only; never log secrets or signature values)
  console.info('[razorpay-webhook] Incoming request diagnostics', {
    hasSignatureHeader: Boolean(signature),
    signatureLength: signature.length,
    hasWebhookSecret: Boolean(webhookSecret),
    webhookSecretLength: webhookSecret.length,
    hasSupabaseUrl: Boolean(supabaseUrl),
    hasServiceRoleKey: Boolean(serviceRoleKey),
    hasEventIdHeader: Boolean(headerEventId),
    rawBodyBytes: rawBytes.byteLength,
  });

  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    console.error('[razorpay-webhook] Missing required environment secrets');
    return jsonResponse(
      {
        success: false,
        error: 'Missing RAZORPAY_WEBHOOK_SECRET, SUPABASE_URL, or SUPABASE_SERVICE_ROLE_KEY',
      },
      503
    );
  }

  try {
    const isValid = await verifyRazorpaySignature(rawBytes, signature, webhookSecret);
    console.info('[razorpay-webhook] Signature verification result', {
      verified: isValid,
      hasSignatureHeader: Boolean(signature),
      hasWebhookSecret: Boolean(webhookSecret),
    });

    if (!isValid) {
      return jsonResponse({ success: false, error: 'Invalid Razorpay webhook signature' }, 401);
    }

    const rawText = new TextDecoder().decode(rawBytes);
    const payload = JSON.parse(rawText);
    const eventType = String(payload?.event || 'unknown');
    const paymentEntity = payload?.payload?.payment?.entity;
    const refundEntity = payload?.payload?.refund?.entity;

    const resolvedEventId =
      headerEventId ||
      `${eventType}_${paymentEntity?.id || refundEntity?.id || payload?.created_at || crypto.randomUUID()}`;

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Idempotency check: prevent duplicate webhook processing
    const { data: existingEvent, error: existingErr } = await admin
      .from('payment_webhook_events')
      .select('id, processing_status')
      .eq('gateway_event_id', resolvedEventId)
      .maybeSingle();

    if (existingErr) {
      console.error('[razorpay-webhook] Failed querying payment_webhook_events', {
        code: existingErr.code,
        message: existingErr.message,
      });
      return jsonResponse({ success: false, error: 'Database lookup failed' }, 500);
    }

    if (existingEvent && existingEvent.processing_status === 'processed') {
      console.info('[razorpay-webhook] Duplicate event skipped', {
        eventType,
        eventId: resolvedEventId,
      });
      return jsonResponse({ success: true, duplicate: true, eventId: resolvedEventId }, 200);
    }

    if (!existingEvent) {
      const { error: insertEventErr } = await admin.from('payment_webhook_events').insert({
        gateway_event_id: resolvedEventId,
        event_type: eventType,
        processing_status: 'processing',
        payload,
      });

      if (insertEventErr) {
        // Handle concurrent delivery hitting UNIQUE constraint on gateway_event_id
        if (insertEventErr.code === '23505') {
          console.info('[razorpay-webhook] Concurrent duplicate event detected', {
            eventId: resolvedEventId,
          });
          return jsonResponse({ success: true, duplicate: true, eventId: resolvedEventId }, 200);
        }
        console.error('[razorpay-webhook] Failed inserting payment_webhook_events', {
          code: insertEventErr.code,
          message: insertEventErr.message,
        });
        return jsonResponse({ success: false, error: 'Failed logging webhook event' }, 500);
      }
    }

    // Look up matching supplier payment by gateway_order_id or gateway_payment_id (for refunds)
    let paymentRow: Record<string, unknown> | null = null;
    if (paymentEntity?.order_id) {
      const { data, error } = await admin
        .from('supplier_payments')
        .select('*')
        .eq('gateway_order_id', paymentEntity.order_id)
        .maybeSingle();
      if (error) {
        console.error('[razorpay-webhook] Error querying supplier_payments by order_id', {
          code: error.code,
          message: error.message,
        });
        throw new Error(error.message);
      }
      paymentRow = data;
    } else if (refundEntity?.payment_id) {
      const { data, error } = await admin
        .from('supplier_payments')
        .select('*')
        .eq('gateway_payment_id', refundEntity.payment_id)
        .maybeSingle();
      if (error) {
        console.error('[razorpay-webhook] Error querying supplier_payments by gateway_payment_id', {
          code: error.code,
          message: error.message,
        });
        throw new Error(error.message);
      }
      paymentRow = data;
    }

    if (paymentRow) {
      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        const expectedPaise = Math.round(Number(paymentRow.amount) * 100);
        if (Number(paymentEntity?.amount) === expectedPaise) {
          const txRef =
            paymentEntity?.acquirer_data?.upi_transaction_id ||
            paymentEntity?.acquirer_data?.rrn ||
            paymentEntity?.id;

          const { error: rpcErr } = await admin.rpc('complete_supplier_payment', {
            p_payment_id: paymentRow.id,
            p_gateway_payment_id: paymentEntity?.id || null,
            p_transaction_reference: txRef || null,
          });

          if (rpcErr) {
            console.error('[razorpay-webhook] RPC complete_supplier_payment failed', {
              code: rpcErr.code,
              message: rpcErr.message,
            });
            await admin
              .from('payment_webhook_events')
              .update({ processing_status: 'failed' })
              .eq('gateway_event_id', resolvedEventId);
            return jsonResponse({ success: false, error: rpcErr.message }, 500);
          }
        } else {
          console.warn('[razorpay-webhook] Payment amount mismatch; skipping completion', {
            paymentId: paymentRow.id,
          });
        }
      } else if (eventType === 'payment.failed') {
        if (paymentRow.payment_status === 'pending') {
          const { error: updErr } = await admin
            .from('supplier_payments')
            .update({
              payment_status: 'failed',
              gateway_payment_id: paymentEntity?.id || null,
              notes: paymentEntity?.error_description || 'Payment failed at gateway',
            })
            .eq('id', paymentRow.id);

          if (updErr) {
            console.error('[razorpay-webhook] Failed updating failed payment status', {
              code: updErr.code,
              message: updErr.message,
            });
            throw new Error(updErr.message);
          }

          const { error: notifErr } = await admin.from('notifications').insert({
            user_id: paymentRow.user_id,
            title: 'Payment Failed',
            message: `Payment of ${paymentRow.amount} failed at the payment gateway. Supplier balance remains unchanged.`,
            notification_type: 'payment_failed',
            reference_id: paymentRow.id,
          });

          if (notifErr) {
            console.error('[razorpay-webhook] Failed inserting failure notification', {
              code: notifErr.code,
              message: notifErr.message,
            });
          }
        }
      } else if (eventType === 'refund.processed') {
        const { error: refundErr } = await admin
          .from('supplier_payments')
          .update({ payment_status: 'refunded' })
          .eq('id', paymentRow.id);

        if (refundErr) {
          console.error('[razorpay-webhook] Failed updating refunded status', {
            code: refundErr.code,
            message: refundErr.message,
          });
          throw new Error(refundErr.message);
        }
      }
    }

    const { error: markProcessedErr } = await admin
      .from('payment_webhook_events')
      .update({
        processing_status: 'processed',
        processed_at: new Date().toISOString(),
      })
      .eq('gateway_event_id', resolvedEventId);

    if (markProcessedErr) {
      console.error('[razorpay-webhook] Failed marking webhook event processed', {
        code: markProcessedErr.code,
        message: markProcessedErr.message,
      });
      return jsonResponse({ success: false, error: 'Failed updating webhook event status' }, 500);
    }

    return jsonResponse({ success: true, duplicate: false, eventId: resolvedEventId }, 200);
  } catch (err) {
    console.error('[razorpay-webhook] Unhandled processing error', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    return jsonResponse(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Webhook processing error',
      },
      500
    );
  }
});
