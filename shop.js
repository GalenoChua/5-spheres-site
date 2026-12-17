/* Shared by /buy/, /my-pass/ and /redeem/. Plain script, no build step. */
const ISO = 'AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GH GI GL GM GN GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(' ');
const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' ');
function fillCountries(select) {
  let names;
  try { names = new Intl.DisplayNames([navigator.language || 'en', 'en'], { type: 'region' }); } catch (e) { names = null; }
  const rows = ISO.map((c) => [c, (names && names.of(c)) || c]).sort((a, b) => a[1].localeCompare(b[1]));
  select.innerHTML = '<option value="">Choose a country</option>' + rows.map(([c, n]) => `<option value="${c}">${n}</option>`).join('');
}
const eur = (cents) => '€' + (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function wireBusiness(form) {
  const box = form.querySelector('[name=business]');
  const more = form.querySelector('.biz');
  const country = form.querySelector('[name=country]');
  const vat = form.querySelector('.vat');
  const sync = () => { more.hidden = !box.checked; vat.hidden = !box.checked || !EU.includes(country.value); };
  box.addEventListener('change', sync); country.addEventListener('change', sync); sync();
}
function buyerFields(form) {
  const f = new FormData(form);
  return { name: f.get('name'), email: f.get('email'), country: f.get('country'), business: !!f.get('business'),
    company: f.get('company') || '', vatNumber: f.get('vatNumber') || '' };
}
