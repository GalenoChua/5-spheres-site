/* Stripe tells us a payment arrived. This is the only place a pass gets sessions.
 *
 * Events handled (set these on the webhook endpoint in Stripe, nothing else):
 *   checkout.session.completed                one-off purchase paid, or subscription started
 *   checkout.session.async_payment_succeeded  a slower payment method finished paying
 *   invoice.paid                              each paid month of coaching (first included)
 *   customer.subscription.deleted             a monthly place ended
 *
 * Every event is signature-checked against STRIPE_WEBHOOK_SECRET and acted on once.
 * Anything not ours (no token in its metadata) is acknowledged and ignored.
 */
import { PRODUCTS, GIFTS } from './_catalog.mjs';
import { invoicePayload, createInvoice } from './_fakturownia.mjs';
import {
  json, getPass, putPass, putVoucher, newCode, addCredits, store, tellG, stripeSignatureOk, VOUCHER_LABEL,
} from './_shop.mjs';

/* Stripe's billing address, kept on the pass for the invoice. The country the buyer chose
   on our form set the VAT; if Stripe's billing country differs, the VAT evidence conflicts
   and G is told rather than anything being changed. */
function keepAddress(pass, address, name, lines) {
  if (!address || pass.buyer.address) return;
  pass.buyer.address = {
    line1: address.line1 || '', line2: address.line2 || '', postcode: address.postal_code || '',
    city: address.city || '', country: address.country || '',
  };
  if (name) pass.buyer.billingName = name;
  if (address.country && address.country !== pass.buyer.country)
    lines.push(`CHECK VAT: they chose ${pass.buyer.country} on the form but their billing address is in ${address.country}. VAT was set by ${pass.buyer.country}.`);
}

const eur = (c) => `EUR ${(c / 100).toFixed(2)}`;
const day = (unix) => new Date((unix || Date.now() / 1000) * 1000).toISOString().slice(0, 10);

/* Fakturownia has no test mode: an invoice made from a Stripe TEST payment would be a
   real invoice in G's books. So test payments make none unless FAKTUROWNIA_ON_TEST=yes. */
let livemode = false;

async function invoiceFor(pass, oid, paidUnix, a) {
  if (!livemode && process.env.FAKTUROWNIA_ON_TEST !== 'yes') {
    const r = { skipped: 'Stripe test payment, so no invoice (set FAKTUROWNIA_ON_TEST=yes to try one)' };
    pass.invoices.push({ oid, at: new Date().toISOString(), ...r });
    return r;
  }
  try {
    const r = await createInvoice(
      invoicePayload({ oid, paidDate: day(paidUnix), buyer: pass.buyer, item: { name: pass.itemName }, a }),
    );
    pass.invoices.push({ oid, at: new Date().toISOString(), ...r });
    return r;
  } catch (err) {
    const r = { error: String(err) };
    pass.invoices.push({ oid, at: new Date().toISOString(), ...r });
    return r;
  }
}

const invoiceLine = (r) =>
  r.id ? `Fakturownia invoice ${r.number || r.id} created (not emailed).`
    : r.skipped?.startsWith('Stripe test') ? `No invoice: ${r.skipped}.` : `NO INVOICE: ${r.skipped || r.error}. Issue it by hand.`;

/* A one-off purchase, or a gift pass, is paid. */
async function paidOnce(s, origin) {
  const pass = await getPass(s.client_reference_id || s.metadata?.token);
  if (!pass) return 'unknown token';
  if (pass.status !== 'pending') return 'already active';
  const lines = [];
  if (s.amount_total !== pass.sale.a.gross)
    lines.push(`WARNING: Stripe charged ${eur(s.amount_total)} but the record expected ${eur(pass.sale.a.gross)}.`);

  pass.status = 'active';
  pass.paidAt = new Date().toISOString();
  pass.stripe.paymentIntent = s.payment_intent || null;
  keepAddress(pass, s.customer_details?.address, s.customer_details?.name, lines);

  if (pass.kind === 'gift') {
    const code = pass.voucherCode || newCode();
    await putVoucher({
      code,
      status: 'active',
      label: VOUCHER_LABEL,
      issuedAt: pass.paidAt,
      currency: 'EUR',
      payment: s.payment_intent || s.id,
      valueCents: pass.sale.priceCents,
      balanceCents: pass.sale.priceCents,
      suggests: GIFTS[pass.product].suggests,
      boughtBy: pass.token,
      redemptions: [],
      createdAt: pass.paidAt,
    });
    pass.voucher = code;
    lines.push(`Gift code ${code}, worth ${eur(pass.sale.priceCents)}. ${VOUCHER_LABEL}, so no invoice. VAT is due when it is first used for a confirmed booking.`);
  } else {
    addCredits(pass, PRODUCTS[pass.product].credits, `Bought: ${pass.itemName}`);
    lines.push(invoiceLine(await invoiceFor(pass, s.payment_intent || s.id, s.created, pass.sale.a)));
  }
  await putPass(pass);
  await tellG(origin, {
    subject: `Paid: ${pass.itemName}, ${eur(s.amount_total)}`,
    name: pass.buyer.name,
    email: pass.buyer.email,
    detail: [`${pass.buyer.country}${pass.buyer.business ? `, business ${pass.buyer.company} ${pass.buyer.vatNumber || ''}` : ''}`,
      `VAT: ${pass.sale.a.treatment}`, ...lines, `Pass: ${origin}/my-pass/?t=${pass.token}`].join('\n'),
  });
  return 'ok';
}

/* One paid month of coaching. */
async function paidMonth(inv, origin) {
  const meta = inv.parent?.subscription_details?.metadata || inv.subscription_details?.metadata || {};
  const pass = await getPass(meta.token);
  if (!pass) return 'not ours';
  if (!inv.amount_paid) return 'nothing paid';
  if (pass.invoices.some((x) => x.oid === inv.id)) return 'month already added';
  pass.status = 'active';
  const warn = [];
  keepAddress(pass, inv.customer_address, inv.customer_name, warn);
  const period = inv.lines?.data?.[0]?.period;
  const label = period ? `${day(period.start)} to ${day(period.end)}` : day(inv.created);
  addCredits(pass, PRODUCTS[pass.product].credits, `Coaching month ${label}`);
  const paidUnix = inv.status_transitions?.paid_at || inv.created;
  const r = await invoiceFor(pass, inv.id, paidUnix, pass.sale.a);
  await putPass(pass);
  await tellG(origin, {
    subject: `Paid: coaching month, ${eur(inv.amount_paid)}`,
    name: pass.buyer.name,
    email: pass.buyer.email,
    detail: [`Month ${label}.`, ...warn, invoiceLine(r), `Pass: ${origin}/my-pass/?t=${pass.token}`].join('\n'),
  });
  return 'ok';
}

async function handle(request) {
  if (request.method !== 'POST') return json(405, { error: 'POST only' });
  const raw = await request.text();
  const ok = await stripeSignatureOk(request.headers.get('stripe-signature'), raw, process.env.STRIPE_WEBHOOK_SECRET);
  if (!ok) return json(400, { error: 'bad signature' });

  const event = JSON.parse(raw);
  const kv = store();
  if (await kv.get(`seen/${event.id}`)) return json(200, { ok: true, duplicate: true });

  const origin = new URL(request.url).origin;
  livemode = event.livemode === true;
  const o = event.data?.object || {};
  let result = 'ignored';
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    if (o.mode === 'subscription') {
      const pass = await getPass(o.client_reference_id);
      if (pass) {
        pass.stripe.subscription = o.subscription;
        if (pass.status === 'pending') pass.status = 'active';
        await putPass(pass);
        result = 'subscription recorded';
      }
    } else if (o.payment_status === 'paid') {
      result = await paidOnce(o, origin);
    } else result = 'not paid yet';
  } else if (event.type === 'invoice.paid') {
    result = await paidMonth(o, origin);
  } else if (event.type === 'customer.subscription.deleted') {
    const pass = await getPass(o.metadata?.token);
    if (pass) {
      pass.status = 'ended';
      pass.history.push({ at: new Date().toISOString(), what: 'Monthly coaching ended' });
      await putPass(pass);
      await tellG(origin, { subject: 'Coaching month ended', name: pass.buyer.name, email: pass.buyer.email,
        detail: `Sessions left on the pass: ${pass.credits.coaching}. Pass: ${origin}/my-pass/?t=${pass.token}` });
      result = 'ended';
    }
  }
  /* Marked only after it worked, so a failure above lets Stripe's retry try again. */
  await kv.set(`seen/${event.id}`, new Date().toISOString());
  return json(200, { ok: true, result });
}

export default async (request) => {
  try {
    return await handle(request);
  } catch (err) {
    console.error('stripe-webhook', String(err));
    return json(500, { error: 'failed' }); // Stripe retries
  }
};
