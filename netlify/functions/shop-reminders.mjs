/* Sends the day-before reminder and the day-after follow-up for booked drills.
 *
 * Runs every hour (Netlify scheduled function). my-pass.mjs queues each send as a key
 * due/<ISO time>/<kind>/<pass token>/<drill slug> when a drill is booked. Anything due is
 * sent once and its key deleted; a drill the person no longer holds is skipped.
 * Obeys CUSTOMER_EMAILS like every other customer email: while it is off, the attempt is
 * recorded on the pass and nothing leaves.
 */
import { store, getPass, putPass } from './_shop.mjs';
import { sendMail, logMail } from './_mail.mjs';

export async function runDue(origin, now = Date.now()) {
  const kv = store();
  const { blobs } = await kv.list({ prefix: 'due/' });
  const done = [];
  for (const { key } of blobs) {
    const [, at, kind, token, slug] = key.split('/');
    if (Date.parse(at) > now) continue;
    const pass = await getPass(token);
    const b = pass && (pass.booked || []).find((x) => x.slug === slug);
    if (b) {
      const drill = { ...b, page: `/events/${slug}/` };
      const res = await sendMail(kind, pass.buyer.email, { pass, drill, link: `${origin}/my-pass/?t=${token}` });
      logMail(pass, res);
      await putPass(pass);
      done.push(`${kind} ${slug} ${res.sent ? 'sent' : res.skipped || res.error}`);
    }
    await kv.delete(key);
  }
  return done;
}

export default async () => {
  const origin = process.env.URL || 'https://5spheresofempathy.com';
  try {
    const done = await runDue(origin);
    if (done.length) console.log('shop-reminders', done.join('; '));
  } catch (err) {
    console.error('shop-reminders', String(err));
  }
  return new Response('ok');
};

export const config = { schedule: '@hourly' };
