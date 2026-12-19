/* The four emails a customer gets, and the one way they are sent.
 *
 * ── OFF UNTIL G SWITCHES IT ON ────────────────────────────────────────────────────────
 * G's rule was "nothing auto-sends". On 18 Dec 2026 he agreed four SERVICE emails, each a
 * fixed text he approves here, and nothing else:
 *
 *   pass       at payment: the pass link, the only way back to the pass
 *   booked     a drill booked from a pass, with the calendar file attached
 *   reminder   the day before a drill
 *   followup   the day after a drill: the next step
 *
 * Nothing is sent unless CUSTOMER_EMAILS=yes AND RESEND_API_KEY is set in Netlify, and
 * EMAIL_FROM is an address on a domain verified in Resend. Until then every send is
 * recorded on the pass as "not sent: emails off", so a test shows what WOULD have gone.
 * No marketing, no newsletter, no list: these go only to the person who paid.
 *
 * Voice: see TEMPLATES below.
 */

const WA = '+48 792 417 093';

export function mailOn() {
  if (process.env.CUSTOMER_EMAILS !== 'yes') return 'emails off (CUSTOMER_EMAILS is not "yes")';
  if (!process.env.RESEND_API_KEY) return 'emails off (no RESEND_API_KEY)';
  if (!process.env.EMAIL_FROM) return 'emails off (no EMAIL_FROM)';
  return null;
}

/* When, in Warsaw time and in the drill's published zone. The calendar file carries
   the exact time, and a calendar shows it in the reader's own zone. */
export function whenText(startsUtc, endsUtc, zone, zoneLabel) {
  const f = (tz, opts) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...opts });
  const s = new Date(startsUtc), e = new Date(endsUtc);
  const date = f('Europe/Warsaw', { weekday: 'short', day: 'numeric', month: 'short' }).format(s);
  const t = (tz) => `${f(tz, { hour: '2-digit', minute: '2-digit' }).format(s)} to ${f(tz, { hour: '2-digit', minute: '2-digit' }).format(e)}`;
  const other = zone && zone !== 'Europe/Warsaw' ? `, ${t(zone)} ${zoneLabel || zone}` : '';
  return `${date}, ${t('Europe/Warsaw')} Warsaw time${other}`;
}

const first = (name) => String(name || '').trim().split(/\s+/)[0] || 'there';

/* The texts. G approves these; change wording here and nowhere else.
   Voice (G, 19 Dec): the book reservation email's, "Good on you", warm and a bit playful,
   signed G. Short. No em dashes, no emojis. */
const euro = (c) => `€${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
const ASK = `Questions? Message me on WhatsApp, ${WA}, or write to hello@5spheresofempathy.com.`;
const BYE = ['', 'Have a great day ahead,', 'G'];

export const TEMPLATES = {
  pass: ({ pass, link }) => {
    const gift = pass.kind === 'gift';
    return {
      subject: gift ? `Your gift code: ${pass.voucher}` : `You're in: ${pass.itemName}`,
      text: [
        gift ? `Good on you ${first(pass.buyer.name)}, someone is in for a treat.` : `Good on you ${first(pass.buyer.name)},`,
        '',
        gift ? `Gift code: ${pass.voucher}, worth ${euro(pass.sale?.priceCents || 0)}.` : `${pass.itemName}: paid${pass.reserve ? '.' : ', and ready for you.'}`,
        gift ? 'They use it at 5spheresofempathy.com/redeem, for a skill drill or coaching.' : null,
        pass.reserve ? `Your place on ${pass.reserve.name} is saved. The date lands on your pass as soon as it's set.` : null,
        pass.addonVoucher ? `Your gift drill to pass on: ${pass.addonVoucher}. It works at 5spheresofempathy.com/redeem.` : null,
        '',
        `Here's your pass: ${link}`,
        "It's your way back in, so keep this email somewhere handy.",
        '',
        ASK,
        ...BYE,
      ].filter((x) => x !== null).join('\n'),
    };
  },
  booked: ({ pass, drill, link }) => ({
    subject: `Booked: ${drill.name}, ${whenText(drill.startsUtc, drill.endsUtc).split(',')[0]}`,
    text: [
      `Good on you ${first(pass.buyer.name)}, you're booked.`,
      '',
      drill.name,
      whenText(drill.startsUtc, drill.endsUtc, drill.displayZone, drill.displayZoneLabel),
      `Two hours${drill.platform ? ` on ${drill.platform}` : ', online'}. The calendar file is attached, and I'll send the joining link a couple of days before.`,
      '',
      "Something come up? Tell me up to 48 hours before and we'll move you. Just reply here.",
      '',
      `Your pass: ${link}`,
      '',
      ASK,
      '',
      `See you on the ${ordinal(drill.startsUtc)}!`,
      'G',
    ].join('\n'),
  }),
  reminder: ({ pass, drill, link }) => ({
    subject: `Tomorrow: ${drill.name}`,
    text: [
      `Hi ${first(pass.buyer.name)},`,
      '',
      `Tomorrow's the day. ${drill.name}:`,
      whenText(drill.startsUtc, drill.endsUtc, drill.displayZone, drill.displayZoneLabel),
      '',
      "If anything has come up, reply here and we'll sort it.",
      `Your pass: ${link}`,
      '',
      'See you tomorrow,',
      'G',
    ].join('\n'),
  }),
  followup: ({ pass, drill, link }) => ({
    subject: `Thanks for coming to ${drill.name}`,
    text: [
      `Hi ${first(pass.buyer.name)},`,
      '',
      `Thanks for coming to ${drill.name}. I hope you left with one thing to work on.`,
      '',
      `Your pass shows the next drills and anything you have left: ${link}`,
      '',
      'Want someone in your corner between drills? Coaching is one hour a month, with every skill drill included:',
      'https://5spheresofempathy.com/buy/?p=coaching_month&from=followup',
      ...BYE,
    ].join('\n'),
  }),
};

/* "12th", in Warsaw's calendar. */
function ordinal(iso) {
  const d = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', day: 'numeric' }).format(new Date(iso)));
  const sfx = d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th';
  return d + sfx;
}

/* The same text as a simple HTML email, like the book reservation email: links tap, the
   WhatsApp number opens WhatsApp, the address opens mail. */
export function toHtml(text) {
  const e = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const a = 'style="color:#1d2a4d;text-decoration:underline"';
  const line = (l) => e(l)
    .replace(/https:\/\/[^\s]+/g, (u) => `<a href="${u}" ${a}>${u.replace(/^https:\/\//, '')}</a>`)
    .replace(/(^|\s)(5spheresofempathy\.com\/redeem)/g, `$1<a href="https://$2" ${a}>$2</a>`)
    .replace(/hello@5spheresofempathy\.com/g, `<a href="mailto:hello@5spheresofempathy.com" ${a}>hello@5spheresofempathy.com</a>`)
    .replace(e(WA), `<a href="https://wa.me/${WA.replace(/\D/g, '')}" ${a}>${e(WA)}</a>`);
  const paras = text.split('\n\n').map((p) => `<p style="margin:0 0 16px">${p.split('\n').map(line).join('<br>')}</p>`).join('');
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#faf6ef"><div style="max-width:560px;margin:0 auto;padding:32px 24px;font-family:Georgia,serif;font-size:17px;line-height:1.55;color:#1d2a4d">${paras}</div></body></html>`;
}

/* A calendar file for one drill, built from the events file so the time is exact. */
export function ics(drill, origin) {
  const z = (iso) => iso.replace(/[-:]/g, '').replace(/\.\d+/, '').replace(/Z?$/, 'Z');
  const esc = (s) => String(s).replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//5 Spheres of Empathy//Buy and book//EN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${drill.slug}-${z(drill.startsUtc)}@5spheresofempathy.com`,
    `DTSTAMP:${z(new Date().toISOString())}`,
    `DTSTART:${z(drill.startsUtc)}`, `DTEND:${z(drill.endsUtc)}`,
    `SUMMARY:${esc(drill.name)}, 5 Spheres skill drill`,
    `DESCRIPTION:${esc(`Joining link from Galeno before the day.\n${origin}${drill.page}`)}`,
    `LOCATION:${esc(drill.platform || 'Online')}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

/* Send one email, or record why not. Returns { sent } or { skipped } or { error }. */
export async function sendMail(kind, to, data, attachments = []) {
  const t = TEMPLATES[kind](data);
  const off = mailOn();
  if (off) return { kind, skipped: off, subject: t.subject };
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM, to: [to], subject: t.subject, text: t.text, html: toHtml(t.text),
        ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
        ...(attachments.length ? { attachments } : {}),
      }),
    });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) return { kind, error: `resend ${r.status}: ${b.message || ''}`, subject: t.subject };
    return { kind, sent: b.id || true, subject: t.subject };
  } catch (err) {
    return { kind, error: String(err), subject: t.subject };
  }
}

/* Record a send on the pass, so G and the tests can see what went. */
export function logMail(pass, res) {
  pass.emails = pass.emails || [];
  pass.emails.push({ at: new Date().toISOString(), ...res });
}
