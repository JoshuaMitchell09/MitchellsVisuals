import { json } from "./_db.js";
// mail: true cuando el envío automático de correos está configurado (BREVO_API_KEY o RESEND_API_KEY, + MAIL_FROM)
export const onRequestGet = ({ env }) => json({ ok: true, mail: !!((env.BREVO_API_KEY || env.RESEND_API_KEY) && env.MAIL_FROM) });
