import { z } from 'zod';
import { limpiarLinea, limpiarTexto } from '../../utils/texto.js';

const enteroPositivo = (mensaje) =>
  z.preprocess(
    (v) => (typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v.trim()) : v),
    z.number({ error: mensaje }).int(mensaje).positive(mensaje)
  );

const opcional = (schema) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional());

export const CATEGORIAS = ['basura_acumulada', 'punto_critico', 'quema_basura', 'camion_no_paso', 'otro'];
export const ESTADOS = ['pendiente', 'en_revision', 'atendida', 'rechazada'];

// Límites del Distrito de Buenaventura (los mismos del CHECK de la tabla y del mapa)
export const LIMITES = { latMin: 3.0, latMax: 4.3, lngMin: -77.7, lngMax: -76.4 };

const MENSAJE_CATEGORIA = 'Elige una categoría: basura acumulada, punto crítico, quema de basura, camión no pasó u otro.';

export const idParamSchema = z.object({
  id: enteroPositivo('El identificador debe ser un número entero positivo.'),
});

/** GET /api/denuncias?barrioId=&categoria=&estado=&orden=&pagina=&porPagina= */
export const listarDenunciasSchema = z.object({
  barrioId: opcional(enteroPositivo('El barrio no es válido.')),
  categoria: opcional(z.enum(CATEGORIAS, { error: MENSAJE_CATEGORIA })),
  estado: opcional(z.enum(ESTADOS, { error: 'El estado debe ser pendiente, en_revision, atendida o rechazada.' })),
  orden: opcional(z.enum(['recientes', 'apoyadas'], { error: 'El orden debe ser recientes o apoyadas.' })),
  pagina: opcional(enteroPositivo('La página debe ser un número entero positivo.')),
  porPagina: opcional(
    z.preprocess(
      (v) => (typeof v === 'string' ? Number(v) : v),
      z.number().int().min(1).max(30, 'Se pueden pedir máximo 30 denuncias por página.')
    )
  ),
});

const coordenada = (min, max, nombre) =>
  z
    .number({ error: `La ${nombre} debe ser un número.` })
    .min(min, 'La ubicación debe estar dentro de Buenaventura.')
    .max(max, 'La ubicación debe estar dentro de Buenaventura.')
    .nullable()
    .optional();

/** POST /api/denuncias (la foto llega en base64 y se revisa en el controlador) */
export const crearDenunciaSchema = z
  .object({
    barrioId: enteroPositivo('Elige el barrio donde ocurre el problema.'),
    categoria: z.enum(CATEGORIAS, { error: MENSAJE_CATEGORIA }),
    titulo: z
      .string({ error: 'Escribe un título.' })
      .transform(limpiarLinea)
      .pipe(
        z
          .string()
          .min(5, 'El título debe tener entre 5 y 120 caracteres.')
          .max(120, 'El título debe tener entre 5 y 120 caracteres.')
      ),
    descripcion: z
      .string({ error: 'Describe el problema.' })
      .transform(limpiarTexto)
      .pipe(
        z
          .string()
          .min(20, 'La descripción debe tener entre 20 y 1000 caracteres.')
          .max(1000, 'La descripción debe tener entre 20 y 1000 caracteres.')
      ),
    lat: coordenada(LIMITES.latMin, LIMITES.latMax, 'latitud'),
    lng: coordenada(LIMITES.lngMin, LIMITES.lngMax, 'longitud'),
    foto: z
      .object({
        tipo: z.string({ error: 'Indica el tipo de la foto.' }),
        datos: z.string({ error: 'La foto no llegó completa.' }).min(1, 'La foto no llegó completa.'),
      })
      .nullable()
      .optional(),
  })
  .superRefine((d, ctx) => {
    const conLat = d.lat !== undefined && d.lat !== null;
    const conLng = d.lng !== undefined && d.lng !== null;
    if (conLat !== conLng) {
      ctx.addIssue({ code: 'custom', path: ['lat'], message: 'La ubicación debe tener latitud y longitud.' });
    }
  });
