/* Guarda el PDF de una factura y devuelve un enlace público difícil de adivinar
   (https://.../f/<token>) para mandarlo dentro del mensaje de WhatsApp.
   Cada factura tiene un solo enlace: si la vuelves a enviar, se actualiza el PDF y el enlace sigue igual. */
import { json, readJson } from "./_db.js";

const newToken = () => {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export async function onRequestPost({ env, request }) {
  const b = await readJson(request);
  const id = Number(b && b.id);
  if (!Number.isInteger(id) || id < 1) return json({ error: "Factura inválida." }, 400);
  const pdf = typeof b.pdf === "string" ? b.pdf : "";
  if (!pdf || pdf.length > 1_800_000 || !/^[A-Za-z0-9+/=]+$/.test(pdf) || !atob(pdf.slice(0, 8)).startsWith("%PDF")) return json({ error: "El PDF no es válido." }, 400);
  const inv = await env.DB.prepare("SELECT id, number, client FROM invoices WHERE id = ?").bind(id).first();
  if (!inv) return json({ error: "No encontrada." }, 404);

  const bin = atob(pdf), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const filename = `Factura ${inv.number} - ${inv.client}`.replace(/[\\/:*?"<>|\r\n]+/g, "").slice(0, 80) + ".pdf";
  const prev = await env.DB.prepare("SELECT token FROM invoice_files WHERE invoice_id = ?").bind(id).first();
  const token = prev ? prev.token : newToken();
  await env.DB.prepare(`INSERT INTO invoice_files (invoice_id, token, filename, pdf, updated_at) VALUES (?,?,?,?,datetime('now'))
    ON CONFLICT(invoice_id) DO UPDATE SET filename=excluded.filename, pdf=excluded.pdf, updated_at=excluded.updated_at`)
    .bind(id, token, filename, bytes.buffer).run();
  return json({ ok: true, url: `${new URL(request.url).origin}/f/${token}` });
}
