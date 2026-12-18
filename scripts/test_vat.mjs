/* The VAT rules against TaxSafe's 16-17 December table, row by row.
 *     node scripts/test_vat.mjs
 */
import assert from 'node:assert/strict';
import { treatment, amounts, EU, EU_RATES, SETTINGS } from '../netlify/functions/_vat.mjs';

const t = (product, country, business = false, extra = {}) => treatment({ product, country, business, ...extra }).treatment;
let n = 0; const ok = (a, b, m) => { assert.equal(a, b, m); n++; };

// Live coaching, consumers.
ok(t('coaching', 'PL'), 'PL_VAT', 'coaching B2C PL');
ok(t('coaching', 'DE'), 'PL_VAT', 'coaching B2C EU: ordinary coaching stays Polish VAT');
ok(t('coaching', 'SG'), 'PL_VAT', 'coaching B2C non-EU: ordinary coaching stays Polish VAT');
ok(treatment({ product: 'coaching', country: 'DE', business: false }, { ...SETTINGS, coachingCountsAsTraining: true }).treatment, 'OSS', 'coaching as training, EU consumer');
ok(treatment({ product: 'coaching', country: 'SG', business: false }, { ...SETTINGS, coachingCountsAsTraining: true }).treatment, 'OUT_OF_SCOPE', 'coaching as training, non-EU consumer');
// Live coaching, businesses.
ok(t('coaching', 'PL', true), 'PL_VAT', 'coaching B2B PL');
ok(t('coaching', 'FR', true, { vatIdValid: true }), 'REVERSE_CHARGE', 'coaching B2B EU');
ok(t('coaching', 'US', true), 'OUT_OF_SCOPE', 'coaching B2B non-EU');
// Live drills.
ok(t('drill_live', 'PL'), 'PL_VAT', 'live drill B2C PL');
ok(t('drill_live', 'IT'), 'OSS', 'live drill B2C EU');
ok(t('drill_live', 'NZ'), 'OUT_OF_SCOPE', 'live drill B2C non-EU');
ok(t('drill_live', 'PL', true), 'PL_VAT', 'live drill B2B PL');
ok(t('drill_live', 'NL', true, { vatIdValid: true }), 'REVERSE_CHARGE', 'live drill B2B EU');
ok(t('drill_live', 'GB', true), 'OUT_OF_SCOPE', 'live drill B2B non-EU (UK is outside the EU)');
// Self-paced drills.
ok(t('drill_selfpaced', 'PL'), 'PL_VAT', 'self-paced B2C PL');
ok(t('drill_selfpaced', 'ES', false, { selfPacedEuSalesPLN: { current: 10000, previous: 0 } }), 'PL_VAT', 'self-paced EU under threshold');
ok(t('drill_selfpaced', 'ES', false, { selfPacedEuSalesPLN: { current: 42001, previous: 0 } }), 'OSS', 'self-paced EU over threshold this year');
ok(t('drill_selfpaced', 'ES', false, { selfPacedEuSalesPLN: { current: 0, previous: 50000 } }), 'OSS', 'self-paced EU over threshold last year');
ok(t('drill_selfpaced', 'JP'), 'OUT_OF_SCOPE', 'self-paced B2C non-EU');
ok(t('drill_selfpaced', 'AT', true, { vatIdValid: true }), 'REVERSE_CHARGE', 'self-paced B2B EU');
// An EU company without a valid VAT number is a consumer sale.
ok(t('drill_live', 'DE', true, { vatIdValid: false }), 'OSS', 'EU business without VAT id falls back to consumer');
// Vouchers: deferred now, swappable.
ok(t('voucher', 'DE'), 'DEFER', 'voucher VAT at redemption');
ok(treatment({ product: 'voucher', redeemAs: 'drill_live', country: 'PL', business: false }, { ...SETTINGS, voucherMode: 'sale' }).treatment, 'PL_VAT', 'voucher at sale, when switched');
assert.throws(() => treatment({ product: 'voucher', country: 'PL', business: false }, { ...SETTINGS, voucherMode: 'sale' })); n++;
// Unconfirmed EU rates block the sale rather than charge a guess.
ok(treatment({ product: 'drill_live', country: 'FR', business: false }).blocked, undefined, 'EU rates confirmed against TEDB, so OSS is not blocked by the rules');
ok(treatment({ product: 'drill_live', country: 'FR', business: false }).rate, 0.20, 'France 20% (TEDB 1 Jul 2026)');
ok(treatment({ product: 'drill_live', country: 'FI', business: false }).rate, 0.255, 'Finland 25.5% (TEDB 1 Jul 2026)');
ok(EU.length, 27, '27 EU countries'); ok(EU.every((c) => EU_RATES[c] > 0), true, 'a rate for every EU country');

// Amounts, from a placeholder consumer price of 100.00 (not a real price).
let a = amounts(10000, { product: 'drill_live', country: 'PL', business: false });
ok(a.gross, 10000, 'PL consumer pays the consumer price'); ok(a.net + a.vat, 10000, 'net + vat = gross');
a = amounts(10000, { product: 'drill_live', country: 'PL', business: true });
ok(a.gross, 10000, 'PL business pays the same gross'); ok(a.net, 8130, 'PL business net');
a = amounts(10000, { product: 'drill_live', country: 'NL', business: true, vatIdValid: true });
ok(a.gross, 8130, 'EU business pays net, reverse charge'); ok(a.vat, 0, 'no VAT on reverse charge');
a = amounts(10000, { product: 'drill_live', country: 'US', business: false });
ok(a.gross, 10000, 'non-EU consumer pays the consumer price'); ok(a.vat, 0, 'out of scope, no VAT');
a = amounts(10000, { product: 'voucher', country: 'DE', business: false });
ok(a.vat, null, 'voucher VAT not set at sale');
console.log(`vat: ${n} assertions pass`);
