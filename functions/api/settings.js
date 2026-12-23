/* Datos del negocio para el encabezado de las facturas (se guardan en D1, no en el código público). */
import { json, readJson } from "./_db.js";

const KEYS = ["business_name", "owner_name", "tax_id", "phone", "email", "address", "payment_info", "invoice_note"];

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const out = Object.fromEntries(KEYS.map((k) => [k, ""]));
  for (const r of results) if (KEYS.includes(r.key)) out[r.key] = r.value || "";
  return json(out);
}

export async function onRequestPut({ env, request }) {
  const b = await readJson(request);
  if (!b || typeof b !== "object") return json({ error: "Datos inválidos." }, 400);
  const stmts = KEYS.filter((k) => k in b).map((k) =>
    env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, String(b[k] ?? "").slice(0, 1500)));
  if (stmts.length) await env.DB.batch(stmts);
  return onRequestGet({ env });
}
