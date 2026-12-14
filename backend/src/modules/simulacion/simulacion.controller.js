import {
  detenerSimulacion,
  iniciarSimulacion,
  obtenerEstadoSimulacion,
} from './simulacion.service.js';

const manejarErrorSimulacion = (error, res, next) => {
  if (error.code === '42P01') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje:
        'La base de datos aún no tiene todas las tablas requeridas. Ejecuta "npm run migrate up".',
    });
  }
  return next(error);
};

/**
 * GET /api/simulacion/estado — Estado actual de los camiones en simulación
 */
export const estado = (req, res) => {
  return res.status(200).json({ datos: obtenerEstadoSimulacion() });
};

/**
 * POST /api/simulacion/iniciar — Inicia la simulación de 1 o 2 servicios programados (RF-26, RF-27)
 */
export const iniciar = async (req, res, next) => {
  try {
    const resultado = await iniciarSimulacion(req.body);

    if (resultado.error === 'LIMITE_CAMIONES') {
      return res.status(409).json({
        error: 'Límite de simulación alcanzado',
        mensaje:
          'Solo se pueden simular hasta 2 camiones al mismo tiempo. Detén una simulación antes de iniciar otra.',
      });
    }

    if (resultado.error === 'SIN_SERVICIOS_DISPONIBLES') {
      return res.status(404).json({
        error: 'Sin servicios simulables',
        mensaje:
          'No hay servicios programados disponibles con vehículo activo y trazado válido para simular.',
      });
    }

    if (resultado.error === 'PROGRAMACION_NO_ENCONTRADA') {
      return res.status(404).json({
        error: 'Programación no encontrada',
        mensaje: `No existe una programación registrada con el identificador ${resultado.detalle}.`,
      });
    }

    if (
      resultado.error === 'PROGRAMACION_NO_ACTIVA' ||
      resultado.error === 'VEHICULO_INACTIVO' ||
      resultado.error === 'RUTA_SIN_TRAZADO' ||
      resultado.error === 'CAMION_YA_SIMULANDO'
    ) {
      return res.status(409).json({
        error: 'No se puede simular el servicio',
        mensaje: resultado.detalle,
      });
    }

    return res.status(200).json({
      mensaje: `Simulación iniciada para ${resultado.datos.iniciadas.length} camión(es).`,
      datos: resultado.datos,
    });
  } catch (error) {
    return manejarErrorSimulacion(error, res, next);
  }
};

/**
 * POST /api/simulacion/detener — Detiene una o todas las simulaciones activas
 */
export const detener = (req, res) => {
  const resultado = detenerSimulacion(req.body);

  if (resultado.error === 'SIMULACION_NO_ACTIVA') {
    return res.status(404).json({
      error: 'Simulación no encontrada',
      mensaje: 'No hay una simulación activa para el vehículo o programación indicada.',
    });
  }

  const cantidad = resultado.datos.detenidas.length;
  return res.status(200).json({
    mensaje:
      cantidad > 0
        ? `Simulación detenida para ${cantidad} camión(es).`
        : 'No había simulaciones activas.',
    datos: resultado.datos,
  });
};
