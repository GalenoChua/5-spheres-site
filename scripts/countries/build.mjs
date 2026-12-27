// Builds tools-for-parents/countries/data.js from:
//   - Natural Earth (public domain) for shapes: world-atlas 50m, and the full 10m file for small countries
//   - wikidata/*.json snapshots for capitals, continents, area, population, highest point
//   - content.mjs for the hand-written corrections and world records
//   - CLDR (Intl.DisplayNames) for country names in five languages
//   - pinyin-pro for the pinyin under Chinese names
//   - trivia.mjs for food, animal and sport facts (Wikipedia lists, Wikidata names)
//   - flag-icons (MIT) for the flags, copied to tools-for-parents/countries/flags/
// Run: cd scripts/countries && npm install && node build.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { feature, merge } from 'topojson-client';
import { geoAzimuthalEqualArea, geoEqualEarth, geoPath, geoCentroid, geoDistance, geoArea } from 'd3-geo';
import { pinyin } from 'pinyin-pro';
import { UN193, OBSERVERS, NAME_FIX, NO_CAPITAL, CAPITAL_PICK, CAPITAL_FIX, CONTINENT_PICK, STATES, RECORDS } from './content.mjs';
import { TRIVIA } from './trivia.mjs';

const LANGS = ['en', 'pl', 'zh', 'id', 'fr'];
const OUT = new URL('../../tools-for-parents/countries/data.js', import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
// Photos for the foods and animals: Wikimedia Commons, credited on each one. See trivia-src/README.md.
const PICS = json('./trivia-images.json');
const WANT = [...UN193, ...OBSERVERS];
if (new Set(WANT).size !== 195) throw new Error('expected 195 countries, got ' + new Set(WANT).size);

// ---------- Wikidata ----------
const rows = json('./wikidata/countries-raw.json').results.bindings;
const val = (r, k) => (r[k] ? r[k].value : null);
const byIso = {};
for (const r of rows) (byIso[val(r, 'iso2')] = byIso[val(r, 'iso2')] || []).push(r);
// Denmark is missing from Wikidata's UN membership list at snapshot time.
byIso.DK = [{ iso2: { value: 'DK' }, num: { value: '208' }, capEn: { value: 'Copenhagen' }, capPl: { value: 'Kopenhaga' }, capZh: { value: '哥本哈根' }, capId: { value: 'Kopenhagen' }, capFr: { value: 'Copenhague' }, contEn: { value: 'Europe' } }];

const CONT = { Africa: 'africa', Asia: 'asia', Europe: 'europe', 'North America': 'namerica', 'South America': 'samerica', Oceania: 'oceania', 'Insular Oceania': 'oceania', 'Australian continent': 'oceania', Australia: 'oceania' };
const facts = {};
for (const r of json('./wikidata/facts-raw.json').results.bindings) {
  const k = val(r, 'iso2'); const f = (facts[k] = facts[k] || { area: 0, pop: 0, hp: 0 });
  f.area = Math.max(f.area, +val(r, 'area') || 0);
  f.pop = Math.max(f.pop, +val(r, 'pop') || 0);
  f.hp = Math.max(f.hp, +val(r, 'hpElev') || 0);
}

const problems = [];
function capitalOf(iso) {
  if (NO_CAPITAL.includes(iso)) return null;
  const rs = byIso[iso].filter((r) => r.capEn);
  const pick = CAPITAL_PICK[iso];
  const r = pick ? rs.find((x) => val(x, 'capEn') === pick) : rs[0];
  if (!r) { problems.push(iso + ': no capital'); return null; }
  const cap = {};
  for (const l of LANGS) cap[l] = val(r, 'cap' + l[0].toUpperCase() + l[1]);
  Object.assign(cap, CAPITAL_FIX[iso] || {});
  for (const l of LANGS) if (!cap[l]) { problems.push(`${iso}: capital missing in ${l}`); cap[l] = cap.en; }
  if (cap.zh) cap.py = py(cap.zh);
  return cap;
}
function continentOf(iso) {
  if (CONTINENT_PICK[iso]) return CONTINENT_PICK[iso];
  const set = new Set(byIso[iso].map((r) => CONT[val(r, 'contEn')]).filter(Boolean));
  if (set.size !== 1) problems.push(`${iso}: continent ${[...set].join('|') || 'none'}`);
  return [...set][0] || 'unknown';
}

// ---------- names ----------
const dn = Object.fromEntries(LANGS.map((l) => [l, new Intl.DisplayNames([l === 'zh' ? 'zh-Hans' : l], { type: 'region' })]));
function nameOf(iso) {
  const n = {};
  for (const l of LANGS) n[l] = dn[l].of(iso).replace(/ & /g, l === 'en' ? ' and ' : ' & ').replace(/^St\. /, 'Saint ');
  Object.assign(n, NAME_FIX[iso] || {});
  n.py = py(n.zh);
  return n;
}
// Pinyin with tone marks, one word, with an apostrophe before a syllable that
// starts with a vowel (Ā'ěrbāníyà). pinyin-pro reads a few characters the
// everyday way where place names use another reading, so those are fixed here.
const CHAR_FIX = { 塞: 'sài', 什: 'shí', 都: 'dū' };
const PY_FIX = { 的黎波里: 'Dílíbōlǐ', 亚的斯亚贝巴: 'Yàdìsīyàbèibā', 蒙得维的亚: 'Méngdéwéidìyà' };
function py(zh) {
  if (PY_FIX[zh]) return PY_FIX[zh];
  const chars = Array.from(zh);
  const syl = pinyin(zh, { type: 'array', toneType: 'symbol' }).map((p, i) => CHAR_FIX[chars[i]] || p);
  const s = syl.map((p, i) => (i > 0 && /^[aeoāáǎàēéěèōóǒò]/.test(p) ? "'" + p : p)).join('');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Sentence pinyin for the facts: syllables spaced, numbers and punctuation kept.
// Machine-made, so it is listed for a native check with the Chinese itself.
function sentencePy(zh) {
  return pinyin(zh, { toneType: 'symbol', nonZh: 'consecutive' })
    .replace(/\s*([，。！？：、])\s*/g, (m, p) => ({ '，': ', ', '。': '. ', '！': '! ', '？': '? ', '：': ': ', '、': ', ' })[p])
    .replace(/\s+/g, ' ').trim()
    .replace('mǎ zhá luó', 'mǎ zhā luó') // 乞力马扎罗, Kilimanjaro
    .replace('ā sāi bài', 'ā sài bài'); // 阿塞拜疆, Azerbaijan
}

// ---------- shapes ----------
// 50m is detailed enough at 300px for most countries.
const topo50 = json('./node_modules/world-atlas/countries-50m.json');
const numOf = (iso) => val(byIso[iso][0], 'num') || (iso === 'DK' ? '208' : null);
// Natural Earth draws some areas separately. They are joined to the country the
// UN recognises, which is also how most school atlases draw them.
const JOIN = { SO: ['Somaliland'], CY: ['N. Cyprus', 'Cyprus U.N. Buffer Zone'], RS: ['Kosovo'], KZ: ['Baikonur'], CU: ['USNB Guantanamo Bay'] };

const SIZE = 300, PAD = 14;
const ISLAND_NATIONS = ['ID', 'PH', 'KI', 'MH', 'FM', 'TV', 'TO', 'PW', 'SC', 'CV', 'KM', 'ST', 'FJ', 'SB', 'VU', 'BS', 'MV'];
const REACH_KM = Object.fromEntries(ISLAND_NATIONS.map((c) => [c, 20000]));
REACH_KM.MU = 100; // Mauritius itself, without Rodrigues and Agaléga 500 km away
REACH_KM.NO = 250; // mainland Norway, without Svalbard
REACH_KM.JP = 700; // the four main islands and Okinawa, without the far Pacific islets
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  let max = 0, idx = 0; const [a, b] = [pts[0], pts[pts.length - 1]];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / len;
    if (d > max) { max = d; idx = i; }
  }
  if (max <= eps) return [a, b];
  return rdp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(pts.slice(idx), eps));
}
// A closed ring starts and ends on the same point, which gives the line test
// nothing to measure against. Split it at the point furthest from the start.
function ringArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a / 2; }
function simplifyRing(pts, eps) {
  const ring = pts.slice(0, -1);
  let far = 0, best = 0;
  ring.forEach((p, i) => { const d = Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]); if (d > best) { best = d; far = i; } });
  if (far === 0) return [];
  return rdp(ring.slice(0, far + 1), eps).slice(0, -1).concat(rdp(ring.slice(far).concat([ring[0]]), eps).slice(0, -1));
}
// Small countries are only a few corners in 50m, and the packaged 10m file is
// rounded so hard that Vatican City disappears. Those come from Natural
// Earth's own full-precision file, downloaded once into .cache/.
const NE_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_countries.geojson';
const NE_FILE = new URL('./.cache/ne_10m_admin_0_countries.geojson', import.meta.url);
if (!existsSync(NE_FILE)) {
  mkdirSync(new URL('./.cache/', import.meta.url), { recursive: true });
  writeFileSync(NE_FILE, Buffer.from(await (await fetch(NE_URL)).arrayBuffer()));
}
const NE = JSON.parse(readFileSync(NE_FILE, 'utf8')).features;
function shapeOf(iso) {
  const parts = topo50.objects.countries.geometries.filter((g) => (g.id && g.id === numOf(iso)) || (JOIN[iso] || []).includes(g.properties.name));
  const s50 = parts.length ? shapeFrom(iso, merge(topo50, parts)) : null;
  if (s50 && s50.d.length >= 400) return s50;
  const f = NE.find((x) => x.properties.ISO_A2_EH === iso);
  if (!f) { problems.push(iso + ': no shape'); return s50; }
  return shapeFrom(iso, f.geometry);
}
function shapeFrom(iso, whole) {
  // Keep the main land and the islands that chain off it, each within 1,000 km
  // of something already kept. Far-off islands and overseas parts (Alaska,
  // French Guiana, the Canaries, the Azores, Svalbard) would shrink the familiar
  // shape to a speck. Island nations keep every island.
  const polys = whole.type === 'MultiPolygon' ? whole.coordinates : [whole.coordinates];
  const withArea = polys.map((c) => {
    // Quantised outlines can come back wound the wrong way, which d3 reads as
    // "the whole globe except this island". Turn those round.
    let poly = c;
    if (geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI) poly = poly.map((r) => r.slice().reverse());
    return { c: poly, a: geoArea({ type: 'Polygon', coordinates: poly }), m: geoCentroid({ type: 'Polygon', coordinates: poly }) };
  });
  withArea.sort((x, y) => y.a - x.a);
  const reach = REACH_KM[iso] || 1000;
  const kept = [withArea[0]];
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of withArea) if (!kept.includes(p) && kept.some((k) => geoDistance(p.m, k.m) * 6371 < reach)) { kept.push(p); grew = true; }
  }
  const geo = { type: 'MultiPolygon', coordinates: kept.map((p) => p.c) };
  const centre = geoCentroid(geo);
  const proj = geoAzimuthalEqualArea().rotate([-centre[0], -centre[1]]).fitExtent([[PAD, PAD], [SIZE - PAD, SIZE - PAD]], geo);
  // Project ring by ring so the simplifier works in screen pixels.
  // Whole numbers are plenty at 300px. Rings too small to see become dots when
  // the whole country is small islands, and are dropped when it is not.
  const rings = [];
  for (const poly of geo.coordinates) for (const ring of poly) {
    const raw = ring.map((p) => proj(p)).filter(Boolean);
    rings.push({ raw, a: Math.abs(ringArea(raw)) });
  }
  const maxA = Math.max(...rings.map((r) => r.a));
  let d = '', dots = 0;
  for (const r of rings) {
    if (r.a >= 8 || r.a === maxA) {
      const pts = simplifyRing(r.raw, 0.8).map((p) => [Math.round(p[0]), Math.round(p[1])]);
      const dedup = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
      if (dedup.length >= 3) { d += 'M' + dedup.map((p) => p[0] + ' ' + p[1]).join('L') + 'Z'; continue; }
    }
    if (maxA < 1500 && dots < 60) {
      const x = r.raw.reduce((s, p) => s + p[0], 0) / r.raw.length, y = r.raw.reduce((s, p) => s + p[1], 0) / r.raw.length;
      d += `M${Math.round(x) - 5} ${Math.round(y)}a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z`; dots++;
    }
  }
  return { d, centre: centre.map((x) => +x.toFixed(2)) };
}

// ---------- world locator ----------
const land = feature(json('./node_modules/world-atlas/land-110m.json'), json('./node_modules/world-atlas/land-110m.json').objects.land);
const W = 360, H = 180;
const world = geoEqualEarth().fitExtent([[2, 2], [W - 2, H - 2]], { type: 'Sphere' });
const worldPath = geoPath(world, null);
worldPath.digits && worldPath.digits(1);
const landD = geoPath(world)(land).replace(/(\d+\.\d)\d+/g, '$1');

// ---------- assemble ----------
const out = [];
for (const iso of WANT) {
  if (!byIso[iso]) { problems.push(iso + ': not in Wikidata snapshot'); continue; }
  const s = shapeOf(iso);
  const f = facts[iso] || {};
  if (iso === 'VA' && !f.area) f.area = 0.49; // km². Wikidata had no area for the Vatican at snapshot time.
  const name = nameOf(iso);
  const recs = (RECORDS[iso] || []).map((r) => { const o = { src: r.src }; for (const l of LANGS) o[l] = r.named ? r[l].replace('{n}', name[l]) : r[l]; o.zhpy = sentencePy(o.zh); return o; });
  out.push({
    iso, name, cap: capitalOf(iso), cont: continentOf(iso), states: STATES[iso] ? { ...STATES[iso], zhpy: sentencePy(STATES[iso].zh) } : null,
    area: f.area >= 10 ? Math.round(f.area) : f.area || null, pop: Math.round(f.pop) || null, hp: Math.round(f.hp) || null,
    tv: (TRIVIA[iso] || []).map((t) => { const pic = t.k !== 'sport' && PICS[decodeURIComponent(t.src.split('/wiki/')[1])]; return { ...t, zhpy: /[\u4e00-\u9fff]/.test(t.zh) ? sentencePy(t.zh) : '', ...(pic ? { img: pic } : {}) }; }),
    rec: recs, d: s && s.d, dot: s && world(s.centre).map((x) => +x.toFixed(1)),
  });
}
// Size rank: top and bottom ten only, which is all the cards say.
const ranked = out.filter((c) => c.area).sort((a, b) => b.area - a.area);
ranked.forEach((c, i) => { if (i < 10) c.big = i + 1; if (i >= ranked.length - 10) c.small = ranked.length - i; });

if (out.length !== 195) problems.push('built ' + out.length + ' countries');
for (const c of out) for (const k of ['area', 'pop']) if (!c[k]) problems.push(`${c.iso}: no ${k}`);
// Flags, one file each, loaded only when shown.
const FLAGS = new URL('../../tools-for-parents/countries/flags/', import.meta.url);
mkdirSync(FLAGS, { recursive: true });
for (const c of out) {
  const from = new URL(`./node_modules/flag-icons/flags/4x3/${c.iso.toLowerCase()}.svg`, import.meta.url);
  if (existsSync(from)) copyFileSync(from, new URL(c.iso.toLowerCase() + '.svg', FLAGS)); else problems.push(c.iso + ': no flag');
}
const body = `// Generated by scripts/countries/build.mjs. Do not edit by hand.\n// Shapes: Natural Earth via world-atlas. Facts: Wikidata (CC0). Names: Unicode CLDR.\n// Trivia: Wikipedia lists and Wikidata names. Flags: flag-icons (MIT).\nwindow.GEO_LAND=${JSON.stringify(landD)};\nwindow.GEO=${JSON.stringify(out)};\n`;
writeFileSync(OUT, body);
console.log(`wrote ${out.length} countries, ${(body.length / 1024).toFixed(0)} KB`);
if (problems.length) console.log('CHECK:\n  ' + problems.join('\n  '));
