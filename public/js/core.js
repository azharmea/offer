// হিসাব ও যাচাই: ফোন আর সার্ভার দুই জায়গায় একই নিয়ম
export function hash(s) {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (const ch of String(s)) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 13); }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}
/** রিয়াদের আজকের তারিখ, ফোন যে দেশেই থাকুক */
export const today = (now = Date.now()) => new Date(now + 3 * 3600000).toISOString().slice(0, 10);
export const pct = (o) => Math.round(100 - (100 * o.p) / o.o);
export const unit = (o) => (o.q > 0 && o.u ? o.p / o.q : null);
/** মালিকের নিজের শেষ কেনা দামের সাথে তফাত: -0.17 মানে ১৭% কম */
export function versus(o, mine) {
  const m = mine?.[o.n], u = unit(o);
  if (!m || u == null || (m.by === "pc") !== (o.u === "pc")) return null;
  return { d: u / m.u - 1, m, u };
}
/** একই মাল একাধিক দোকানে: কেজি/লিটার/পিস দরে সাজানো */
export function compare(list) {
  const g = new Map();
  for (const o of list) { if (unit(o) == null) continue; const k = o.n + "|" + o.u; g.has(k) || g.set(k, []); g.get(k).push(o); }
  return [...g.values()].filter((l) => new Set(l.map((o) => o.s)).size > 1)
    .map((l) => { l = [...l].sort((a, b) => unit(a) - unit(b)); return { rows: l, gap: unit(l.at(-1)) / unit(l[0]) - 1 }; })
    .filter((x) => x.gap > 0.004).sort((a, b) => b.gap - a.gap);
}
export const CATS = ["rice", "oil", "staple", "dairy", "drink", "frozen", "fresh", "snack", "clean", "care", "elec"];
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
/** সাপ্তাহিক ফাইল যাচাই; ভুলের তালিকা ফেরায় */
export function check(file, products, stores) {
  const bad = [], seen = new Set();
  if (!isDate(file.week) || !isDate(file.updated)) bad.push("week/updated");
  for (const [k, s] of Object.entries(file.stores)) if (!stores[k] || !s.n || !isDate(s.e)) bad.push("দোকান " + k);
  file.offers.forEach((o, i) => {
    const at = `${i + 1}. ${o.n}: `, id = [o.s, o.n, o.z].join("|");
    if (seen.has(id)) bad.push(at + "দুবার"); seen.add(id);
    if (!file.stores[o.s]) bad.push(at + "দোকান");
    if (!products[o.n]?.x || !products[o.n]?.r || !products[o.n]?.a) bad.push(at + "products.json-এ নেই");
    if (!o.z || !CATS.includes(o.c) || !isDate(o.e) || !(o.g > 0)) bad.push(at + "ঘর");
    if (!(o.p > 0 && o.o > o.p)) bad.push(at + "দাম");
    if (!(o.q == null ? o.u == null : o.q > 0 && ["kg", "l", "pc"].includes(o.u))) bad.push(at + "মাপ");
  });
  return bad;
}
/** অ্যাপে যা যায়: নাম তিন ভাষায়, ছবির চিহ্ন, দোকানের নাম */
export function build(file, products, stores) {
  return {
    week: file.week, updated: file.updated,
    stores: Object.fromEntries(Object.entries(file.stores).map(([k, s]) => [k, { ...stores[k], ...s }])),
    offers: file.offers.map((o) => ({ ...o, id: hash([o.s, o.n, o.z].join("|")), k: o.k ? 1 : 0, pid: hash(o.n), ...products[o.n] })),
  };
}
const str = (v, n) => typeof v === "string" && v.length > 0 && v.length <= n;
export function cleanList(l) {
  if (!Array.isArray(l) || l.length > 200) return null;
  const out = [];
  for (const x of l) {
    if (!x || !/^[a-f0-9]{16}$/.test(x.id) || !str(x.n, 120) || !str(x.z, 60) || !str(x.s, 20) || !(x.p > 0 && x.p < 1e6) || !(Number.isInteger(x.qty) && x.qty > 0 && x.qty < 1000) || !isDate(x.e)) return null;
    out.push({ id: x.id, n: x.n, x: String(x.x || "").slice(0, 120), r: String(x.r || "").slice(0, 120), z: x.z, s: x.s, p: x.p, o: Number(x.o) || x.p, e: x.e, qty: x.qty, done: !!x.done });
  }
  return new Set(out.map((x) => x.id)).size === out.length ? out : null;
}
export { isDate };
