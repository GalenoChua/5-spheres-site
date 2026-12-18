/* Turn a gift pass into sessions.
 *
 * GET  ?code=XXXX-XXXX-XXXX   what the code is worth and what it can buy
 * POST { code, redeemFor, name, email, country, business, company, vatNumber }
 *      redeemFor is one of REDEEMABLE in _catalog.mjs. The person who received the gift
 *      chooses, whatever the buyer picked (G, 17 Dec: both a gift card and named passes,
 *      swappable). It costs what that product costs, and whatever is left stays on the code.
 *
 * ── VAT ───────────────────────────────────────────────────────────────────────────────
 * A gift pass is a multi-purpose voucher, so the VAT is decided HERE, by what it is used
 * for and where the person using it is (TaxSafe 16-17 Dec; PROVISIONAL until their written
 * confirmation). The treatment is worked out and recorded on the redemption. No invoice is
 * created automatically: G is told, and issues it by hand until TaxSafe confirms the form.
 */
import { PRODUCTS, REDEEMABLE, priceOf } from './_catalog.mjs';
import { EU, amounts, SETTINGS } from './_vat.mjs';
import { json, getVoucher, putVoucher, putPass, newToken, addCredits, tellG, checkVat } from './_shop.mjs';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const eur = (c) => `EUR ${(c / 100).toFixed(2)}`;
const options = (balance) =>
  REDEEMABLE.filter((id) => priceOf(id) != null).map((id) => ({
    id, name: PRODUCTS[id].name, priceCents: priceOf(id), affordable: priceOf(id) <= balance,
  }));

async function handle(request) {
  const origin = new URL(request.url).origin;
  if (request.method === 'GET') {
    const v = await getVoucher(new URL(request.url).searchParams.get('code'));
    if (!v || v.status !== 'active') return json(404, { error: "That code doesn't match a gift pass. Check it, or message me." });
    return json(200, { code: v.code, balanceCents: v.balanceCents, suggests: v.suggests, options: options(v.balanceCents) });
  }
  if (request.method !== 'POST') return json(405, { error: 'GET or POST' });

  const b = await request.json().catch(() => ({}));
  const v = await getVoucher(b.code);
  if (!v || v.status !== 'active') return json(404, { error: "That code doesn't match a gift pass." });
  const id = String(b.redeemFor || '');
  if (!REDEEMABLE.includes(id)) return json(400, { error: 'Please choose what to use it for.' });
  const price = priceOf(id);
  if (price == null) return json(409, { error: 'That one is not on sale yet. Message me and I will set it up for you.' });
  if (price > v.balanceCents)
    return json(409, { error: `This gift pass has ${eur(v.balanceCents)} left, and that costs ${eur(price)}. Message me and we'll sort out the difference.` });

  const name = String(b.name || '').trim().slice(0, 120);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 200);
  let country = String(b.country || '').toUpperCase();
  if (country === 'EL') country = 'GR';
  const business = b.business === true || b.business === 'yes';
  if (!name) return json(400, { error: 'Please add your name.' });
  if (!EMAIL.test(email)) return json(400, { error: 'Please check your email address.' });
  if (!/^[A-Z]{2}$/.test(country)) return json(400, { error: 'Please choose where you are based.' });

  let vies = null;
  if (business && EU.includes(country) && b.vatNumber) vies = await checkVat(country, b.vatNumber);
  const a = SETTINGS.voucherMode === 'redemption'
    ? amounts(price, { product: PRODUCTS[id].vatProduct, country, business, vatIdValid: !!vies?.valid })
    : { treatment: 'SETTLED_AT_SALE', note: 'VAT was charged when the gift was bought.' };

  /* Take the value off the code first, then make the pass, so a failure in between loses
     nothing the person can see and G can put it back by hand. */
  const token = newToken();
  v.balanceCents -= price;
  if (v.balanceCents === 0) v.status = 'used';
  v.redemptions.push({ at: new Date().toISOString(), pass: token, product: id, cents: price, vat: a });
  await putVoucher(v);

  const pass = {
    token,
    kind: 'pass',
    status: 'active',
    product: id,
    itemName: `${PRODUCTS[id].name} (gift)`,
    buyer: { name, email, country, business, company: business ? String(b.company || '').slice(0, 200) : null,
      vatNumber: vies?.valid ? vies.number : null, vies },
    sale: { priceCents: price, a, fromVoucher: v.code },
    credits: { coaching: 0, drill: 0 },
    history: [],
    stripe: {},
    invoices: [],
    createdAt: new Date().toISOString(),
  };
  addCredits(pass, PRODUCTS[id].credits, `Gift pass ${v.code} used for: ${PRODUCTS[id].name}`);
  await putPass(pass);

  await tellG(origin, {
    subject: `Gift pass used: ${PRODUCTS[id].name}`,
    name,
    email,
    detail: [
      `Code ${v.code}: ${eur(price)} used, ${eur(v.balanceCents)} left.`,
      `${country}${business ? `, business ${pass.buyer.company || ''} ${pass.buyer.vatNumber || '(VAT number not confirmed)'}` : ''}`,
      `VAT on this redemption: ${a.treatment}${a.rate != null ? ` at ${Math.round(a.rate * 1000) / 10}%` : ''}${a.vatCountry ? ` (${a.vatCountry})` : ''}. ${a.note || ''}`,
      a.blocked ? `NOTE: ${a.blocked}.` : '',
      'No invoice was created. Issue it by hand until TaxSafe confirms how vouchers are invoiced.',
      `Pass: ${origin}/my-pass/?t=${token}`,
    ].filter(Boolean).join('\n'),
  });
  return json(200, { ok: true, url: `/my-pass/?t=${token}` });
}

export default async (request) => {
  try {
    return await handle(request);
  } catch (err) {
    console.error('gift-redeem', String(err));
    return json(500, { error: 'Something went wrong. Please try again, or message me.' });
  }
};
