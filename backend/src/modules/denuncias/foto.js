/**
 * Revisión de la foto de una denuncia (llega en base64 dentro del JSON).
 * El tipo se decide por los primeros bytes del archivo (no por lo que diga el navegador),
 * y el tamaño máximo es 500 KB por el límite de almacenamiento de Neon.
 */
export const TAMANO_MAXIMO = 500 * 1024;

const FIRMAS = [
  { tipo: 'image/jpeg', es: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { tipo: 'image/png', es: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  {
    tipo: 'image/webp',
    es: (b) => b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
  },
];

/**
 * Devuelve { tipo, datos: Buffer } o { error: 'mensaje en español' }.
 */
export function revisarFoto(foto) {
  if (!foto) return { tipo: null, datos: null };
  const base64 = String(foto.datos)
    .replace(/^data:[^;]+;base64,/, '')
    .replace(/\s/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    return { error: 'La foto no es válida. Vuelve a elegirla.' };
  }
  // Tamaño aproximado antes de decodificar, para no gastar memoria con archivos enormes
  if (Math.floor((base64.length * 3) / 4) > TAMANO_MAXIMO + 3) {
    return { error: 'La foto pesa más de 500 KB. Elige una más liviana.' };
  }
  const datos = Buffer.from(base64, 'base64');
  if (datos.length > TAMANO_MAXIMO) {
    return { error: 'La foto pesa más de 500 KB. Elige una más liviana.' };
  }
  const firma = FIRMAS.find((f) => datos.length >= 12 && f.es(datos));
  if (!firma) {
    return { error: 'La foto debe ser JPG, PNG o WebP.' };
  }
  return { tipo: firma.tipo, datos };
}
