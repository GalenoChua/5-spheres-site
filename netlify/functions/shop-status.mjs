/* Which shop settings this deploy can see. For setting the shop up, nothing else.
 *
 * It never returns a key, a token or a secret. It reports whether each one is there and,
 * for the Stripe key, only whether it is a test or a live key. CHECKOUT_ENABLED and
 * OSS_REGISTERED are switches, not secrets, so their exact text is shown: "Yes" or
 * "yes " is the commonest reason a switch looks set and is not.
 */
const json = (status, body) => new Response(JSON.stringify(body, null, 2), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const has = (name) => !!(process.env[name] || '').trim();
const exact = (name) => (process.env[name] === undefined ? null : JSON.stringify(process.env[name]));

function stripeMode() {
  const k = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!k) return 'missing';
  const m = /^(sk|rk)_(test|live)_/.exec(k);
  return m ? `${m[2]} (${m[1] === 'rk' ? 'restricted' : 'secret'} key)` : 'set, but it does not look like a Stripe secret key';
}

export default async (request, context) => {
  if (request.method !== 'GET') return json(405, { error: 'GET only' });
  const wh = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  return json(200, {
    deploy: { id: context?.deploy?.id || null, context: context?.deploy?.context || null },
    CHECKOUT_ENABLED: { value: exact('CHECKOUT_ENABLED'), on: process.env.CHECKOUT_ENABLED === 'yes' },
    STRIPE_SECRET_KEY: stripeMode(),
    STRIPE_LIVE: { value: exact('STRIPE_LIVE') },
    STRIPE_WEBHOOK_SECRET: !wh ? 'missing' : wh.startsWith('whsec_') ? 'set' : 'set, but it does not start with whsec_',
    FAKTUROWNIA_API_TOKEN: has('FAKTUROWNIA_API_TOKEN') ? 'set' : 'missing',
    FAKTUROWNIA_DOMAIN: has('FAKTUROWNIA_DOMAIN') ? 'set' : 'missing',
    FAKTUROWNIA_ON_TEST: { value: exact('FAKTUROWNIA_ON_TEST') },
    CAL_COACHING_URL: has('CAL_COACHING_URL') ? 'set' : 'missing',
    CAL_WEBHOOK_SECRET: has('CAL_WEBHOOK_SECRET') ? 'set' : 'missing',
    OSS_REGISTERED: { value: exact('OSS_REGISTERED'), on: process.env.OSS_REGISTERED === 'yes' },
    CUSTOMER_EMAILS: { value: exact('CUSTOMER_EMAILS'), on: process.env.CUSTOMER_EMAILS === 'yes' },
    RESEND_API_KEY: has('RESEND_API_KEY') ? 'set' : 'missing',
    EMAIL_FROM: exact('EMAIL_FROM'),
    STATS_KEY: has('STATS_KEY') ? 'set' : 'missing',
  });
};
