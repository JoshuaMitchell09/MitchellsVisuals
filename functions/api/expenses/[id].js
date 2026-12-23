import { json, readJson, cleanExpense } from "../_db.js";

const idOf = (params) => { const n = Number(params.id); return Number.isInteger(n) && n > 0 ? n : null; };

export async function onRequestPut({ env, params, request }) {
  const id = idOf(params); if (!id) return json({ error: "No encontrado." }, 404);
  const b = await readJson(request);
  if (!b) return json({ error: "Datos inválidos." }, 400);
  const { errors, value: v } = cleanExpense(b);
  if (errors.length) return json({ error: errors.join(" ") }, 400);
  const row = await env.DB.prepare("UPDATE expenses SET date=?, category=?, description=?, amount=?, currency=?, invoice_id=?, method=?, recurring=? WHERE id=? RETURNING *")
    .bind(v.date, v.category, v.description, v.amount, v.currency, v.invoice_id, v.method, v.recurring, id).first();
  return row ? json(row) : json({ error: "No encontrado." }, 404);
}

export async function onRequestDelete({ env, params }) {
  const id = idOf(params); if (!id) return json({ error: "No encontrado." }, 404);
  const r = await env.DB.prepare("DELETE FROM expenses WHERE id = ?").bind(id).run();
  return r.meta.changes ? json({ ok: true }) : json({ error: "No encontrado." }, 404);
}
