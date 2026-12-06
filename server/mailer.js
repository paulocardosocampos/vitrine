import { config } from './config.js';

/**
 * Envio de e-mail. Em desenvolvimento apenas registra no console.
 * Para produção, plugue aqui um provedor (Resend, SES, SMTP) via variáveis de ambiente.
 */
export async function sendMail(to, subject, text) {
  if (process.env.RESEND_API_KEY) {
    try {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: process.env.MAIL_FROM || `${config.appName} <no-reply@example.com>`, to, subject, text }),
      });
    } catch (e) { console.error('Falha ao enviar e-mail', e); }
    return;
  }
  console.log(`\n[e-mail simulado] Para: ${to}\nAssunto: ${subject}\n${text}\n`);
}
