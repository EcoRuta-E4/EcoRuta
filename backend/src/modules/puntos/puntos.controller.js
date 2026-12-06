import {
  actualizarPunto,
  crearPunto,
  listarPuntos,
  nombreRepetido,
  obtenerBarrio,
  obtenerPunto,
} from './puntos.service.js';

const barrioNoEncontrado = (res) =>
  res.status(404).json({
    error: 'Barrio no encontrado',
    mensaje: 'No existe un barrio registrado con ese identificador.',
  });

const puntoNoEncontrado = (res) =>
  res.status(404).json({
    error: 'Punto no encontrado',
    mensaje: 'Ese punto de recolección no existe en el barrio indicado.',
  });

const nombreDuplicado = (res, nombre, barrio) =>
  res.status(409).json({
    error: 'Punto duplicado',
    mensaje: `Ya hay un punto activo llamado "${nombre}" en ${barrio}. Usa otro nombre.`,
    campo: 'nombre',
  });

/** Errores de PostgreSQL conocidos; el resto sigue al manejador general. */
const manejarError = (error, res, next) => {
  // 42P01 = tabla inexistente: faltan migraciones
  if (error.code === '42P01') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje: 'La base de datos aún no tiene la tabla de puntos de recolección. Ejecuta "npm run migrate up".',
    });
  }
  return next(error);
};

/** GET /api/admin/barrios/:id/puntos — Puntos del barrio (RF-17) */
export const listar = async (req, res, next) => {
  try {
    const barrio = await obtenerBarrio(req.parametros.id);
    if (!barrio) return barrioNoEncontrado(res);
    const puntos = await listarPuntos(barrio.id, req.consulta);
    return res.status(200).json({ datos: puntos });
  } catch (error) {
    return manejarError(error, res, next);
  }
};

/** POST /api/admin/barrios/:id/puntos — Registrar un punto (RF-17) */
export const crear = async (req, res, next) => {
  try {
    const barrio = await obtenerBarrio(req.parametros.id);
    if (!barrio) return barrioNoEncontrado(res);
    if (!barrio.activo) {
      return res.status(409).json({
        error: 'Barrio inactivo',
        mensaje: `El barrio ${barrio.nombre} está desactivado. Actívalo antes de agregarle puntos.`,
      });
    }
    if (await nombreRepetido(barrio.id, req.body.nombre)) return nombreDuplicado(res, req.body.nombre, barrio.nombre);

    const punto = await crearPunto(barrio.id, req.body);
    return res.status(201).json({ mensaje: `Punto registrado en ${barrio.nombre}.`, datos: punto });
  } catch (error) {
    return manejarError(error, res, next);
  }
};

/** PATCH /api/admin/barrios/:id/puntos/:puntoId — Editar, mover, activar o desactivar (RF-17) */
export const actualizar = async (req, res, next) => {
  try {
    const { id: barrioId, puntoId } = req.parametros;
    const barrio = await obtenerBarrio(barrioId);
    if (!barrio) return barrioNoEncontrado(res);
    const actual = await obtenerPunto(barrioId, puntoId);
    if (!actual) return puntoNoEncontrado(res);

    // El nombre no puede chocar con otro punto activo, tanto al renombrar como al reactivar
    const nombreFinal = req.body.nombre ?? actual.nombre;
    const quedaActivo = req.body.activo ?? actual.activo;
    if (quedaActivo && (req.body.nombre !== undefined || req.body.activo === true)) {
      if (await nombreRepetido(barrioId, nombreFinal, puntoId)) return nombreDuplicado(res, nombreFinal, barrio.nombre);
    }

    const punto = await actualizarPunto(barrioId, puntoId, req.body);
    if (!punto) return puntoNoEncontrado(res);

    let mensaje = 'Punto actualizado correctamente.';
    if (req.body.activo === false) mensaje = 'Punto desactivado. Ya no se muestra a los ciudadanos.';
    else if (req.body.activo === true && !actual.activo) mensaje = 'Punto activado de nuevo.';
    return res.status(200).json({ mensaje, datos: punto });
  } catch (error) {
    return manejarError(error, res, next);
  }
};
