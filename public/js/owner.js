// মালিকের পাতা: গ্রাহক আর মালের ছবি
import { S, draw, errText, esc, goods, ic, photoCount, pic, send, sheet, toast, xBtn } from "./app.js";
import { today } from "./core.js";
import { date, int, nameOf, t } from "./i18n.js";
import { call, deriveKey } from "./api.js";

const plusDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const rnd = (n, abc) => [...crypto.getRandomValues(new Uint32Array(n))].map((x) => abc[x % abc.length]).join("");
const newPass = () => rnd(12, "abcdefghjkmnpqrstuvwxyz23456789").replace(/(.{4})(?=.)/g, "$1-");
let M = null, last = "";
async function loadM() { try { M = (await call("GET", "members")).members; draw(true); } catch (e) { toast(errText(e)); } }
export function membersPage() {
  if (!M) { loadM(); return ""; }
  return `<div class="wrap col"><div class="lead"><h1>${t("members")}</h1><p>${t("membersP")}</p></div><button class="btn main" data-act="mNew">${ic("plus")}${t("newM")}</button>
  <div class="rows" style="margin-top:1.4rem">${M.length ? M.map((m) => { const on = m.expires >= today(); return `<div class="row" style="flex-wrap:wrap"><div class="g"><b>${esc(m.name)}</b><small><span dir="ltr">${esc(m.username)}</span>, ${t(on ? "active" : "closed")}, ${t("validTo", { d: date(m.expires) })}</small><div class="acts"><button class="btn sm" data-act="mExt" data-id="${m.username}">${t("extend")}</button><button class="btn sm" data-act="mPass" data-id="${m.username}">${t("resetP")}</button>${on ? `<button class="btn sm" data-act="mStop" data-id="${m.username}">${t("stop")}</button>` : ""}<button class="btn sm no" data-act="mDel" data-id="${m.username}">${t("del")}</button></div></div></div>`; }).join("") : `<p class="void soft">${t("noM")}</p>`}</div></div>`;
}
const find = (u) => M.find((m) => m.username === u);
async function put(m, extra = {}) { await call("PUT", "member", { username: m.username, name: m.name, expires: m.expires, ...extra }); await loadM(); }
const tryIt = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(errText(e)); } };
function handOver(m, pass) {
  last = `${t("app")}: ${location.origin}\n${t("user")}: ${m.username}\n${t("pass")}: ${pass}\n${t("validTo", { d: date(m.expires) })}`;
  sheet(`${xBtn()}<div class="body" style="padding-top:1.2rem"><h2>${t("sendIt")}</h2><pre>${esc(last)}</pre><p class="soft">${t("once")}</p><div class="act"><button class="btn" data-act="mCopy">${t("copy")}</button><button class="btn main" data-act="mSend">${ic("share")}${t("share")}</button></div></div>`);
}

// ---------- ছবি ----------
let only = "no", cand = {}, run = 0, prog = null;
export const stopSearch = () => { run++; prog = null; };
export function photosPage() {
  const g = goods(), l = g.filter((o) => (only === "no") === !S.d.photos[o.pid]);
  return `<div class="wrap col"><div class="lead"><h1>${t("photos")}</h1><p>${t("photosP")}</p><p><b>${photoCount()}</b></p></div>
  <section class="sec" style="padding-top:0"><p class="soft" style="margin-bottom:.7rem">${t("findPP")}</p>${prog ? `<div class="bar"><span role="status">${t("prog", { a: int(prog[0]), b: int(prog[1]) })}</span><button class="btn" data-act="pStop">${t("stopF")}</button></div>` : `<button class="btn main" data-act="pAll">${ic("find")}${t("findP")}</button>`}</section>
  <div class="seg" style="padding-block:1rem">${["no", "has"].map((k) => `<button class="chip" data-act="pOnly" data-v="${k}" aria-pressed="${only === k}">${t(k + "Ph")}</button>`).join("")}</div>
  <div class="rows">${l.map((o) => `<div class="row" style="align-items:start"><div class="thumb">${pic(o)}</div><div class="g"><b>${esc(nameOf(o))}</b>${cands(o)}<div class="acts"><button class="btn sm" data-act="pOne" data-id="${o.pid}">${t("findP")}</button><label class="btn sm">${t("camera")}<input type="file" accept="image/*" capture="environment" data-ch="pFile" data-id="${o.pid}" hidden></label><label class="btn sm">${t("gallery")}<input type="file" accept="image/*" data-ch="pFile" data-id="${o.pid}" hidden></label>${S.d.photos[o.pid] ? `<button class="btn sm no" data-act="pDel" data-id="${o.pid}">${t("rmPhoto")}</button>` : ""}</div></div></div>`).join("")}</div></div>`;
}
const cands = (o) => { const c = cand[o.pid]; return !c ? "" : !c.length ? `<p class="soft">${t("notF")}</p>` : `<p class="soft">${t("pickP")}</p><div class="cand">${c.map((x, i) => `<button data-act="pPick" data-id="${o.pid}" data-v="${i}"><img src="${esc(x.s)}" alt="" loading="lazy">${esc(x.n)}</button>`).join("")}</div>`; };
const isImg = (u) => typeof u === "string" && u.startsWith("https://images.openfoodfacts.org/");
async function search(o) {
  const q = encodeURIComponent(o.x.replace(/[,()].*$/, "")), f = "code,product_name,brands,image_front_small_url,image_front_url", get = async (u) => { const r = await fetch(u, { credentials: "omit" }); if (!r.ok) throw new Error(r.status); return r.json(); };
  let j; try { j = await get(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=8&fields=${f}`); } catch { j = await get(`https://search.openfoodfacts.org/search?q=${q}&page_size=8&fields=${f}`); }
  return (j.products || j.hits || []).filter((p) => isImg(p.image_front_url)).slice(0, 8).map((p) => ({ n: [p.product_name, Array.isArray(p.brands) ? p.brands[0] : p.brands].filter(Boolean).join(", ").slice(0, 60), s: isImg(p.image_front_small_url) ? p.image_front_small_url : p.image_front_url, b: p.image_front_url }));
}
async function shrink(blob) { // বড় ছবি ছোট করে JPEG; ছবির ভেতরের জায়গা-সময়ের তথ্যও এতে বাদ যায়
  const im = await createImageBitmap(blob), k = Math.min(1, 520 / Math.max(im.width, im.height)), c = document.createElement("canvas");
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
  for (const q of [.86, .7, .5]) { const b = await new Promise((r) => c.toBlob(r, "image/jpeg", q)); if (b && b.size < 190000) return b; }
  throw new Error("photo");
}
async function savePhoto(pid, blob, src) {
  let b; try { b = await shrink(blob); } catch { return toast(t("x_photo")); }
  const r = await call("PUT", `photo/${pid}?src=${src}`, b); S.d.photos[pid] = [r.v, src]; delete cand[pid]; toast(t("photoOk")); draw(true);
}
const product = (pid) => goods().find((o) => o.pid === pid);
async function searchAll() {
  const me = ++run, l = goods().filter((o) => o.c !== "elec" && !S.d.photos[o.pid] && !cand[o.pid]); let fails = 0;
  for (let i = 0; i < l.length && me === run; i++) {
    prog = [i, l.length]; draw(true);
    try { cand[l[i].pid] = await search(l[i]); fails = 0; } catch { if (++fails > 2) { if (me === run) { stopSearch(); toast(t("x_server")); draw(true); } return; } }
    if (me === run && i < l.length - 1) await new Promise((r) => setTimeout(r, 6600));
  }
  if (me === run) { prog = null; draw(true); }
}
export const ownerActs = {
  mNew: () => sheet(`${xBtn()}<div class="body" style="padding-top:1.2rem"><h2>${t("newM")}</h2><form data-form="member"><label class="f">${t("name")}<input name="name" maxlength="60" required></label><label class="f">${t("user")}<input name="user" dir="ltr" autocapitalize="none" spellcheck="false" pattern="[a-z0-9._\\-]{3,40}" value="of${rnd(4, "0123456789")}" required><small>${t("userH")}</small></label><label class="f">${t("days")}<select name="days">${[30, 90, 365].map((d) => `<option value="${d}">${t("d" + d)}</option>`).join("")}</select></label><p class="err" role="alert"></p><button class="btn main">${t("openA")}</button></form></div>`),
  form_member: async (v) => { const p = newPass(), m = { username: v.user, name: v.name.trim(), expires: plusDays(today(), +v.days) }; await put(m, { key: await deriveKey(m.username, p), isNew: true }); handOver(m, p); },
  mExt: tryIt((u) => { const m = find(u); return put({ ...m, expires: plusDays(m.expires > today() ? m.expires : today(), 30) }); }),
  mStop: tryIt((u) => put({ ...find(u), expires: plusDays(today(), -1) })),
  mPass: tryIt(async (u) => { const m = find(u), p = newPass(); await put(m, { key: await deriveKey(u, p) }); handOver(m, p); }),
  mDel: tryIt(async (u) => { if (!confirm(t("delAsk", { n: find(u).name }))) return; await call("DELETE", "member/" + u); await loadM(); }),
  mCopy: async () => { try { await navigator.clipboard.writeText(last); toast(t("copied")); } catch { toast(t("x_server")); } }, mSend: () => send(last),
  pOnly: (_, v) => { only = v; draw(true); }, pAll: searchAll, pStop: () => { stopSearch(); draw(true); },
  pOne: tryIt(async (pid, _, b) => { b.disabled = true; try { cand[pid] = await search(product(pid)); } finally { draw(true); } }),
  pPick: tryIt(async (pid, i) => { const r = await fetch(cand[pid][i].b, { credentials: "omit" }); await savePhoto(pid, await r.blob(), "off"); }),
  pFile: tryIt(async (pid, _, el) => { if (el.files[0]) await savePhoto(pid, el.files[0], "own"); }),
  pDel: tryIt(async (pid) => { await call("DELETE", "photo/" + pid); delete S.d.photos[pid]; draw(true); }),
};
