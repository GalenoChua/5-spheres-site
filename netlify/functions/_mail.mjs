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
 * Voice: labels and short lines. No explaining what the email already shows.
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

/* The texts. G approves these; change wording here and nowhere else. */
export const TEMPLATES = {
  pass: ({ pass, link }) => ({
    subject: pass.kind === 'gift' ? `Your gift code: ${pass.voucher}` : 'Your 5 Spheres pass',
    text: [
      `Hi ${first(pass.buyer.name)},`,
      '',
      pass.kind === 'gift' ? `Gift code: ${pass.voucher}` : `${pass.itemName}: paid.`,
      pass.reserve ? `Reserved: ${pass.reserve.name}. I'll put the date on your pass when it's set.` : null,
      '',
      `Your pass: ${link}`,
      'Keep this email. The link is how you get back to book.',
      '',
      'Galeno',
    ].filter((x) => x !== null).join('\n'),
  }),
  booked: ({ pass, drill, link }) => ({
    subject: `Booked: ${drill.name}, ${whenText(drill.startsUtc, drill.endsUtc).split(',')[0]}`,
    text: [
      `Hi ${first(pass.buyer.name)},`,
      '',
      `${drill.name}`,
      whenText(drill.startsUtc, drill.endsUtc, drill.displayZone, drill.displayZoneLabel),
      drill.platform ? `${drill.platform}. I'll send the joining link before the day.` : "I'll send the joining link before the day.",
      '',
      'The calendar file is attached.',
      `Can't make it? Reply to this email or message me on WhatsApp, ${WA}.`,
      '',
      `Your pass: ${link}`,
      '',
      'Galeno',
    ].join('\n'),
  }),
  reminder: ({ pass, drill, link }) => ({
    subject: `Tomorrow: ${drill.name}`,
    text: [
      `Hi ${first(pass.buyer.name)},`,
      '',
      `${drill.name}, tomorrow.`,
      whenText(drill.startsUtc, drill.endsUtc, drill.displayZone, drill.displayZoneLabel),
      '',
      `Can't make it? Reply to this email.`,
      `Your pass: ${link}`,
      '',
      'Galeno',
    ].join('\n'),
  }),
  followup: ({ pass, drill, link }) => ({
    subject: `After ${drill.name}`,
    text: [
      `Hi ${first(pass.buyer.name)},`,
      '',
      `Thanks for coming to ${drill.name}.`,
      '',
      'Next drills, and what you have left:',
      link,
      '',
      'If you want to keep practising between drills, coaching is one session a month with every skill drill included:',
      'https://5spheresofempathy.com/buy/?p=coaching_month&from=followup',
      '',
      'Galeno',
    ].join('\n'),
  }),
};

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
        from: process.env.EMAIL_FROM, to: [to], subject: t.subject, text: t.text,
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
