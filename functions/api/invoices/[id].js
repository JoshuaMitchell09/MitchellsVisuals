import { json, readJson, cleanInvoice, parseInvoice } from "../_db.js";

const idOf = (params) => { const n = Number(params.id); return Number.isInteger(n) && n > 0 ? n : null; };

export async function onRequestGet({ env, params }) {
  const id = idOf(params); if (!id) return json({ error: "No encontrada." }, 404);
  const row = await env.DB.prepare("SELECT * FROM invoices WHERE id = ?").bind(id).first();
  return row ? json(parseInvoice(row)) : json({ error: "No encontrada." }, 404);
}

export async function onRequestPut({ env, params, request }) {
  const id = idOf(params); if (!id) return json({ error: "No encontrada." }, 404);
  const b = await readJson(request);
  if (!b) return json({ error: "Datos inválidos." }, 400);
  const { errors, value: v } = cleanInvoice(b);
  if (errors.length) return json({ error: errors.join(" ") }, 400);
  const row = await env.DB.prepare(`UPDATE invoices SET client=?, client_email=?, client_tax_id=?, client_phone=?, issue_date=?, due_date=?, currency=?, items=?, tax_rate=?, discount=?, subtotal=?, tax=?, total=?, status=?, paid_date=?, notes=?, updated_at=datetime('now')
    WHERE id=? RETURNING *`)
    .bind(v.client, v.client_email, v.client_tax_id, v.client_phone, v.issue_date, v.due_date, v.currency, v.items, v.tax_rate, v.discount, v.subtotal, v.tax, v.total, v.status, v.paid_date, v.notes, id)
    .first();
  return row ? json(parseInvoice(row)) : json({ error: "No encontrada." }, 404);
}

export async function onRequestDelete({ env, params }) {
  const id = idOf(params); if (!id) return json({ error: "No encontrada." }, 404);
  const [r] = await env.DB.batch([
    env.DB.prepare("DELETE FROM invoices WHERE id = ?").bind(id),
    env.DB.prepare("UPDATE expenses SET invoice_id = NULL WHERE invoice_id = ?").bind(id),
    env.DB.prepare("DELETE FROM invoice_files WHERE invoice_id = ?").bind(id),
  ]);
  return r.meta.changes ? json({ ok: true }) : json({ error: "No encontrada." }, 404);
}
