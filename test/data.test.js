import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { offers, products, stores, mine } from "../data/index.js";
import { build, check, cleanList, compare, hash, today, unit, versus } from "../public/js/core.js";
import { KEYS, LANGS, setLang, sizeOf } from "../public/js/i18n.js";
import { KINDS, art } from "../public/js/art.js";
globalThis.document = { documentElement: {} };
test("এই সপ্তাহের ফাইল ঠিক", () => assert.deepEqual(check(offers, products, stores), []));
test("আর্কাইভে একই সপ্তাহের কপি আছে", () => assert.deepEqual(JSON.parse(fs.readFileSync(`data/archive/${offers.week}.json`)), offers));
test("ভুল তথ্য ধরা পড়ে", () => {
  const f = structuredClone(offers); f.offers[0].p = f.offers[0].o + 1; f.offers[1].n = "অজানা মাল"; f.offers[2].e = "2027-02-30"; f.offers.push({ ...f.offers[3] });
  assert.equal(check(f, products, stores).length >= 4, true);
});
test("চিহ্ন আলাদা, ছবি আছে", () => {
  const d = build(offers, products, stores); assert.equal(new Set(d.offers.map((o) => o.id)).size, d.offers.length);
  assert.equal(new Set(d.offers.map((o) => o.pid)).size, new Set(d.offers.map((o) => o.n)).size);
  for (const o of d.offers) { assert.ok(KINDS.includes(o.a), o.a); assert.match(art(o.a, o.c, o.pid), /^<svg/); assert.ok(!/undefined|NaN/.test(art(o.a, o.c, o.pid)), o.a); }
});
test("নিজের দামের সাথে তুলনা", () => {
  assert.equal(versus({ n: "ক", p: 14, q: 5, u: "kg" }, { ক: { u: 3.5 } }).d.toFixed(2), "-0.20");
  assert.equal(versus({ n: "ক", p: 14, q: 5, u: "pc" }, { ক: { u: 3.5 } }), null, "কেজি আর পিস মেলানো যাবে না");
  assert.equal(versus({ n: "খ", p: 1, q: 1, u: "kg" }, { ক: { u: 1 } }), null);
  for (const [n, m] of Object.entries(mine)) assert.ok(products[n] && m.u > 0 && m.p > 0 && m.d, n);
});
test("দোকান তুলনায় সবচেয়ে কম আগে", () => { for (const { rows, gap } of compare(offers.offers)) { assert.ok(gap > 0); assert.ok(rows.every((o, i) => !i || unit(o) >= unit(rows[i - 1]))); } });
test("তালিকা যাচাই", () => {
  const x = { id: "a".repeat(16), n: "ক", z: "১", s: "lulu", p: 2, o: 3, e: "2027-01-01", qty: 1 };
  assert.equal(cleanList([x]).length, 1); for (const b of [{ qty: 0 }, { p: -1 }, { id: "x" }, { e: "kal" }, { n: "" }]) assert.equal(cleanList([{ ...x, ...b }]), null);
  assert.equal(cleanList([x, x]), null); assert.equal(cleanList("x"), null);
});
test("রিয়াদের তারিখ", () => { assert.equal(today(Date.UTC(2026, 11, 30, 20, 59)), "2026-12-30"); assert.equal(today(Date.UTC(2026, 11, 30, 21)), "2026-12-31"); });
test("তিন ভাষায় সব লেখা", () => {
  assert.equal(Object.keys(LANGS).length, 3);
  for (const [k, v] of Object.entries(KEYS)) { assert.equal(v.length, 3, k); assert.ok(v.every(Boolean), k); assert.equal(new Set(v.map((s) => [...s.matchAll(/\{\w+\}/g)].map(String).sort().join())).size, 1, k); }
  const src = ["app", "owner"].map((f) => fs.readFileSync(`public/js/${f}.js`, "utf8")).join("");
  for (const m of src.matchAll(/\bt\("([a-zA-Z0-9_]+)"[,)]/g)) if (!m[1].endsWith("_") || KEYS[m[1]]) assert.ok(KEYS[m[1]], m[1]);
});
test("মাপ অন্য ভাষায় পুরো বদলায়", () => { for (const l of ["en", "ar"]) { setLang(l); for (const o of offers.offers) assert.ok(!/[\u0980-\u09FF]/.test(sizeOf(o.z)), l + ": " + sizeOf(o.z)); } setLang("bn"); });
test("অফলাইন তালিকায় সব ফাইল আছে", () => { const sw = fs.readFileSync("public/sw.js", "utf8"); for (const f of fs.readdirSync("public/js")) assert.ok(sw.includes("/js/" + f), f); });
test("গোপন কিছু প্রকাশ্য ফোল্ডারে নেই", () => { for (const f of fs.readdirSync("public/js")) assert.ok(!/59\.99|SETUP_CODE\s*=/.test(fs.readFileSync("public/js/" + f, "utf8")), f); });
assert.ok(hash("ক") !== hash("খ"));
