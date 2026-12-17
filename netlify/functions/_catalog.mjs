/* What can be bought, and for how much. The one place a price lives.
 *
 * ── PRICES ARE G'S, NOT THE CODE'S ────────────────────────────────────────────────────
 *
 * Every price here is the consumer price in euro cents, VAT INCLUDED (G, 17 Dec 2026:
 * "VAT included"). A consumer pays exactly this wherever they are. A business pays it
 * net of 23% Polish VAT, plus whatever VAT is due on its own sale (see _vat.mjs).
 *
 * `confirmed: false` means the number was copied from a page on the site, or is missing,
 * and G has not said "sell it at this". checkout-create refuses any product whose price
 * is null, and refuses everything while CHECKOUT_ENABLED is not "yes", so a placeholder
 * can never take money on its own.
 *
 *   coaching_month   EUR 600   coaching/index.html:211 "EUR 600 a month". The page says
 *                              "billed monthly in arrears"; Stripe charges at the start of
 *                              each month. G decides which is true before go-live.
 *   coaching_single  null      no single-session price exists anywhere. Required input.
 *   drill_single     EUR 50    skilldrills/index.html "EUR 50 a session".
 *
 * `credits` is what one purchase adds to the buyer's pass.
 */

export const CURRENCY = 'eur';

export const PRODUCTS = {
  coaching_month: {
    name: 'Coaching, one month',
    vatProduct: 'coaching',
    recurring: 'month',
    priceCents: 60000,
    confirmed: false,
    // coaching/index.html: "One session a month, messages between, every drill included."
    // Drills run about once a month, so one drill a month. Messages need no counting.
    credits: { coaching: 1, drill: 1 },
  },
  coaching_single: {
    name: 'Coaching, one session',
    vatProduct: 'coaching',
    priceCents: null, // REQUIRED INPUT from G
    confirmed: false,
    credits: { coaching: 1 },
  },
  drill_single: {
    name: 'Skill drill, one session',
    vatProduct: 'drill_live',
    priceCents: 5000,
    confirmed: false,
    credits: { drill: 1 },
  },
};

/* Gift passes. All of them are vouchers: the buyer pays now, the person who receives it
   chooses later what to spend it on, so VAT is settled when it is redeemed (_vat.mjs,
   voucherMode). A named pass is a voucher worth one of the products above, so it can be
   swapped for anything of the same value or less. G, 17 Dec: "people are buying passes". */
export const GIFTS = {
  gift_drill: { name: 'Gift pass: one skill drill', suggests: 'drill_single' },
  gift_coaching: { name: 'Gift pass: one coaching session', suggests: 'coaching_single' },
  gift_month: { name: 'Gift pass: one month of coaching', suggests: 'coaching_month' },
  gift_value: { name: 'Gift card', suggests: null },
};

/* Amounts a gift card can be bought for. PLACEHOLDER, G to confirm. */
export const GIFT_VALUES_CENTS = [5000, 10000, 20000, 60000];

/* What one purchase or redemption costs. null means not on sale. */
export function priceOf(id) {
  if (PRODUCTS[id]) return PRODUCTS[id].priceCents;
  const g = GIFTS[id];
  if (g && g.suggests) return PRODUCTS[g.suggests].priceCents;
  return null;
}

/* What a voucher can be redeemed for. A month of coaching is a subscription when bought
   directly; redeemed from a voucher it is one month, not renewing. */
export const REDEEMABLE = ['drill_single', 'coaching_single', 'coaching_month'];

/* Where 1:1 coaching is booked. Cal.com (G, 17 Dec). Set CAL_COACHING_URL in Netlify. */
export const calUrl = () => process.env.CAL_COACHING_URL || null;
