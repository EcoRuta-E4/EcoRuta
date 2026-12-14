/** Iniciales para el avatar: "Carlos M." o "Carlos Mosquera" → "CM" */
export function inicialesDe(nombre) {
  const partes = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  const segunda = partes.length >= 4 ? partes[2] : partes[1];
  return `${partes[0][0]}${segunda ? segunda[0] : ''}`.toUpperCase();
}

/** Recorta un texto a n caracteres sin cortar palabras. */
export function extracto(texto, n = 160) {
  const t = String(texto || '').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  return `${t.slice(0, n).replace(/\s+\S*$/, '')}…`;
}
