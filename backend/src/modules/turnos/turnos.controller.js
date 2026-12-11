import {
  ErrorTurno,
  listarTurnos,
  obtenerTurnoPorId,
  crearTurno,
  actualizarTurno,
  cambiarActivoTurno,
} from './turnos.service.js';

const responderNoEncontrado = (res) =>
  res.status(404).json({
    error: 'Turno no encontrado',
    mensaje: 'No existe un turno registrado con ese identificador.',
  });

/**
 * Traduce errores de negocio y de PostgreSQL a respuestas claras en español.
 */
const manejarErrorTurno = (error, res, next, nombre) => {
  if (error instanceof ErrorTurno && error.codigo === 'TURNO_EN_USO') {
    return res.status(409).json({
      error: 'Turno en uso',
      mensaje: error.message,
      campo: 'hora_inicio',
      programaciones_vigentes: error.detalle.programaciones_vigentes,
    });
  }

  // 23505 = unique_violation: índice turnos_nombre_unico sobre LOWER(nombre)
  if (error.code === '23505') {
    return res.status(409).json({
      error: 'Turno duplicado',
      mensaje: `Ya existe un turno llamado ${nombre ? `"${nombre}"` : 'así'}. El nombre no puede repetirse.`,
      campo: 'nombre',
    });
  }

  // 23514 = check_violation: turnos_horas_distintas (al editar solo una de las dos horas)
  if (error.code === '23514') {
    return res.status(400).json({
      error: 'Datos inválidos',
      mensaje: 'La hora de inicio y la hora de finalización del turno no pueden ser iguales.',
      campo: 'hora_fin',
    });
  }

  if (error.code === '42P01') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje: 'La base de datos aún no tiene la tabla de turnos. Ejecuta "npm run migrate up".',
    });
  }

  return next(error);
};

/** GET /api/admin/turnos — Listar turnos (RF-18) */
export const listar = async (req, res, next) => {
  try {
    return res.status(200).json({ datos: await listarTurnos(req.consulta) });
  } catch (error) {
    return manejarErrorTurno(error, res, next);
  }
};

/** GET /api/admin/turnos/:id — Consultar un turno */
export const obtenerPorId = async (req, res, next) => {
  try {
    const turno = await obtenerTurnoPorId(req.parametros.id);
    if (!turno) return responderNoEncontrado(res);
    return res.status(200).json({ datos: turno });
  } catch (error) {
    return manejarErrorTurno(error, res, next);
  }
};

/** POST /api/admin/turnos — Crear turno (RF-18) */
export const crear = async (req, res, next) => {
  try {
    const turno = await crearTurno(req.body);
    return res.status(201).json({ mensaje: 'Turno creado correctamente.', datos: turno });
  } catch (error) {
    return manejarErrorTurno(error, res, next, req.body?.nombre);
  }
};

/** PUT / PATCH /api/admin/turnos/:id — Editar turno (RF-18) */
export const actualizar = async (req, res, next) => {
  try {
    const turno = await actualizarTurno(req.parametros.id, req.body);
    if (!turno) return responderNoEncontrado(res);
    return res.status(200).json({ mensaje: 'Turno actualizado correctamente.', datos: turno });
  } catch (error) {
    return manejarErrorTurno(error, res, next, req.body?.nombre);
  }
};

/** PATCH /api/admin/turnos/:id/estado — Activar o desactivar */
export const cambiarEstado = async (req, res, next) => {
  try {
    const turno = await cambiarActivoTurno(req.parametros.id, req.body.activo);
    if (!turno) return responderNoEncontrado(res);
    return res.status(200).json({
      mensaje: turno.activo ? 'Turno activado correctamente.' : 'Turno desactivado correctamente. No se podrá usar en programaciones nuevas.',
      datos: turno,
    });
  } catch (error) {
    return manejarErrorTurno(error, res, next);
  }
};

/** DELETE /api/admin/turnos/:id — Desactiva el turno (no lo borra) */
export const desactivar = async (req, res, next) => {
  try {
    const turno = await cambiarActivoTurno(req.parametros.id, false);
    if (!turno) return responderNoEncontrado(res);
    return res.status(200).json({
      mensaje: 'Turno desactivado correctamente. No se podrá usar en programaciones nuevas.',
      datos: turno,
    });
  } catch (error) {
    return manejarErrorTurno(error, res, next);
  }
};
