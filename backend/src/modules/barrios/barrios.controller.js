import {
  listarBarrios,
  obtenerBarrioPorId,
  listarComunas,
  crearBarrio,
  actualizarBarrio,
} from './barrios.service.js';

const responderNoEncontrado = (res) =>
  res.status(404).json({
    error: 'Barrio no encontrado',
    mensaje: 'No existe un barrio registrado con ese identificador.',
  });

/**
 * Traduce errores conocidos de PostgreSQL a respuestas claras en español.
 */
const manejarErrorBarrio = (error, res, next, nombre) => {
  // 23505 = unique_violation: índice barrios_nombre_unico sobre LOWER(nombre)
  if (error.code === '23505') {
    return res.status(409).json({
      error: 'Barrio duplicado',
      mensaje: `Ya existe un barrio llamado ${nombre ? `"${nombre}"` : 'así'}. El nombre no puede repetirse.`,
      campo: 'nombre',
    });
  }

  // 23503 = foreign_key_violation: la comuna no existe
  if (error.code === '23503') {
    return res.status(400).json({
      error: 'Comuna inexistente',
      mensaje: 'La comuna indicada no existe. Consulta GET /api/admin/barrios/comunas para ver el identificador (id) de cada comuna.',
      campo: 'comuna_id',
    });
  }

  // 42P01 = tabla inexistente: faltan migraciones
  if (error.code === '42P01') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje: 'La base de datos aún no tiene las tablas de barrios. Ejecuta "npm run migrate up".',
    });
  }

  return next(error);
};

/** GET /api/admin/barrios — Listar barrios (RF-13) */
export const listar = async (req, res, next) => {
  try {
    return res.status(200).json({ datos: await listarBarrios(req.consulta) });
  } catch (error) {
    return manejarErrorBarrio(error, res, next);
  }
};

/** GET /api/admin/barrios/comunas — Comunas para el selector del formulario */
export const comunas = async (req, res, next) => {
  try {
    return res.status(200).json({ datos: await listarComunas() });
  } catch (error) {
    return manejarErrorBarrio(error, res, next);
  }
};

/** GET /api/admin/barrios/:id — Consultar un barrio (RF-13) */
export const obtenerPorId = async (req, res, next) => {
  try {
    const barrio = await obtenerBarrioPorId(req.parametros.id);
    if (!barrio) return responderNoEncontrado(res);
    return res.status(200).json({ datos: barrio });
  } catch (error) {
    return manejarErrorBarrio(error, res, next);
  }
};

/** POST /api/admin/barrios — Registrar barrio (RF-13) */
export const crear = async (req, res, next) => {
  try {
    const barrio = await crearBarrio(req.body);
    return res.status(201).json({ mensaje: 'Barrio registrado correctamente.', datos: barrio });
  } catch (error) {
    return manejarErrorBarrio(error, res, next, req.body?.nombre);
  }
};

/** PUT / PATCH /api/admin/barrios/:id — Editar barrio (RF-13) */
export const actualizar = async (req, res, next) => {
  try {
    const barrio = await actualizarBarrio(req.parametros.id, req.body);
    if (!barrio) return responderNoEncontrado(res);
    return res.status(200).json({ mensaje: 'Barrio actualizado correctamente.', datos: barrio });
  } catch (error) {
    return manejarErrorBarrio(error, res, next, req.body?.nombre);
  }
};
