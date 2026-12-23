/* Datos del negocio para el encabezado de las facturas (se guardan en D1, no en el código público). */
import { json, readJson, TYPES } from "./_db.js";

// El catálogo se guarda como JSON limpio: [{ type, name, price }]
function cleanCatalog(v) {
  let arr = v;
  if (typeof v === "string") { try { arr = JSON.parse(v || "[]"); } catch { return null; } }
  if (!Array.isArray(arr)) return null;
  return JSON.stringify(arr.slice(0, 80).map((x) => ({
    type: TYPES.includes(x?.type) ? x.type : "Otro",
    name: String(x?.name ?? "").trim().slice(0, 160),
    price: Math.max(0, Math.round((Number(x?.price) || 0) * 100) / 100),
  })).filter((x) => x.name));
}

const KEYS = ["business_name", "owner_name", "tax_id", "phone", "email", "address", "payment_info", "invoice_note", "catalog"];
const MAX = { catalog: 20000 };

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const out = Object.fromEntries(KEYS.map((k) => [k, ""]));
  for (const r of results) if (KEYS.includes(r.key)) out[r.key] = r.value || "";
  return json(out);
}

export async function onRequestPut({ env, request }) {
  const b = await readJson(request);
  if (!b || typeof b !== "object") return json({ error: "Datos inválidos." }, 400);
  if ("catalog" in b) { const c = cleanCatalog(b.catalog); if (c === null) return json({ error: "Catálogo inválido." }, 400); b.catalog = c; }
  const stmts = KEYS.filter((k) => k in b).map((k) =>
    env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, String(b[k] ?? "").slice(0, MAX[k] || 1500)));
  if (stmts.length) await env.DB.batch(stmts);
  return onRequestGet({ env });
}
