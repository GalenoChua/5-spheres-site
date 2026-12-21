/* Start a card payment: work out the VAT, open a Stripe Checkout page, keep a record.
 *
 * POST { product, name, email, country, business, company, vatNumber, giftValueCents,
 *        reserve, addGift, from }
 *   reserve    { topic, days, times, tz, where }: a drill paid for now, run when it has
 *              its places (G 18 Dec: "we take the money up front"). drill_single only.
 *   addGift    true: add one gift drill pass (EUR 50, a voucher) to a one-off purchase.
 *   from       which offer the buyer came from, for the counts. Never shown, never priced.
 *   product    a key of PRODUCTS or GIFTS in _catalog.mjs
 *   country    ISO 3166 two-letter code (GR for Greece, not EL)
 * Answers { url } to send the buyer to, or { error } with a sentence a buyer can read.
 *
 * The record is written before the buyer pays, marked pending, and becomes a pass only
 * when Stripe's webhook says the money arrived (stripe-webhook.mjs). A buyer who closes
 * the Stripe page leaves a pending record and nothing else.
 */
import { PRODUCTS, GIFTS, GIFT_VALUES_CENTS, CURRENCY, priceOf } from './_catalog.mjs';
import { EU, amounts } from './_vat.mjs';
import { json, newToken, newCode, putPass, stripeKey, stripe, checkVat, VOUCHER_LABEL } from './_shop.mjs';
import { TOPICS, cleanPrefs } from './_topics.mjs';
import { count } from './_stats.mjs';
import { mailOn } from './_mail.mjs';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* GET: what the buy page offers, and whether card payments are on. The page draws its
   prices from here so no price is ever written into HTML. */
function catalog() {
  const list = (o) => Object.entries(o).map(([id, p]) => ({ id, name: p.name, priceCents: priceOf(id),
    recurring: p.recurring || null, suggests: p.suggests ?? undefined }));
  return {
    enabled: process.env.CHECKOUT_ENABLED === 'yes' && !stripeKey().error,
    products: list(PRODUCTS).filter((p) => p.priceCents != null),
    gifts: list(GIFTS).filter((g) => g.id === 'gift_value' || g.priceCents != null),
    giftValuesCents: GIFT_VALUES_CENTS,
    /* The buy page promises an email only when one will actually go. */
    emails: mailOn() === null,
  };
}

async function handle(request) {
  if (request.method === 'GET') return json(200, catalog());
  if (request.method !== 'POST') return json(405, { error: 'POST only' });
  if (process.env.CHECKOUT_ENABLED !== 'yes')
    return json(503, { error: "Card payments aren't switched on yet. Message me on WhatsApp, +48 792 417 093, and I'll sort it out by hand." });
  const sk = stripeKey();
  if (sk.error) return json(503, { error: "Card payments aren't switched on yet.", detail: sk.error });

  let b;
  try {
    b = await request.json();
  } catch {
    return json(400, { error: 'Something went wrong with the form. Please try again.' });
  }
  const name = String(b.name || '').trim().slice(0, 120);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 200);
  let country = String(b.country || '').toUpperCase();
  if (country === 'EL') country = 'GR';
  const business = b.business === true || b.business === 'yes';
  const company = String(b.company || '').trim().slice(0, 200);
  if (!name) return json(400, { error: 'Please add your name.' });
  if (!EMAIL.test(email)) return json(400, { error: 'Please check your email address.' });
  if (!/^[A-Z]{2}$/.test(country)) return json(400, { error: 'Please choose where you are based.' });
  if (business && !company) return json(400, { error: 'Please add the business name for the invoice.' });

  const id = String(b.product || '');
  const product = PRODUCTS[id];
  const gift = GIFTS[id];
  if (!product && !gift) return json(400, { error: 'That is not something on sale.' });

  let price = priceOf(id);
  if (id === 'gift_value') {
    price = Number(b.giftValueCents);
    if (!GIFT_VALUES_CENTS.includes(price)) return json(400, { error: 'Please choose an amount for the gift card.' });
  }
  if (price == null) return json(409, { error: 'This one is not on sale yet. Message me and I will set it up for you.' });

  /* The business price rests on a real VAT number for any EU business, Polish included. */
  let vies = null;
  if (business && EU.includes(country)) {
    if (!b.vatNumber) return json(400, { error: 'Please add your VAT number, or buy as an individual.' });
    vies = await checkVat(country, b.vatNumber);
    if (vies.valid === null)
      return json(503, { error: "We couldn't check your VAT number just now (the EU's checking service did not answer). Please try again in a few minutes." });
    if (!vies.valid) return json(400, { error: 'That VAT number did not check out with the EU register. Please check it, or buy as an individual.' });
  }

  const sale = {
    product: gift ? 'voucher' : product.vatProduct,
    country,
    business,
    vatIdValid: !!vies?.valid,
  };
  let a;
  try {
    a = amounts(price, sale);
  } catch (err) {
    return json(409, { error: 'This one is not on sale yet.', detail: String(err) });
  }
  /* TaxSafe: register for OSS before the first sale taxed in another EU country. G sets
     OSS_REGISTERED=yes in Netlify once the tax office has accepted the registration. */
  if (a.treatment === 'OSS' && process.env.OSS_REGISTERED !== 'yes')
    a.blocked = 'OSS registration not yet in place';
  if (a.blocked)
    return json(409, {
      error: "Live drills aren't on sale in your country yet. Coaching is. If you'd like to hear when drills open, message me on WhatsApp, +48 792 417 093.",
      detail: a.blocked,
    });

  /* A reservation names a drill from the list; preferences are kept for G. */
  let reserve = null;
  if (b.reserve) {
    if (id !== 'drill_single') return json(400, { error: 'Only a skill drill can be reserved.' });
    const pr = cleanPrefs(b.reserve);
    if (!pr.topic) return json(400, { error: 'Please choose which drill you want.' });
    reserve = { ...pr, name: TOPICS[pr.topic].name };
  }

  /* The gift add-on: one gift drill pass, on a one-off purchase only. It is a voucher,
     so it carries no VAT now, exactly like buying it on its own. */
  const addon = b.addGift === true && !gift && !product.recurring
    ? { product: 'gift_drill', priceCents: priceOf('gift_drill'), voucherCode: newCode() } : null;

  const from = String(b.from || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 30) || null;

  const token = newToken();
  const origin = new URL(request.url).origin;
  const recurring = !gift && product.recurring === 'month';
  const itemName = gift ? gift.name : product.name;
  const meta = { token, product: id, treatment: a.treatment, ...(reserve ? { reserve: reserve.topic } : {}), ...(addon ? { addon: 'gift_drill' } : {}) };
  /* A gift's code is made now, not at payment, so the confirmation Stripe sends can name
     it beside TaxSafe's wording. It works only once the webhook says the money arrived. */
  const voucherCode = gift ? newCode() : null;
  const giftLine = gift ? `${VOUCHER_LABEL}. Code ${voucherCode}.` : null;

  const params = {
    mode: recurring ? 'subscription' : 'payment',
    client_reference_id: token,
    customer_email: email,
    success_url: `${origin}/my-pass/?t=${token}&paid=1`,
    cancel_url: `${origin}/buy/?cancelled=1`,
    metadata: meta,
    /* TaxSafe: invoices show the buyer's billing address. Stripe asks for it; the webhook
       copies it onto the pass and the Fakturownia invoice. */
    billing_address_collection: 'required',
    line_items: {
      0: {
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: a.gross,
          product_data: { name: reserve ? `${itemName}: ${reserve.name}, reserved` : itemName, ...(giftLine ? { description: giftLine } : {}) },
          ...(recurring ? { recurring: { interval: 'month' } } : {}),
        },
      },
      ...(addon ? { 1: { quantity: 1, price_data: { currency: CURRENCY, unit_amount: addon.priceCents,
        product_data: { name: GIFTS.gift_drill.name, description: `${VOUCHER_LABEL}. Code ${addon.voucherCode}.` } } } } : {}),
    },
    ...(recurring ? { subscription_data: { metadata: meta } }
      : { payment_intent_data: { metadata: meta, ...(giftLine ? { description: giftLine } : {}) } }),
  };

  let session;
  try {
    session = await stripe('checkout/sessions', params, sk.key);
  } catch (err) {
    console.error(String(err));
    return json(502, { error: 'The card page did not open. Please try again in a minute.' });
  }

  await putPass({
    token,
    kind: gift ? 'gift' : 'pass',
    status: 'pending',
    product: id,
    itemName,
    buyer: { name, email, country, business, company: company || null, vatNumber: vies?.number || null, vies },
    sale: { priceCents: price, a, live: sk.live },
    credits: { coaching: 0, drill: 0 },
    history: [],
    stripe: { session: session.id },
    invoices: [],
    ...(voucherCode ? { voucherCode } : {}),
    ...(reserve ? { reserve } : {}),
    ...(addon ? { addon } : {}),
    ...(from ? { from } : {}),
    createdAt: new Date().toISOString(),
  });
  await count('checkout_started', { product: id, from, reserve: reserve?.topic, addon: addon ? 'gift_drill' : null });
  return json(200, { url: session.url });
}

export default async (request) => {
  try {
    return await handle(request);
  } catch (err) {
    console.error('checkout-create', String(err));
    return json(500, { error: 'Something went wrong. Please try again, or message me on WhatsApp.' });
  }
};
