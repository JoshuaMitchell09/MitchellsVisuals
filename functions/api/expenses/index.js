import { json, readJson, cleanExpense } from "../_db.js";

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare("SELECT * FROM expenses ORDER BY date DESC, id DESC").all();
  return json(results);
}

export async function onRequestPost({ env, request }) {
  const b = await readJson(request);
  if (!b) return json({ error: "Datos inválidos." }, 400);
  const { errors, value: v } = cleanExpense(b);
  if (errors.length) return json({ error: errors.join(" ") }, 400);
  const row = await env.DB.prepare("INSERT INTO expenses (date, category, description, amount, currency, invoice_id, method, recurring) VALUES (?,?,?,?,?,?,?,?) RETURNING *")
    .bind(v.date, v.category, v.description, v.amount, v.currency, v.invoice_id, v.method, v.recurring).first();
  return json(row, 201);
}
