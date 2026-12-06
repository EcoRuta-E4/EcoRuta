import { z } from 'zod';
import { LIMITES_BUENAVENTURA } from '../rutas/rutas.schema.js';

/*
 * Validaciones de los puntos de recolección de cada barrio (ECO-19 / RF-17).
 * Las coordenadas deben quedar dentro del Distrito de Buenaventura: los mismos límites
 * que usa el trazado de las rutas (LIMITES_BUENAVENTURA).
 */

const idParam = (que) =>
  z
    .string()
    .regex(/^[1-9]\d*$/, `El identificador del ${que} debe ser un número entero positivo.`)
    .transform(Number);

/** :id del barrio en /api/admin/barrios/:id/puntos */
export const barrioParamSchema = z.object({ id: idParam('barrio') });

/** :id del barrio y :puntoId en /api/admin/barrios/:id/puntos/:puntoId */
export const puntoParamSchema = z.object({ id: idParam('barrio'), puntoId: idParam('punto') });

// Recorta espacios y une los repetidos ("Esquina  del parque " -> "Esquina del parque")
const limpiar = (valor) => (typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : valor);

const nombreSchema = z.preprocess(
  limpiar,
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'El nombre del punto es obligatorio.' : 'El nombre del punto debe ser texto.',
    })
    .min(3, 'El nombre del punto debe tener al menos 3 caracteres.')
    .max(100, 'El nombre del punto no puede superar 100 caracteres.')
);

// La referencia es opcional: "" o null la dejan vacía
const referenciaSchema = z.preprocess(
  (valor) => {
    const limpio = limpiar(valor);
    return limpio === '' ? null : limpio;
  },
  z
    .string({ error: 'La referencia debe ser texto.' })
    .max(200, 'La referencia no puede superar 200 caracteres.')
    .nullable()
    .optional()
);

// Acepta 3.88 o "3.88"; rechaza texto, NaN e Infinity
const numero = (mensaje) =>
  z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() !== '' ? Number(valor) : valor),
    z.number({ error: mensaje }).refine(Number.isFinite, mensaje)
  );

const { latMin, latMax, lngMin, lngMax } = LIMITES_BUENAVENTURA;
const MENSAJE_FUERA = 'El punto debe quedar dentro del Distrito de Buenaventura.';

const latitudSchema = numero('La latitud es obligatoria y debe ser un número.').refine(
  (lat) => lat >= latMin && lat <= latMax,
  MENSAJE_FUERA
);
const longitudSchema = numero('La longitud es obligatoria y debe ser un número.').refine(
  (lng) => lng >= lngMin && lng <= lngMax,
  MENSAJE_FUERA
);

/** Filtro de GET: por defecto solo los activos, como en vehículos y barrios. */
export const listarPuntosQuerySchema = z.object({
  activo: z.preprocess(
    (valor) => (typeof valor === 'string' ? valor.trim().toLowerCase() || undefined : valor),
    z.enum(['true', 'false', 'todos'], { error: 'El filtro activo debe ser true, false o todos.' }).optional()
  ),
});

/** Cuerpo de POST /api/admin/barrios/:id/puntos */
export const crearPuntoSchema = z.object({
  nombre: nombreSchema,
  referencia: referenciaSchema,
  latitud: latitudSchema,
  longitud: longitudSchema,
});

/** Cuerpo de PATCH /api/admin/barrios/:id/puntos/:puntoId (editar, mover, activar o desactivar) */
export const actualizarPuntoSchema = z
  .object({
    nombre: nombreSchema.optional(),
    referencia: referenciaSchema,
    latitud: latitudSchema.optional(),
    longitud: longitudSchema.optional(),
    activo: z.boolean({ error: 'El campo activo debe ser verdadero o falso.' }).optional(),
  })
  .refine((datos) => Object.values(datos).some((valor) => valor !== undefined), {
    message: 'Debes enviar al menos un campo para actualizar el punto.',
  })
  .refine((datos) => (datos.latitud === undefined) === (datos.longitud === undefined), {
    message: 'Para mover el punto envía la latitud y la longitud juntas.',
    path: ['latitud'],
  });
