/**
 * Limpia texto libre que escriben los ciudadanos: quita espacios sobrantes al inicio y al final,
 * deja un solo espacio entre palabras, conserva los saltos de línea (máximo una línea en blanco seguida)
 * y elimina caracteres de control. Se guarda como texto plano; el frontend nunca lo muestra como HTML.
 */
export const limpiarTexto = (valor) =>
  String(valor ?? '')
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .split('\n')
    .map((linea) => linea.replace(/[ \t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

/** Texto en una sola línea (títulos): los saltos de línea pasan a ser espacios. */
export const limpiarLinea = (valor) => limpiarTexto(valor).replace(/\s*\n\s*/g, ' ');
