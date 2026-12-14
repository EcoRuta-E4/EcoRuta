import { z } from 'zod';
import { enteroPositivo } from '../barrios/barrios.schema.js';

export const ESTADOS_PROGRAMACION = ['programada', 'cancelada', 'inactiva'];
export const NOMBRES_DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

// Una programación cubre como máximo un año: evita rangos escritos por error (2026 a 2062).
export const MAX_DIAS_RANGO = 366;

/** Día ISO de una fecha 'AAAA-MM-DD': 1 = lunes ... 7 = domingo (igual que programacion_dias). */
export const diaSemanaIso = (fecha) => {
  const dia = new Date(`${fecha}T00:00:00Z`).getUTCDay();
  return dia === 0 ? 7 : dia;
};

/** Días entre dos fechas 'AAAA-MM-DD' (0 si son la misma). */
export const diasEntre = (inicio, fin) =>
  Math.round((Date.parse(`${fin}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / 86400000);

/**
 * ¿Al menos uno de los días elegidos cae dentro del rango? Si no, la programación
 * nunca se ejecutaría (por ejemplo, del lunes 14 al martes 15 solo los viernes).
 */
export const algunDiaEnRango = (inicio, fin, dias) => {
  const total = diasEntre(inicio, fin);
  if (total >= 6) return dias.length > 0;
  const primero = diaSemanaIso(inicio);
  for (let i = 0; i <= total; i += 1) {
    if (dias.includes(((primero - 1 + i) % 7) + 1)) return true;
  }
  return false;
};

/** "lunes, miércoles y viernes" */
export const nombrarDias = (dias) => {
  const nombres = [...dias].sort((a, b) => a - b).map((d) => NOMBRES_DIAS[d - 1]);
  if (nombres.length <= 1) return nombres.join('');
  return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
};

/**
 * Fecha real con formato AAAA-MM-DD. Rechaza fechas imposibles como 2026-02-30,
 * que new Date() convertiría en silencio en 2026-03-02.
 */
export const fechaSchema = (campo) =>
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? `La ${campo} es obligatoria.` : `La ${campo} debe ser texto con formato AAAA-MM-DD.`,
    })
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, `La ${campo} debe tener formato AAAA-MM-DD (por ejemplo 2026-12-14).`)
    .refine((valor) => {
      const fecha = new Date(`${valor}T00:00:00Z`);
      return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
    }, `La ${campo} no es una fecha válida.`)
    // PostgreSQL no tiene año 0 (0000-01-01 terminaría en un error 500): se acepta del 2000 al 2100.
    .refine(
      (valor) => valor >= '2000-01-01' && valor <= '2100-12-31',
      `La ${campo} debe estar entre el año 2000 y el 2100.`
    );

// Los id de la base son INTEGER: un número mayor que 2147483647 daría un error 500 en vez de un 400.
export const MAX_ID = 2147483647;
const idSchema = (nombre) =>
  enteroPositivo(`El identificador ${nombre} debe ser un número entero positivo.`).refine(
    (valor) => valor <= MAX_ID,
    `El identificador ${nombre} es demasiado grande.`
  );

/**
 * Días de la semana: lista de números del 1 (lunes) al 7 (domingo), sin repetidos.
 * Se ordenan para guardarlos y mostrarlos siempre igual.
 */
const diasSemanaSchema = z
  .array(
    z
      .number({ error: 'Cada día debe ser un número del 1 (lunes) al 7 (domingo).' })
      .int('Cada día debe ser un número del 1 (lunes) al 7 (domingo).')
      .min(1, 'Cada día debe ser un número del 1 (lunes) al 7 (domingo).')
      .max(7, 'Cada día debe ser un número del 1 (lunes) al 7 (domingo).'),
    {
      error: (issue) =>
        issue.input === undefined
          ? 'Los días de la semana (dias_semana) son obligatorios, por ejemplo [1, 3, 5].'
          : 'Los días de la semana deben enviarse como una lista, por ejemplo [1, 3, 5].',
    }
  )
  .min(1, 'Elige al menos un día de la semana.')
  .transform((dias) => [...new Set(dias)].sort((a, b) => a - b));

const camposProgramacion = {
  ruta_id: idSchema('de la ruta (ruta_id)'),
  vehiculo_id: idSchema('del vehículo (vehiculo_id)'),
  conductor_id: idSchema('del conductor (conductor_id)'),
  turno_id: idSchema('del turno (turno_id)'),
  fecha_inicio: fechaSchema('fecha de inicio'),
  fecha_fin: fechaSchema('fecha de finalización'),
  dias_semana: diasSemanaSchema,
};

/**
 * Reglas que dependen de varios campos a la vez. Se usan al crear, al verificar y,
 * en el servicio, al editar (cuando ya se combinó lo enviado con lo guardado).
 */
export const revisarFechasYDias = ({ fecha_inicio, fecha_fin, dias_semana }) => {
  if (fecha_fin < fecha_inicio) {
    return { campo: 'fecha_fin', mensaje: 'La fecha de finalización no puede ser anterior a la fecha de inicio.' };
  }
  if (diasEntre(fecha_inicio, fecha_fin) >= MAX_DIAS_RANGO) {
    return { campo: 'fecha_fin', mensaje: `Una programación puede cubrir como máximo ${MAX_DIAS_RANGO} días. Divide el periodo en varias programaciones.` };
  }
  if (!algunDiaEnRango(fecha_inicio, fecha_fin, dias_semana)) {
    return {
      campo: 'dias_semana',
      mensaje: `Entre ${fecha_inicio} y ${fecha_fin} no hay ningún ${nombrarDias(dias_semana)}: la programación nunca se ejecutaría.`,
    };
  }
  return null;
};

const conReglasDeFechas = (schema) =>
  schema.superRefine((datos, ctx) => {
    const problema = revisarFechasYDias(datos);
    if (problema) ctx.addIssue({ code: 'custom', message: problema.mensaje, path: [problema.campo] });
  });

export const idProgramacionParamSchema = z.object({
  id: idSchema('de la programación'),
});

const filtroOpcional = (schema) =>
  z.preprocess((valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor), schema.optional());

export const listarProgramacionesQuerySchema = z.object({
  estado: filtroOpcional(
    z.enum([...ESTADOS_PROGRAMACION, 'todas'], {
      error: 'El estado debe ser programada, cancelada, inactiva o todas.',
    })
  ),
  ruta_id: filtroOpcional(idSchema('de la ruta (ruta_id)')),
  vehiculo_id: filtroOpcional(idSchema('del vehículo (vehiculo_id)')),
  conductor_id: filtroOpcional(idSchema('del conductor (conductor_id)')),
  turno_id: filtroOpcional(idSchema('del turno (turno_id)')),
  // Programaciones que se ejecutan ese día: vigentes en la fecha y con ese día de la semana.
  fecha: filtroOpcional(fechaSchema('fecha')),
});

export const crearProgramacionSchema = conReglasDeFechas(z.object(camposProgramacion));

/** Igual que crear, pero sin guardar. ignorar_id sirve para revisar la edición de una programación existente. */
export const verificarConflictosSchema = conReglasDeFechas(
  z.object({ ...camposProgramacion, ignorar_id: idSchema('de la programación a ignorar (ignorar_id)').optional() })
);

export const actualizarProgramacionSchema = z
  .object({
    ruta_id: camposProgramacion.ruta_id.optional(),
    vehiculo_id: camposProgramacion.vehiculo_id.optional(),
    conductor_id: camposProgramacion.conductor_id.optional(),
    turno_id: camposProgramacion.turno_id.optional(),
    fecha_inicio: camposProgramacion.fecha_inicio.optional(),
    fecha_fin: camposProgramacion.fecha_fin.optional(),
    dias_semana: camposProgramacion.dias_semana.optional(),
  })
  .refine((datos) => Object.values(datos).some((valor) => valor !== undefined), {
    message: 'Envía al menos un campo para actualizar la programación.',
  });

export const cambiarEstadoProgramacionSchema = z.object({
  estado: z.enum(ESTADOS_PROGRAMACION, {
    error: 'El estado debe ser programada, cancelada o inactiva.',
  }),
});
