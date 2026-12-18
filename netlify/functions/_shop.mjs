/* Shared pieces of the buy-and-book flow (FS-1217-09): the pass store, the Stripe calls,
 * the VAT-number check and the note to G.
 *
 * ── THE GUARDRAILS, IN CODE RATHER THAN IN A README ───────────────────────────────────
 *
 *   1. Nothing takes money until G sets CHECKOUT_ENABLED=yes in Netlify.
 *   2. A live Stripe key (sk_live_) is refused unless STRIPE_LIVE=yes is ALSO set. G
 *      connects the live account and flips it himself; nothing here can do it for him.
 *   3. Nothing emails a customer. Stripe sends its own receipt if G turns that on in
 *      Stripe; Fakturownia invoices are created and never sent from here.
 */
import { getStore } from '@netlify/blobs';

export const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

/* ── THE STORE ─────────────────────────────────────────────────────────────────────── */

const PASSES = 'shop-passes'; //   pass/<token>      one person's sessions and history
//                                 voucher/<CODE>    one gift pass and what is left on it
//                                 seen/<id>         Stripe and Cal.com events already handled,
//                                                   marked after the work so a retry can finish it
export const store = () => getStore({ name: PASSES, consistency: 'strong' });

const rand = (n) => {
  const b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
};
/* The pass link is the only key to a pass, so it is long and unguessable. */
export const newToken = () => rand(16);
/* A gift code is read aloud and typed, so: no 0/O, 1/I/L, grouped in fours. */
export function newCode() {
  const A = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  const b = crypto.getRandomValues(new Uint8Array(12));
  const s = [...b].map((x) => A[x % A.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}
export const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1-');

/* TaxSafe, written, Dec 2026: a gift pass is a multi-purpose voucher. Its payment
   confirmation carries exactly this line, and the voucher sale gets no VAT invoice. */
export const VOUCHER_LABEL = 'Multi-purpose gift voucher – no VAT due on issue';

/* TaxSafe: account for a gift pass's VAT "when the voucher is applied to a confirmed
   booking". A pass made from a gift records it once, on its first confirmed booking,
   for the whole value used, by the service chosen and the redeemer's country. Returns
   the lines for G's email, or [] if there is nothing to record. */
export async function recordGiftVat(pass, booking) {
  const s = pass.sale || {};
  if (!s.fromVoucher || s.vatEvent) return [];
  const at = new Date().toISOString();
  s.vatEvent = { at, booking, ...s.a };
  const v = await getVoucher(s.fromVoucher);
  if (v) {
    const r = v.redemptions.find((x) => x.pass === pass.token);
    if (r) { r.vat = s.a; r.vatAt = at; r.booking = booking; }
    await putVoucher(v);
  }
  const a = s.a;
  const pct = a.rate != null ? ` at ${Math.round(a.rate * 1000) / 10}%` : '';
  const money = (c) => (c == null ? '' : `EUR ${(c / 100).toFixed(2)}`);
  return [
    `GIFT PASS ${s.fromVoucher}: VAT is due now, on this first confirmed booking.`,
    `${a.treatment}${pct}${a.vatCountry ? ` (${a.vatCountry})` : ''}: gross ${money(a.gross)}, net ${money(a.net)}, VAT ${money(a.vat)}. ${a.note || ''}`,
    a.blocked ? `NOTE: ${a.blocked}.` : '',
    'Issue the invoice by hand in Fakturownia.',
  ].filter(Boolean);
}

export async function getPass(token) {
  if (!/^[0-9a-f]{32}$/.test(String(token || ''))) return null;
  return store().get(`pass/${token}`, { type: 'json' });
}
export const putPass = (p) => store().setJSON(`pass/${p.token}`, p);
export const getVoucher = (code) => store().get(`voucher/${normCode(code)}`, { type: 'json' });
export const putVoucher = (v) => store().setJSON(`voucher/${v.code}`, v);

export function addCredits(pass, credits, why) {
  pass.credits = pass.credits || { coaching: 0, drill: 0 };
  for (const [k, n] of Object.entries(credits || {})) pass.credits[k] = (pass.credits[k] || 0) + n;
  pass.history = pass.history || [];
  pass.history.push({ at: new Date().toISOString(), what: why, credits });
}

/* ── TELLING G ───────────────────────────────────────────────────────────────────────
 * The same route subscribe.mjs uses: a hidden Netlify Form that Netlify emails to G. The
 * form is declared in buy/index.html so Netlify detects it at deploy. A failure here
 * never fails the sale. */
export async function tellG(origin, fields, formName = 'purchase-alert') {
  try {
    const body = new URLSearchParams({ 'form-name': formName, ...fields });
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(`${origin}/`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!r.ok) console.error('purchase alert not accepted', r.status);
  } catch (err) {
    console.error('purchase alert failed', String(err));
  }
}

/* ── STRIPE ──────────────────────────────────────────────────────────────────────────
 * Plain REST, no SDK, so the site keeps its single dependency. */

export function stripeKey() {
  const k = process.env.STRIPE_SECRET_KEY || '';
  if (!k) return { error: 'Stripe is not connected yet.' };
  /* Restricted keys (rk_) are live or test the same way secret keys are. */
  const live = /^(sk|rk)_live_/.test(k);
  if (live && process.env.STRIPE_LIVE !== 'yes')
    return { error: 'A live Stripe key is set but STRIPE_LIVE is not "yes".' };
  return { key: k, live };
}

/* Stripe wants nested form fields: a[b][0][c]=x */
export function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

export async function stripe(path, params, key) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: form(params).toString(),
  });
  const body = await r.json();
  if (!r.ok) throw new Error(`stripe ${path} ${r.status}: ${body?.error?.message || ''}`);
  return body;
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function hmacHex(secret, text) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(text)));
}
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/* Stripe-Signature: t=<unix>,v1=<hex>[,v1=...]. Signed text is "<t>.<raw body>". */
export async function stripeSignatureOk(header, raw, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (!header || !secret) return false;
  let t = null;
  const sigs = [];
  for (const p of header.split(',')) {
    const [k, v] = p.split('=');
    if (k === 't') t = Number(v);
    if (k === 'v1') sigs.push(v);
  }
  if (!t || Math.abs(nowSec - t) > 300) return false;
  const want = await hmacHex(secret, `${t}.${raw}`);
  return sigs.some((s) => safeEqual(s, want));
}

/* ── VAT NUMBERS ─────────────────────────────────────────────────────────────────────
 * The business price and reverse charge both rest on the buyer's EU VAT number being
 * real. The European Commission's VIES service answers that. If VIES cannot be reached
 * the answer is "unknown", and the buyer is told so rather than quietly charged as a
 * consumer. Polish numbers are checked the same way; VIES covers PL. */
export async function checkVat(country, number) {
  const cc = country === 'GR' ? 'EL' : country;
  const vatNumber = String(number || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(new RegExp(`^${cc}`), '');
  if (!vatNumber) return { valid: false, reason: 'empty' };
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch('https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ countryCode: cc, vatNumber }),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!r.ok) return { valid: null, reason: `vies ${r.status}` };
    const b = await r.json();
    if (typeof b.valid !== 'boolean') return { valid: null, reason: b.userError || 'no answer' };
    return { valid: b.valid, number: `${cc}${vatNumber}`, name: b.name || null, checkedAt: new Date().toISOString() };
  } catch (err) {
    return { valid: null, reason: String(err) };
  }
}
