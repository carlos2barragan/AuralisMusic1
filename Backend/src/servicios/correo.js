import nodemailer from "nodemailer";

let transporter = null;
function obtenerTransporte() {
  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) return null;
  transporter ??= nodemailer.createTransport({
    service: process.env.MAIL_SERVICE,
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    requireTLS: true,
    secure: false,
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
  });
  return transporter;
}

const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Envío "lo mejor posible": si no hay SMTP configurado o falla, no rompe la operación que lo originó. */
export async function enviarCorreoNotificacion(destino, { actor, texto, detalle }) {
  const t = obtenerTransporte();
  if (!t || !destino) return false;
  try {
    await t.sendMail({
      from: process.env.MAIL_USER,
      to: destino,
      subject: "Novedades en Auralis",
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:20px">
        <p><strong>${esc(actor)}</strong> ${esc(texto)}</p>${detalle ? `<p style="color:#666">${esc(detalle)}</p>` : ""}
        <p style="color:#999;font-size:12px">Puedes cambiar estos avisos en Configuración → Notificaciones.</p></div>`,
    });
    return true;
  } catch (e) {
    console.error("No se pudo enviar el correo de notificación:", e.message);
    return false;
  }
}
