import { z } from 'zod';
import { limpiarLinea, limpiarTexto } from '../../utils/texto.js';
import { textoEntre } from '../comunidad/comunidad.schema.js';

const enteroPositivo = (mensaje) =>
  z.preprocess(
    (v) => (typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v.trim()) : v),
    z.number({ error: mensaje }).int(mensaje).positive(mensaje)
  );

const opcional = (schema) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional());

const booleano = (mensaje) =>
  z.preprocess((v) => (v === 'true' ? true : v === 'false' ? false : v), z.boolean({ error: mensaje }));

export const ESTADOS = ['pendiente', 'en_revision', 'atendida', 'rechazada'];

/**
 * Cambios de estado permitidos: pendiente → en revisión → atendida / rechazada.
 * Una denuncia cerrada (atendida o rechazada) se puede reabrir pasándola a "en revisión".
 */
export const TRANSICIONES = {
  pendiente: ['en_revision', 'rechazada'],
  en_revision: ['atendida', 'rechazada'],
  atendida: ['en_revision'],
  rechazada: ['en_revision'],
};

export const idParamSchema = z.object({
  id: enteroPositivo('El identificador debe ser un número entero positivo.'),
});

const pagina = opcional(enteroPositivo('La página debe ser un número entero positivo.'));

export const listarDenunciasAdminSchema = z.object({
  estado: opcional(z.enum(ESTADOS, { error: 'El estado no es válido.' })),
  barrioId: opcional(enteroPositivo('El barrio no es válido.')),
  oculta: opcional(booleano('oculta debe ser true o false.')),
  q: opcional(z.string().trim().max(100, 'La búsqueda es demasiado larga.')),
  pagina,
});

export const actualizarDenunciaSchema = z
  .object({
    estado: z.enum(ESTADOS, { error: 'El estado debe ser pendiente, en_revision, atendida o rechazada.' }).optional(),
    respuesta: z
      .string({ error: 'La respuesta debe ser texto.' })
      .transform(limpiarTexto)
      .pipe(z.string().max(1000, 'La respuesta puede tener máximo 1000 caracteres.'))
      .nullable()
      .optional(),
    oculta: z.boolean({ error: 'oculta debe ser true o false.' }).optional(),
  })
  .refine((d) => d.estado !== undefined || d.respuesta !== undefined || d.oculta !== undefined, {
    message: 'Envía al menos un cambio: estado, respuesta u oculta.',
  });

export const listarForoAdminSchema = z.object({
  oculta: opcional(booleano('oculta debe ser true o false.')),
  pagina,
});

export const ocultarSchema = z.object({
  oculta: z.boolean({ error: 'oculta debe ser true o false.' }),
});

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export const jornadaSchema = z.object({
  titulo: textoEntre(limpiarLinea, 5, 120, 'el título'),
  descripcion: textoEntre(limpiarTexto, 10, 3000, 'la descripción'),
  fecha: z
    .string({ error: 'Indica la fecha.' })
    .regex(FECHA, 'La fecha debe tener el formato AAAA-MM-DD.')
    .refine((f) => !Number.isNaN(new Date(`${f}T12:00:00Z`).getTime()), 'La fecha no es válida.'),
  horaInicio: z.string({ error: 'Indica la hora de inicio.' }).regex(HORA, 'La hora debe tener el formato HH:MM (24 horas).'),
  lugar: textoEntre(limpiarLinea, 3, 150, 'el lugar'),
  barrioId: z.preprocess((v) => (v === '' ? null : v), enteroPositivo('El barrio no es válido.').nullable().optional()),
});

export const listarCiudadanosSchema = z.object({
  q: opcional(z.string().trim().max(100, 'La búsqueda es demasiado larga.')),
  activo: opcional(booleano('activo debe ser true o false.')),
  pagina,
});

export const activoSchema = z.object({
  activo: z.boolean({ error: 'activo debe ser true o false.' }),
});
