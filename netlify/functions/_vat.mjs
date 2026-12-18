/* VAT treatment for 5 Spheres sales, as TaxSafe gave it on 16-17 December 2026.
 *
 * G is an active Polish VAT payer (registered September 2026, out of the
 * small-business exemption). Every sale is decided here and nowhere else, so
 * the checkout, the invoice and the record all agree, and a change from
 * TaxSafe is a change to this one file.
 *
 * Products:
 *   coaching         live 1:1 coaching
 *   drill_live       skill drill, live online training or workshop
 *   drill_selfpaced  skill drill, self-paced or automated (not sold at launch)
 *   voucher          gift pass; the recipient picks coaching or a drill later
 *
 * Pricing model (DECISION FOR G, see PRICING below): each product has one
 * consumer price, VAT included, the same in every country. A consumer always
 * pays that price and the VAT inside it depends on where they are. A business
 * pays the price without Polish VAT, plus VAT only where VAT is due.
 */

export const EU = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE'];
export const PL_RATE = 0.23;

/* Standard VAT rates of the other EU countries, for consumer sales that are
   taxed where the customer is (reported through OSS).
   CONFIRMED 18 Dec 2026 against the European Commission's Taxes in Europe
   Database (TEDB, ec.europa.eu/taxation_customs/tedb, VAT search, all member
   states, situation on 1 July 2026; GR and PT on 1 January 2026). All 27 match.
   TEDB lists a second Spanish "standard" rate of 7%: that is the Canary Islands,
   which are outside the EU VAT area, so ES stays 21%.
   TEDB shows rates as they were on its latest date; it does not announce future
   changes. Re-check each January and July.
   Separately, OSS registration must be in place before the first such sale
   (TaxSafe): checkout-create.mjs refuses OSS sales until OSS_REGISTERED=yes. */
export const RATES_CONFIRMED = true;
export const EU_RATES = {
  AT: 0.20, BE: 0.21, BG: 0.20, HR: 0.25, CY: 0.19, CZ: 0.21, DK: 0.25, EE: 0.24, FI: 0.255,
  FR: 0.20, DE: 0.19, GR: 0.24, HU: 0.27, IE: 0.23, IT: 0.22, LV: 0.21, LT: 0.21, LU: 0.17,
  MT: 0.18, NL: 0.21, PL: 0.23, PT: 0.23, RO: 0.21, SK: 0.23, SI: 0.22, ES: 0.21, SE: 0.25,
};

/* Settings that TaxSafe or G can change without touching the rules.
   voucherMode: 'redemption' is CONFIRMED in writing by TaxSafe (Dec 2026): gift
   passes are multi-purpose vouchers, no VAT on issue, VAT at the first confirmed
   booking. 'sale' remains only in case that advice ever changes. */
export const SETTINGS = {
  voucherMode: 'redemption',
  coachingCountsAsTraining: false, // TaxSafe: "ordinary 1:1 coaching generally 23% PL VAT"
  selfPacedThresholdPLN: 42000,
};

const zone = (c) => (c === 'PL' ? 'PL' : EU.includes(c) ? 'EU' : 'NONEU');

/**
 * @param {object} sale
 * @param {'coaching'|'drill_live'|'drill_selfpaced'|'voucher'} sale.product
 * @param {string} sale.country  ISO 3166 alpha-2, where the customer is
 * @param {boolean} sale.business  true for a company
 * @param {boolean} [sale.vatIdValid]  EU business with a VAT number that checked out in VIES
 * @param {{current:number, previous:number}} [sale.selfPacedEuSalesPLN]  cross-border EU consumer sales so far
 * @param {object} [settings]
 * @returns {{treatment:string, rate:number|null, vatCountry:string|null, report:string|null, note:string, blocked?:string}}
 */
export function treatment(sale, settings = SETTINGS) {
  const country = String(sale.country || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw new Error('country must be a two-letter code');
  const z = zone(country);
  let product = sale.product;

  if (product === 'voucher') {
    if (settings.voucherMode === 'redemption') {
      return { treatment: 'DEFER', rate: null, vatCountry: null, report: null,
        note: 'Multi-purpose voucher. VAT is set when it is redeemed, by what it is used for and where.' };
    }
    if (!sale.redeemAs) throw new Error("voucherMode 'sale' needs redeemAs, the product the voucher is for");
    product = sale.redeemAs;
  }

  const plVat = { treatment: 'PL_VAT', rate: PL_RATE, vatCountry: 'PL', report: 'JPK_V7' };

  if (sale.business) {
    if (z === 'PL') return { ...plVat, asBusiness: true, note: 'Polish business: 23% Polish VAT.' };
    if (z === 'EU') {
      if (!sale.vatIdValid) {
        // Without a valid VAT number the sale cannot be treated as B2B.
        return treatment({ ...sale, business: false }, settings);
      }
      return { treatment: 'REVERSE_CHARGE', rate: 0, vatCountry: country, report: 'VAT-UE', asBusiness: true,
        note: 'Reverse charge. The customer accounts for the VAT. Odwrotne obciążenie.' };
    }
    return { treatment: 'OUT_OF_SCOPE', rate: 0, vatCountry: null, report: null, asBusiness: true,
      note: 'Business outside the EU: no Polish VAT.' };
  }

  // Consumers.
  if (z === 'PL') return { ...plVat, note: 'Consumer in Poland: 23% Polish VAT.' };

  const isTraining = product === 'drill_live' || (product === 'coaching' && settings.coachingCountsAsTraining);

  if (product === 'coaching' && !isTraining) {
    return { ...plVat, note: 'Ordinary 1:1 coaching: 23% Polish VAT wherever the consumer is.' };
  }

  if (product === 'drill_selfpaced') {
    if (z === 'NONEU') return { treatment: 'OUT_OF_SCOPE', rate: 0, vatCountry: null, report: null,
      note: 'Self-paced, consumer outside the EU: no Polish VAT. Local rules may apply.' };
    const s = sale.selfPacedEuSalesPLN || { current: 0, previous: 0 };
    const over = s.current > settings.selfPacedThresholdPLN || s.previous > settings.selfPacedThresholdPLN;
    if (!over) return { ...plVat, note: 'Self-paced, EU consumer, under the PLN 42,000 threshold: 23% Polish VAT.' };
    // Over the threshold: fall through to the customer's country.
  }

  if (z === 'NONEU') return { treatment: 'OUT_OF_SCOPE', rate: 0, vatCountry: null, report: null,
    note: 'Virtual training for a consumer outside the EU: outside the scope of Polish VAT.' };

  const out = { treatment: 'OSS', rate: EU_RATES[country], vatCountry: country, report: 'OSS',
    note: `Virtual training for a consumer in ${country}: that country's VAT, reported through OSS.` };
  if (!RATES_CONFIRMED) out.blocked = 'EU rates not yet confirmed by TaxSafe';
  return out;
}

/**
 * What to charge, in cents, from the consumer price (VAT included).
 * Consumers pay the consumer price. Businesses pay it without Polish VAT, plus any VAT due.
 */
export function amounts(consumerGrossCents, sale, settings = SETTINGS) {
  const t = treatment(sale, settings);
  if (t.treatment === 'DEFER') return { ...t, gross: consumerGrossCents, net: null, vat: null };
  if (t.asBusiness) {
    const net = Math.round(consumerGrossCents / (1 + PL_RATE));
    const vat = Math.round(net * t.rate);
    return { ...t, gross: net + vat, net, vat };
  }
  const net = Math.round(consumerGrossCents / (1 + t.rate));
  return { ...t, asBusiness: false, gross: consumerGrossCents, net, vat: consumerGrossCents - net };
}
