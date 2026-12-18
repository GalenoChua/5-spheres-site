/* The invoice for a paid sale, in Fakturownia.
 *
 * Field names and the VAT markers come from Fakturownia's own API documentation
 * (github.com/fakturownia/api, README, read 17 Dec 2026):
 *
 *   ordinary Polish VAT   positions[].tax = 23
 *   OSS                   use_oss = 1, positions[].tax = the customer country's rate
 *   reverse charge (EU)   reverse_charge = true, np_tax_kind = "export_service_eu";
 *                         Fakturownia then forces the positions to "np" for a non-PL buyer
 *   outside PL VAT        positions[].tax = "np", np_tax_kind = "export_service"
 *
 * ── IT IS CREATED, NEVER SENT ─────────────────────────────────────────────────────────
 * This file never calls send_by_email. Whether Fakturownia submits invoices to KSeF on
 * its own is an account setting G controls in Fakturownia, not something decided here.
 *
 * ── GIFT PASSES GET NO INVOICE HERE ───────────────────────────────────────────────────
 * VAT on a voucher is settled when it is redeemed, and how that redemption is invoiced
 * waits on TaxSafe's written confirmation. Until then G is told and issues it by hand.
 */

const money = (cents) => (cents / 100).toFixed(2);

/* sale = { oid, paidDate, buyer: {name, email, country, company, vatNumber},
 *          item: {name}, a: <result of _vat.amounts()> } */
export function invoicePayload({ oid, paidDate, buyer, item, a }) {
  if (a.treatment === 'DEFER') throw new Error('a voucher is not invoiced at sale');
  const business = !!a.asBusiness;
  const inv = {
    kind: 'vat',
    issue_date: paidDate,
    sell_date: paidDate,
    paid_date: paidDate,
    payment_type: 'card',
    status: 'paid',
    paid: money(a.gross),
    currency: 'EUR',
    // A Polish invoice in a foreign currency states its VAT in PLN at the NBP rate.
    // Fakturownia does the conversion. TaxSafe to confirm this is how G wants it shown.
    exchange_currency: 'PLN',
    exchange_kind: 'nbp',
    lang: buyer.country === 'PL' ? 'pl' : 'pl/en',
    oid,
    oid_unique: 'yes',
    buyer_email: buyer.email,
    buyer_country: buyer.country,
    ...(buyer.address ? {
      buyer_street: [buyer.address.line1, buyer.address.line2].filter(Boolean).join(', '),
      buyer_post_code: buyer.address.postcode,
      buyer_city: buyer.address.city,
    } : {}),
    buyer_company: business ? '1' : '0',
    buyer_name: business ? buyer.company || buyer.name : buyer.name,
    internal_note: `Stripe ${oid}. VAT: ${a.treatment}. ${a.note || ''}`.trim(),
  };
  if (business && buyer.vatNumber) {
    if (buyer.country === 'PL') inv.buyer_tax_no = buyer.vatNumber.replace(/^PL/i, '');
    else {
      inv.buyer_tax_no = buyer.vatNumber;
      inv.buyer_tax_no_kind = 'nip_ue';
    }
  }

  const pos = { name: item.name, quantity: 1, quantity_unit: 'usł.' };
  switch (a.treatment) {
    case 'PL_VAT':
      Object.assign(pos, { tax: 23, total_price_gross: money(a.gross) });
      break;
    case 'OSS':
      inv.use_oss = '1';
      Object.assign(pos, { tax: Math.round(a.rate * 1000) / 10, total_price_gross: money(a.gross) });
      break;
    case 'REVERSE_CHARGE':
      inv.reverse_charge = true;
      inv.np_tax_kind = 'export_service_eu';
      inv.description = 'Odwrotne obciążenie / Reverse charge (art. 196 Directive 2006/112/EC)';
      Object.assign(pos, { tax: 'np', total_price_gross: money(a.gross) });
      break;
    case 'OUT_OF_SCOPE':
      inv.np_tax_kind = 'export_service';
      Object.assign(pos, { tax: 'np', total_price_gross: money(a.gross) });
      break;
    default:
      throw new Error(`no invoice mapping for ${a.treatment}`);
  }
  inv.positions = [pos];
  return inv;
}

export async function createInvoice(invoice) {
  const domain = process.env.FAKTUROWNIA_DOMAIN;
  const token = process.env.FAKTUROWNIA_API_TOKEN;
  if (!domain || !token) return { skipped: 'Fakturownia is not connected (FAKTUROWNIA_DOMAIN / FAKTUROWNIA_API_TOKEN).' };
  const r = await fetch(`https://${domain}.fakturownia.pl/invoices.json`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ invoice }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) return { error: `fakturownia ${r.status}: ${JSON.stringify(body).slice(0, 300)}` };
  return { id: body.id, number: body.number, url: body.view_url || null };
}
