/* The countries app, checked in two halves.
 *
 *     node scripts/test_countries.mjs
 *
 * THE DATA. All 195 countries carry a shape, a place on the world map, a name
 * in all five languages and pinyin, and a capital in all five languages except
 * Israel and Palestine, which have none on purpose. Every world record carries
 * a source.
 *
 * THE GAME, in a real browser. On every level, 150 questions each: exactly one
 * right answer among the choices, no repeats among them, the right number of
 * them, and on level 4 all from the same continent. Answering shows the answer
 * card; the pinyin switch takes pinyin off the buttons; nothing scrolls
 * sideways at 320, 360 or 390 pixels.
 *
 * Opt in, like the clock tests: it needs a browser, so check_site.py does not
 * run it on every push.
 */
import assert from 'node:assert';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const LANGS = ['en', 'pl', 'zh', 'id', 'fr'];

// ---------- the data ----------
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'tools-for-parents/countries/data.js'), 'utf8'), sandbox);
const GEO = sandbox.window.GEO;
assert.equal(GEO.length, 195, 'expected 195 countries');
assert.equal(new Set(GEO.map((c) => c.iso)).size, 195, 'a country appears twice');
for (const c of GEO) {
  assert.ok(c.d && c.d.length > 20, c.iso + ' has no shape');
  assert.ok(Array.isArray(c.dot) && c.dot.length === 2, c.iso + ' has no place on the map');
  for (const l of LANGS) assert.ok(c.name[l], `${c.iso} has no ${l} name`);
  assert.ok(c.name.py, c.iso + ' has no pinyin');
  if (['IL', 'PS'].includes(c.iso)) assert.equal(c.cap, null, c.iso + ' should have no capital');
  else { for (const l of LANGS) assert.ok(c.cap && c.cap[l], `${c.iso} has no ${l} capital`); assert.ok(c.cap.py, c.iso + ' capital has no pinyin'); }
  assert.ok(['africa', 'asia', 'europe', 'namerica', 'samerica', 'oceania'].includes(c.cont), c.iso + ' has no continent');
  for (const r of c.rec) { assert.ok(/^https:\/\//.test(r.src), c.iso + ' record has no source'); for (const l of LANGS) assert.ok(r[l], `${c.iso} record has no ${l}`); }
  for (const l of LANGS) for (const s of Object.values(c.name).concat(c.cap ? Object.values(c.cap) : [])) assert.ok(!/[&(]|St\. /.test(s), `${c.iso} name reads badly: ${s}`);
}
console.log('data: 195 countries, every one complete');

// ---------- the game ----------
function loadPlaywright() {
  const require = createRequire(import.meta.url);
  for (const where of ['playwright', '/opt/node-tools/node_modules/playwright']) {
    try { return require(where); } catch (e) { /* next */ }
  }
  console.error('This test needs playwright: npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}
const { chromium } = loadPlaywright();

// The page loads /tools-for-parents/countries/data.js by its site path, so it is
// served over http rather than opened as a file.
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); return res.end(); }
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type + '; charset=utf-8' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const URL = `http://127.0.0.1:${server.address().port}/tools-for-parents/countries/`;

const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  const byIso = Object.fromEntries(GEO.map((c) => [c.iso, c]));

  for (const level of [1, 2, 3, 4]) {
    await page.click(`[data-geo-level="${level}"]`);
    for (let i = 0; i < 150; i++) {
      await page.click('#geo-next');
      const s = await page.evaluate(() => window.__geo.state());
      assert.equal(s.choices.length, level === 1 ? 2 : 4, `level ${level} choice count`);
      assert.equal(new Set(s.choices).size, s.choices.length, `level ${level} repeated a choice`);
      assert.equal(s.choices.filter((x) => x === s.cur).length, 1, `level ${level} needs exactly one right answer`);
      if (level === 3) assert.ok(byIso[s.cur].cap, 'capital question for a country with no capital');
      if (level === 4) assert.ok(s.choices.every((x) => byIso[x].cont === byIso[s.cur].cont), 'level 4 mixed continents');
    }
  }

  // A wrong tap is marked and does not end the question; a right tap shows the card.
  await page.click('[data-geo-level="2"]');
  let s = await page.evaluate(() => window.__geo.state());
  const wrong = s.choices.find((x) => x !== s.cur);
  await page.click(`.geo-choice[data-iso="${wrong}"]`);
  assert.ok(await page.isHidden('#geo-answer'), 'answer card showed after a wrong tap');
  assert.ok(await page.isDisabled(`.geo-choice[data-iso="${wrong}"]`), 'wrong choice still tappable');
  await page.click(`.geo-choice[data-iso="${s.cur}"]`);
  assert.ok(await page.isVisible('#geo-answer'), 'answer card hidden after the right tap');
  s = await page.evaluate(() => window.__geo.state());
  assert.equal(s.correct, 0, 'a second try counted as right first time');

  // Pinyin off takes it off the choice buttons.
  await page.click('[data-geo-lang="zh"]');
  await page.click('#geo-next');
  assert.ok(await page.locator('.geo-choice small').count() > 0, 'no pinyin on Chinese choices');
  await page.click('#geo-pyoff');
  assert.equal(await page.locator('.geo-choice small').count(), 0, 'pinyin still showing after Off');
  await page.click('#geo-pyon');
  await page.click('[data-geo-lang="en"]');

  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const lang of LANGS) {
      await page.click(`[data-geo-lang="${lang}"]`);
      s = await page.evaluate(() => window.__geo.state());
      await page.click(`.geo-choice[data-iso="${s.cur}"]`);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(sw <= width, `${lang} at ${width}px scrolls sideways (${sw})`);
      await page.click('#geo-next');
    }
  }
  assert.deepEqual(errors, [], 'page errors');
  console.log('game: 600 questions on four levels, marking, pinyin and phone widths all pass');
} finally {
  await browser.close();
  server.close();
}
