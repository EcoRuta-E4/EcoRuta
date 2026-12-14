import { z } from 'zod';

const MENSAJE_VEHICULO =
  'El identificador del vehículo (vehiculo_id) debe ser un número entero positivo.';

const enteroPositivo = (nombreCampo, mensaje) =>
  z.preprocess(
    (valor) => {
      if (typeof valor === 'string') {
        const limpio = valor.trim();
        if (/^[1-9]\d*$/.test(limpio)) return Number(limpio);
        return valor;
      }
      return valor;
    },
    z
      .number({ error: mensaje })
      .int(mensaje)
      .positive(mensaje)
  );

const numeroEnRango = (min, max, mensajeObligatorio, mensajeNumero, mensajeRango) =>
  z.preprocess(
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
      .number({
        error: (issue) => (issue.input === undefined ? mensajeObligatorio : mensajeNumero),
      })
      .min(min, mensajeRango)
      .max(max, mensajeRango)
  );

const velocidadOpcionalSchema = z.preprocess(
  (valor) => {
    if (valor === undefined) return undefined;
    if (valor === null) return null;
    if (typeof valor === 'string') {
      const limpio = valor.trim();
      if (limpio === '') return null;
      const numero = Number(limpio);
      return Number.isFinite(numero) ? numero : valor;
    }
    return valor;
  },
  z
    .number({ error: 'La velocidad (velocidad_kmh) debe ser un número válido.' })
    .min(0, 'La velocidad no puede ser negativa.')
    .max(9999.9, 'La velocidad no puede superar 9999.9 km/h.')
    .nullable()
    .optional()
);

// Tolerancia para relojes de dispositivos un poco adelantados (5 minutos).
export const MARGEN_RELOJ_MS = 5 * 60 * 1000;

const PATRON_FECHA_HORA_ISO =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,6})?)?(?:Z|([+-])(\d{2}):(\d{2}))?$/i;

const esFechaHoraValida = (texto) => {
  const coincidencia = PATRON_FECHA_HORA_ISO.exec(texto);
  if (!coincidencia) return false;

  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  const hora = Number(coincidencia[4]);
  const minuto = Number(coincidencia[5]);
  const segundo = coincidencia[6] !== undefined ? Number(coincidencia[6]) : 0;

  if (hora > 23 || minuto > 59 || segundo > 59) return false;

  const fechaCalendario = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fechaCalendario.getUTCFullYear() !== anio ||
    fechaCalendario.getUTCMonth() !== mes - 1 ||
    fechaCalendario.getUTCDate() !== dia
  ) {
    return false;
  }

  if (coincidencia[8] !== undefined && coincidencia[9] !== undefined) {
    const offsetH = Number(coincidencia[8]);
    const offsetM = Number(coincidencia[9]);
    if (offsetH > 23 || offsetM > 59) return false;
  }

  return !Number.isNaN(Date.parse(texto));
};

const fechaHoraOpcionalSchema = z.preprocess(
  (valor) => {
    if (valor === undefined || valor === null) return undefined;
    if (typeof valor === 'string') {
      const limpio = valor.trim();
      return limpio === '' ? undefined : limpio;
    }
    return valor;
  },
  z
    .string({
      error:
        'La hora (registrado_en o hora) debe ser una cadena de fecha/hora en formato ISO 8601.',
    })
    .refine(
      esFechaHoraValida,
      'La hora (registrado_en o hora) debe tener formato ISO 8601 válido, por ejemplo 2026-12-02T09:30:00-05:00.'
    )
    // Un GPS no puede reportar el futuro: se da un margen por relojes desfasados.
    .refine(
      (texto) => !esFechaHoraValida(texto) || Date.parse(texto) <= Date.now() + MARGEN_RELOJ_MS,
      'La hora (registrado_en o hora) no puede estar en el futuro. Revisa el reloj y la zona horaria del dispositivo.'
    )
    .optional()
);

const programacionOpcionalSchema = z.preprocess(
  (valor) => {
    if (valor === undefined) return undefined;
    if (valor === null) return null;
    if (typeof valor === 'string') {
      const limpio = valor.trim();
      if (limpio === '') return null;
      if (/^[1-9]\d*$/.test(limpio)) return Number(limpio);
      return valor;
    }
    return valor;
  },
  z
    .number({
      error: 'El identificador de la programación debe ser un número entero positivo.',
    })
    .int('El identificador de la programación debe ser un número entero positivo.')
    .positive('El identificador de la programación debe ser un número entero positivo.')
    .nullable()
    .optional()
);

/**
 * Esquema para registrar una posición GPS de un vehículo (RF-28).
 * Admite nombres de columna (vehiculo_id, velocidad_kmh, registrado_en) y alias naturales
 * (vehiculo, velocidad, hora) para que un GPS real o simulador pueda integrarse sin fricción.
 */
export const registrarPosicionSchema = z
  .object({
    vehiculo_id: enteroPositivo('vehiculo_id', MENSAJE_VEHICULO).optional(),
    vehiculo: enteroPositivo('vehiculo', MENSAJE_VEHICULO).optional(),
    programacion_id: programacionOpcionalSchema,
    latitud: numeroEnRango(
      -90,
      90,
      'La latitud es obligatoria.',
      'La latitud debe ser un número válido.',
      'La latitud debe estar entre -90 y 90.'
    ),
    longitud: numeroEnRango(
      -180,
      180,
      'La longitud es obligatoria.',
      'La longitud debe ser un número válido.',
      'La longitud debe estar entre -180 y 180.'
    ),
    velocidad_kmh: velocidadOpcionalSchema,
    velocidad: velocidadOpcionalSchema,
    registrado_en: fechaHoraOpcionalSchema,
    hora: fechaHoraOpcionalSchema,
  })
  .superRefine((datos, ctx) => {
    if (datos.vehiculo_id === undefined && datos.vehiculo === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['vehiculo_id'],
        message: 'El identificador del vehículo (vehiculo_id) es obligatorio.',
      });
    } else if (
      datos.vehiculo_id !== undefined &&
      datos.vehiculo !== undefined &&
      datos.vehiculo_id !== datos.vehiculo
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['vehiculo_id'],
        message: 'Si envías vehiculo_id y vehiculo, ambos deben tener el mismo valor.',
      });
    }
  })
  .transform((datos) => {
    const fechaRaw = datos.registrado_en ?? datos.hora;
    const velocidadRaw =
      datos.velocidad_kmh !== undefined
        ? datos.velocidad_kmh
        : datos.velocidad !== undefined
          ? datos.velocidad
          : null;

    return {
      vehiculo_id: datos.vehiculo_id ?? datos.vehiculo,
      programacion_id: datos.programacion_id ?? null,
      latitud: datos.latitud,
      longitud: datos.longitud,
      velocidad_kmh: velocidadRaw,
      registrado_en: fechaRaw ? new Date(fechaRaw).toISOString() : new Date().toISOString(),
    };
  });

const filtroOpcional = (schema) =>
  z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    schema.optional()
  );

/**
 * Filtros opcionales para GET /api/posiciones/ultimas (RF-29, RNF-09).
 */
export const listarUltimasQuerySchema = z.object({
  vehiculo_id: filtroOpcional(enteroPositivo('vehiculo_id', MENSAJE_VEHICULO)),
  minutos: filtroOpcional(
    z.preprocess(
      (valor) => {
        if (typeof valor === 'string') {
          const limpio = valor.trim();
          if (/^[1-9]\d*$/.test(limpio)) return Number(limpio);
        }
        return valor;
      },
      z
        .number({ error: 'El parámetro minutos debe ser un número entero positivo.' })
        .int('El parámetro minutos debe ser un número entero positivo.')
        .min(1, 'El parámetro minutos debe ser al menos 1.')
        .max(10080, 'El parámetro minutos no puede superar 10080 (7 días).')
    )
  ),
});
