// Mismas reglas que el backend: mínimo 8 caracteres, con al menos una letra y un número.
export const REGLAS_CONTRASENA = [
  { id: 'largo', texto: 'Mínimo 8 caracteres', ok: (v) => v.length >= 8 },
  { id: 'letra', texto: 'Al menos una letra', ok: (v) => /[A-Za-zÁÉÍÓÚáéíóúÑñÜü]/.test(v) },
  { id: 'numero', texto: 'Al menos un número', ok: (v) => /\d/.test(v) },
];

export const contrasenaValida = (v) => REGLAS_CONTRASENA.every((r) => r.ok(v)) && v.length <= 72;

/** Fuerza de 0 a 4 con su texto y color (el texto acompaña siempre al color). */
export function fuerzaContrasena(v) {
  let puntos = REGLAS_CONTRASENA.filter((r) => r.ok(v)).length;
  if (v.length >= 12) puntos += 1;
  if (/[^A-Za-z0-9]/.test(v) && /[a-z]/.test(v) && /[A-Z]/.test(v)) puntos += 1;
  const nivel = Math.min(4, puntos === 0 ? 0 : puntos - (contrasenaValida(v) ? 0 : 1));
  const niveles = [
    { texto: 'Muy débil', color: '#c0392b' },
    { texto: 'Débil', color: '#d97706' },
    { texto: 'Aceptable', color: '#ca8a04' },
    { texto: 'Buena', color: '#1e9f67' },
    { texto: 'Muy buena', color: '#0b6a4a' },
  ];
  return { nivel, ...niveles[nivel] };
}
