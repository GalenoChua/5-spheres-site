/* Buy and book, end to end, with nothing real: Stripe, Fakturownia, VIES, Cal.com and the
 * Netlify blob store are all stand-ins. Run: node scripts/test_shop.mjs
 *
 * The functions import '@netlify/blobs', so they are copied into a scratch directory next
 * to an in-memory stand-in for it. The repo itself is not touched. */
import { mkdtempSync, mkdirSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHmac } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'shop-'));
cpSync(join(here, '../netlify/functions'), join(dir, 'fn'), { recursive: true });
mkdirSync(join(dir, 'node_modules/@netlify/blobs'), { recursive: true });
writeFileSync(join(dir, 'node_modules/@netlify/blobs/package.json'), '{"name":"@netlify/blobs","type":"module","main":"index.js"}');
writeFileSync(join(dir, 'node_modules/@netlify/blobs/index.js'), `
const stores = globalThis.__stores = new Map();
export function getStore({ name }) {
  if (!stores.has(name)) stores.set(name, new Map());
  const m = stores.get(name);
  return {
    async get(k, o) { const v = m.get(k); return v == null ? null : (o && o.type === 'json' ? JSON.parse(v) : v); },
    async set(k, v) { m.set(k, String(v)); },
    async setJSON(k, v) { m.set(k, JSON.stringify(v)); },
    async delete(k) { m.delete(k); },
    async list({ prefix }) { return { blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }; },
  };
}`);
const load = async (f) => (await import(pathToFileURL(join(dir, 'fn', f)).href)).default;

/* ── stand-ins for the outside world ── */
const calls = [];
let viesAnswer = { valid: true, name: 'ACME GMBH' };
let fkOk = true;
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  const body = init.body;
  calls.push({ url, body: typeof body === 'string' ? body : String(body ?? '') });
  const res = (status, obj) => ({ ok: status < 300, status, json: async () => obj, text: async () => JSON.stringify(obj) });
  if (url.startsWith('https://api.stripe.com/v1/checkout/sessions'))
    return res(200, { id: 'cs_test_' + calls.length, url: 'https://checkout.stripe.com/c/pay/x' });
  if (url.includes('ec.europa.eu')) return viesAnswer === 'down' ? res(503, {}) : res(200, viesAnswer);
  if (url.includes('.fakturownia.pl/invoices.json'))
    return fkOk ? res(201, { id: 900 + calls.length, number: 'FV/1/12/2026' }) : res(422, { message: 'bad' });
  if (url.endsWith('/events/_events.json'))
    return res(200, { events: {
      'letting-someone-go': { name: 'Letting Someone Go', page: 'events/letting-someone-go/index.html', startsUtc: '2099-01-12T11:00:00Z', priceEur: 50 },
      'old-one': { name: 'Old', page: 'events/old/index.html', startsUtc: '2020-01-01T11:00:00Z', priceEur: 50 },
      'free-one': { name: 'Free', page: 'events/free/index.html', startsUtc: '2099-01-01T11:00:00Z', priceEur: 0 },
    } });
  if (url === 'https://site.test/') return res(200, {}); // Netlify form post to G
  throw new Error('unexpected fetch ' + url);
};
const sent = (part) => calls.filter((c) => c.url.includes(part));
const alerts = () => sent('https://site.test/').map((c) => Object.fromEntries(new URLSearchParams(c.body)));

let n = 0;
const ok = (cond, what) => { n++; if (!cond) { console.error('FAIL', what); process.exitCode = 1; } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

const checkout = await load('checkout-create.mjs');
const webhook = await load('stripe-webhook.mjs');
const myPass = await load('my-pass.mjs');
const redeem = await load('gift-redeem.mjs');
const cal = await load('cal-webhook.mjs');

const post = async (fn, path, obj, headers = {}) => {
  const r = await fn(new Request('https://site.test' + path, { method: 'POST', headers, body: typeof obj === 'string' ? obj : JSON.stringify(obj) }));
  return { status: r.status, ...(await r.json()) };
};
const get = async (fn, path) => { const r = await fn(new Request('https://site.test' + path)); return { status: r.status, ...(await r.json()) }; };
const buyer = { name: 'Ana Test', email: 'ana@example.com', country: 'PL', street: 'ul. Testowa 1', postcode: '00-001', city: 'Warszawa' };
const lastStripe = () => new URLSearchParams(sent('api.stripe.com').at(-1).body);
const passes = () => [...globalThis.__stores.get('shop-passes').entries()].filter(([k]) => k.startsWith('pass/')).map(([, v]) => JSON.parse(v));
const passBySession = (id) => passes().find((p) => p.stripe.session === id);

/* ── 1. the switches ── */
let cat = await get(checkout, '/c');
eq([cat.enabled, cat.products.map((x) => x.id), cat.gifts.map((x) => x.id)], [false, ['coaching_month', 'coaching_single', 'drill_single'], ['gift_drill', 'gift_coaching', 'gift_month', 'gift_value']], 'catalog: all priced, off by default');
eq((await post(checkout, '/c', { ...buyer, product: 'drill_single' })).status, 503, 'off until CHECKOUT_ENABLED=yes');
process.env.CHECKOUT_ENABLED = 'yes';
process.env.STRIPE_SECRET_KEY = 'sk_live_abc';
let r = await post(checkout, '/c', { ...buyer, product: 'drill_single' });
eq([r.status, r.detail], [503, 'A live Stripe key is set but STRIPE_LIVE is not "yes".'], 'live key refused without STRIPE_LIVE');
process.env.STRIPE_SECRET_KEY = 'rk_live_abc';
r = await post(checkout, '/c', { ...buyer, product: 'drill_single' });
eq([r.status, r.detail], [503, 'A live Stripe key is set but STRIPE_LIVE is not "yes".'], 'restricted live key refused without STRIPE_LIVE too');
process.env.STRIPE_SECRET_KEY = 'sk_test_abc';
eq((await get(checkout, '/c')).enabled, true, 'catalog says on once enabled with a key');

/* ── 2. prices and VAT reach Stripe ── */
r = await post(checkout, '/c', { ...buyer, product: 'drill_single' });
eq(r.status, 200, 'PL consumer drill opens checkout');
let s = lastStripe();
eq([s.get('mode'), s.get('line_items[0][price_data][unit_amount]'), s.get('metadata[treatment]')], ['payment', '5000', 'PL_VAT'], 'PL consumer pays EUR 50 incl 23%');
eq(s.get('billing_address_collection'), 'required', 'Stripe asks for the billing address');
const plSession = sent('api.stripe.com').length;

r = await post(checkout, '/c', { ...buyer, country: 'DE', business: true, company: 'Acme GmbH', vatNumber: 'DE123456789', product: 'drill_single' });
s = lastStripe();
eq([r.status, s.get('line_items[0][price_data][unit_amount]'), s.get('metadata[treatment]')], [200, '4065', 'REVERSE_CHARGE'], 'DE business: net price, reverse charge');

r = await post(checkout, '/c', { ...buyer, country: 'DE', product: 'drill_single' });
eq([r.status, r.detail], [409, 'OSS registration not yet in place'], 'DE consumer drill refused until OSS_REGISTERED=yes');
process.env.OSS_REGISTERED = 'yes';
r = await post(checkout, '/c', { ...buyer, country: 'DE', product: 'drill_single' });
eq([r.status, lastStripe().get('metadata[treatment]'), lastStripe().get('line_items[0][price_data][unit_amount]')], [200, 'OSS', '5000'], 'with OSS registered: DE consumer pays the same EUR 50, German VAT inside it');
delete process.env.OSS_REGISTERED;
r = await post(checkout, '/c', { ...buyer, country: 'DE', product: 'coaching_month' });
s = lastStripe();
eq([r.status, s.get('mode'), s.get('line_items[0][price_data][recurring][interval]'), s.get('line_items[0][price_data][unit_amount]'), s.get('subscription_data[metadata][token]') != null],
  [200, 'subscription', 'month', '60000', true], 'coaching month is a monthly subscription at EUR 600, PL VAT');
r = await post(checkout, '/c', { ...buyer, product: 'coaching_single' });
eq([r.status, lastStripe().get('mode'), lastStripe().get('line_items[0][price_data][unit_amount]')], [200, 'payment', '40000'], 'single coaching session: one payment of EUR 400');
r = await post(checkout, '/c', { ...buyer, country: 'US', product: 'drill_single' });
eq([r.status, lastStripe().get('metadata[treatment]'), lastStripe().get('line_items[0][price_data][unit_amount]')], [200, 'OUT_OF_SCOPE', '5000'], 'US consumer: same price, no PL VAT');
viesAnswer = 'down';
eq((await post(checkout, '/c', { ...buyer, country: 'FR', business: true, company: 'X', vatNumber: 'FR1', product: 'drill_single' })).status, 503, 'VIES down: told, not charged as consumer');
viesAnswer = { valid: false };
eq((await post(checkout, '/c', { ...buyer, country: 'FR', business: true, company: 'X', vatNumber: 'FR1', product: 'drill_single' })).status, 400, 'invalid VAT number refused');
viesAnswer = { valid: true };
eq((await post(checkout, '/c', { ...buyer, product: 'gift_value', giftValueCents: 1234 })).status, 400, 'gift card only in set amounts');
eq((await post(checkout, '/c', { ...buyer, email: 'nope', product: 'drill_single' })).status, 400, 'bad email refused');

/* ── 3. the Stripe webhook ── */
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
process.env.FAKTUROWNIA_DOMAIN = 'fivespheres';
process.env.FAKTUROWNIA_API_TOKEN = 'tok';
const signed = (event) => {
  const raw = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  return [raw, { 'stripe-signature': `t=${t},v1=${createHmac('sha256', 'whsec_test').update(`${t}.${raw}`).digest('hex')}` }];
};
const fire = (event) => post(webhook, '/w', ...signed({ livemode: true, ...event }));

const plPass = passBySession('cs_test_' + plSession);
eq(plPass.status, 'pending', 'pass waits for payment');
eq((await post(webhook, '/w', JSON.stringify({ id: 'evt_x' }), { 'stripe-signature': 't=1,v1=00' })).status, 400, 'unsigned webhook refused');
const done = (id, session, extra = {}) => ({ id, type: 'checkout.session.completed', data: { object: {
  id: session.stripe.session, mode: 'payment', payment_status: 'paid', client_reference_id: session.token,
  amount_total: session.sale.a.gross, payment_intent: 'pi_' + id, created: 1797000000,
  customer_details: { name: session.buyer.name, address: { line1: 'Main St 1', line2: null, postal_code: '00-001', city: 'Town', country: session.buyer.country } },
  ...extra } } });
r = await fire(done('evt_1', plPass));
let p = passBySession(plPass.stripe.session);
eq([r.result, p.status, p.credits.drill], ['ok', 'active', 1], 'paid drill: pass active with one drill');
let fk = JSON.parse(sent('fakturownia').at(-1).body).invoice;
eq([fk.positions[0].tax, fk.positions[0].total_price_gross, fk.currency, fk.status, fk.oid], [23, '50.00', 'EUR', 'paid', 'pi_evt_1'], 'invoice: 23% PL VAT, paid, EUR');
eq([fk.buyer_street, fk.buyer_post_code, fk.buyer_city, fk.buyer_country], ['Main St 1', '00-001', 'Town', 'PL'], 'invoice carries the billing address from Stripe');
ok(!calls.some((c) => c.url.includes('send_by_email')), 'invoice never emailed');
ok(alerts().at(-1).subject.startsWith('Paid: Skill drill'), 'G told');
const fkBefore = sent('fakturownia').length;
eq((await fire(done('evt_1', plPass))).duplicate, true, 'same event twice is ignored');
await fire(done('evt_1b', plPass));
eq([passBySession(plPass.stripe.session).credits.drill, sent('fakturownia').length], [1, fkBefore], 'a second event for the same payment adds nothing');

const dePass = passes().find((x) => x.buyer.country === 'DE' && x.product === 'drill_single');
await fire(done('evt_2', dePass));
fk = JSON.parse(sent('fakturownia').at(-1).body).invoice;
eq([fk.reverse_charge, fk.np_tax_kind, fk.buyer_tax_no, fk.buyer_tax_no_kind, fk.positions[0].tax, fk.positions[0].total_price_gross, fk.buyer_name],
  [true, 'export_service_eu', 'DE123456789', 'nip_ue', 'np', '40.65', 'Acme GmbH'], 'reverse charge invoice');

const usPass = passes().find((x) => x.buyer.country === 'US');
fkOk = false;
await fire(done('evt_3', usPass, { customer_details: { name: 'U', address: { line1: 'x', city: 'London', postal_code: 'N1', country: 'GB' } } }));
ok(alerts().at(-1).detail.includes('CHECK VAT: they chose US on the form but their billing address is in GB'), 'G told when billing country differs from the VAT country');
p = passBySession(usPass.stripe.session);
ok(p.status === 'active' && p.invoices[0].error, 'Fakturownia failure: sale still stands, failure recorded');
ok(alerts().at(-1).detail.includes('NO INVOICE'), 'G told to invoice by hand');
fkOk = true;

const fkTest = sent('fakturownia').length;
await post(checkout, '/c', { ...buyer, email: 'test@example.com', product: 'drill_single' });
const tp = passes().find((x) => x.buyer.email === 'test@example.com');
await fire({ ...done('evt_t', tp), livemode: false });
p = passBySession(tp.stripe.session);
eq([p.status, p.credits.drill, sent('fakturownia').length, !!p.invoices[0].skipped], ['active', 1, fkTest, true], 'Stripe test payment: pass works, no real invoice');

/* subscription */
const subPass = passes().find((x) => x.product === 'coaching_month');
await fire({ id: 'evt_4', type: 'checkout.session.completed', data: { object: { mode: 'subscription', subscription: 'sub_1', client_reference_id: subPass.token, payment_status: 'paid' } } });
eq(passBySession(subPass.stripe.session).credits.coaching, 0, 'subscription start alone adds nothing');
const month = (eid, iid) => ({ id: eid, type: 'invoice.paid', data: { object: { id: iid, amount_paid: 60000, created: 1797000000,
  parent: { subscription_details: { metadata: { token: subPass.token } } }, lines: { data: [{ period: { start: 1797000000, end: 1799600000 } }] } } } });
await fire(month('evt_5', 'in_1'));
p = passBySession(subPass.stripe.session);
eq([p.credits.coaching, p.credits.drill, p.invoices.length], [1, 1, 1], 'paid month: one coaching session + one drill, invoiced');
await fire(month('evt_5r', 'in_1'));
eq(passBySession(subPass.stripe.session).credits.coaching, 1, 'same invoice twice adds one month');
await fire(month('evt_6', 'in_2'));
eq(passBySession(subPass.stripe.session).credits.coaching, 2, 'next month adds again');
await fire({ id: 'evt_7', type: 'customer.subscription.deleted', data: { object: { metadata: { token: subPass.token } } } });
eq(passBySession(subPass.stripe.session).status, 'ended', 'subscription end recorded, sessions kept');
eq((await fire({ id: 'evt_8', type: 'invoice.paid', data: { object: { id: 'in_other', amount_paid: 100 } } })).result, 'not ours', 'other Stripe invoices ignored');

/* ── 4. gift passes ── */
await post(checkout, '/c', { ...buyer, country: 'DE', product: 'gift_drill' });
eq([lastStripe().get('metadata[treatment]'), lastStripe().get('line_items[0][price_data][unit_amount]')], ['DEFER', '5000'], 'gift: VAT deferred, even for a DE consumer');
const giftPass = passes().find((x) => x.kind === 'gift');
const gd = lastStripe().get('line_items[0][price_data][product_data][description]');
eq([gd, lastStripe().get('payment_intent_data[description]')], [`Multi-purpose gift voucher – no VAT due on issue. Code ${giftPass.voucherCode}.`, gd], 'Stripe confirmation carries TaxSafe wording and the code');
const fkGift = sent('fakturownia').length;
await fire(done('evt_9', giftPass));
p = passBySession(giftPass.stripe.session);
ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(p.voucher), 'gift code made');
eq(sent('fakturownia').length, fkGift, 'no invoice when a gift is bought');
let v = await get(myPass, `/p?t=${giftPass.token}`);
eq([v.gift.code, v.gift.balanceCents], [p.voucher, 5000], 'buyer sees the code');
eq([p.voucher, v.gift.label, v.gift.currency, typeof v.gift.issuedAt, v.gift.seller.includes('NIP')],
  [giftPass.voucherCode, 'Multi-purpose gift voucher – no VAT due on issue', 'EUR', 'string', true], 'pass page holds the payment confirmation');

r = await get(redeem, `/r?code=${p.voucher.toLowerCase().replace(/-/g, '')}`);
eq([r.balanceCents, r.suggests, r.options.map((o) => o.id)], [5000, 'drill_single', ['drill_single', 'coaching_single', 'coaching_month']], 'code is typed loosely; every priced product offered');
eq((await post(redeem, '/r', { code: p.voucher, redeemFor: 'coaching_month', ...buyer })).status, 409, 'cannot redeem for more than it holds');
eq((await post(redeem, '/r', { code: p.voucher, redeemFor: 'coaching_single', ...buyer })).status, 409, 'EUR 50 code cannot buy a EUR 400 session');
const bo = { name: 'Bo', email: 'bo@example.com', country: 'FR' };
eq((await post(redeem, '/r', { code: p.voucher, redeemFor: 'drill_single', ...bo })).status, 400, 'redemption needs an address for the invoice');
r = await post(redeem, '/r', { code: p.voucher, redeemFor: 'drill_single', ...bo, street: '1 rue X', postcode: '75001', city: 'Paris' });
eq([r.status, r.detail, (await get(redeem, `/r?code=${p.voucher}`)).balanceCents], [409, 'OSS registration not yet in place', 5000], 'France drill redemption refused until OSS_REGISTERED=yes, code untouched');
process.env.OSS_REGISTERED = 'yes';
r = await post(redeem, '/r', { code: p.voucher, redeemFor: 'drill_single', ...bo, street: '1 rue X', postcode: '75001', city: 'Paris' });
let redeemed = passes().find((x) => x.buyer.email === 'bo@example.com');
eq([r.status, redeemed.credits.drill, redeemed.sale.a.treatment, redeemed.sale.a.vatCountry, redeemed.sale.vatEvent, redeemed.buyer.address.city],
  [200, 1, 'OSS', 'FR', null, 'Paris'], 'redeemed in France: VAT worked out, not yet recorded');
eq(sent('fakturownia').length, fkGift, 'no automatic invoice at redemption');
ok(alerts().at(-1).detail.includes('Nothing to invoice yet'), 'G told VAT waits for a booking');
r = await post(myPass, '/p', { t: redeemed.token, action: 'book-drill', event: 'letting-someone-go' });
redeemed = passes().find((x) => x.buyer.email === 'bo@example.com');
eq([r.status, redeemed.sale.vatEvent?.treatment, redeemed.sale.vatEvent?.vatCountry, redeemed.sale.vatEvent?.booking],
  [200, 'OSS', 'FR', 'drill letting-someone-go 2099-01-12'], 'gift VAT recorded on the first confirmed booking');
delete process.env.OSS_REGISTERED;
const reg = (await get(redeem, `/r?code=${p.voucher}`));
eq(reg.status, 404, 'fully used code is closed');
const vrec = JSON.parse(globalThis.__stores.get('shop-passes').get(`voucher/${p.voucher}`)).redemptions[0];
eq([vrec.country, vrec.vat?.treatment, vrec.booking, vrec.cents], ['FR', 'OSS', 'drill letting-someone-go 2099-01-12', 5000], 'voucher register: code, country, booking, amount, VAT');
ok(alerts().at(-1).detail.includes('GIFT PASS') && alerts().at(-1).detail.includes('Issue the invoice by hand'), 'G told to invoice at booking');
eq((await post(redeem, '/r', { code: p.voucher, redeemFor: 'drill_single', ...buyer })).status, 404, 'used code cannot be used again');

await post(checkout, '/c', { ...buyer, product: 'gift_value', giftValueCents: 15000 });
const card = passes().find((x) => x.product === 'gift_value');
await fire(done('evt_10', card));
const code = passBySession(card.stripe.session).voucher;
await post(redeem, '/r', { code, redeemFor: 'drill_single', ...buyer, email: 'c@example.com' });
eq((await get(redeem, `/r?code=${code}`)).balanceCents, 10000, 'EUR 150 card keeps what is left');
eq((await post(checkout, '/c', { ...buyer, product: 'gift_value', giftValueCents: 10000 })).status >= 400, true, 'old placeholder amount EUR 100 refused');

/* ── 5. the pass page and drills ── */
v = await get(myPass, `/p?t=${plPass.token}`);
eq([v.credits.drill, v.drills.map((d) => d.slug)], [1, ['letting-someone-go']], 'pass shows only future paid drills');
eq(v.coachingLink, undefined, 'no coaching link without coaching sessions');
r = await post(myPass, '/p', { t: plPass.token, action: 'book-drill', event: 'letting-someone-go' });
eq([r.status, r.view.credits.drill, r.view.booked.length], [200, 0, 1], 'drill booked, session used');
ok([...globalThis.__stores.get('bookings').keys()].some((k) => k.startsWith('letting-someone-go/2099-01-12/')), 'booking written where the places cap counts');
eq((await post(myPass, '/p', { t: plPass.token, action: 'book-drill', event: 'letting-someone-go' })).again, true, 'booking twice is one booking');
eq((await post(myPass, '/p', { t: giftPass.token, action: 'book-drill', event: 'letting-someone-go' })).status, 409, 'no sessions left');
eq((await post(myPass, '/p', { t: dePass.token, action: 'book-drill', event: 'free-one' })).status, 404, 'free or past events are not booked from a pass');
eq((await get(myPass, '/p?t=nope')).status, 404, 'bad token');

process.env.CAL_COACHING_URL = 'https://cal.com/galeno/coaching';
v = await get(myPass, `/p?t=${subPass.token}`);
const link = new URL(v.coachingLink);
eq([link.searchParams.get('metadata[pass]'), link.searchParams.get('email')], [subPass.token, 'ana@example.com'], 'Cal.com link carries the pass');

/* ── 6. Cal.com ── */
process.env.CAL_WEBHOOK_SECRET = 'calsecret';
const calFire = (obj) => {
  const raw = JSON.stringify(obj);
  return post(cal, '/cal', raw, { 'x-cal-signature-256': createHmac('sha256', 'calsecret').update(raw).digest('hex') });
};
const booking = (trigger, uid, pass) => ({ triggerEvent: trigger, payload: { uid, startTime: '2027-01-20T09:00:00Z', attendees: [{ email: 'ana@example.com', name: 'Ana' }], metadata: pass ? { pass } : {} } });
eq((await post(cal, '/cal', JSON.stringify(booking('BOOKING_CREATED', 'u1', subPass.token)), { 'x-cal-signature-256': 'x' })).status, 400, 'unsigned Cal.com call refused');
await calFire(booking('BOOKING_CREATED', 'u1', subPass.token));
eq(passBySession(subPass.stripe.session).credits.coaching, 1, 'Cal.com booking uses a session');
eq((await calFire(booking('BOOKING_CREATED', 'u1', subPass.token))).duplicate, true, 'repeat delivery ignored');
await calFire(booking('BOOKING_CANCELLED', 'u1', subPass.token));
eq(passBySession(subPass.stripe.session).credits.coaching, 2, 'cancel gives it back');
eq((await calFire(booking('BOOKING_CREATED', 'u2', null))).result, 'no pass', 'booking without a pass: G told');

/* a gift month, used for coaching: VAT recorded once, on the first Cal.com booking */
await post(checkout, '/c', { ...buyer, email: 'gm@example.com', product: 'gift_month' });
const gm = passes().find((x) => x.buyer.email === 'gm@example.com');
await fire(done('evt_gm', gm));
await post(redeem, '/r', { code: passBySession(gm.stripe.session).voucher, redeemFor: 'coaching_month', ...buyer, email: 'gmr@example.com' });
const gmr = () => passes().find((x) => x.buyer.email === 'gmr@example.com');
await calFire(booking('BOOKING_CREATED', 'g1', gmr().token));
eq([gmr().sale.vatEvent?.treatment, gmr().sale.vatEvent?.gross, gmr().credits.coaching], ['PL_VAT', 60000, 0], 'gift month: PL VAT recorded at the Cal.com booking');
const firstAt = gmr().sale.vatEvent.at;
await calFire(booking('BOOKING_CANCELLED', 'g1', gmr().token));
await calFire(booking('BOOKING_CREATED', 'g2', gmr().token));
eq(gmr().sale.vatEvent.at, firstAt, 'VAT is recorded once, not on every booking');

console.log(process.exitCode ? 'shop: FAILURES above' : `shop: ${n} assertions pass`);
