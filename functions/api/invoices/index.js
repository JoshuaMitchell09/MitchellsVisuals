import { json, readJson, cleanInvoice, parseInvoice } from "../_db.js";

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare("SELECT * FROM invoices ORDER BY issue_date DESC, id DESC").all();
  return json(results.map(parseInvoice));
}

export async function onRequestPost({ env, request }) {
  const b = await readJson(request);
  if (!b) return json({ error: "Datos inválidos." }, 400);
  const { errors, value: v } = cleanInvoice(b);
  if (errors.length) return json({ error: errors.join(" ") }, 400);
  // Número consecutivo por año: MV-2026-001
  const year = v.issue_date.slice(0, 4);
  const last = await env.DB.prepare("SELECT number FROM invoices WHERE number LIKE ? ORDER BY id DESC LIMIT 1").bind(`MV-${year}-%`).first();
  const seq = last ? parseInt(last.number.split("-")[2], 10) + 1 : 1;
  const number = `MV-${year}-${String(seq).padStart(3, "0")}`;
  const row = await env.DB.prepare(`INSERT INTO invoices (number, client, client_email, client_tax_id, client_phone, issue_date, due_date, currency, items, tax_rate, discount, subtotal, tax, total, status, paid_date, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *`)
    .bind(number, v.client, v.client_email, v.client_tax_id, v.client_phone, v.issue_date, v.due_date, v.currency, v.items, v.tax_rate, v.discount, v.subtotal, v.tax, v.total, v.status, v.paid_date, v.notes)
    .first();
  return json(parseInvoice(row), 201);
}
