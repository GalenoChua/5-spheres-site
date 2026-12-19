/* The skill drills a person can ask for, in the groups G uses. One list, read by the
 * request form on /skilldrills/, the buy page and the pass page, so they cannot disagree.
 *
 * `id` is the slug a dated drill uses in events/_events.json, so a reservation for
 * "giving-feedback" meets the date the moment G publishes one under that slug.
 *
 * `minPlaces` is how many paid reservations a drill needs before it runs. null means G
 * has not set one, and the page then shows the count without a target. Not invented.
 *
 * Groups, G 18 Dec 2026: Public Speaking runs every month; the tough conversations are
 * the firing, the relationship design and the tough feedback. The rest are the board on
 * /skilldrills/ as it stood that day.
 */
export const TOPIC_GROUPS = [
  { group: 'Runs every month', topics: [
    { id: 'public-speaking', name: 'Public Speaking', minPlaces: null },
  ] },
  { group: 'Tough conversations', topics: [
    { id: 'letting-someone-go', name: 'Letting Someone Go', minPlaces: null },
    { id: 'giving-feedback', name: 'Giving Feedback', minPlaces: null },
    { id: 'relationship-design', name: 'Relationship Design', minPlaces: null },
  ] },
  { group: 'The five spheres', topics: [
    { id: 'sensing-drill', name: 'The Sensing Drill', minPlaces: null },
    { id: 'sphere-1-self-audit', name: 'The Sphere 1 Self-Audit', minPlaces: null },
    { id: 'your-cup', name: 'Your Cup', minPlaces: null },
    { id: 'four-tenets', name: 'The Four Tenets of Compassion', minPlaces: null },
    { id: 'bodystorming', name: 'Bodystorming', minPlaces: null },
    { id: 'people-journey-mapping', name: 'People Journey Mapping', minPlaces: null },
    { id: 'defensive-energy', name: 'Defensive Energy', minPlaces: null },
    { id: 'pre-mortem', name: 'The Pre-Mortem', minPlaces: null },
    { id: 'silent-stakeholder', name: 'The Silent Stakeholder', minPlaces: null },
    { id: 'cathedral-thinking', name: 'Cathedral Thinking', minPlaces: null },
  ] },
  { group: 'Coaching craft', topics: [
    { id: 'boundaries-around-behaviours', name: 'Boundaries Around Behaviours', minPlaces: null },
    { id: 'unsaid-protocol', name: 'The Unsaid Protocol', minPlaces: null },
    { id: 'disagreeing-without-contempt', name: 'Disagreeing Without Contempt', minPlaces: null },
  ] },
];

export const TOPICS = Object.fromEntries(TOPIC_GROUPS.flatMap((g) => g.topics.map((t) => [t.id, { ...t, group: g.group }])));

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const TIMES = ['Morning', 'Lunchtime', 'Afternoon', 'Evening'];

/* A reservation's preferences, cleaned. Anything not on the lists is dropped. */
export function cleanPrefs(p = {}) {
  const pick = (list, v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim()).filter((x) => list.includes(x));
  const tz = String(p.tz || '').slice(0, 60);
  return {
    topic: TOPICS[p.topic] ? p.topic : null,
    days: [...new Set(pick(DAYS, p.days))],
    times: [...new Set(pick(TIMES, p.times))],
    tz: /^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+)*$/.test(tz) ? tz : null,
    where: ['online', 'warsaw'].includes(p.where) ? p.where : 'online',
  };
}

/* Upcoming paid drills from the events file the event pages are built from. */
export async function upcomingDrills(origin) {
  try {
    const r = await fetch(`${origin}/events/_events.json`);
    const { events } = await r.json();
    const now = Date.now();
    return Object.entries(events)
      .filter(([, e]) => e.priceEur > 0 && Date.parse(e.startsUtc) > now)
      .map(([slug, e]) => ({
        slug, name: e.name, page: '/' + e.page.replace(/index\.html$/, ''),
        startsUtc: e.startsUtc,
        endsUtc: e.endsUtc || new Date(Date.parse(e.startsUtc) + (e.lengthMinutes || 120) * 60000).toISOString(),
        displayZone: e.displayZone || null, displayZoneLabel: e.displayZoneLabel || null,
        platform: e.platform || null, ics: e.icsPath ? '/' + e.icsPath : null,
      }))
      .sort((a, b) => a.startsUtc.localeCompare(b.startsUtc));
  } catch {
    return [];
  }
}
