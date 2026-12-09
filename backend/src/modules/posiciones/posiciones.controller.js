import { listarUltimasPosiciones, registrarPosicion } from './posiciones.service.js';

const manejarErrorPosicion = (error, res, next) => {
  // 23503 = foreign_key_violation (vehículo o programación inexistente por concurrencia)
  if (error.code === '23503') {
    const esProgramacion = error.constraint?.includes('programacion');
    return res.status(404).json({
      error: esProgramacion ? 'Programación no encontrada' : 'Vehículo no encontrado',
      mensaje: esProgramacion
        ? 'No existe una programación registrada con ese identificador.'
        : 'No existe un vehículo registrado con ese identificador.',
    });
  }

  // 23514 = check_violation (rangos de latitud, longitud o velocidad)
  if (error.code === '23514') {
    return res.status(400).json({
      error: 'Datos inválidos',
      mensaje: 'Las coordenadas o la velocidad no cumplen las restricciones de validación.',
    });
  }

  // 42P01 = tabla inexistente
  if (error.code === '42P01') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje:
        'La base de datos aún no tiene las tablas de posiciones. Ejecuta "npm run migrate up".',
    });
  }

  return next(error);
};

/**
 * POST /api/posiciones — Registrar posición actual e historial de un vehículo (RF-28)
 */
export const registrar = async (req, res, next) => {
  try {
    const resultado = await registrarPosicion(req.body);

    if (resultado.error === 'VEHICULO_NO_ENCONTRADO') {
      return res.status(404).json({
        error: 'Vehículo no encontrado',
        mensaje: `No existe un vehículo registrado con el identificador ${req.body.vehiculo_id}.`,
      });
    }

    if (resultado.error === 'PROGRAMACION_NO_ENCONTRADA') {
      return res.status(404).json({
        error: 'Programación no encontrada',
        mensaje: `No existe una programación registrada con el identificador ${req.body.programacion_id}.`,
      });
    }

    return res.status(201).json({
      mensaje: resultado.datos.ultima_posicion_actualizada
        ? 'Posición registrada correctamente.'
        : 'Posición registrada en el historial. Es anterior a la última conocida, así que la posición actual del camión no cambió.',
      datos: resultado.datos,
    });
  } catch (error) {
    return manejarErrorPosicion(error, res, next);
  }
};

/**
 * GET /api/posiciones/ultimas — Consultar la última posición de cada vehículo (RF-29, RNF-09, RNF-19)
 */
export const listarUltimas = async (req, res, next) => {
  try {
    const datos = await listarUltimasPosiciones(req.consulta);
    return res.status(200).json({ datos });
  } catch (error) {
    return manejarErrorPosicion(error, res, next);
  }
};
