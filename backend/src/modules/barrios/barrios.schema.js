import { z } from 'zod';

// Convierte cadenas vacías (o solo espacios) a undefined para ignorar filtros vacíos (?comuna_id=).
const filtroOpcional = (schema) =>
  z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    schema.optional()
  );

// Acepta 5 o "5" y devuelve el número; rechaza 0, negativos, decimales y texto.
export const enteroPositivo = (mensaje) =>
  z.preprocess(
    (valor) => (typeof valor === 'string' && /^\s*[1-9]\d*\s*$/.test(valor) ? Number(valor) : valor),
    z.number({ error: mensaje }).int(mensaje).positive(mensaje)
  );

/**
 * Nombre del barrio: recorta espacios y une espacios repetidos, para que
 * "La  Playita " y "La Playita" choquen con el índice único (LOWER(nombre)) de la tabla.
 */
const nombreBarrioSchema = z.preprocess(
  (valor) => (typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : valor),
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'El nombre del barrio es obligatorio.' : 'El nombre del barrio debe ser texto.',
    })
    .min(2, 'El nombre del barrio debe tener al menos 2 caracteres.')
    .max(100, 'El nombre del barrio no puede superar 100 caracteres.')
);

const MENSAJE_COMUNA = 'La comuna (comuna_id) debe ser un número entero positivo.';

// comuna_id puede venir null para dejar el barrio sin comuna asignada.
const comunaIdSchema = z.preprocess(
  (valor) => (valor === '' ? null : valor),
  enteroPositivo(MENSAJE_COMUNA).nullable().optional()
);

export const idBarrioParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, 'El identificador del barrio debe ser un número entero positivo.')
    .transform(Number),
});

/**
 * Filtros de GET /api/admin/barrios
 */
export const listarBarriosQuerySchema = z.object({
  comuna_id: filtroOpcional(enteroPositivo(MENSAJE_COMUNA)),
  // Número visible de la comuna (1 a 12). No es lo mismo que comuna_id.
  comuna: filtroOpcional(
    enteroPositivo('El número de comuna debe ser un entero entre 1 y 12.').refine(
      (n) => n <= 12,
      'El número de comuna debe ser un entero entre 1 y 12.'
    )
  ),
  zona: filtroOpcional(z.enum(['isla', 'continente'], { error: 'La zona debe ser isla o continente.' })),
  activo: filtroOpcional(
    z.preprocess(
      (valor) => (typeof valor === 'string' ? valor.trim().toLowerCase() : valor),
      z.enum(['true', 'false', 'todos'], { error: 'El filtro activo debe ser true, false o todos.' })
    )
  ),
  buscar: filtroOpcional(
    z
      .string({ error: 'El término de búsqueda debe ser texto.' })
      .trim()
      .max(50, 'El término de búsqueda no puede superar 50 caracteres.')
  ),
});

/**
 * Cuerpo de POST /api/admin/barrios (RF-13)
 */
export const crearBarrioSchema = z.object({
  nombre: nombreBarrioSchema,
  comuna_id: comunaIdSchema,
});

/**
 * Cuerpo de PUT o PATCH /api/admin/barrios/:id (RF-13)
 */
export const actualizarBarrioSchema = z
  .object({
    nombre: nombreBarrioSchema.optional(),
    comuna_id: comunaIdSchema,
    activo: z.boolean({ error: 'El campo activo debe ser verdadero o falso.' }).optional(),
  })
  .refine((datos) => Object.values(datos).some((valor) => valor !== undefined), {
    message: 'Debes enviar al menos un campo para actualizar el barrio.',
  });
