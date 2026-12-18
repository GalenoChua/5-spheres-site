/* Counting what happens in buy and book, so offers can be judged on numbers.
 *
 * One blob per event (shop-stats: ev/<YYYY-MM-DD>/<type>/<random>), never a shared
 * counter, so two writes at once cannot lose a count. shop-stats.mjs reads them back.
 * Nothing personal is stored: the type, the product, and which offer led there.
 *
 * Types: checkout_started, paid, booked, reserved, requested, redeemed, offer_shown is
 * not counted (page views are Cloudflare's), offer_clicked arrives as `from` on checkout.
 * A failure here never fails what it is counting.
 */
import { getStore } from '@netlify/blobs';

export const statsStore = () => getStore({ name: 'shop-stats', consistency: 'strong' });

export async function count(type, extra = {}) {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const id = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const clean = Object.fromEntries(Object.entries(extra).filter(([, v]) => v != null).map(([k, v]) => [k, String(v).slice(0, 60)]));
    await statsStore().setJSON(`ev/${day}/${type}/${id}`, { at: new Date().toISOString(), ...clean });
  } catch (err) {
    console.error('stats', String(err));
  }
}
