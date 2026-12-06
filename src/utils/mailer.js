const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;
if (env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.smtpSecure,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
}

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Branded ivory/gold email shell. `bodyHtml` must already be escaped/safe. */
function layout(title, bodyHtml) {
  return `<div style="font-family:Georgia,serif;background:#FBF8F2;padding:28px;color:#1F1A14;border:1px solid #B8934A;max-width:560px;margin:auto">
    <img src="${esc(env.FRONTEND_URL)}/images/logo.png" alt="Glam Sugga Enterprises" width="170" style="display:block;margin:0 0 14px;height:auto;border:0" />
    <h2 style="margin:0 0 16px;font-weight:500">${esc(title)}</h2>
    <div style="font:14px/1.6 Arial,sans-serif">${bodyHtml}</div></div>`;
}

async function sendMail({ to, subject, html, text }) {
  if (!to) return { skipped: true };
  if (!transporter) {
    console.log(`[mail:dev] To: ${to} | ${subject}\n${text || html.replace(/<[^>]+>/g, ' ')}`);
    return { logged: true };
  }
  try {
    await transporter.sendMail({ from: env.MAIL_FROM, to, subject, html, text });
    return { sent: true };
  } catch (err) {
    console.error('Mail send failed:', err.message);
    return { error: err.message };
  }
}

module.exports = { sendMail, layout, esc };
