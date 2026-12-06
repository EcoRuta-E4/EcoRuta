/**
 * Nombre corto y público de una persona: nombre de pila + inicial del apellido ("Carlos M.").
 * Nunca se muestra el nombre completo, el correo ni el id en las respuestas públicas.
 * Regla: con 4 o más palabras se toma la tercera como primer apellido ("Carlos Andrés Mosquera Rivas"
 * → "Carlos M."); con 2 o 3 palabras, la segunda ("Carlos Mosquera" → "Carlos M.").
 */
export const nombreCorto = (nombreCompleto) => {
  const palabras = String(nombreCompleto || '').trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return 'Vecino';
  const nombre = palabras[0];
  const apellido = palabras.length >= 4 ? palabras[2] : palabras[1];
  return apellido ? `${nombre} ${apellido.charAt(0).toUpperCase()}.` : nombre;
};

/** Iniciales para el avatar ("Carlos M." → "CM"). */
export const iniciales = (nombreCompleto) =>
  nombreCorto(nombreCompleto)
    .split(' ')
    .map((p) => p.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);
