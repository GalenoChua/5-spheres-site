/* A person's pass: what they have left, and where to book it.
 *
 * GET  ?t=<token>                         the pass, as the page shows it
 * POST { t, action: 'book-drill', event } use one drill session on a dated drill
 *
 * The token in the link is the whole of the access control, the same way a drill sheet
 * link works. It is 32 hex characters and is only ever shown to the buyer.
 *
 * Coaching is booked on Cal.com. The link carries the pass token as booking metadata, and
 * cal-webhook.mjs takes one session off when the booking lands.
 */
import { PRODUCTS, GIFTS, calUrl } from './_catalog.mjs';
import { json, getPass, putPass, getVoucher, tellG, recordGiftVat, VOUCHER_LABEL } from './_shop.mjs';
import { getStore } from '@netlify/blobs';

/* Upcoming paid drills, from the same file the event pages are built from. */
async function upcomingDrills(origin) {
  try {
    const r = await fetch(`${origin}/events/_events.json`);
    const { events } = await r.json();
    const now = Date.now();
    return Object.entries(events)
      .filter(([, e]) => e.priceEur > 0 && Date.parse(e.startsUtc) > now)
      .map(([slug, e]) => ({ slug, name: e.name, page: '/' + e.page.replace(/index\.html$/, ''),
        startsUtc: e.startsUtc, displayDate: e.displayDate || null, displayTime: e.displayTime || null }))
      .sort((a, b) => a.startsUtc.localeCompare(b.startsUtc));
  } catch {
    return [];
  }
}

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

async function view(pass, origin) {
  const out = {
    kind: pass.kind,
    status: pass.status,
    item: pass.itemName,
    name: pass.buyer.name,
    credits: pass.credits,
    history: pass.history.slice(-20).reverse(),
    booked: pass.booked || [],
  };
  if (pass.kind === 'gift' && pass.voucher) {
    const v = await getVoucher(pass.voucher);
    /* The payment confirmation TaxSafe asks for: code, issue date, amount, currency and
       their wording. Shown here and printable; nothing is emailed from the site. */
    out.gift = { code: v.code, valueCents: v.valueCents, balanceCents: v.balanceCents,
      suggests: v.suggests ? PRODUCTS[v.suggests].name : null, giftName: GIFTS[pass.product].name,
      label: v.label || VOUCHER_LABEL, issuedAt: v.issuedAt || v.createdAt, currency: v.currency || 'EUR',
      buyer: pass.buyer.billingName || pass.buyer.name, seller: SELLER };
  }
  if (pass.credits.coaching > 0) out.coachingLink = coachingLink(pass);
  if (pass.credits.drill > 0) out.drills = await upcomingDrills(origin);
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
  pass.booked.push({ slug, name: drill.name, startsUtc: drill.startsUtc, at: new Date().toISOString() });
  pass.history.push({ at: new Date().toISOString(), what: `Booked: ${drill.name}, ${drill.startsUtc.slice(0, 10)}`, credits: { drill: -1 } });
  const vatLines = await recordGiftVat(pass, `drill ${slug} ${drill.startsUtc.slice(0, 10)}`);
  await putPass(pass);

  /* Also written where subscribe.mjs counts places, in its key format, so a place cap on
     this drill (subscribe.mjs PLACES) counts pass holders too. */
  const date = drill.startsUtc.slice(0, 10);
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pass.buyer.email));
  const key = [...new Uint8Array(d)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
  await getStore({ name: 'bookings', consistency: 'strong' })
    .setJSON(`${slug}/${date}/${key}`, { at: Date.now(), email: pass.buyer.email, name: pass.buyer.name, pass: true });

  await tellG(origin, {
    subject: `Drill booked from a pass: ${drill.name}, ${date}`,
    name: pass.buyer.name,
    email: pass.buyer.email,
    detail: [`Add them to the calendar invite for this drill. Drill sessions left: ${pass.credits.drill}.`, ...vatLines].join('\n'),
  });
  return json(200, { ok: true, view: await view(pass, origin) });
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
