import { z } from 'zod';
import { enteroPositivo } from '../barrios/barrios.schema.js';

export const TIPOS_SERVICIO = ['recoleccion', 'barrido'];
export const ESTADOS_RUTA = ['activa', 'suspendida'];

/**
 * Rectángulo que contiene todo el Distrito de Buenaventura (zona urbana y rural).
 * Un punto fuera de él casi siempre es un clic accidental en el mapa o lat/lng invertidas,
 * así que se rechaza con un mensaje claro (el mapa debe quedarse en Buenaventura).
 */
export const LIMITES_BUENAVENTURA = { latMin: 3.0, latMax: 4.3, lngMin: -77.7, lngMax: -76.4 };

// Máximo de puntos de un trazado: evita cuerpos gigantes y sigue siendo de sobra para una ruta urbana.
export const MAX_PUNTOS_TRAZADO = 2000;

const filtroOpcional = (schema) =>
  z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    schema.optional()
  );

const nombreRutaSchema = z.preprocess(
  (valor) => (typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : valor),
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'El nombre de la ruta es obligatorio.' : 'El nombre de la ruta debe ser texto.',
    })
    .min(3, 'El nombre de la ruta debe tener al menos 3 caracteres.')
    .max(100, 'El nombre de la ruta no puede superar 100 caracteres.')
);

const descripcionSchema = z.preprocess(
  (valor) => {
    if (typeof valor !== 'string') return valor;
    const limpio = valor.trim();
    return limpio === '' ? null : limpio;
  },
  z
    .string({ error: 'La descripción debe ser texto.' })
    .max(500, 'La descripción no puede superar 500 caracteres.')
    .nullable()
    .optional()
);

const tipoServicioSchema = z.enum(TIPOS_SERVICIO, {
  error: 'El tipo de servicio debe ser recoleccion o barrido.',
});

const estadoRutaSchema = z.enum(ESTADOS_RUTA, { error: 'El estado de la ruta debe ser activa o suspendida.' });

const barriosSchema = z
  .array(enteroPositivo('Cada barrio debe ser un identificador numérico positivo.'), {
    error: 'Los barrios deben enviarse como una lista de identificadores, por ejemplo [3, 7].',
  })
  .max(60, 'Una ruta no puede tener más de 60 barrios.')
  // Se quitan los repetidos para no chocar con la llave primaria de ruta_barrios.
  .transform((ids) => [...new Set(ids)]);

/**
 * Un punto del trazado. Formato oficial: [latitud, longitud] (el de Leaflet).
 * También se acepta { lat, lng } y se convierte, para que el frontend pueda enviar
 * directamente lo que devuelve un clic de Leaflet (e.latlng).
 */
const puntoSchema = z.preprocess(
  (valor) => {
    if (valor && typeof valor === 'object' && !Array.isArray(valor) && 'lat' in valor) {
      return [valor.lat, valor.lng ?? valor.lon];
    }
    return valor;
  },
  z
    .tuple(
      [
        z.number({ error: 'La latitud de cada punto debe ser un número.' }).min(-90).max(90),
        z.number({ error: 'La longitud de cada punto debe ser un número.' }).min(-180).max(180),
      ],
      { error: 'Cada punto del trazado debe ser [latitud, longitud].' }
    )
    .refine(
      ([lat, lng]) =>
        lat >= LIMITES_BUENAVENTURA.latMin &&
        lat <= LIMITES_BUENAVENTURA.latMax &&
        lng >= LIMITES_BUENAVENTURA.lngMin &&
        lng <= LIMITES_BUENAVENTURA.lngMax,
      'Todos los puntos del trazado deben estar dentro del Distrito de Buenaventura (revisa que no estén invertidas la latitud y la longitud).'
    )
    // Se guardan con 6 decimales (unos 10 cm), igual que los puntos de recolección.
    .transform(([lat, lng]) => [Number(lat.toFixed(6)), Number(lng.toFixed(6))])
);

export const trazadoSchema = z
  .array(puntoSchema, { error: 'El trazado debe ser una lista de puntos [[latitud, longitud], ...].' })
  .min(2, 'El trazado debe tener al menos 2 puntos (inicio y fin).')
  .max(MAX_PUNTOS_TRAZADO, `El trazado no puede superar ${MAX_PUNTOS_TRAZADO} puntos.`);

export const idRutaParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, 'El identificador de la ruta debe ser un número entero positivo.')
    .transform(Number),
});

/** Filtros de GET /api/admin/rutas */
export const listarRutasQuerySchema = z.object({
  estado: filtroOpcional(estadoRutaSchema),
  tipo_servicio: filtroOpcional(tipoServicioSchema),
  barrio_id: filtroOpcional(enteroPositivo('El filtro barrio_id debe ser un número entero positivo.')),
  buscar: filtroOpcional(
    z.string({ error: 'El término de búsqueda debe ser texto.' }).trim().max(50, 'El término de búsqueda no puede superar 50 caracteres.')
  ),
  // ?con_trazado=true devuelve el trazado completo de cada ruta (para pintarlas todas en el mapa).
  con_trazado: filtroOpcional(
    z.enum(['true', 'false'], { error: 'El filtro con_trazado debe ser true o false.' })
  ),
});

/** Cuerpo de POST /api/admin/rutas (RF-14) */
export const crearRutaSchema = z.object({
  nombre: nombreRutaSchema,
  descripcion: descripcionSchema,
  tipo_servicio: tipoServicioSchema.default('recoleccion'),
  estado: estadoRutaSchema.default('activa'),
  barrios: barriosSchema.optional(),
  trazado: trazadoSchema.nullable().optional(),
});

/** Cuerpo de PUT o PATCH /api/admin/rutas/:id (RF-14). El trazado se cambia en /trazado. */
export const actualizarRutaSchema = z
  .object({
    nombre: nombreRutaSchema.optional(),
    descripcion: descripcionSchema,
    tipo_servicio: tipoServicioSchema.optional(),
    estado: estadoRutaSchema.optional(),
    barrios: barriosSchema.optional(),
  })
  .refine((datos) => Object.values(datos).some((valor) => valor !== undefined), {
    message: 'Debes enviar al menos un campo para actualizar la ruta.',
  });

/** Cuerpo de PATCH /api/admin/rutas/:id/estado (activar o suspender) */
export const cambiarEstadoRutaSchema = z.object({ estado: estadoRutaSchema });

/** Cuerpo de PUT /api/admin/rutas/:id/trazado (RF-16) */
export const guardarTrazadoSchema = z.object({ trazado: trazadoSchema });
