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
   Voice (G, 19 Dec): the book reservation email's. Full, warm sentences, never labels.
   "Good on you" always says what for. Signed G. No em dashes, no emojis. */
const euro = (c) => `€${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
const ASK = `And if anything comes up, I'm only a message away on WhatsApp at ${WA}, or at hello@5spheresofempathy.com, whichever is easier for you.`;
const BYE = ['', 'Have a great day ahead,', 'G'];

/* "Tue 12 Jan, from 12:00 to 14:00 Warsaw time (18:00 to 20:00 ICT)" */
function whenSentence(d) {
  const f = (tz, o) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...o });
  const s = new Date(d.startsUtc), e = new Date(d.endsUtc);
  const t = (tz) => `${f(tz, { hour: '2-digit', minute: '2-digit' }).format(s)} to ${f(tz, { hour: '2-digit', minute: '2-digit' }).format(e)}`;
  const other = d.displayZone && d.displayZone !== 'Europe/Warsaw' ? ` (${t(d.displayZone)} ${d.displayZoneLabel || d.displayZone})` : '';
  return `${f('Europe/Warsaw', { weekday: 'short', day: 'numeric', month: 'short' }).format(s)}, from ${t('Europe/Warsaw')} Warsaw time${other}`;
}

/* What "Good on you" is for, by what they bought. */
function forWhat(pass) {
  if (pass.reserve) return `for saving your place on ${pass.reserve.name}. There's now a seat with your name on it`;
  const id = String(pass.product || '');
  if (id.startsWith('coaching_month')) return 'for giving yourself a month of coaching. Future you says thank you';
  if (id.startsWith('coaching')) return 'for making time to work through a real decision. Bring the messy version, that\'s where the good stuff is';
  return 'for signing up to practise a skill rather than just read about it. You\'re already ahead of most people';
}

export const TEMPLATES = {
  pass: ({ pass, link }) => {
    const name = first(pass.buyer.name);
    if (pass.kind === 'gift') return {
      subject: `Your gift code: ${pass.voucher}`,
      text: [
        `Good on you ${name}, someone is in for a treat.`,
        '',
        `Your gift code is ${pass.voucher}, worth ${euro(pass.sale?.priceCents || 0)}, all wrapped up and ready to hand over. Whoever receives it can use it at 5spheresofempathy.com/redeem for a skill drill or for coaching, whichever suits them.`,
        '',
        `Your pass keeps the code and your receipt safe together, in case this email gets buried: ${link}`,
        '',
        ASK,
        ...BYE,
      ].join('\n'),
    };
    const coaching = String(pass.product || '').startsWith('coaching');
    return {
      subject: pass.reserve ? `Your place on ${pass.reserve.name} is saved` : 'Your 5 Spheres pass is ready',
      text: [
        `Good on you ${name}, ${forWhat(pass)}.`,
        '',
        pass.reserve
          ? `Your payment has come through, and the date will pop up on your pass the moment I set it. Peek in whenever you like: ${link}`
          : `Your payment has come through, and your pass is all set up and waiting for you here: ${link}`,
        pass.reserve ? null : `Think of it as your backstage pass. It's where you'll ${coaching ? 'choose your time' : 'pick your date'}, so keep this email somewhere you'll find it again.`,
        pass.addonVoucher ? `\nThe gift drill you added is all wrapped up too. The code is ${pass.addonVoucher}, and whoever you give it to can use it at 5spheresofempathy.com/redeem. Lucky them :)` : null,
        '',
        ASK,
        ...BYE,
      ].filter((x) => x !== null).join('\n'),
    };
  },
  booked: ({ pass, drill, link }) => ({
    subject: `Booked: ${drill.name}, ${whenText(drill.startsUtc, drill.endsUtc).split(',')[0]}`,
    text: [
      `Good on you ${first(pass.buyer.name)}, you're booked in for ${drill.name}, and I can't wait to see you there.`,
      '',
      `We'll meet on ${whenSentence(drill)}, for two hours ${drill.platform ? `on ${drill.platform}` : 'online'}. The calendar file is attached so it can settle into your diary, and I'll send the joining link a couple of days before.`,
      '',
      `If life gets in the way, tell me at least 48 hours before and we'll happily move you to another date. Reply to this email or message me on WhatsApp at ${WA}.`,
      '',
      `Your pass is here whenever you need it: ${link}`,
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
      `A friendly nudge from me: ${drill.name} is tomorrow, ${whenSentence(drill)}. Grab a coffee (or a tea, no judgement), find a quiet corner, and come as you are.`,
      '',
      "If the joining link hasn't found its way to you yet, reply here and I'll send it straight over. And if something has come up, let me know and we'll find you another date.",
      '',
      `Your pass is here if you need it: ${link}`,
      '',
      'See you tomorrow :)',
      'G',
    ].join('\n'),
  }),
  followup: ({ pass, drill, link }) => ({
    subject: `Thank you for coming to ${drill.name}`,
    text: [
      `Hi ${first(pass.buyer.name)},`,
      '',
      `Thank you for coming to ${drill.name} and giving it a proper go. I hope you left with one thing you're keen to work on over the coming weeks.`,
      '',
      `Your pass shows the next drills and anything you have left to book: ${link}`,
      '',
      "And if you'd like someone in your corner while you practise, coaching gives you an hour with me each month, with every skill drill included. No pressure, the door is always open:",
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
