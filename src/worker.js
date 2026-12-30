import { DurableObject } from "cloudflare:workers";
import * as D from "../data/index.js";
import { build, cleanList, isDate, today } from "../public/js/core.js";

const COOKIE = "__Host-offer", DAY = 86400000, SESSION_DAYS = 90, DEVICES = 2, PHOTO_MAX = 200_000;
const FEED = build(D.offers, D.products, D.stores), PIDS = new Set(FEED.offers.map((o) => o.pid));
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => hex(await crypto.subtle.digest("SHA-256", typeof s === "string" ? enc.encode(s) : s));
async function same(a, b) { // সময় মেপে অনুমান ঠেকাতে হ্যাশ করে তুলনা
  const [x, y] = await Promise.all([sha(String(a)), sha(String(b))]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
// পাসওয়ার্ড ফোনেই একবার শক্ত হ্যাশ হয়; আসল পাসওয়ার্ড সার্ভারে পৌঁছায় না
async function hashKey(key, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 20000 }, k, 256));
}
const over = (u) => u.role !== "owner" && u.expires < today();

export class Store extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS users(username TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL, role TEXT NOT NULL, name TEXT NOT NULL, expires TEXT NOT NULL, made INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, username TEXT NOT NULL, at INTEGER NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts(who TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS lists(username TEXT PRIMARY KEY, doc TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY, type TEXT NOT NULL, src TEXT NOT NULL, v TEXT NOT NULL, bytes BLOB NOT NULL);
    `);
  }
  meta(k) { return this.sql.exec("SELECT v FROM meta WHERE k=?", k).toArray()[0]?.v || ""; }
  setMeta(k, v) { this.sql.exec("INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, v); }
  user(name) { return this.sql.exec("SELECT * FROM users WHERE username=?", name).toArray()[0]; }
  ready() { return this.sql.exec("SELECT COUNT(*) n FROM users").one().n > 0; }
  tooMany(who) {
    this.sql.exec("DELETE FROM attempts WHERE at<?", Date.now() - 15 * 60000);
    return this.sql.exec("SELECT COUNT(*) n FROM attempts WHERE who=?", who).one().n >= 8;
  }
  failed(who) { this.sql.exec("INSERT INTO attempts VALUES(?,?)", who, Date.now()); }
  async session(u) {
    const token = randomHex(32), id = await sha(token), now = Date.now();
    this.sql.exec("DELETE FROM sessions WHERE expires<?", now);
    // এক অ্যাকাউন্ট অনেকে মিলে চালানো ঠেকাতে গ্রাহকের সর্বশেষ ২টি ফোনই চালু থাকে
    if (u.role !== "owner") this.sql.exec("DELETE FROM sessions WHERE username=? AND token NOT IN (SELECT token FROM sessions WHERE username=? ORDER BY at DESC LIMIT ?)", u.username, u.username, DEVICES - 1);
    this.sql.exec("INSERT INTO sessions VALUES(?,?,?,?)", id, u.username, now, now + SESSION_DAYS * DAY);
    return token;
  }
  async who(token) {
    if (!token) return null;
    const r = this.sql.exec("SELECT u.username,u.role,u.name,u.expires FROM sessions s JOIN users u ON u.username=s.username WHERE s.token=? AND s.expires>?", await sha(token), Date.now()).toArray()[0];
    return !r || over(r) ? null : r;
  }
  async state() { return { ready: this.ready(), contact: this.meta("contact"), price: this.meta("price") }; }
  async setup(b, codeOk, ip) {
    if (this.tooMany(ip)) return { error: "too_many", status: 429 };
    if (!codeOk) { this.failed(ip); return { error: "bad_code", status: 403 }; }
    const salt = randomHex(16), h = await hashKey(b.key, salt);
    if (this.ready()) return { error: "already_setup", status: 409 };
    this.sql.exec("INSERT INTO users VALUES(?,?,?,?,?,?,?)", b.username, salt, h, "owner", b.username, "9999-12-31", Date.now());
    return { token: await this.session({ username: b.username, role: "owner" }) };
  }
  async login(b, ip) {
    if (this.tooMany(ip)) return { error: "too_many", status: 429 };
    this.failed(ip); // আগে গোনা, যাতে একসঙ্গে অনেক চেষ্টায় সীমা এড়ানো না যায়
    const u = this.user(b.username), got = await hashKey(b.key, u?.salt || "x");
    if (!u || !(await same(got, u.hash))) return { error: "bad_login", status: 401 };
    this.sql.exec("DELETE FROM attempts WHERE who=?", ip);
    if (over(u)) return { error: "expired", status: 402 };
    return { token: await this.session(u) };
  }
  async logout(token) { if (token) this.sql.exec("DELETE FROM sessions WHERE token=?", await sha(token)); }
  async password(username, oldKey, newKey, ip) {
    if (this.tooMany(ip)) return { error: "too_many", status: 429 };
    const u = this.user(username);
    if (!(await same(await hashKey(oldKey, u.salt), u.hash))) { this.failed(ip); return { error: "bad_login", status: 403 }; }
    const salt = randomHex(16);
    this.sql.exec("UPDATE users SET salt=?, hash=? WHERE username=?", salt, await hashKey(newKey, salt), username);
    this.sql.exec("DELETE FROM sessions WHERE username=?", username);
    return { token: await this.session(u) };
  }
  data(me) {
    const photos = Object.fromEntries(this.sql.exec("SELECT id,v,src FROM photos").toArray().map((p) => [p.id, [p.v, p.src]]));
    const own = me.role === "owner", l = this.sql.exec("SELECT doc FROM lists WHERE username=?", me.username).toArray()[0];
    return { me: { username: me.username, name: me.name, role: me.role, expires: own ? null : me.expires }, photos, list: l ? JSON.parse(l.doc) : [], ...(own && { contact: this.meta("contact"), price: this.meta("price") }) };
  }
  saveList(username, l) { this.sql.exec("INSERT INTO lists VALUES(?,?) ON CONFLICT(username) DO UPDATE SET doc=excluded.doc", username, JSON.stringify(l)); }
  settings(b) { this.setMeta("contact", b.contact); this.setMeta("price", b.price); }

  members() { return this.sql.exec("SELECT username,name,expires,made FROM users WHERE role='member' ORDER BY expires DESC, made DESC").toArray(); }
  async saveMember(b) {
    const u = this.user(b.username);
    if (u?.role === "owner" || (b.isNew && u)) return { error: "taken", status: 409 };
    if (!u && !b.key) return { error: "invalid", status: 400 };
    if (b.key) {
      const salt = randomHex(16), h = await hashKey(b.key, salt);
      this.sql.exec("INSERT INTO users VALUES(?,?,?,?,?,?,?) ON CONFLICT(username) DO UPDATE SET salt=excluded.salt, hash=excluded.hash, name=excluded.name, expires=excluded.expires", b.username, salt, h, "member", b.name, b.expires, Date.now());
      if (u) this.sql.exec("DELETE FROM sessions WHERE username=?", b.username);
    } else this.sql.exec("UPDATE users SET name=?, expires=? WHERE username=? AND role='member'", b.name, b.expires, b.username);
    return { ok: true };
  }
  dropMember(username) {
    if (this.user(username)?.role !== "member") return { error: "not_found", status: 404 };
    for (const t of ["sessions", "lists", "users"]) this.sql.exec(`DELETE FROM ${t} WHERE username=?`, username);
    return { ok: true };
  }
  async savePhoto(id, type, src, buf) {
    const v = (await sha(buf)).slice(0, 10);
    this.sql.exec("INSERT INTO photos VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET type=excluded.type, src=excluded.src, v=excluded.v, bytes=excluded.bytes", id, type, src, v, buf);
    return { ok: true, v };
  }
  photo(id) { return this.sql.exec("SELECT type,bytes FROM photos WHERE id=?", id).toArray()[0] || null; }
  dropPhoto(id) { this.sql.exec("DELETE FROM photos WHERE id=?", id); }
}

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });
const cookie = (token, days = SESSION_DAYS) => ({ "set-cookie": `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${days * 86400}` });
const readCookie = (req) => (req.headers.get("cookie") || "").match(/(?:^|;\s*)__Host-offer=([a-f0-9]{64})/)?.[1] || null;
const isKey = (k) => typeof k === "string" && /^[a-f0-9]{64}$/.test(k);
const isUser = (u) => typeof u === "string" && /^[a-z0-9._-]{3,40}$/.test(u);
const isText = (s, n, min = 0) => typeof s === "string" && s.trim().length >= min && s.length <= n;
function sniff(b) {
  const s = (i, t) => [...t].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (s(0, "RIFF") && s(8, "WEBP")) return "image/webp";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  return b[0] === 0x89 && s(1, "PNG") ? "image/png" : null;
}

async function api(req, env, url) {
  const path = url.pathname.slice(5), m = req.method, store = env.STORE.get(env.STORE.idFromName("main"));
  const token = readCookie(req), ip = req.headers.get("cf-connecting-ip") || "local", photo = path.match(/^photo\/([a-f0-9]{16})$/)?.[1];
  const send = (r) => (r.error ? json({ error: r.error }, r.status) : json(r));
  if (m !== "GET" && req.headers.get("origin") !== url.origin) return json({ error: "origin" }, 403);
  if (Number(req.headers.get("content-length")) > 400_000) return json({ error: "too_big" }, 413);

  if (photo && m === "PUT") {
    const me = await store.who(token);
    if (me?.role !== "owner") return json({ error: me ? "owner_only" : "login" }, me ? 403 : 401);
    const buf = await req.arrayBuffer(), type = sniff(new Uint8Array(buf)), src = url.searchParams.get("src") === "off" ? "off" : "own";
    if (!type || !buf.byteLength || buf.byteLength > PHOTO_MAX || !PIDS.has(photo)) return json({ error: "photo" }, 400);
    return json(await store.savePhoto(photo, type, src, buf));
  }
  let b = {};
  if (m !== "GET") {
    const raw = await req.text();
    if (raw.length > 200_000) return json({ error: "too_big" }, 413);
    try { b = raw ? JSON.parse(raw) : {}; } catch { return json({ error: "invalid" }, 400); }
    if (!b || typeof b !== "object") return json({ error: "invalid" }, 400);
  }
  const finish = (r) => (r.error ? json({ error: r.error }, r.status) : json({ ok: true }, 200, cookie(r.token)));
  const codeSet = (env.SETUP_CODE || "").length >= 8;
  if (m === "GET" && path === "state") return json({ ...(await store.state()), codeSet });
  if (m === "POST" && path === "setup") {
    if (!codeSet) return json({ error: "no_code" }, 503);
    if (!isUser(b.username) || !isKey(b.key)) return json({ error: "invalid" }, 400);
    return finish(await store.setup(b, await same(b.code, env.SETUP_CODE), ip));
  }
  if (m === "POST" && path === "login") return isUser(b.username) && isKey(b.key) ? finish(await store.login(b, ip)) : json({ error: "bad_login" }, 401);

  const me = await store.who(token);
  if (!me) return json({ error: "login" }, 401);
  if (photo && m === "GET") {
    const p = await store.photo(photo);
    return p ? new Response(p.bytes, { headers: { "content-type": p.type, "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" } }) : json({ error: "not_found" }, 404);
  }
  if (m === "GET" && path === "data") return json({ ...FEED, ...(me.role === "owner" && { mine: D.mine }), ...(await store.data(me)) });
  if (m === "POST" && path === "logout") { await store.logout(token); return json({ ok: true }, 200, cookie("", 0)); }
  if (m === "POST" && path === "password") return isKey(b.oldKey) && isKey(b.newKey) ? finish(await store.password(me.username, b.oldKey, b.newKey, ip)) : json({ error: "invalid" }, 400);
  if (m === "PUT" && path === "list") { const l = cleanList(b.list); if (!l) return json({ error: "invalid" }, 400); await store.saveList(me.username, l); return json({ ok: true }); }

  if (me.role !== "owner") return json({ error: "owner_only" }, 403);
  if (photo && m === "DELETE") { await store.dropPhoto(photo); return json({ ok: true }); }
  if (m === "PUT" && path === "settings") {
    if (!isText(b.contact, 20) || !/^\+?\d*$/.test(b.contact) || !isText(b.price, 120)) return json({ error: "invalid" }, 400);
    await store.settings({ contact: b.contact, price: b.price.trim() }); return json({ ok: true });
  }
  if (m === "GET" && path === "members") return json({ members: await store.members() });
  if (m === "PUT" && path === "member") {
    if (!isUser(b.username) || !isText(b.name, 60, 1) || !isDate(b.expires) || (b.key != null && !isKey(b.key))) return json({ error: "invalid" }, 400);
    return send(await store.saveMember({ username: b.username, name: b.name.trim(), expires: b.expires, key: b.key, isNew: !!b.isNew }));
  }
  const drop = path.match(/^member\/([a-z0-9._-]{3,40})$/)?.[1];
  if (drop && m === "DELETE") return send(await store.dropMember(drop));
  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try { return await api(req, env, url); } catch (e) { console.error(e); return json({ error: "server" }, 500); }
  },
};
