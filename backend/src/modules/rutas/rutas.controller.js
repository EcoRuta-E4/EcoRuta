import {
  ErrorRuta,
  listarRutas,
  obtenerRutaPorId,
  crearRuta,
  actualizarRuta,
  cambiarEstadoRuta,
  guardarTrazado,
} from './rutas.service.js';

const responderNoEncontrada = (res) =>
  res.status(404).json({
    error: 'Ruta no encontrada',
    mensaje: 'No existe una ruta registrada con ese identificador.',
  });

/**
 * Traduce errores de negocio y de PostgreSQL a respuestas claras en español.
 */
const manejarErrorRuta = (error, res, next, nombre) => {
  if (error instanceof ErrorRuta && error.codigo === 'BARRIOS_INEXISTENTES') {
    return res.status(400).json({
      error: 'Barrios inexistentes',
      mensaje: error.message,
      campo: 'barrios',
      faltantes: error.detalle.faltantes,
    });
  }

  // 23505 = unique_violation: índice rutas_nombre_unico sobre LOWER(nombre)
  if (error.code === '23505') {
    return res.status(409).json({
      error: 'Ruta duplicada',
      mensaje: `Ya existe una ruta llamada ${nombre ? `"${nombre}"` : 'así'}. El nombre no puede repetirse.`,
      campo: 'nombre',
    });
  }

  // 23514 = check_violation (tipo de servicio, estado o trazado con menos de 2 puntos)
  if (error.code === '23514') {
    return res.status(400).json({
      error: 'Datos inválidos',
      mensaje: 'Los datos de la ruta no cumplen las restricciones de la base de datos.',
    });
  }

  if (error.code === '42P01') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje: 'La base de datos aún no tiene las tablas de rutas. Ejecuta "npm run migrate up".',
    });
  }

  return next(error);
};

/** GET /api/admin/rutas — Listar rutas (RF-14) */
export const listar = async (req, res, next) => {
  try {
    return res.status(200).json({ datos: await listarRutas(req.consulta) });
  } catch (error) {
    return manejarErrorRuta(error, res, next);
  }
};

/** GET /api/admin/rutas/:id — Consultar ruta con su trazado (RF-14, RF-16) */
export const obtenerPorId = async (req, res, next) => {
  try {
    const ruta = await obtenerRutaPorId(req.parametros.id);
    if (!ruta) return responderNoEncontrada(res);
    return res.status(200).json({ datos: ruta });
  } catch (error) {
    return manejarErrorRuta(error, res, next);
  }
};

/** POST /api/admin/rutas — Crear ruta (RF-14) */
export const crear = async (req, res, next) => {
  try {
    const ruta = await crearRuta(req.body);
    return res.status(201).json({ mensaje: 'Ruta creada correctamente.', datos: ruta });
  } catch (error) {
    return manejarErrorRuta(error, res, next, req.body?.nombre);
  }
};

/** PUT / PATCH /api/admin/rutas/:id — Editar ruta (RF-14) */
export const actualizar = async (req, res, next) => {
  try {
    const ruta = await actualizarRuta(req.parametros.id, req.body);
    if (!ruta) return responderNoEncontrada(res);
    return res.status(200).json({ mensaje: 'Ruta actualizada correctamente.', datos: ruta });
  } catch (error) {
    return manejarErrorRuta(error, res, next, req.body?.nombre);
  }
};

/** PATCH /api/admin/rutas/:id/estado — Activar o suspender (RF-14) */
export const cambiarEstado = async (req, res, next) => {
  try {
    const ruta = await cambiarEstadoRuta(req.parametros.id, req.body.estado);
    if (!ruta) return responderNoEncontrada(res);
    const accion = ruta.estado === 'activa' ? 'activada' : 'suspendida';
    return res.status(200).json({ mensaje: `Ruta ${accion} correctamente.`, datos: ruta });
  } catch (error) {
    return manejarErrorRuta(error, res, next);
  }
};

/** PUT /api/admin/rutas/:id/trazado — Guardar el trazado dibujado (RF-16) */
export const guardarTrazadoRuta = async (req, res, next) => {
  try {
    const ruta = await guardarTrazado(req.parametros.id, req.body.trazado);
    if (!ruta) return responderNoEncontrada(res);
    return res.status(200).json({
      mensaje: `Trazado guardado correctamente (${ruta.total_puntos} puntos).`,
      datos: ruta,
    });
  } catch (error) {
    return manejarErrorRuta(error, res, next);
  }
};
