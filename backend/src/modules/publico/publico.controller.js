import {
  obtenerResumen,
  listarBarrios,
  listarComunas,
  obtenerBarrio,
  obtenerRuta,
  listarPosiciones,
} from './publico.service.js';

const manejarError = (error, res, next) => {
  // 42P01 / 42883 = tabla o función inexistente: faltan migraciones
  if (error.code === '42P01' || error.code === '42883') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje: 'La base de datos aún no tiene todas las tablas. Ejecuta "npm run migrate up".',
    });
  }
  return next(error);
};

const responder = (fn) => async (req, res, next) => {
  try {
    return await fn(req, res);
  } catch (error) {
    return manejarError(error, res, next);
  }
};

/** GET /api/publico/resumen */
export const resumen = responder(async (req, res) => res.status(200).json({ datos: await obtenerResumen() }));

/** GET /api/publico/barrios */
export const barrios = responder(async (req, res) =>
  res.status(200).json({ datos: await listarBarrios(req.consulta) })
);

/** GET /api/publico/comunas */
export const comunas = responder(async (req, res) => res.status(200).json({ datos: await listarComunas() }));

/** GET /api/publico/barrios/:id */
export const barrio = responder(async (req, res) => {
  const datos = await obtenerBarrio(req.parametros.id);
  if (!datos) {
    return res.status(404).json({
      error: 'Barrio no encontrado',
      mensaje: 'No encontramos ese barrio. Búscalo de nuevo en Rutas y horarios.',
    });
  }
  return res.status(200).json({ datos });
});

/** GET /api/publico/rutas/:id */
export const ruta = responder(async (req, res) => {
  const datos = await obtenerRuta(req.parametros.id);
  if (!datos) {
    return res.status(404).json({
      error: 'Ruta no encontrada',
      mensaje: 'La ruta no existe o no está activa en este momento.',
    });
  }
  return res.status(200).json({ datos });
});

/** GET /api/publico/posiciones — sin conductor, placa ni teléfono */
export const posiciones = responder(async (req, res) => {
  // Datos en vivo: que ningún proxy ni el navegador los guarde
  res.set('Cache-Control', 'no-store');
  return res.status(200).json({ datos: await listarPosiciones(req.consulta) });
});
