// Textos de los correos de la cuenta (versión en texto plano y en HTML sencillo, compatible con Gmail y Outlook).

const escaparHtml = (t) =>
  String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const primerNombre = (nombre) => String(nombre || '').trim().split(/\s+/)[0] || 'vecino';

function html({ saludo, parrafos, boton, enlace, pie }) {
  const p = parrafos.map((t) => `<p style="margin:0 0 14px;line-height:1.55">${escaparHtml(t)}</p>`).join('');
  return `<!doctype html><html lang="es"><body style="margin:0;background:#eef3f4;font-family:Arial,Helvetica,sans-serif;color:#0b3b3c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px">
<tr><td style="background:#0b6a4a;color:#ffffff;padding:18px 24px;border-radius:16px 16px 0 0;font-size:20px;font-weight:bold">EcoRuta · Buenaventura</td></tr>
<tr><td style="padding:24px">
<p style="margin:0 0 14px;font-size:17px;font-weight:bold">${escaparHtml(saludo)}</p>${p}
<p style="margin:22px 0"><a href="${escaparHtml(enlace)}" style="background:#0b6a4a;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold;display:inline-block">${escaparHtml(boton)}</a></p>
<p style="margin:0 0 6px;font-size:13px;color:#5f7477">Si el botón no funciona, copia este enlace en tu navegador:</p>
<p style="margin:0 0 18px;font-size:13px;word-break:break-all"><a href="${escaparHtml(enlace)}" style="color:#0b6a4a">${escaparHtml(enlace)}</a></p>
<p style="margin:0;font-size:13px;color:#5f7477">${escaparHtml(pie)}</p>
</td></tr></table></td></tr></table></body></html>`;
}

export function correoVerificacion({ nombre, enlace }) {
  const saludo = `Hola, ${primerNombre(nombre)}:`;
  const parrafos = [
    'Gracias por crear tu cuenta en EcoRuta, el panel ciudadano de la recolección de basura en Buenaventura.',
    'Confirma tu correo para poder publicar denuncias y participar en la comunidad. El enlace vence en 24 horas.',
  ];
  const pie = 'Si no creaste esta cuenta, ignora este mensaje.';
  return {
    asunto: 'Confirma tu correo en EcoRuta',
    texto: `${saludo}\n\n${parrafos.join('\n\n')}\n\nConfirmar mi correo: ${enlace}\n\n${pie}`,
    html: html({ saludo, parrafos, boton: 'Confirmar mi correo', enlace, pie }),
  };
}

export function correoRestablecer({ nombre, enlace }) {
  const saludo = `Hola, ${primerNombre(nombre)}:`;
  const parrafos = [
    'Recibimos una solicitud para cambiar la contraseña de tu cuenta de EcoRuta.',
    'Usa el siguiente enlace para elegir una nueva. Vence en 1 hora y solo sirve una vez.',
  ];
  const pie = 'Si no lo pediste, ignora este mensaje: tu contraseña actual sigue funcionando.';
  return {
    asunto: 'Restablece tu contraseña de EcoRuta',
    texto: `${saludo}\n\n${parrafos.join('\n\n')}\n\nElegir nueva contraseña: ${enlace}\n\n${pie}`,
    html: html({ saludo, parrafos, boton: 'Elegir nueva contraseña', enlace, pie }),
  };
}
