import { z } from 'zod';
import { enteroPositivo } from '../barrios/barrios.schema.js';

/**
 * Hora del turno en formato 24 horas. Acepta "6:00", "06:00" y "06:00:00"
 * y la deja siempre como "HH:MM" (los turnos no usan segundos).
 */
export const horaSchema = (campo) =>
  z.preprocess(
    (valor) => {
      if (typeof valor !== 'string') return valor;
      const coincidencia = valor.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
      if (!coincidencia) return valor.trim();
      const [, horas, minutos, segundos] = coincidencia;
      // Los segundos solo se aceptan en 00 para no perder información al recortarlos.
      if (segundos && segundos !== '00') return valor.trim();
      return `${horas.padStart(2, '0')}:${minutos}`;
    },
    z
      .string({
        error: (issue) =>
          issue.input === undefined ? `La ${campo} es obligatoria.` : `La ${campo} debe ser texto con formato HH:MM.`,
      })
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `La ${campo} debe tener formato HH:MM entre 00:00 y 23:59 (por ejemplo 06:00).`)
  );

const nombreTurnoSchema = z.preprocess(
  (valor) => (typeof valor === 'string' ? valor.trim().replace(/\s+/g, ' ') : valor),
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'El nombre del turno es obligatorio.' : 'El nombre del turno debe ser texto.',
    })
    .min(3, 'El nombre del turno debe tener al menos 3 caracteres.')
    .max(50, 'El nombre del turno no puede superar 50 caracteres.')
);

const activoSchema = z.boolean({ error: 'El campo activo debe ser true o false.' });

const MENSAJE_HORAS_IGUALES =
  'La hora de inicio y la hora de finalización no pueden ser iguales. Un turno nocturno puede cruzar la medianoche (por ejemplo 22:00 a 06:00).';

export const idTurnoParamSchema = z.object({
  id: enteroPositivo('El identificador del turno debe ser un número entero positivo.').refine(
    (valor) => valor <= 2147483647,
    'El identificador del turno es demasiado grande.'
  ),
});

export const listarTurnosQuerySchema = z.object({
  activo: z
    .preprocess(
      (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
      z.enum(['true', 'false', 'todos'], { error: 'El filtro activo debe ser true, false o todos.' }).optional()
    )
    .default('todos'),
});

export const crearTurnoSchema = z
  .object({
    nombre: nombreTurnoSchema,
    hora_inicio: horaSchema('hora de inicio'),
    hora_fin: horaSchema('hora de finalización'),
    activo: activoSchema.optional(),
  })
  .refine((datos) => datos.hora_inicio !== datos.hora_fin, {
    message: MENSAJE_HORAS_IGUALES,
    path: ['hora_fin'],
  });

export const actualizarTurnoSchema = z
  .object({
    nombre: nombreTurnoSchema.optional(),
    hora_inicio: horaSchema('hora de inicio').optional(),
    hora_fin: horaSchema('hora de finalización').optional(),
    activo: activoSchema.optional(),
  })
  .refine((datos) => Object.values(datos).some((valor) => valor !== undefined), {
    message: 'Envía al menos un campo para actualizar el turno.',
  })
  .refine((datos) => !datos.hora_inicio || !datos.hora_fin || datos.hora_inicio !== datos.hora_fin, {
    message: MENSAJE_HORAS_IGUALES,
    path: ['hora_fin'],
  });

export const cambiarEstadoTurnoSchema = z.object({
  activo: activoSchema,
});
