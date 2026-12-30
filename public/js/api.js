const DATA = "of-data";
export class ApiError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }
export async function call(method, path, body) {
  const bin = body instanceof Blob; let r;
  try { r = await fetch("/api/" + path, { method, credentials: "same-origin", headers: body ? { "content-type": bin ? body.type : "application/json" } : {}, body: bin ? body : body ? JSON.stringify(body) : undefined }); }
  catch { throw new ApiError("offline", 0); }
  const j = await r.json().catch(() => ({ error: "server" }));
  if (!r.ok) throw new ApiError(j.error || "server", r.status);
  return j;
}
export async function cached() { try { return await (await (await caches.open(DATA)).match("/offline"))?.json(); } catch { return null; } }
export async function forget() { try { await caches.delete(DATA); } catch {} }
export async function store(d) { try { await (await caches.open(DATA)).put("/offline", new Response(JSON.stringify(d))); } catch {} }
export async function load() {
  try { const d = await call("GET", "data"); await store(d); return { d, offline: false }; }
  catch (e) { if (e.status === 401) { await forget(); throw e; } const c = await cached(); if (c) return { d: c, offline: true }; throw e; }
}
/** পাসওয়ার্ড ফোনেই শক্ত হ্যাশ হয়; সার্ভার আসল পাসওয়ার্ড দেখে না */
export async function deriveKey(username, password) {
  const enc = new TextEncoder(), k = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  return [...new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("offer:" + username), iterations: 310000 }, k, 256))].map((x) => x.toString(16).padStart(2, "0")).join("");
}
