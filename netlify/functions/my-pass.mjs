/* A person's pass: what they have, what is booked, and the next step.
 *
 * GET  ?t=<token>                         the pass, as the page shows it
 * POST { t, action: 'book-drill', event } use one drill session on a dated drill
 * POST { t, action: 'manage' }            a Stripe page to stop or change a monthly place
 *
 * The token in the link is the whole of the access control, the same way a drill sheet
 * link works. It is 32 hex characters and is only ever shown to the buyer.
 *
 * Coaching is booked on Cal.com. The link carries the pass token as booking metadata, and
 * cal-webhook.mjs takes one session off when the booking lands and keeps its time here.
 */
import { PRODUCTS, GIFTS, calUrl } from './_catalog.mjs';
import { json, getPass, putPass, getVoucher, tellG, recordGiftVat, store, stripeKey, stripe, VOUCHER_LABEL } from './_shop.mjs';
import { TOPICS, upcomingDrills } from './_topics.mjs';
import { sendMail, logMail, ics } from './_mail.mjs';
import { count } from './_stats.mjs';
import { getStore } from '@netlify/blobs';

function coachingLink(pass) {
  const base = calUrl();
  if (!base) return null;
  const u = new URL(base);
  u.searchParams.set('name', pass.buyer.name);
  u.searchParams.set('email', pass.buyer.email);
  u.searchParams.set('metadata[pass]', pass.token);
  return u.toString();
}

/* Who issued the voucher, as it appears on the confirmation. */
const SELLER = 'Optomize Galeno Chua, Warsaw, Poland. NIP 9512656725';

async function reservedCount(topic) {
  const { blobs } = await store().list({ prefix: `reserve/${topic}/` });
  return blobs.length;
}

/* Which kinds of session this pass has ever held, so a drill pass never shows
   "0 coaching sessions". */
function held(pass) {
  const h = { coaching: false, drill: false };
  for (const x of pass.history || []) for (const [k, n] of Object.entries(x.credits || {})) if (n > 0) h[k] = true;
  for (const [k, n] of Object.entries(pass.credits || {})) if (n > 0) h[k] = true;
  return h;
}

async function view(pass, origin) {
  const now = Date.now();
  const booked = (pass.booked || []).map((b) => ({
    kind: b.kind || 'drill', slug: b.slug || null, name: b.name, startsUtc: b.startsUtc,
    endsUtc: b.endsUtc || (b.startsUtc ? new Date(Date.parse(b.startsUtc) + 120 * 60000).toISOString() : null),
    page: b.slug ? `/events/${b.slug}/` : null, ics: b.ics || null, platform: b.platform || null,
    displayZone: b.displayZone || null, displayZoneLabel: b.displayZoneLabel || null,
  })).sort((a, b) => String(a.startsUtc).localeCompare(String(b.startsUtc)));
  const out = {
    kind: pass.kind,
    status: pass.status,
    item: pass.itemName,
    product: pass.product,
    name: pass.buyer.name,
    credits: pass.credits,
    held: held(pass),
    upcoming: booked.filter((b) => !b.endsUtc || Date.parse(b.endsUtc) > now),
    done: booked.filter((b) => b.endsUtc && Date.parse(b.endsUtc) <= now),
    history: (pass.history || []).slice(-20).reverse(),
    recurring: PRODUCTS[pass.product]?.recurring === 'month' && !pass.sale?.fromVoucher,
    renewsAt: pass.renewsAt || null,
    endsAt: pass.endsAt || null,
    canManage: !!pass.stripe?.customer,
  };
  if (pass.kind === 'gift' && pass.voucher) {
    const v = await getVoucher(pass.voucher);
    /* The payment confirmation TaxSafe asks for: code, issue date, amount, currency and
       their wording. Shown here and printable. */
    out.gift = { code: v.code, valueCents: v.valueCents, balanceCents: v.balanceCents,
      suggests: v.suggests ? PRODUCTS[v.suggests].name : null, giftName: GIFTS[pass.product].name,
      label: v.label || VOUCHER_LABEL, issuedAt: v.issuedAt || v.createdAt, currency: v.currency || 'EUR',
      buyer: pass.buyer.billingName || pass.buyer.name, seller: SELLER };
  }
  /* The gift drill bought alongside something else. */
  if (pass.addonVoucher) {
    const v = await getVoucher(pass.addonVoucher);
    if (v) out.addonGift = { code: v.code, valueCents: v.valueCents, balanceCents: v.balanceCents, label: v.label || VOUCHER_LABEL };
  }
  /* A pass made from a gift code: what is still on the card. */
  if (pass.sale?.fromVoucher) {
    const v = await getVoucher(pass.sale.fromVoucher);
    if (v) out.giftCard = { code: v.code, balanceCents: v.balanceCents };
  }
  if (pass.reserve) {
    const t = TOPICS[pass.reserve.topic] || {};
    out.reserve = { topic: pass.reserve.topic, name: pass.reserve.name, days: pass.reserve.days, times: pass.reserve.times,
      count: await reservedCount(pass.reserve.topic), minPlaces: t.minPlaces ?? null };
  }
  if (pass.credits.coaching > 0) out.coachingLink = coachingLink(pass);
  const drills = await upcomingDrills(origin);
  /* A reserved drill's date comes first. */
  if (pass.reserve) drills.sort((a, b) => (b.slug === pass.reserve.topic) - (a.slug === pass.reserve.topic));
  out.drills = drills.filter((d) => !booked.some((b) => b.slug === d.slug && b.startsUtc === d.startsUtc));
  return out;
}

async function bookDrill(pass, slug, origin) {
  if (pass.status !== 'active') return json(409, { error: 'This pass is not active yet.' });
  const drill = (await upcomingDrills(origin)).find((d) => d.slug === slug);
  if (!drill) return json(404, { error: 'That drill is not open for booking.' });
  pass.booked = pass.booked || [];
  if (pass.booked.some((b) => b.slug === slug && b.startsUtc === drill.startsUtc))
    return json(200, { ok: true, again: true, view: await view(pass, origin) });
  if (!(pass.credits.drill > 0)) return json(409, { error: 'There are no drill sessions left on this pass.' });

  pass.credits.drill -= 1;
  pass.booked.push({ kind: 'drill', slug, name: drill.name, startsUtc: drill.startsUtc, endsUtc: drill.endsUtc,
    ics: drill.ics, platform: drill.platform, displayZone: drill.displayZone, displayZoneLabel: drill.displayZoneLabel,
    at: new Date().toISOString() });
  pass.history.push({ at: new Date().toISOString(), what: `Booked: ${drill.name}`, startsUtc: drill.startsUtc, credits: { drill: -1 } });
  const vatLines = await recordGiftVat(pass, `drill ${slug} ${drill.startsUtc.slice(0, 10)}`);

  /* The confirmation, with the calendar file, and the reminder and follow-up queued
     for shop-reminders.mjs. All of it obeys CUSTOMER_EMAILS. */
  const link = `${origin}/my-pass/?t=${pass.token}`;
  const res = await sendMail('booked', pass.buyer.email, { pass, drill, link },
    [{ filename: `${slug}.ics`, content: Buffer.from(ics(drill, origin)).toString('base64') }]);
  logMail(pass, res);
  const due = store();
  /* shop-reminders runs once a day at 07:00 UTC, so queue each send for that run:
     the reminder on the day before, the follow-up on the day after. */
  const runOn = (iso, days) => { const d = new Date(iso); d.setUTCHours(7, 0, 0, 0); d.setUTCDate(d.getUTCDate() + days); return d.toISOString(); };
  const remindAt = runOn(drill.startsUtc, -1);
  const followAt = runOn(drill.endsUtc, 1);
  await due.set(`due/${remindAt}/reminder/${pass.token}/${slug}`, drill.startsUtc);
  await due.set(`due/${followAt}/followup/${pass.token}/${slug}`, drill.startsUtc);
  await putPass(pass);

  /* Also written where subscribe.mjs counts places, in its key format, so a place cap on
     this drill (subscribe.mjs PLACES) counts pass holders too. */
  const date = drill.startsUtc.slice(0, 10);
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass.buyer.email));
  const key = [...new Uint8Array(d)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  await getStore({ name: 'bookings', consistency: 'strong' })
    .setJSON(`${slug}/${date}/${key}`, { at: Date.now(), email: pass.buyer.email, name: pass.buyer.name, pass: true });
  await count('booked', { product: 'drill', topic: slug });

  await tellG(origin, {
    subject: `Drill booked from a pass: ${drill.name}, ${date}`,
    name: pass.buyer.name,
    email: pass.buyer.email,
    detail: [`Add them to the calendar invite for this drill. Drill sessions left: ${pass.credits.drill}.`,
      res.sent ? 'Booking confirmation emailed to them, with the calendar file.' : `Booking confirmation NOT emailed: ${res.skipped || res.error}.`,
      ...vatLines].join('\n'),
  });
  return json(200, { ok: true, view: await view(pass, origin) });
}

/* Stripe's own page for stopping or changing a monthly place. G turns the customer
   portal on in Stripe (Settings, Billing, Customer portal); until then this says so. */
async function manage(pass, origin) {
  const sk = stripeKey();
  if (sk.error || !pass.stripe?.customer) return json(409, { error: 'Message me on WhatsApp, +48 792 417 093, and I will change it for you.' });
  try {
    const s = await stripe('billing_portal/sessions', { customer: pass.stripe.customer, return_url: `${origin}/my-pass/?t=${pass.token}` }, sk.key);
    return json(200, { url: s.url });
  } catch (err) {
    console.error('portal', String(err));
    return json(502, { error: 'That page did not open. Message me on WhatsApp, +48 792 417 093, and I will change it for you.' });
  }
}

async function handle(request) {
  const origin = new URL(request.url).origin;
  if (request.method === 'GET') {
    const pass = await getPass(new URL(request.url).searchParams.get('t'));
    if (!pass) return json(404, { error: "We couldn't find that pass. Check the link, or message me." });
    return json(200, await view(pass, origin));
  }
  if (request.method !== 'POST') return json(405, { error: 'GET or POST' });
  const b = await request.json().catch(() => ({}));
  const pass = await getPass(b.t);
  if (!pass) return json(404, { error: "We couldn't find that pass." });
  if (b.action === 'book-drill') return bookDrill(pass, String(b.event || ''), origin);
  if (b.action === 'manage') return manage(pass, origin);
  return json(400, { error: 'Unknown action' });
}

export default async (request) => {
  try {
    return await handle(request);
  } catch (err) {
    console.error('my-pass', String(err));
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
};
