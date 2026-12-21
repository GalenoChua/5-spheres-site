/* The counts behind buy and book, for G. GET ?key=<STATS_KEY>&days=30
 * Answers totals per type, and per product, offer and reserved drill. Nothing personal
 * is stored (see _stats.mjs). Refused unless STATS_KEY is set in Netlify and matches.
 */
import { statsStore } from './_stats.mjs';
import { safeEqual } from './_shop.mjs';

export default async (request) => {
  const u = new URL(request.url);
  const want = process.env.STATS_KEY || '';
  const json = (s, b) => new Response(JSON.stringify(b, null, 1), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  if (!want || !safeEqual(u.searchParams.get('key') || '', want)) return json(403, { error: 'Set STATS_KEY in Netlify and pass it as ?key=' });
  const days = Math.min(Number(u.searchParams.get('days')) || 30, 365);
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const kv = statsStore();
  const { blobs } = await kv.list({ prefix: 'ev/' });
  const out = { since, totals: {}, byProduct: {}, byOffer: {}, byReserve: {} };
  const bump = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
  for (const { key } of blobs) {
    const [, day, type] = key.split('/');
    if (day < since) continue;
    bump(out.totals, type);
    const e = (await kv.get(key, { type: 'json' })) || {};
    bump(out.byProduct, e.product && `${type}: ${e.product}`);
    bump(out.byOffer, e.from && `${type}: ${e.from}`);
    bump(out.byReserve, e.reserve && `${type}: ${e.reserve}`);
  }
  return json(200, out);
};
