/* Enlace público de una factura en PDF (el que va en el mensaje de WhatsApp).
   Solo funciona con el token exacto (24 caracteres aleatorios); no se puede listar ni adivinar. */
import { ensureSchema } from "../api/_db.js";

const notFound = () => new Response("Factura no encontrada.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" } });

export async function onRequestGet({ env, params }) {
  const token = String(params.token || "");
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token) || !env.DB) return notFound();
  await ensureSchema(env.DB);
  const row = await env.DB.prepare("SELECT filename, pdf FROM invoice_files WHERE token = ?").bind(token).first();
  if (!row) return notFound();
  const ascii = row.filename.replace(/[^\x20-\x7e]/g, "").replace(/"/g, "");
  return new Response(new Uint8Array(row.pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(row.filename)}`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
