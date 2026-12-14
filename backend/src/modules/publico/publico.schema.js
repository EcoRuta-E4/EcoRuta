import { z } from 'zod';

const enteroPositivo = (mensaje) =>
  z.preprocess(
    (v) => (typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v.trim()) : v),
    z.number({ error: mensaje }).int(mensaje).positive(mensaje)
  );

const opcional = (schema) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional());

export const idParamSchema = z.object({
  id: enteroPositivo('El identificador debe ser un número entero positivo.'),
});

/** GET /api/publico/barrios?q=&zona=&comunaId=&pagina= */
export const listarBarriosPublicoSchema = z.object({
  q: opcional(z.string().trim().max(100, 'La búsqueda es demasiado larga.')),
  zona: opcional(z.enum(['isla', 'continente'], { error: 'La zona debe ser isla o continente.' })),
  comunaId: opcional(enteroPositivo('La comuna no es válida.')),
  pagina: opcional(enteroPositivo('La página debe ser un número entero positivo.')),
  porPagina: opcional(
    z.preprocess(
      (v) => (typeof v === 'string' ? Number(v) : v),
      z.number().int().min(1).max(50, 'Se pueden pedir máximo 50 barrios por página.')
    )
  ),
});

/** GET /api/publico/posiciones?rutaId=&barrioId= */
export const posicionesSchema = z.object({
  rutaId: opcional(enteroPositivo('La ruta no es válida.')),
  barrioId: opcional(enteroPositivo('El barrio no es válido.')),
});
