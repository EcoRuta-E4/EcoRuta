import { z } from 'zod';

export const MAX_CAMIONES_SIMULTANEOS = 2;
export const INTERVALO_SIMULACION_MS = 5000;
export const VELOCIDAD_DEFECTO_KMH = 25;
export const VELOCIDAD_MIN_KMH = 1;
export const VELOCIDAD_MAX_KMH = 120;

const enteroPositivo = (mensaje) =>
  z.preprocess(
    (valor) => {
      if (typeof valor === 'string') {
        const limpio = valor.trim();
        if (/^[1-9]\d*$/.test(limpio)) return Number(limpio);
        return valor;
      }
      return valor;
    },
    z.number({ error: mensaje }).int(mensaje).positive(mensaje)
  );

const velocidadSchema = z.preprocess(
  (valor) => {
    if (typeof valor === 'string') {
      const limpio = valor.trim();
      if (limpio === '') return valor;
      const numero = Number(limpio);
      return Number.isFinite(numero) ? numero : valor;
    }
    return valor;
  },
  z
    .number({ error: 'La velocidad (velocidad_kmh) debe ser un número válido.' })
    .min(VELOCIDAD_MIN_KMH, `La velocidad mínima permitida es ${VELOCIDAD_MIN_KMH} km/h.`)
    .max(VELOCIDAD_MAX_KMH, `La velocidad máxima permitida es ${VELOCIDAD_MAX_KMH} km/h.`)
);

const camionConfigSchema = z.object({
  programacion_id: enteroPositivo(
    'El identificador de la programación (programacion_id) debe ser un entero positivo.'
  ),
  velocidad_kmh: velocidadSchema.optional(),
});

/**
 * Cuerpo de POST /api/simulacion/iniciar (RF-26, RF-27).
 * Permite:
 * - {} o { velocidad_kmh } -> inicia hasta 2 servicios programados disponibles.
 * - { programacion_id, velocidad_kmh } -> inicia un servicio programado.
 * - { programacion_ids: [1, 2], velocidad_kmh } -> inicia hasta 2 servicios.
 * - { camiones: [{ programacion_id, velocidad_kmh }, ...] } -> velocidades independientes por camión.
 */
export const iniciarSimulacionSchema = z
  .object({
    programacion_id: enteroPositivo(
      'El identificador de la programación (programacion_id) debe ser un entero positivo.'
    ).optional(),
    programacion_ids: z
      .array(
        enteroPositivo(
          'Cada programacion_id debe ser un número entero positivo.'
        ),
        { error: 'programacion_ids debe ser una lista de identificadores numéricos.' }
      )
      .min(1, 'Debes indicar al menos un programacion_id.')
      .max(
        MAX_CAMIONES_SIMULTANEOS,
        `Solo se pueden simular hasta ${MAX_CAMIONES_SIMULTANEOS} camiones a la vez.`
      )
      .optional(),
    camiones: z
      .array(camionConfigSchema, {
        error: 'camiones debe ser una lista con { programacion_id, velocidad_kmh }.',
      })
      .min(1, 'Debes indicar al menos un camión para iniciar.')
      .max(
        MAX_CAMIONES_SIMULTANEOS,
        `Solo se pueden simular hasta ${MAX_CAMIONES_SIMULTANEOS} camiones a la vez.`
      )
      .optional(),
    velocidad_kmh: velocidadSchema.optional(),
    bucle: z.boolean({ error: 'El campo bucle debe ser booleano (true o false).' }).optional(),
  })
  // Rechaza claves desconocidas: un error de escritura como { "programacion": 5 } no debe iniciar 2 camiones.
  .strict()
  .superRefine((datos, ctx) => {
    const formas = [
      datos.programacion_id !== undefined,
      datos.programacion_ids !== undefined,
      datos.camiones !== undefined,
    ].filter(Boolean).length;

    if (formas > 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['programacion_id'],
        message: 'Envía solo uno de: programacion_id, programacion_ids o camiones.',
      });
    }

    const ids = datos.programacion_ids ?? datos.camiones?.map((c) => c.programacion_id);
    if (ids && new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: 'custom',
        path: [datos.camiones ? 'camiones' : 'programacion_ids'],
        message: 'No puedes repetir la misma programación en la solicitud.',
      });
    }
  })
  .transform((datos) => {
    const velocidadGeneral = datos.velocidad_kmh ?? VELOCIDAD_DEFECTO_KMH;
    const bucle = datos.bucle ?? false;

    let objetivos = null;
    if (datos.camiones) {
      objetivos = datos.camiones.map((c) => ({
        programacion_id: c.programacion_id,
        velocidad_kmh: c.velocidad_kmh ?? velocidadGeneral,
      }));
    } else if (datos.programacion_ids) {
      objetivos = datos.programacion_ids.map((id) => ({
        programacion_id: id,
        velocidad_kmh: velocidadGeneral,
      }));
    } else if (datos.programacion_id !== undefined) {
      objetivos = [{ programacion_id: datos.programacion_id, velocidad_kmh: velocidadGeneral }];
    }

    return {
      objetivos,
      velocidad_kmh: velocidadGeneral,
      bucle,
    };
  });

/**
 * Cuerpo opcional de POST /api/simulacion/detener.
 * Sin filtros detiene todos los camiones activos; con programacion_id o vehiculo_id detiene solo ese.
 */
export const detenerSimulacionSchema = z
  .object({
    programacion_id: enteroPositivo(
      'El identificador de la programación (programacion_id) debe ser un entero positivo.'
    ).optional(),
    vehiculo_id: enteroPositivo(
      'El identificador del vehículo (vehiculo_id) debe ser un entero positivo.'
    ).optional(),
  })
  .strict()
  .superRefine((datos, ctx) => {
    if (datos.programacion_id !== undefined && datos.vehiculo_id !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['programacion_id'],
        message: 'Envía programacion_id o vehiculo_id, no ambos a la vez.',
      });
    }
  });
