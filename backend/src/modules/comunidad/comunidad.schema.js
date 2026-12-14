import { z } from 'zod';
import { limpiarLinea, limpiarTexto } from '../../utils/texto.js';

const enteroPositivo = (mensaje) =>
  z.preprocess(
    (v) => (typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v.trim()) : v),
    z.number({ error: mensaje }).int(mensaje).positive(mensaje)
  );

const opcional = (schema) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional());

/** Texto plano limpio con largo mínimo y máximo (mensajes en español). */
export const textoEntre = (limpiar, min, max, nombre) =>
  z
    .string({ error: `Escribe ${nombre}.` })
    .transform(limpiar)
    .pipe(
      z
        .string()
        .min(min, `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} debe tener entre ${min} y ${max} caracteres.`)
        .max(max, `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} debe tener entre ${min} y ${max} caracteres.`)
    );

export const CATEGORIAS_FORO = ['consejo', 'pregunta', 'iniciativa', 'otro'];
const MENSAJE_CATEGORIA = 'Elige una categoría: consejo, pregunta, iniciativa u otro.';

export const idParamSchema = z.object({
  id: enteroPositivo('El identificador debe ser un número entero positivo.'),
});

/** GET /api/comunidad/publicaciones?categoria=&barrioId=&pagina= */
export const listarPublicacionesSchema = z.object({
  categoria: opcional(z.enum(CATEGORIAS_FORO, { error: MENSAJE_CATEGORIA })),
  barrioId: opcional(enteroPositivo('El barrio no es válido.')),
  pagina: opcional(enteroPositivo('La página debe ser un número entero positivo.')),
});

/** POST /api/comunidad/publicaciones */
export const crearPublicacionSchema = z.object({
  categoria: z.enum(CATEGORIAS_FORO, { error: MENSAJE_CATEGORIA }),
  titulo: textoEntre(limpiarLinea, 5, 120, 'el título'),
  contenido: textoEntre(limpiarTexto, 10, 3000, 'el contenido'),
  barrioId: z.preprocess((v) => (v === '' ? null : v), enteroPositivo('El barrio no es válido.').nullable().optional()),
});

/** POST /api/comunidad/publicaciones/:id/comentarios */
export const comentarioSchema = z.object({
  contenido: textoEntre(limpiarTexto, 2, 1000, 'el comentario'),
});

/** GET /api/comunidad/jornadas?pasadas=true */
export const listarJornadasSchema = z.object({
  pasadas: opcional(z.enum(['true', 'false'], { error: 'pasadas debe ser true o false.' })),
});
