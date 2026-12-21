/* Stripe tells us a payment arrived. This is the only place a pass gets sessions.
 *
 * Events handled (set these on the webhook endpoint in Stripe, nothing else):
 *   checkout.session.completed                one-off purchase paid, or subscription started
 *   checkout.session.async_payment_succeeded  a slower payment method finished paying
 *   invoice.paid                              each paid month of coaching (first included)
 *   customer.subscription.updated             a monthly place set to stop at period end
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
import { sendMail, logMail } from './_mail.mjs';
import { count } from './_stats.mjs';

/* The pass link email, once per pass (G, 18 Dec: the link is the only way back). */
async function mailPass(pass, origin) {
  if ((pass.emails || []).some((e) => e.kind === 'pass')) return null;
  const res = await sendMail('pass', pass.buyer.email, { pass, link: `${origin}/my-pass/?t=${pass.token}` });
  logMail(pass, res);
  return res.sent ? 'Pass link emailed to them.' : `Pass link NOT emailed: ${res.skipped || res.error}.`;
}

/* A gift voucher, for a gift pass or the gift add-on. */
const voucherRecord = (code, cents, suggests, token, paidAt, payment) => ({
  code, status: 'active', label: VOUCHER_LABEL, issuedAt: paidAt, currency: 'EUR', payment,
  valueCents: cents, balanceCents: cents, suggests, boughtBy: token, redemptions: [], createdAt: paidAt,
});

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
  const expected = pass.sale.a.gross + (pass.addon?.priceCents || 0);
  if (s.amount_total !== expected)
    lines.push(`WARNING: Stripe charged ${eur(s.amount_total)} but the record expected ${eur(expected)}.`);

  pass.status = 'active';
  pass.paidAt = new Date().toISOString();
  pass.stripe.paymentIntent = s.payment_intent || null;
  keepAddress(pass, s.customer_details?.address, s.customer_details?.name, lines);

  if (pass.kind === 'gift') {
    const code = pass.voucherCode || newCode();
    await putVoucher(voucherRecord(code, pass.sale.priceCents, GIFTS[pass.product].suggests, pass.token, pass.paidAt, s.payment_intent || s.id));
    pass.voucher = code;
    lines.push(`Gift code ${code}, worth ${eur(pass.sale.priceCents)}. ${VOUCHER_LABEL}, so no invoice. VAT is due when it is first used for a confirmed booking.`);
  } else {
    addCredits(pass, PRODUCTS[pass.product].credits, `Bought: ${pass.itemName}`);
    lines.push(invoiceLine(await invoiceFor(pass, s.payment_intent || s.id, s.created, pass.sale.a)));
  }
  if (pass.addon) {
    await putVoucher(voucherRecord(pass.addon.voucherCode, pass.addon.priceCents, 'drill_single', pass.token, pass.paidAt, s.payment_intent || s.id));
    pass.addonVoucher = pass.addon.voucherCode;
    lines.push(`Plus a gift drill pass, code ${pass.addon.voucherCode}, ${eur(pass.addon.priceCents)}. ${VOUCHER_LABEL}, so no invoice for that part.`);
  }
  if (pass.reserve) {
    await store().set(`reserve/${pass.reserve.topic}/${pass.token}`, pass.paidAt);
    const r = pass.reserve;
    lines.push(`RESERVED: ${r.name}. Days: ${r.days.join(', ') || 'any'}. Times: ${r.times.join(', ') || 'any'}. Zone: ${r.tz || 'not given'}. ${r.where === 'warsaw' ? 'In person, Warsaw.' : 'Online.'}`);
  }
  const m = await mailPass(pass, origin);
  if (m) lines.push(m);
  await putPass(pass);
  await count('paid', { product: pass.product, from: pass.from, reserve: pass.reserve?.topic, addon: pass.addon ? 'gift_drill' : null });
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
  if (period?.end) pass.renewsAt = new Date(period.end * 1000).toISOString();
  if (inv.customer) pass.stripe.customer = inv.customer;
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
        pass.stripe.customer = o.customer || pass.stripe.customer || null;
        if (pass.status === 'pending') pass.status = 'active';
        await mailPass(pass, origin);
        await putPass(pass);
        await count('paid', { product: pass.product, from: pass.from });
        result = 'subscription recorded';
      }
    } else if (o.payment_status === 'paid') {
      result = await paidOnce(o, origin);
    } else result = 'not paid yet';
  } else if (event.type === 'invoice.paid') {
    result = await paidMonth(o, origin);
  } else if (event.type === 'customer.subscription.updated') {
    const pass = await getPass(o.metadata?.token);
    if (pass) {
      pass.endsAt = o.cancel_at_period_end && o.current_period_end ? new Date(o.current_period_end * 1000).toISOString()
        : o.cancel_at ? new Date(o.cancel_at * 1000).toISOString() : null;
      await putPass(pass);
      if (pass.endsAt) await tellG(origin, { subject: 'Coaching month set to stop', name: pass.buyer.name, email: pass.buyer.email,
        detail: `Last day: ${pass.endsAt.slice(0, 10)}. Pass: ${origin}/my-pass/?t=${pass.token}` });
      result = pass.endsAt ? 'stopping' : 'continuing';
    }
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
