import {
  listarDenuncias,
  obtenerDenuncia,
  obtenerFoto,
  listarMias,
  contarRecientes,
  crearDenuncia,
  existeVisible,
  cambiarApoyo,
  LIMITE_DIARIO,
} from './denuncias.service.js';
import { revisarFoto } from './foto.js';

const NO_ENCONTRADA = {
  error: 'Denuncia no encontrada',
  mensaje: 'No encontramos esa denuncia. Puede que la hayan retirado.',
};

const responder = (fn) => async (req, res, next) => {
  try {
    return await fn(req, res);
  } catch (error) {
    // 42P01 = tabla inexistente: faltan las migraciones del panel ciudadano
    if (error.code === '42P01') {
      return res.status(503).json({
        error: 'Base de datos desactualizada',
        mensaje: 'La base de datos aún no tiene las tablas de denuncias. Ejecuta "npm run migrate up".',
      });
    }
    return next(error);
  }
};

/** GET /api/denuncias */
export const listar = responder(async (req, res) =>
  res.status(200).json({ datos: await listarDenuncias(req.consulta, req.usuario?.id ?? null) })
);

/** GET /api/denuncias/:id */
export const detalle = responder(async (req, res) => {
  const datos = await obtenerDenuncia(req.parametros.id, req.usuario?.id ?? null);
  if (!datos) return res.status(404).json(NO_ENCONTRADA);
  return res.status(200).json({ datos });
});

/** GET /api/denuncias/:id/foto -> la imagen tal cual, con caché privada de 5 minutos */
export const foto = responder(async (req, res) => {
  const f = await obtenerFoto(req.parametros.id);
  if (!f) {
    return res.status(404).json({ error: 'Foto no encontrada', mensaje: 'Esta denuncia no tiene foto.' });
  }
  res.set({
    'Content-Type': f.tipo_mime,
    // Privada y corta: si el administrador oculta la denuncia, la foto deja de verse en pocos minutos.
    'Cache-Control': 'private, max-age=300',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.status(200).send(f.datos);
});

/** GET /api/denuncias/mias */
export const mias = responder(async (req, res) => res.status(200).json({ datos: await listarMias(req.usuario.id) }));

/** POST /api/denuncias */
export const crear = responder(async (req, res) => {
  const revisada = revisarFoto(req.body.foto);
  if (revisada.error) {
    return res.status(400).json({
      error: 'Datos inválidos',
      mensaje: revisada.error,
      detalles: [{ campo: 'foto', mensaje: revisada.error }],
    });
  }

  if ((await contarRecientes(req.usuario.id)) >= LIMITE_DIARIO) {
    return res.status(429).json({
      error: 'Límite de denuncias',
      mensaje: `Puedes crear máximo ${LIMITE_DIARIO} denuncias cada 24 horas. Inténtalo de nuevo más tarde.`,
    });
  }

  try {
    const id = await crearDenuncia(req.usuario.id, req.body, revisada);
    const datos = await obtenerDenuncia(id, req.usuario.id);
    return res.status(201).json({ mensaje: 'Tu denuncia quedó publicada. Gracias por reportar.', datos });
  } catch (error) {
    // 23503 = el barrio no existe; 23514 = no cumple un CHECK de la tabla
    if (error.code === '23503') {
      return res.status(400).json({
        error: 'Datos inválidos',
        mensaje: 'El barrio elegido no existe. Búscalo de nuevo.',
        detalles: [{ campo: 'barrioId', mensaje: 'El barrio elegido no existe.' }],
      });
    }
    if (error.code === '23514') {
      return res.status(400).json({ error: 'Datos inválidos', mensaje: 'Revisa los datos de la denuncia.' });
    }
    throw error;
  }
});

const apoyo = (apoyar) =>
  responder(async (req, res) => {
    if (!(await existeVisible(req.parametros.id))) return res.status(404).json(NO_ENCONTRADA);
    const datos = await cambiarApoyo(req.parametros.id, req.usuario.id, apoyar);
    return res.status(200).json({
      mensaje: apoyar ? 'Apoyaste esta denuncia.' : 'Quitaste tu apoyo.',
      datos,
    });
  });

/** POST /api/denuncias/:id/apoyo */
export const apoyar = apoyo(true);
/** DELETE /api/denuncias/:id/apoyo */
export const quitarApoyo = apoyo(false);
