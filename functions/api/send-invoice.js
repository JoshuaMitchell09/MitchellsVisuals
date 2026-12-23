/* Envía la factura por correo al cliente con el PDF adjunto.
   Funciona con UNO de estos servicios (configurado en Cloudflare Pages → Variables and Secrets):
     A) Brevo (sin dominio propio): Secret BREVO_API_KEY + Variable MAIL_FROM
        MAIL_FROM = "Mitchell Visuals <tu-correo@outlook.com>" (ese correo verificado en Brevo → Senders)
     B) Resend (con dominio propio): Secret RESEND_API_KEY + Variable MAIL_FROM
        MAIL_FROM = "Mitchell Visuals <facturas@tudominio.com>"
   El destinatario SIEMPRE es el correo guardado en la factura (no lo decide el navegador). */
import { json, readJson, parseInvoice, crToday } from "./_db.js";

const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;
const esc = (t = "") => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n, cur) => new Intl.NumberFormat("es-CR", { style: "currency", currency: cur, maximumFractionDigits: cur === "CRC" ? 0 : 2 }).format(n || 0);
const fmtDate = (d) => (d ? new Date(d + "T12:00:00Z").toLocaleDateString("es-CR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");

export async function onRequestPost({ env, request }) {
  if (!(env.BREVO_API_KEY || env.RESEND_API_KEY) || !env.MAIL_FROM) return json({ error: "El envío automático de correos no está configurado (falta BREVO_API_KEY o RESEND_API_KEY, y MAIL_FROM, en Cloudflare)." }, 503);
  const b = await readJson(request);
  const id = Number(b && b.id);
  if (!Number.isInteger(id) || id < 1) return json({ error: "Factura inválida." }, 400);
  const pdf = typeof b.pdf === "string" ? b.pdf : "";
  if (!pdf || pdf.length > 6_000_000 || !/^[A-Za-z0-9+/=]+$/.test(pdf) || !atob(pdf.slice(0, 8)).startsWith("%PDF")) return json({ error: "El PDF no es válido." }, 400);

  const inv = parseInvoice(await env.DB.prepare("SELECT * FROM invoices WHERE id = ?").bind(id).first());
  if (!inv) return json({ error: "No encontrada." }, 404);
  const to = (inv.client_email || "").trim();
  if (!EMAIL.test(to)) return json({ error: "La factura no tiene un correo de cliente válido. Escríbelo en «Correo» y guarda." }, 400);
  if (inv.status === "anulada") return json({ error: "Esta factura está anulada." }, 400);

  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const st = Object.fromEntries(results.map((r) => [r.key, r.value]));
  const brand = st.business_name || "Mitchell Visuals";
  const cur = inv.currency;
  // estado efectivo: "vencida" = enviada con fecha límite ya pasada
  const kind = inv.status === "enviada" && inv.due_date && inv.due_date < crToday() ? "vencida" : inv.status;
  const subject = kind === "pagada" ? `Comprobante de pago — Factura ${inv.number} — ${brand}`
    : kind === "anulada" ? `Factura ${inv.number} anulada — ${brand}`
    : kind === "vencida" ? `Recordatorio de pago — Factura ${inv.number} — ${brand}`
    : `Factura ${inv.number} — ${brand}`;
  const filename = `Factura ${inv.number} - ${inv.client}`.replace(/[\\/:*?"<>|\r\n]+/g, "").slice(0, 80) + ".pdf";
  const total = money(inv.total, cur);
  // párrafos del mensaje según el estado (mismo texto que en WhatsApp)
  const paras = kind === "pagada" ? [
      `✅ Confirmamos que recibimos tu pago de la factura ${inv.number}. ¡Muchas gracias!`,
      `Monto pagado: ${total}` + (inv.paid_date ? `\nFecha de pago: ${fmtDate(inv.paid_date)}` : ""),
      "Te adjunto la factura cancelada como comprobante.",
      "Fue un gusto trabajar contigo. ¡Aquí estoy para el próximo proyecto!",
    ] : kind === "vencida" ? [
      `Te escribo para recordarte que la factura ${inv.number} venció el ${fmtDate(inv.due_date)} y aún está pendiente. Te la adjunto de nuevo.`,
      `Total a pagar: ${total}`,
      "Si ya realizaste el pago, por favor envíame el comprobante y no hagas caso a este mensaje. ¡Gracias!",
    ] : [
      `Te adjunto la factura ${inv.number} de ${brand}.`,
      `Total a pagar: ${total}` + (inv.due_date ? `\nFecha límite de pago: ${fmtDate(inv.due_date)}` : ""),
      "Cuando realices el pago, por favor envíame el comprobante. ¡Gracias por tu confianza!",
    ];
  const showPay = kind !== "pagada" && st.payment_info;
  const lines = [`Hola ${inv.client},`, "", ...paras.flatMap((p, k) => (k === 1 && showPay ? [p, `\nDatos de pago:\n${st.payment_info}`, ""] : [p, ""])), st.owner_name || brand, [st.phone, "@Mitchells_Visuals"].filter(Boolean).join(" · ")];
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#141414">
  <div style="background:#0b0b0c;color:#fff;padding:22px 26px;border-bottom:4px solid #ff4a1c">
    <div style="font-size:20px;letter-spacing:1px;text-transform:uppercase">${esc(brand)}</div>
    <div style="color:#ff8a3d;font-family:monospace;margin-top:4px">FACTURA ${esc(inv.number)}</div>
  </div>
  <div style="padding:24px 26px;line-height:1.6;font-size:15px">
    <p>Hola ${esc(inv.client)},</p>
    <p>${esc(paras[0])}</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0">
      <tr><td style="padding:10px 14px;background:#0b0b0c;color:#fff;border-radius:8px 0 0 8px">${kind === "pagada" ? "PAGADO ✓" : "TOTAL A PAGAR"}</td><td style="padding:10px 14px;background:#0b0b0c;color:#ff8a3d;text-align:right;font-size:20px;border-radius:0 8px 8px 0">${esc(money(inv.total, cur))}</td></tr>
    </table>
    ${kind === "pagada" ? (inv.paid_date ? `<p style="margin:0">Fecha de pago: <b>${esc(fmtDate(inv.paid_date))}</b></p>` : "") : inv.due_date ? `<p style="margin:0">Fecha límite de pago: <b>${esc(fmtDate(inv.due_date))}</b></p>` : ""}
    ${showPay ? `<div style="margin-top:16px;padding:12px 14px;border-left:3px solid #ff4a1c;background:#f6f6f6"><div style="font-size:11px;letter-spacing:2px;color:#8a8a8a">DATOS DE PAGO</div>${esc(st.payment_info).replace(/\n/g, "<br>")}</div>` : ""}
    ${paras.slice(2).map((p) => `<p>${esc(p)}</p>`).join("")}
    <p style="margin-top:22px"><b>${esc(st.owner_name || brand)}</b><br><span style="color:#8a8a8a">${esc([st.phone, "@Mitchells_Visuals"].filter(Boolean).join(" · "))}</span></p>
  </div>
  <div style="background:#0b0b0c;color:#fff;padding:14px 26px;font-size:13px;text-transform:uppercase;letter-spacing:1px">Cabra solo hay una.</div>
</div>`;

  const replyTo = st.email && EMAIL.test(st.email.trim()) ? st.email.trim() : "";
  const bcc = replyTo && replyTo.toLowerCase() !== to.toLowerCase() ? replyTo : "";
  const text = lines.join("\n");

  let r;
  try {
    if (env.BREVO_API_KEY) {
      // Brevo: "Nombre <correo>" → { name, email }
      const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(env.MAIL_FROM);
      const sender = m ? { name: m[1].replace(/^"|"$/g, "") || brand, email: m[2].trim() } : { name: brand, email: env.MAIL_FROM.trim() };
      const body = { sender, to: [{ email: to, name: inv.client }], subject, htmlContent: html, textContent: text, attachment: [{ name: filename, content: pdf }] };
      if (replyTo) body.replyTo = { email: replyTo };
      if (bcc) body.bcc = [{ email: bcc }];
      r = await fetch(env.BREVO_API_URL || "https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });
    } else {
      const msg = { from: env.MAIL_FROM, to: [to], subject, html, text, attachments: [{ filename, content: pdf }] };
      if (replyTo) msg.reply_to = replyTo;
      if (bcc) msg.bcc = [bcc];
      r = await fetch(env.RESEND_API_URL || "https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(msg),
      });
    }
  } catch (e) { return json({ error: "No se pudo conectar con el servicio de correo." }, 502); }
  if (!r.ok) {
    let detail = ""; try { detail = (await r.json()).message || ""; } catch {}
    return json({ error: `El servicio de correo rechazó el envío${detail ? ": " + detail : "."}` }, 502);
  }

  let updated = inv;
  if (inv.status === "borrador") {
    updated = parseInvoice(await env.DB.prepare("UPDATE invoices SET status='enviada', updated_at=datetime('now') WHERE id=? RETURNING *").bind(id).first());
  }
  return json({ ok: true, to, invoice: updated, date: crToday() });
}
