import nodemailer from 'nodemailer';

/*
 * Envío de correos. Dos formas, según las variables de entorno (ver .env.example):
 *   1. BREVO_API_KEY: API HTTP de Brevo (HTTPS, puerto 443). Es la recomendada al desplegar, porque
 *      algunos proveedores gratuitos (por ejemplo Render) bloquean los puertos SMTP 465 y 587.
 *   2. SMTP_HOST, SMTP_PORT (587 o 465), SMTP_USER, SMTP_PASS: cualquier servidor SMTP
 *      (Gmail con contraseña de aplicación, Brevo, Mailjet, etc.).
 * En ambos casos el remitente es CORREO_REMITENTE ("Nombre <correo>").
 * Sin ninguna de las dos no se envía nada: en desarrollo el contenido (con el enlace) se muestra en la
 * consola del backend para poder probar; en producción solo queda una advertencia en el registro.
 */

const URL_API_BREVO = 'https://api.brevo.com/v3/smtp/email';

let transporte = null;

const smtpConfigurado = () => Boolean(process.env.SMTP_HOST);
const brevoConfigurado = () => Boolean(process.env.BREVO_API_KEY);

/** "EcoRuta <no-responder@ecoruta.co>" -> { name: 'EcoRuta', email: 'no-responder@ecoruta.co' } */
export function separarRemitente(texto = '') {
  const m = texto.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].replace(/^"|"$/g, '') || undefined, email: m[2].trim() };
  return { email: texto.trim() };
}

async function enviarPorBrevo({ para, asunto, texto, html }) {
  const respuesta = await fetch(URL_API_BREVO, {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: separarRemitente(process.env.CORREO_REMITENTE),
      to: [{ email: para }],
      subject: asunto,
      textContent: texto,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!respuesta.ok) {
    // Brevo explica el problema en { code, message } (remitente sin validar, clave inválida, etc.)
    const detalle = await respuesta.json().catch(() => ({}));
    throw new Error(`Brevo respondió ${respuesta.status}${detalle.message ? `: ${detalle.message}` : ''}`);
  }
}

function obtenerTransporte() {
  if (!transporte) {
    const puerto = Number(process.env.SMTP_PORT) || 587;
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: puerto,
      secure: puerto === 465, // 465 = TLS directo; 587 = STARTTLS
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporte;
}

/**
 * Envía un correo. Nunca lanza error: devuelve { enviado, motivo? } para que un fallo del proveedor
 * no impida crear la cuenta (el ciudadano puede pedir el correo de nuevo).
 */
export async function enviarCorreo({ para, asunto, texto, html }) {
  if (!brevoConfigurado() && !smtpConfigurado()) {
    if (process.env.NODE_ENV === 'production') {
      console.warn(`[correo] No hay BREVO_API_KEY ni SMTP_HOST: no se envió "${asunto}".`);
    } else if (!process.env.VITEST) {
      console.info(`\n[correo de desarrollo] Para: ${para}\nAsunto: ${asunto}\n${texto}\n`);
    }
    return { enviado: false, motivo: 'sin_smtp' };
  }
  try {
    if (brevoConfigurado()) {
      await enviarPorBrevo({ para, asunto, texto, html });
      return { enviado: true };
    }
    await obtenerTransporte().sendMail({
      from: process.env.CORREO_REMITENTE || process.env.SMTP_USER,
      to: para,
      subject: asunto,
      text: texto,
      html,
    });
    return { enviado: true };
  } catch (error) {
    // Se registra sin datos de la cuenta ni del enlace
    console.error(`[correo] No se pudo enviar "${asunto}": ${error.message}`);
    // 'error_smtp' = el proveedor (SMTP o API) no aceptó el correo
    return { enviado: false, motivo: 'error_smtp' };
  }
}

/** Dirección pública del frontend para armar los enlaces (la primera de FRONTEND_URL). */
export function urlFrontend() {
  const base = process.env.URL_PUBLICA_FRONTEND || (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0];
  return base.trim().replace(/\/$/, '');
}
