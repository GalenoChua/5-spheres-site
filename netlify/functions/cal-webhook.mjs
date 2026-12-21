/* Cal.com tells us a coaching session was booked or cancelled.
 *
 * BOOKING_CREATED    takes one coaching session off the pass named in the booking's
 *                    metadata (my-pass.mjs puts it in the link as metadata[pass])
 * BOOKING_CANCELLED  gives it back
 * BOOKING_RESCHEDULED moves it. The booking is kept on the pass (booked[], kind
 *                    'coaching', exact UTC times) so the pass shows the next session in
 *                    the reader's own time. Add this trigger to the Cal.com webhook.
 *
 * Cal.com signs the raw body with the webhook's secret: header x-cal-signature-256,
 * HMAC-SHA256, hex. Set the same secret as CAL_WEBHOOK_SECRET in Netlify.
 *
 * Cal.com cannot be stopped from taking a booking with no session left, so that case is
 * let through and G is told, rather than the booking silently failing.
 */
import { json, getPass, putPass, store, tellG, hmacHex, safeEqual, recordGiftVat } from './_shop.mjs';
import { count } from './_stats.mjs';

const iso = (t) => (t ? new Date(t).toISOString() : null);
function keep(pass, payload) {
  pass.booked = (pass.booked || []).filter((b) => !(b.kind === 'coaching' && (b.uid === payload.uid || b.uid === payload.rescheduleUid || b.uid === payload.fromReschedule)));
  pass.booked.push({ kind: 'coaching', uid: payload.uid, name: payload.title || 'Coaching session', startsUtc: iso(payload.startTime),
    endsUtc: iso(payload.endTime), at: new Date().toISOString() });
}

async function handle(request) {
  if (request.method !== 'POST') return json(405, { error: 'POST only' });
  const raw = await request.text();
  const secret = process.env.CAL_WEBHOOK_SECRET;
  const sig = request.headers.get('x-cal-signature-256') || '';
  if (!secret || !safeEqual(sig, await hmacHex(secret, raw))) return json(400, { error: 'bad signature' });

  const { triggerEvent, payload = {} } = JSON.parse(raw);
  const origin = new URL(request.url).origin;
  const uid = payload.uid;
  if (!uid) return json(200, { ok: true, result: 'no uid' });
  const seenKey = `seen/cal/${triggerEvent}/${uid}`;
  const kv = store();
  if (await kv.get(seenKey)) return json(200, { ok: true, duplicate: true });

  const who = payload.attendees?.[0] || {};
  const when = String(payload.startTime || '').slice(0, 16).replace('T', ' ');
  const pass = await getPass(payload.metadata?.pass);
  let result = 'ignored';

  if (triggerEvent === 'BOOKING_CREATED') {
    if (!pass) {
      await tellG(origin, { subject: `Coaching booked without a pass, ${when} UTC`, name: who.name || '', email: who.email || '',
        detail: 'Booked on Cal.com from a link with no pass in it. Check they have paid.' });
      result = 'no pass';
    } else {
      const had = pass.credits.coaching || 0;
      pass.credits.coaching = had - 1;
      pass.history.push({ at: new Date().toISOString(), what: 'Coaching booked', startsUtc: iso(payload.startTime), credits: { coaching: -1 }, cal: uid });
      keep(pass, payload);
      const vatLines = await recordGiftVat(pass, `coaching ${when} UTC, Cal.com ${uid}`);
      await putPass(pass);
      await tellG(origin, { subject: `Coaching booked, ${when} UTC`, name: pass.buyer.name, email: pass.buyer.email,
        detail: [had > 0 ? `Coaching sessions left: ${had - 1}.` : 'WARNING: this pass had no coaching sessions left. It now shows -1.', ...vatLines].join('\n') });
      result = had > 0 ? 'used' : 'overdrawn';
      await count('booked', { product: 'coaching' });
    }
  } else if (triggerEvent === 'BOOKING_RESCHEDULED' && pass) {
    keep(pass, payload);
    pass.history.push({ at: new Date().toISOString(), what: 'Coaching moved', startsUtc: iso(payload.startTime), cal: uid });
    await putPass(pass);
    result = 'moved';
  } else if (triggerEvent === 'BOOKING_CANCELLED' && pass) {
    pass.credits.coaching = (pass.credits.coaching || 0) + 1;
    pass.booked = (pass.booked || []).filter((b) => b.uid !== uid);
    pass.history.push({ at: new Date().toISOString(), what: 'Coaching cancelled', startsUtc: iso(payload.startTime), credits: { coaching: 1 }, cal: uid });
    await putPass(pass);
    result = 'returned';
  }
  await kv.set(seenKey, new Date().toISOString());
  return json(200, { ok: true, result });
}

export default async (request) => {
  try {
    return await handle(request);
  } catch (err) {
    console.error('cal-webhook', String(err));
    return json(500, { error: 'failed' });
  }
};
