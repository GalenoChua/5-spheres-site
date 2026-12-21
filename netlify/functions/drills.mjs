/* What the request form and the buy page need about drills, in one public answer:
 * the groups, each drill's paid reservations and target, and its next date if set.
 * Counts only, never names: it is public. GET only, cached for a minute.
 */
import { TOPIC_GROUPS, DAYS, TIMES, upcomingDrills } from './_topics.mjs';
import { store } from './_shop.mjs';

export default async (request) => {
  try {
    const origin = new URL(request.url).origin;
    const { blobs } = await store().list({ prefix: 'reserve/' });
    const counts = {};
    for (const { key } of blobs) { const t = key.split('/')[1]; counts[t] = (counts[t] || 0) + 1; }
    const dates = await upcomingDrills(origin);
    const groups = TOPIC_GROUPS.map((g) => ({ group: g.group, topics: g.topics.map((t) => ({ ...t,
      reserved: counts[t.id] || 0, next: dates.find((d) => d.slug === t.id) || null })) }));
    return new Response(JSON.stringify({ groups, days: DAYS, times: TIMES }), {
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' },
    });
  } catch (err) {
    console.error('drills', String(err));
    return new Response(JSON.stringify({ error: 'unavailable' }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
};
