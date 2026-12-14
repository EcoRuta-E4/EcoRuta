import {
  ErrorProgramacion,
  listarProgramaciones,
  obtenerProgramacionPorId,
  crearProgramacion,
  actualizarProgramacion,
  cambiarEstadoProgramacion,
  verificarProgramacion,
} from './programaciones.service.js';

const responderNoEncontrada = (res) =>
  res.status(404).json({
    error: 'Programación no encontrada',
    mensaje: 'No existe una programación registrada con ese identificador.',
  });

/**
 * Traduce errores de negocio y de PostgreSQL a respuestas claras en español.
 * "campo" le dice a la pantalla junto a qué campo mostrar el mensaje.
 */
const manejarErrorProgramacion = (error, res, next) => {
  if (error instanceof ErrorProgramacion) {
    const { motivos = [], conflictos = [], campo } = error.detalle;

    switch (error.codigo) {
      case 'REFERENCIA_INEXISTENTE':
        return res.status(400).json({ error: 'Datos inexistentes', mensaje: error.message, campo: motivos[0]?.campo, motivos });
      case 'DATOS_INVALIDOS':
        return res.status(400).json({ error: 'Datos inválidos', mensaje: error.message, campo });
      case 'RECURSO_NO_DISPONIBLE':
        // RF-20: los datos están bien escritos, pero el vehículo, conductor, ruta o turno no se pueden usar.
        return res.status(422).json({ error: 'No se puede programar', mensaje: error.message, campo: motivos[0]?.campo, motivos });
      case 'CONFLICTO':
        // RF-21: advertencia de cruce con otra programación del mismo vehículo o conductor.
        return res.status(409).json({
          error: 'Conflicto de programación',
          mensaje: error.message,
          campo: conflictos[0]?.tipo === 'conductor' ? 'conductor_id' : 'vehiculo_id',
          conflictos,
        });
      case 'NO_EDITABLE':
        return res.status(409).json({ error: 'Programación no editable', mensaje: error.message, campo: 'estado' });
      default:
        break;
    }
  }

  // 23503 = foreign_key_violation: alguien borró la ruta, vehículo, conductor o turno justo antes de guardar
  if (error.code === '23503') {
    return res.status(400).json({
      error: 'Datos inexistentes',
      mensaje: 'La ruta, el vehículo, el conductor o el turno ya no existe. Recarga los datos e intenta de nuevo.',
    });
  }

  // 23514 = check_violation (fechas invertidas, día fuera de 1 a 7 o estado no permitido)
  if (error.code === '23514') {
    return res.status(400).json({
      error: 'Datos inválidos',
      mensaje: 'Los datos de la programación no cumplen las restricciones de la base de datos.',
    });
  }

  // 42P01 = tabla o vista inexistente, 42883 = función inexistente (falta la migración 13)
  if (error.code === '42P01' || error.code === '42883') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje: 'La base de datos aún no tiene las tablas o funciones de programaciones. Ejecuta "npm run migrate up".',
    });
  }

  return next(error);
};

/** GET /api/admin/programaciones — Listar con filtros (RF-19, RF-24) */
export const listar = async (req, res, next) => {
  try {
    return res.status(200).json({ datos: await listarProgramaciones(req.consulta) });
  } catch (error) {
    return manejarErrorProgramacion(error, res, next);
  }
};

/** GET /api/admin/programaciones/:id — Consultar una programación */
export const obtenerPorId = async (req, res, next) => {
  try {
    const programacion = await obtenerProgramacionPorId(req.parametros.id);
    if (!programacion) return responderNoEncontrada(res);
    return res.status(200).json({ datos: programacion });
  } catch (error) {
    return manejarErrorProgramacion(error, res, next);
  }
};

/** POST /api/admin/programaciones — Programar una ruta (RF-19 a RF-21) */
export const crear = async (req, res, next) => {
  try {
    const programacion = await crearProgramacion(req.body);
    return res.status(201).json({ mensaje: 'Programación creada correctamente.', datos: programacion });
  } catch (error) {
    return manejarErrorProgramacion(error, res, next);
  }
};

/** POST /api/admin/programaciones/verificar — Revisar sin guardar (RF-20, RF-21) */
export const verificar = async (req, res, next) => {
  try {
    const resultado = await verificarProgramacion(req.body);
    const mensaje = resultado.se_puede_programar
      ? 'Se puede programar: no hay problemas ni conflictos.'
      : (resultado.problemas[0] || resultado.conflictos[0]).mensaje;
    return res.status(200).json({ mensaje, datos: resultado });
  } catch (error) {
    return manejarErrorProgramacion(error, res, next);
  }
};

/** PUT / PATCH /api/admin/programaciones/:id — Editar (RF-19) */
export const actualizar = async (req, res, next) => {
  try {
    const programacion = await actualizarProgramacion(req.parametros.id, req.body);
    if (!programacion) return responderNoEncontrada(res);
    return res.status(200).json({ mensaje: 'Programación actualizada correctamente.', datos: programacion });
  } catch (error) {
    return manejarErrorProgramacion(error, res, next);
  }
};

const MENSAJES_ESTADO = {
  programada: 'Programación activada de nuevo correctamente.',
  cancelada: 'Programación cancelada correctamente. Se conserva en el historial.',
  inactiva: 'Programación desactivada correctamente. Se conserva en el historial.',
};

const responderCambioEstado = async (req, res, next, estado) => {
  try {
    const resultado = await cambiarEstadoProgramacion(req.parametros.id, estado);
    if (!resultado) return responderNoEncontrada(res);
    const mensaje =
      resultado.anterior === estado ? `La programación ya estaba ${estado}.` : MENSAJES_ESTADO[estado];
    return res.status(200).json({ mensaje, datos: resultado.programacion });
  } catch (error) {
    return manejarErrorProgramacion(error, res, next);
  }
};

/** PATCH /api/admin/programaciones/:id/estado — Cancelar, desactivar o volver a programar (RF-19) */
export const cambiarEstado = (req, res, next) => responderCambioEstado(req, res, next, req.body.estado);

/** DELETE /api/admin/programaciones/:id — Desactiva (no borra) */
export const desactivar = (req, res, next) => responderCambioEstado(req, res, next, 'inactiva');
