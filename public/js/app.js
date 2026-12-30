import { CATS, compare, pct, today, unit, versus, hash } from "./core.js";
import { LANGS, date, int, keep, lang, money, nameOf, noteOf, recall, setLang, sizeOf, storeOf, t } from "./i18n.js";
import { ApiError, call, deriveKey, forget, load, store } from "./api.js";
import { art } from "./art.js";
import { ownerActs, membersPage, photosPage, stopSearch } from "./owner.js";

export const VERSION = "1.0";
const $ = (s, r = document) => r.querySelector(s), app = $("#app"), dlg = $("#dlg");
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export const S = { d: null, offline: false, q: "", cat: "", store: "", stock: false, sort: "pct", n: 40, live: [], cmp: [], open: null, qty: 1 };
const P = {
  tag: '<path d="M4 4h9l7 7-9 9-7-7z"/><circle cx="8.500" cy="8.500" r="1.200"/>', scale: '<path d="M12 4v16M7 20h10M4 7h16M4 7l-2 6h6L6 7M20 7l-2 6h6"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6l.8.8L6.500 5M4 12l.8.8 1.700-1.800M4 18l.8.8 1.700-1.800"/>', more: '<circle cx="12" cy="8" r="3.500"/><path d="M5 20c.6-4 3.400-6 7-6s6.400 2 7 6"/>',
  find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', down: '<path d="M6 9l6 6 6-6"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>',
};
export const ic = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
export const num = (s) => `<span class="num">${s}</span>`;
let tt; export function toast(m) { const e = $("#toast"); e.textContent = m; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), 2600); }
export const errText = (e) => t("x_" + (e instanceof ApiError ? e.code : "server")).replace(/^x_.*/, t("x_server"));
export const pic = (o, lazy = true) => { const p = S.d?.photos?.[o.pid]; return `<span class="pic">${p ? `<img src="/api/photo/${o.pid}?v=${p[0]}" alt="" ${lazy ? 'loading="lazy"' : ""} decoding="async">` : art(o.a, o.c, o.pid)}</span>`; };
const U = (u) => t("per_" + u), off = (o) => `−${int(pct(o))}%`, st = (k) => S.d.stores[k] || { n: k, c: "#888" }, inList = (id) => S.d.list.find((x) => x.id === id);
const tag = (o) => `<span class="tag"><b class="num">${money(o.p)}</b><i><bdi dir="ltr">${off(o)}</bdi></i></span>`;
const versusText = (v) => { const n = Math.round(Math.abs(v.d) * 100); return n === 0 ? t("sameAs") : t(v.d < 0 ? "lessThan" : "moreThan", { n: int(n) }); };

function item(o) {
  const s = st(o.s), v = versus(o, S.d.mine), u = unit(o), on = !!inList(o.id);
  const line = v ? `<span class="${v.d < -.005 ? "good" : v.d > .005 ? "bad" : ""}">${versusText(v)}</span>` : u != null && o.u !== "pc" || (u != null && o.q > 1) ? `<span>${t("unitP", { u: U(o.u) })} ${num(money(u))}</span>` : o.m ? `<span>${t("member")}</span>` : o.l ? `<span>${t("limit")}</span>` : "";
  return `<article class="it"><button class="go" data-act="open" data-id="${o.id}">${pic(o)}${tag(o)}<span class="in"><span class="nm">${esc(nameOf(o))}</span><span><s class="num">${money(o.o)}</s>&ensp;<bdi>${esc(sizeOf(o.z))}</bdi></span>${line}<span class="st" style="--c:${s.c}">${esc(storeOf(s))}${o.e === today() ? ", " + t("today") : ""}</span></span></button>
  <button class="plus" data-act="quick" data-id="${o.id}" aria-pressed="${on}" aria-label="${esc(t(on ? "inList" : "add") + ": " + nameOf(o))}"><span>${ic(on ? "ok" : "plus")}</span></button></article>`;
}
const norm = (s) => s.toLowerCase().normalize("NFC").replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[ঀ-৿]+/g, (w) => w.replace(/ী/g, "ি").replace(/ূ/g, "ু").replace(/ণ/g, "ন").replace(/[শষ]/g, "স").replace(/\u09CD|\u200d|\u200c/g, ""));
function filtered() {
  const w = norm(S.q).split(/\s+/).filter(Boolean);
  const l = S.live.filter((o) => (!S.cat || o.c === S.cat) && (!S.store || o.s === S.store) && (!S.stock || (o.k && !o.l && !st(o.s).note)) && w.every((x) => (o.find ||= norm([o.n, o.x, o.r, t("c_" + o.c), st(o.s).n, st(o.s).x, st(o.s).r].join(" "))).includes(x)));
  const uk = (o) => (unit(o) == null ? 1e9 : o.u === "pc" ? 1e6 + unit(o) : unit(o));
  return l.sort({ pct: (a, b) => pct(b) - pct(a), unit: (a, b) => uk(a) - uk(b), save: (a, b) => b.o - b.p - (a.o - a.p), end: (a, b) => a.e.localeCompare(b.e) || pct(b) - pct(a) }[S.sort]);
}
const chip = (act, v, label, on) => `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
function results() {
  const l = filtered();
  if (!l.length) return `<div class="void">${art("cups", "", "0")}<h2>${t("none")}</h2><p class="soft">${t("noneP")}</p><button class="btn" data-act="reset">${t("reset")}</button></div>`;
  return `<div class="bar"><b>${t("count", { n: int(l.length) })}</b><label class="sel"><span hidden>${t("sort")}</span><select data-ch="sort" aria-label="${t("sort")}">${["pct", "unit", "save", "end"].map((k) => `<option value="${k}" ${S.sort === k ? "selected" : ""}>${t("s_" + k)}</option>`).join("")}</select>${ic("down")}</label></div>
  <div class="shelf grid">${l.slice(0, S.n).map(item).join("")}</div>${l.length > S.n ? `<div class="mid"><button class="btn" data-act="more">${t("more_")}</button></div>` : ""}`;
}
function home() {
  if (!S.live.length) return `<div class="void">${art("eggs", "", "0")}<h1>${t("over")}</h1><p class="soft">${t("overP")}</p></div>`;
  const stores = Object.keys(S.d.stores).filter((k) => S.live.some((o) => o.s === k));
  const best = S.live.map((o) => [o, versus(o, S.d.mine)]).filter(([, v]) => v && v.d < -.005).sort((a, b) => a[1].d - b[1].d).map(([o]) => o);
  const top = best.length ? best : [...S.live].sort((a, b) => pct(b) - pct(a)).slice(0, 14);
  const searching = S.q || S.cat || S.store || S.stock;
  return `${searching ? "" : `<div class="wrap lead"><h1>${t("week")}</h1><p>${t("sub", { d: date(S.d.updated), s: int(stores.length), n: int(S.live.length) })}</p></div>
  <section><div class="wrap hd"><h2>${t(best.length ? "yours" : "top")}</h2>${best.length ? `<p>${t("yoursP")}</p>` : ""}</div><div class="strip"><div class="shelf">${top.map(item).join("")}</div></div></section>`}
  <div class="flt"${searching ? ' style="margin-top:0"' : ""}><div class="chips">${chip("cat", "", t("all"), !S.cat && !S.stock)}${chip("stock", "1", t("stock"), S.stock)}${CATS.filter((c) => S.live.some((o) => o.c === c)).map((c) => chip("cat", c, t("c_" + c), S.cat === c)).join("")}</div>
  <div class="chips">${chip("store", "", t("allStores"), !S.store)}${stores.map((k) => chip("store", k, `<span class="dot" style="--c:${st(k).c}">${esc(storeOf(st(k)))}</span>`, S.store === k)).join("")}</div></div>
  <div class="wrap" id="res">${results()}</div>`;
}
function comparePage() {
  return `<div class="wrap"><div class="lead"><h1>${t("cmpT")}</h1><p>${t("cmpP")}</p></div>${S.cmp.length ? `<div class="two">${S.cmp.map(({ rows, gap }) => {
    const hi = unit(rows.at(-1));
    return `<article class="cmp">${pic(rows[0])}<div><h3>${esc(nameOf(rows[0]))}</h3><p class="soft">${t("gap", { n: int(gap * 100), u: U(rows[0].u) })}</p>${rows.map((o, i) => `<button class="ln ${i ? "" : "lo"}" data-act="open" data-id="${o.id}"><span class="dot" style="--c:${st(o.s).c}">${esc(storeOf(st(o.s)))}</span><span class="m" style="--w:${(100 * unit(o)) / hi}%"></span><b class="num">${money(unit(o))}</b></button>`).join("")}</div></article>`;
  }).join("")}</div>` : `<div class="void"><h2>${t("noCmp")}</h2></div>`}</div>`;
}
const qty = (id, n) => `<span class="qty"><button data-act="dec" data-id="${id}" aria-label="${t("less")}">${ic("minus")}</button><b>${int(n)}</b><button data-act="inc" data-id="${id}" aria-label="${t("plus")}">${ic("plus")}</button></span>`;
const offerOf = (x) => S.d.offers.find((o) => o.id === x.id) || { ...x, pid: hash(x.n), a: "can", c: "staple" };
function groups() { const g = {}; for (const x of S.d.list) (g[x.s] ||= []).push(x); return Object.entries(g); }
const total = (l, k = "p") => l.reduce((a, x) => a + x[k] * x.qty, 0);
function listPage() {
  const l = S.d.list;
  if (!l.length) return `<div class="void">${art("tissue", "", "0")}<h1>${t("listE")}</h1><p class="soft">${t("listEP")}</p><a class="btn main" href="#/">${t("seeOffers")}</a></div>`;
  return `<div class="wrap col"><div class="lead"><h1>${t("list")}</h1></div>${groups().map(([k, xs]) => `<section><h2 class="lh"><span class="dot" style="--c:${st(k).c}">${esc(storeOf(st(k)))}</span>${num(money(total(xs)))}</h2>${xs.map((x) => `<div class="li ${x.done ? "dn" : ""}"><button class="ck" role="checkbox" aria-checked="${x.done}" data-act="done" data-id="${x.id}" aria-label="${esc(nameOf(x))}"><span>${ic("ok")}</span></button>${pic(offerOf(x))}<div class="g"><b>${esc(nameOf(x))}</b><br><small class="soft">${esc(sizeOf(x.z))}, ${num(money(x.p))}${x.e < today() ? `, <span class="err">${t("ended")}</span>` : ""}</small></div>${qty(x.id, x.qty)}</div>`).join("")}</section>`).join("")}
  <div class="sum"><p class="t"><span>${t("total")}</span><span>${num(money(total(l)))} ${t("sar")}</span></p><p class="soft"><span>${t("saved")}</span>${num(money(total(l, "o") - total(l)))}</p><button class="btn main wide" data-act="shareList">${ic("share")}${t("shareL")}</button>${l.some((x) => x.done) ? `<button class="btn wide" data-act="clearDone">${t("clearDone")}</button>` : ""}</div></div>`;
}
const langBtns = () => `<div class="seg">${Object.entries(LANGS).map(([k, v]) => `<button class="chip" lang="${k}" data-act="lang" data-v="${k}" aria-pressed="${lang === k}">${v[0]}</button>`).join("")}</div>`;
function morePage() {
  const me = S.d.me, own = me.role === "owner", th = recall("of-theme") || "auto";
  return `<div class="wrap col"><div class="lead"><h1>${esc(me.name)}</h1><p>${own ? t("owner") : t("validTo", { d: date(me.expires) })}</p></div>
  ${own ? `<div class="rows"><a class="row" href="#/members" style="text-decoration:none"><span class="g"><b>${t("members")}</b></span>${ic("more")}</a><a class="row" href="#/photos" style="text-decoration:none"><span class="g"><b>${t("photos")}</b><small>${photoCount()}</small></span>${ic("tag")}</a></div>
  <section class="sec"><h2>${t("sell")}</h2><form data-form="settings"><label class="f">${t("contact")}<input name="contact" inputmode="tel" dir="ltr" maxlength="20" value="${esc(S.d.contact)}"><small>${t("contactH")}</small></label><label class="f">${t("priceL")}<input name="price" maxlength="120" value="${esc(S.d.price)}"><small>${t("priceH")}</small></label><p class="err" role="alert"></p><button class="btn">${t("save")}</button></form></section>` : ""}
  <section class="sec"><h2>${t("lang")}</h2>${langBtns()}</section>
  <section class="sec"><h2>${t("theme")}</h2><div class="seg">${["auto", "light", "dark"].map((k) => chip("theme", k, t("t_" + k), th === k)).join("")}</div></section>
  <section class="sec"><h2>${t("about")}</h2><ul><li>${t("a1")}</li><li>${t("a2")}</li><li>${t("a3")}</li></ul></section>
  <section class="sec"><h2>${t("changeP")}</h2><form data-form="password"><input name="u" autocomplete="username" value="${esc(me.username)}" hidden><label class="f">${t("oldP")}<input name="old" type="password" autocomplete="current-password" required></label><label class="f">${t("newP")}<input name="new" type="password" autocomplete="new-password" minlength="10" required><small>${t("passH")}</small></label><p class="err" role="alert"></p><button class="btn">${t("changeP")}</button></form></section>
  <section class="sec"><button class="btn no" data-act="logout">${t("logout")}</button><p class="soft" style="margin-top:1rem">${t("updated", { d: date(S.d.updated) })}, ${t("version")} ${VERSION}</p></section></div>`;
}
export function goods() { const m = new Map(); for (const o of S.d.offers) m.has(o.pid) || m.set(o.pid, o); return [...m.values()]; }
export const photoCount = () => { const g = goods(); return t("photoN", { a: int(g.filter((o) => S.d.photos[o.pid]).length), b: int(g.length) }); };

// ---------- খুলে দেখা ----------
export function sheet(html) { dlg.innerHTML = html; if (!dlg.open) { dlg.showModal(); history.pushState({ dlg: 1 }, ""); } dlg.scrollTop = 0; }
export function closeSheet() { if (dlg.open) history.back(); }
dlg.addEventListener("cancel", (e) => { e.preventDefault(); closeSheet(); });
dlg.addEventListener("click", (e) => { if (e.target === dlg) closeSheet(); });
export const xBtn = () => `<button class="x" data-act="close" aria-label="${t("close")}">${ic("x")}</button>`;
function detail(o) {
  const s = st(o.s), v = versus(o, S.d.mine), u = unit(o), L = inList(o.id), src = S.d.photos[o.pid]?.[1];
  const others = S.live.filter((x) => x.n === o.n && x.u === o.u && x.id !== o.id && unit(x) != null).concat(u != null ? [o] : []).sort((a, b) => unit(a) - unit(b));
  const warn = [o.m && `<b>${t("member")}.</b> ${t("memberP")}`, o.l && `<b>${t("limit")}.</b> ${t("limitP")}`, s.note && `<b>${t("bulk")}.</b> ${esc(noteOf(s))}`].filter(Boolean);
  sheet(`<div class="big">${xBtn()}${pic(o, false)}${tag(o)}</div><div class="body"><div><h2>${esc(nameOf(o))}</h2><p class="soft">${esc(sizeOf(o.z))}</p></div>
  <div class="facts"><span>${t("was")} <s class="num">${money(o.o)}</s></span>${u != null ? `<span>${t("unitP", { u: U(o.u) })} <b class="num">${money(u)}</b></span>` : ""}<span class="dot" style="--c:${s.c}"><b>${esc(storeOf(s))}</b></span><span>${o.e === today() ? t("today") : t("until", { d: date(o.e) })}</span><span>${t("page", { n: int(o.g) })}</span></div>
  ${v ? `<p class="mine ${v.d < -.005 ? "" : "hi"}">${versusText(v)}<small>${t("yourLast")}: ${num(money(v.m.u))} / ${U(o.u)}, ${esc(sizeOf(v.m.z))} ${num(money(v.m.p))}, ${date(v.m.d)}</small></p>` : ""}
  ${warn.length ? `<ul class="warn">${warn.map((w) => `<li>${w}</li>`).join("")}</ul>` : ""}
  ${others.length > 1 ? `<div><h3>${t("elsewhere")}</h3><div class="rows">${others.map((x, i) => `<button class="row" data-act="open" data-id="${x.id}" ${x === o ? 'aria-current="true"' : ""}><span class="g"><span class="dot" style="--c:${st(x.s).c}">${x === o ? `<b>${esc(storeOf(st(x.s)))}</b>` : esc(storeOf(st(x.s)))}</span><small>${esc(sizeOf(x.z))}, ${num(money(x.p))}${i ? "" : `, ${t("cheapest")}`}</small></span><b class="num">${money(unit(x))}</b><small>/ ${U(x.u)}</small></button>`).join("")}</div></div>` : ""}
  <p class="lc">${src === "off" ? t("offImg") : src ? "" : t("drawn")}</p>
  <div class="act">${qty(L ? o.id : "new", L ? L.qty : S.qty)}<button class="btn ${L ? "" : "main"}" data-act="toggle" data-id="${o.id}">${L ? ic("ok") + t("inList") : t("add")}</button></div></div>`);
}

// ---------- তালিকা রাখা ----------
let saveT; const dirty = () => "of-list:" + S.d.me.username;
function saveList() { keep(dirty(), JSON.stringify(S.d.list)); clearTimeout(saveT); saveT = setTimeout(pushList, 500); }
async function pushList() { const sent = JSON.stringify(S.d.list); try { await call("PUT", "list", { list: S.d.list }); if (recall(dirty()) === sent) keep(dirty(), null); store(S.d); } catch (e) { if (e.status === 401) location.reload(); } }
addEventListener("online", () => S.d && recall(dirty()) && pushList());
const offer = (id) => S.d.offers.find((o) => o.id === id);
function toggle(id, n) {
  if (inList(id)) { S.d.list = S.d.list.filter((x) => x.id !== id); toast(t("removed")); }
  else { const o = offer(id); S.d.list.push({ id, n: o.n, x: o.x, r: o.r, z: o.z, s: o.s, p: o.p, o: o.o, e: o.e, qty: n, done: false }); toast(t("added")); }
  saveList();
}
function marks() { // পুরো পাতা না এঁকে শুধু যোগ-চিহ্ন আর গোনা বদলানো
  for (const b of app.querySelectorAll(".plus")) { const on = !!inList(b.dataset.id); b.setAttribute("aria-pressed", on); b.firstChild.innerHTML = ic(on ? "ok" : "plus"); b.setAttribute("aria-label", t(on ? "inList" : "add") + ": " + nameOf(offer(b.dataset.id))); }
  const n = $("nav .bdg"); if (n) { n.hidden = !S.d.list.length; n.textContent = int(S.d.list.length); }
}
export async function send(text) {
  if (navigator.share) { try { return await navigator.share({ text }); } catch (e) { if (e.name === "AbortError") return; } }
  open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
}

// ---------- পাতা ----------
const route = () => location.hash.replace(/^#\//, "") || "home";
const NAV = [["home", "", "tag", "offers"], ["compare", "compare", "scale", "compare"], ["list", "list", "list", "list"], ["more", "more", "more", "more"]];
export function draw(keepY = false) {
  if (!S.d) return;
  const y = scrollY, r = route(), own = S.d.me.role === "owner";
  const page = r === "compare" ? comparePage() : r === "list" ? listPage() : r === "more" ? morePage() : own && r === "members" ? membersPage() : own && r === "photos" ? photosPage() : home();
  const cur = ["members", "photos"].includes(r) ? "more" : r;
  app.innerHTML = `<header class="top"><div class="wrap"><a class="brand" href="#/">${t("app")}</a><form class="find" role="search" data-form="find">${ic("find")}<input type="search" name="q" enterkeyhint="search" autocomplete="off" aria-label="${t("find")}" placeholder="${t("find")}" value="${esc(S.q)}"><button type="button" data-act="clearq" aria-label="${t("clear")}" ${S.q ? "" : "hidden"}>${ic("x")}</button></form></div></header>
  ${S.offline ? `<p class="off">${t("offline")}</p>` : ""}<main>${page}</main>
  <nav aria-label="${t("app")}">${NAV.map(([k, h, i, l]) => `<a href="#/${h}" ${cur === k ? 'aria-current="page"' : ""}>${ic(i)}<span>${t(l)}</span>${k === "list" ? `<span class="bdg" ${S.d.list.length ? "" : "hidden"}>${int(S.d.list.length)}</span>` : ""}</a>`).join("")}</nav>`;
  scrollTo(0, keepY ? y : 0);
}
function refilter() { // খোঁজার ঘর ও চিপের জায়গা ঠিক রেখে ফল বদলানো
  if (route() !== "home") { location.hash = "#/"; return; }
  const xs = [...app.querySelectorAll(".chips")].map((c) => c.scrollLeft), inp = document.activeElement?.name === "q", y = scrollY, stuck = $(".flt")?.getBoundingClientRect().top <= 70;
  S.n = 40; $("main").innerHTML = home(); $(".find button").hidden = !S.q;
  app.querySelectorAll(".chips").forEach((c, i) => (c.scrollLeft = xs[i] || 0));
  if (inp) $(".find input").focus({ preventScroll: true });
  const f = $(".flt"); scrollTo(0, S.q || S.cat || S.store || S.stock ? 0 : stuck && f ? f.offsetTop - 60 : Math.min(y, 0));
}
function gate(state, err = "") {
  const su = !state.ready, wa = (state.contact || "").replace(/\D/g, "");
  app.innerHTML = `<div class="gate"><div class="sh">${[["oil", "oil"], ["rice", "rice"], ["milktin", "dairy"]].map(([a, c], i) => art(a, c, "0" + i)).join("")}</div><div class="bx"><div><h1>${t(su ? "setupT" : "app")}</h1><p class="soft">${t(su ? "setupP" : "tagline")}</p></div>
  ${su && !state.codeSet ? `<p>${t("noCode")}</p><button class="btn main" data-act="reload">${t("retry")}</button>` : `<form data-form="${su ? "setup" : "login"}">${su ? `<label class="f">${t("code")}<input name="code" type="password" autocomplete="off" required><small>${t("codeH")}</small></label>` : ""}
  <label class="f">${t("user")}<input name="user" autocomplete="username" autocapitalize="none" spellcheck="false" dir="ltr" pattern="[a-zA-Z0-9._\\-]{3,40}" required>${su ? `<small>${t("userH")}</small>` : ""}</label>
  <label class="f">${t("pass")}<input name="pass" type="password" autocomplete="${su ? "new" : "current"}-password" ${su ? 'minlength="10"' : ""} required>${su ? `<small>${t("passH")}</small>` : ""}</label><p class="err" role="alert">${esc(err)}</p><button class="btn main">${t(su ? "start" : "login")}</button></form>`}
  ${!su && (wa || state.price) ? `<div class="ask"><h2>${t("want")}</h2>${state.price ? `<p>${esc(state.price)}</p>` : ""}${wa ? `<a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">${t("ask")}</a>` : ""}</div>` : ""}${langBtns()}</div></div>`;
  S.gate = state;
}
export async function boot() {
  try {
    const { d, offline } = await load(); S.d = d; S.offline = offline;
    const m = recall(dirty()); if (m) try { d.list = JSON.parse(m); if (!offline) pushList(); } catch {}
    S.live = d.offers.filter((o) => o.e >= today()); S.cmp = compare(S.live); draw();
  } catch (e) {
    S.d = null;
    try { gate(await call("GET", "state")); } catch { app.innerHTML = `<div class="void"><h1>${t("app")}</h1><p>${t("x_offline")}</p><button class="btn main" data-act="reload">${t("retry")}</button></div>`; }
  }
}

const ACT = {
  open: (id) => { S.qty = 1; S.open = id; detail(offer(id)); }, close: closeSheet,
  quick: (id) => { toggle(id, 1); marks(); }, toggle: (id) => { toggle(id, S.qty); detail(offer(id)); marks(); },
  inc: (id) => step(id, 1), dec: (id) => step(id, -1),
  done: (id) => { const x = inList(id); x.done = !x.done; saveList(); draw(true); },
  clearDone: () => { S.d.list = S.d.list.filter((x) => !x.done); saveList(); draw(true); },
  shareList: () => send(groups().map(([k, xs]) => `*${storeOf(st(k))}*\n` + xs.map((x) => `${x.done ? "✓ " : "- "}${nameOf(x)}, ${sizeOf(x.z)} × ${int(x.qty)} = ${money(x.p * x.qty)}`).join("\n")).join("\n\n") + `\n\n${t("total")}: ${money(total(S.d.list))} ${t("sar")}`),
  cat: (_, v) => { S.cat = v; S.stock = false; refilter(); }, store: (_, v) => { S.store = v; refilter(); }, stock: () => { S.stock = !S.stock; S.cat = ""; refilter(); },
  reset: () => { S.q = S.cat = S.store = ""; S.stock = false; $(".find input").value = ""; refilter(); }, clearq: () => { S.q = ""; $(".find input").value = ""; refilter(); $(".find input").focus(); },
  more: () => { S.n += 40; const y = scrollY; $("#res").innerHTML = results(); scrollTo(0, y); },
  lang: (_, v) => { setLang(v); S.d ? draw(true) : gate(S.gate); }, theme: (_, v) => { keep("of-theme", v === "auto" ? null : v); theme(); draw(true); },
  reload: () => location.reload(),
  logout: async () => { try { await call("POST", "logout"); } catch (e) { if (e.code === "offline") return toast(errText(e)); } keep(dirty(), null); await forget(); location.hash = ""; location.reload(); },
  ...ownerActs,
};
function step(id, by) {
  if (id === "new") { S.qty = Math.min(999, Math.max(1, S.qty + by)); return detail(offer(S.open)); }
  const x = inList(id); if (!x) return;
  if (x.qty + by < 1) toggle(id); else { x.qty = Math.min(999, x.qty + by); saveList(); }
  dlg.open ? (detail(offer(id)), marks()) : draw(true);
}
document.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (b) ACT[b.dataset.act]?.(b.dataset.id, b.dataset.v, b); });
document.addEventListener("change", (e) => { const k = e.target.dataset.ch; if (k === "sort") { S.sort = e.target.value; S.n = 40; $("#res").innerHTML = results(); } else if (k) ACT[k]?.(e.target.dataset.id, e.target.value, e.target); });
let qt; document.addEventListener("input", (e) => { if (e.target.name === "q") { clearTimeout(qt); qt = setTimeout(() => { S.q = e.target.value.trim(); refilter(); }, 180); } });
document.addEventListener("submit", async (e) => {
  e.preventDefault(); const f = e.target, k = f.dataset.form, v = Object.fromEntries(new FormData(f)), er = $(".err", f), btn = $("button:not([type])", f);
  if (k === "find") { clearTimeout(qt); S.q = v.q.trim(); refilter(); return $("input", f)?.blur(); }
  er.textContent = ""; btn.disabled = true;
  try {
    if (k === "login" || k === "setup") { const u = v.user.trim().toLowerCase(); await call("POST", k, { username: u, code: v.code, key: await deriveKey(u, v.pass) }); return await boot(); }
    if (k === "password") { const u = S.d.me.username; await call("POST", "password", { oldKey: await deriveKey(u, v.old), newKey: await deriveKey(u, v.new) }); f.reset(); toast(t("changed")); }
    else if (k === "settings") { await call("PUT", "settings", { contact: v.contact.replace(/[\s-]/g, ""), price: v.price }); S.d.contact = v.contact; S.d.price = v.price; toast(t("savedOk")); }
    else await ACT["form_" + k](v);
  } catch (x) { er.textContent = errText(x); }
  btn.disabled = false;
});
addEventListener("popstate", () => { if (dlg.open) { dlg.close(); S.open = null; if (route() === "list") draw(true); } });
addEventListener("hashchange", () => { stopSearch(); draw(); });
function theme() { const v = recall("of-theme"); v ? (document.documentElement.dataset.theme = v) : delete document.documentElement.dataset.theme; }
theme(); setLang(recall("of-lang") || "bn"); boot();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
