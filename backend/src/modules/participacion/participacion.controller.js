import {
  listarDenuncias,
  obtenerEstadoDenuncia,
  actualizarDenuncia,
  historialDenuncia,
  listarPublicaciones,
  listarComentarios,
  ocultarPublicacion,
  ocultarComentario,
  listarJornadas,
  obtenerJornada,
  crearJornada,
  actualizarJornada,
  eliminarJornada,
  listarCiudadanos,
  cambiarActivoCiudadano,
} from './participacion.service.js';
import { TRANSICIONES } from './participacion.schema.js';

const ETIQUETAS = { pendiente: 'pendiente', en_revision: 'en revisión', atendida: 'atendida', rechazada: 'rechazada' };

const responder = (fn) => async (req, res, next) => {
  try {
    return await fn(req, res);
  } catch (error) {
    if (error.code === '42P01') {
      return res.status(503).json({
        error: 'Base de datos desactualizada',
        mensaje: 'La base de datos aún no tiene las tablas del panel ciudadano. Ejecuta "npm run migrate up".',
      });
    }
    if (error.code === '23503') {
      return res.status(400).json({ error: 'Datos inválidos', mensaje: 'El barrio elegido no existe.' });
    }
    return next(error);
  }
};

const noEncontrado = (res, que) =>
  res.status(404).json({ error: `${que} no encontrada`, mensaje: `No encontramos esa ${que.toLowerCase()}.` });

// ---------- Denuncias ----------

export const denuncias = responder(async (req, res) => res.status(200).json({ datos: await listarDenuncias(req.consulta) }));

export const historial = responder(async (req, res) => {
  if (!(await obtenerEstadoDenuncia(req.parametros.id))) return noEncontrado(res, 'Denuncia');
  return res.status(200).json({ datos: await historialDenuncia(req.parametros.id) });
});

/** PATCH /denuncias/:id → estado (con transiciones válidas), respuesta pública y ocultar; guarda el historial. */
export const actualizar = responder(async (req, res) => {
  const { id } = req.parametros;
  const actual = await obtenerEstadoDenuncia(id);
  if (!actual) return noEncontrado(res, 'Denuncia');

  const { estado } = req.body;
  if (estado !== undefined && estado !== actual && !TRANSICIONES[actual].includes(estado)) {
    const permitidos = TRANSICIONES[actual].map((e) => ETIQUETAS[e]).join(' o ');
    return res.status(409).json({
      error: 'Cambio de estado no permitido',
      mensaje: `Una denuncia ${ETIQUETAS[actual]} solo puede pasar a ${permitidos}.`,
    });
  }

  const resultado = await actualizarDenuncia(id, req.usuario.id, req.body, actual);
  return res.status(200).json({
    mensaje: 'Denuncia actualizada.',
    datos: { id: resultado.id, estado: resultado.estado, historial: await historialDenuncia(id) },
  });
});

// ---------- Foro ----------

export const publicaciones = responder(async (req, res) =>
  res.status(200).json({ datos: await listarPublicaciones(req.consulta) })
);

export const comentarios = responder(async (req, res) => res.status(200).json({ datos: await listarComentarios(req.consulta) }));

export const moderarPublicacion = responder(async (req, res) => {
  const datos = await ocultarPublicacion(req.parametros.id, req.body.oculta);
  if (!datos) return noEncontrado(res, 'Publicación');
  return res.status(200).json({ mensaje: datos.oculta ? 'Publicación oculta.' : 'Publicación visible de nuevo.', datos });
});

export const moderarComentario = responder(async (req, res) => {
  const datos = await ocultarComentario(req.parametros.id, req.body.oculta);
  if (!datos) {
    return res.status(404).json({ error: 'Comentario no encontrado', mensaje: 'No encontramos ese comentario.' });
  }
  return res.status(200).json({ mensaje: datos.oculto ? 'Comentario oculto.' : 'Comentario visible de nuevo.', datos });
});

// ---------- Jornadas ----------

export const jornadas = responder(async (req, res) => res.status(200).json({ datos: await listarJornadas() }));

export const nuevaJornada = responder(async (req, res) => {
  const id = await crearJornada(req.body, req.usuario.id);
  return res.status(201).json({ mensaje: 'Jornada creada.', datos: await obtenerJornada(id) });
});

export const editarJornada = responder(async (req, res) => {
  const id = await actualizarJornada(req.parametros.id, req.body);
  if (!id) return noEncontrado(res, 'Jornada');
  return res.status(200).json({ mensaje: 'Jornada actualizada.', datos: await obtenerJornada(id) });
});

export const borrarJornada = responder(async (req, res) => {
  if (!(await eliminarJornada(req.parametros.id))) return noEncontrado(res, 'Jornada');
  return res.status(200).json({ mensaje: 'Jornada eliminada.' });
});

// ---------- Ciudadanos ----------

export const ciudadanos = responder(async (req, res) => res.status(200).json({ datos: await listarCiudadanos(req.consulta) }));

export const cambiarActivo = responder(async (req, res) => {
  const datos = await cambiarActivoCiudadano(req.parametros.id, req.body.activo);
  if (!datos) {
    return res.status(404).json({
      error: 'Ciudadano no encontrado',
      mensaje: 'No encontramos esa cuenta de ciudadano. Las cuentas de administrador no se gestionan aquí.',
    });
  }
  return res.status(200).json({ mensaje: datos.activo ? 'Cuenta activada.' : 'Cuenta desactivada.', datos });
});
