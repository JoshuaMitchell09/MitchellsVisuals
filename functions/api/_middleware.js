/* =========================================================
   Seguridad de /api/* — solo entra quien sabe el código.
   - El código NO está en este archivo (el repositorio es público):
     se guarda como variable secreta en Cloudflare Pages:
       ADMIN_CODE   (Settings → Variables and Secrets → tipo "Secret")
     Debe tener al menos 8 caracteres.
   - Binding D1 (Settings → Bindings): nombre DB
   - Al acertar, el servidor da una cookie de sesión firmada (7 días).
   - Límite de intentos: 5 fallos por IP cada 15 min y 30 en total.
   ========================================================= */
import { ensureSchema, json } from "./_db.js";

const enc = new TextEncoder();
const MIN_CODE = 8;
const SESSION_DAYS = 7;
const COOKIE = "mv_session";

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const sha256 = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));

function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

async function hmacKey(env) {
  const raw = await sha256("mv-session-v1:" + env.ADMIN_CODE);
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function makeSession(env) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400;
  const body = `v1.${exp}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body));
  return `${body}.${b64u(sig)}`;
}

async function checkSession(token, env) {
  const p = (token || "").split(".");
  if (p.length !== 3 || p[0] !== "v1") return false;
  const exp = Number(p[1]);
  if (!(exp > Date.now() / 1000)) return false;
  const expect = b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(`v1.${exp}`)));
  return sameBytes(enc.encode(expect), enc.encode(p[2]));
}

const cookieOf = (req, name) => (req.headers.get("Cookie") || "").split(/;\s*/).map((c) => c.split("=")).find(([k]) => k === name)?.[1];
const setCookie = (value, maxAge, secure) =>
  `${COOKIE}=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;

async function login(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const win = Math.floor(Date.now() / 900000); // ventana de 15 minutos
  const rows = await env.DB.prepare("SELECT ip, fails FROM login_attempts WHERE win = ?").bind(win).all();
  const mine = rows.results.find((r) => r.ip === ip)?.fails || 0;
  const all = rows.results.reduce((s, r) => s + r.fails, 0);
  if (mine >= 5 || all >= 30) return json({ error: "Demasiados intentos. Espera 15 minutos e inténtalo de nuevo." }, 429);

  let body = null;
  try { body = await request.json(); } catch {}
  const code = String(body?.code ?? "");
  const ok = sameBytes(await sha256(code), await sha256(env.ADMIN_CODE));
  if (!ok) {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM login_attempts WHERE win < ?").bind(win - 4),
      env.DB.prepare("INSERT INTO login_attempts (ip, win, fails) VALUES (?, ?, 1) ON CONFLICT(ip, win) DO UPDATE SET fails = fails + 1").bind(ip, win),
    ]);
    await new Promise((r) => setTimeout(r, 400));
    return json({ error: "Código incorrecto." }, 401);
  }
  const secure = new URL(request.url).protocol === "https:";
  const res = json({ ok: true });
  res.headers.append("Set-Cookie", setCookie(await makeSession(env), SESSION_DAYS * 86400, secure));
  return res;
}

export async function onRequest(ctx) {
  const { request, env } = ctx;
  const path = new URL(request.url).pathname;
  if (!env.DB) return json({ error: "db", message: "Falta conectar la base de datos D1 (binding DB)." }, 503);
  if (!env.ADMIN_CODE || String(env.ADMIN_CODE).length < MIN_CODE)
    return json({ error: "config", message: `Falta configurar el código de acceso (ADMIN_CODE, mínimo ${MIN_CODE} caracteres).` }, 503);

  if (request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("Origin");
    if (origin && origin !== new URL(request.url).origin) return json({ error: "origin" }, 403);
  }
  await ensureSchema(env.DB);

  let res;
  if (path === "/api/login" && request.method === "POST") res = await login(request, env);
  else if (path === "/api/logout" && request.method === "POST") {
    res = json({ ok: true });
    res.headers.append("Set-Cookie", setCookie("", 0, new URL(request.url).protocol === "https:"));
  } else {
    if (!(await checkSession(cookieOf(request, COOKIE), env))) return json({ error: "auth", message: "Ingresa tu código." }, 401);
    res = await ctx.next();
  }
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", "no-store");
  out.headers.set("X-Content-Type-Options", "nosniff");
  return out;
}
