import {
  listarPublicaciones,
  obtenerPublicacion,
  listarMias,
  crearPublicacion,
  duenoDe,
  eliminarPublicacion,
  publicacionVisible,
  crearComentario,
  eliminarComentario,
  listarJornadas,
  jornadaExiste,
  cambiarAsistencia,
} from './comunidad.service.js';
import { nombreCorto } from '../../utils/autor.js';

const PUBLICACION_NO_ENCONTRADA = {
  error: 'Publicación no encontrada',
  mensaje: 'No encontramos esa publicación. Puede que la hayan eliminado.',
};

const responder = (fn) => async (req, res, next) => {
  try {
    return await fn(req, res);
  } catch (error) {
    if (error.code === '42P01') {
      return res.status(503).json({
        error: 'Base de datos desactualizada',
        mensaje: 'La base de datos aún no tiene las tablas de la comunidad. Ejecuta "npm run migrate up".',
      });
    }
    if (error.code === '23503') {
      return res.status(400).json({ error: 'Datos inválidos', mensaje: 'El barrio elegido no existe. Búscalo de nuevo.' });
    }
    return next(error);
  }
};

const usuarioId = (req) => req.usuario?.id ?? null;

// ---------- Foro ----------

export const listar = responder(async (req, res) =>
  res.status(200).json({ datos: await listarPublicaciones(req.consulta, usuarioId(req)) })
);

export const detalle = responder(async (req, res) => {
  const datos = await obtenerPublicacion(req.parametros.id, usuarioId(req));
  if (!datos) return res.status(404).json(PUBLICACION_NO_ENCONTRADA);
  return res.status(200).json({ datos });
});

export const mias = responder(async (req, res) => res.status(200).json({ datos: await listarMias(req.usuario.id) }));

export const crear = responder(async (req, res) => {
  const id = await crearPublicacion(req.usuario.id, req.body);
  const datos = await obtenerPublicacion(id, req.usuario.id);
  return res.status(201).json({ mensaje: 'Tu publicación quedó en el foro.', datos });
});

/** Solo el autor puede borrar (403 para cualquier otra persona). */
const borrarSiEsAutor = (tabla, eliminar, mensajes) =>
  responder(async (req, res) => {
    const dueno = await duenoDe(tabla, req.parametros.id);
    if (dueno === null) return res.status(404).json(mensajes.noEncontrado);
    if (dueno !== req.usuario.id) {
      return res.status(403).json({ error: 'Acceso denegado', mensaje: mensajes.ajeno });
    }
    await eliminar(req.parametros.id);
    return res.status(200).json({ mensaje: mensajes.ok });
  });

export const borrarPublicacion = borrarSiEsAutor('publicaciones', eliminarPublicacion, {
  noEncontrado: PUBLICACION_NO_ENCONTRADA,
  ajeno: 'Solo quien escribió la publicación puede eliminarla.',
  ok: 'Publicación eliminada.',
});

export const borrarComentario = borrarSiEsAutor('comentarios', eliminarComentario, {
  noEncontrado: { error: 'Comentario no encontrado', mensaje: 'No encontramos ese comentario.' },
  ajeno: 'Solo quien escribió el comentario puede eliminarlo.',
  ok: 'Comentario eliminado.',
});

export const comentar = responder(async (req, res) => {
  if (!(await publicacionVisible(req.parametros.id))) return res.status(404).json(PUBLICACION_NO_ENCONTRADA);
  const c = await crearComentario(req.parametros.id, req.usuario.id, req.body.contenido);
  return res.status(201).json({
    mensaje: 'Comentario publicado.',
    datos: { id: c.id, contenido: c.contenido, autorNombre: nombreCorto(req.usuario.nombre), esMio: true, creadoEn: c.creado_en },
  });
});

// ---------- Jornadas ----------

export const jornadas = responder(async (req, res) =>
  res.status(200).json({ datos: await listarJornadas({ pasadas: req.consulta.pasadas === 'true' }, usuarioId(req)) })
);

const asistencia = (asistir) =>
  responder(async (req, res) => {
    if (!(await jornadaExiste(req.parametros.id))) {
      return res.status(404).json({ error: 'Jornada no encontrada', mensaje: 'No encontramos esa jornada.' });
    }
    const datos = await cambiarAsistencia(req.parametros.id, req.usuario.id, asistir);
    return res.status(200).json({ mensaje: asistir ? '¡Te esperamos!' : 'Cancelaste tu asistencia.', datos });
  });

export const asistir = asistencia(true);
export const cancelarAsistencia = asistencia(false);
