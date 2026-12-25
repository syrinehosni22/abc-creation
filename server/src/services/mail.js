import nodemailer from 'nodemailer';
import { config } from '../config.js';
const transport = config.smtp.host ? nodemailer.createTransport({
  host: config.smtp.host, port: config.smtp.port, secure: config.smtp.port === 465,
  auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.password } : undefined,
}) : null;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** N'interrompt jamais la requête : un e-mail perdu ne doit pas bloquer une commande. */
export async function mail(to, subject, lines, link) {
  const text = [...lines, link ? `${link.label} : ${link.url}` : ''].filter(Boolean).join('\n\n');
  if (!transport) { if (process.env.NODE_ENV !== 'test') console.log(`[e-mail non envoyé, SMTP absent] ${to} | ${subject}`); return; }
  const html = `<div style="font-family:Arial,sans-serif;color:#0b1f4b;max-width:560px">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}${link ? `<p><a href="${esc(link.url)}" style="background:#0076cc;color:#fff;padding:12px 22px;text-decoration:none;border-radius:3px">${esc(link.label)}</a></p>` : ''}<p>ABC Creation</p></div>`;
  try { await transport.sendMail({ from: config.smtp.from, to, subject, text, html }); } catch (e) { console.error('E-mail non envoyé :', e.message); }
}
export const client = (path) => config.clientUrls[0] + path;
