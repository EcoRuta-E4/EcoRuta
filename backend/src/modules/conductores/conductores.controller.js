import {
  listarConductores,
  obtenerConductorPorId,
  buscarDatoRepetido,
  crearConductor,
  actualizarConductor,
} from './conductores.service.js';
import { borrarFoto, enviarFoto, fotoRevisada, guardarFoto, leerFoto, responderSinFoto } from '../fotos/fotos.js';

const responderNoEncontrado = (res) =>
  res.status(404).json({
    error: 'Conductor no encontrado',
    mensaje: 'No existe un conductor registrado con ese identificador.',
  });

/**
 * 409 cuando el documento o la licencia ya existen (RF-11).
 * "campo" le dice a la pantalla junto a qué campo mostrar el mensaje.
 */
const responderRepetido = (res, campo, datos = {}) => {
  const esDocumento = campo === 'documento';
  const valor = esDocumento ? datos.documento : datos.numero_licencia;
  const detalle = valor ? ` ${valor}` : '';
  return res.status(409).json({
    error: esDocumento ? 'Documento duplicado' : 'Licencia duplicada',
    mensaje: esDocumento
      ? `Ya existe un conductor registrado con el documento${detalle}. El documento no puede repetirse.`
      : `Ya existe un conductor registrado con la licencia${detalle}. El número de licencia no puede repetirse.`,
    campo,
  });
};

/**
 * Traduce errores conocidos de PostgreSQL a respuestas claras en español.
 */
const manejarErrorConductor = (error, res, next, datos) => {
  // 23505 = valor repetido. La revisión previa casi siempre lo evita, pero si dos personas
  // guardan al mismo tiempo, la restricción UNIQUE de la base es la última garantía.
  if (error.code === '23505') {
    const campo = /licencia/i.test(error.constraint || error.detail || '') ? 'numero_licencia' : 'documento';
    return responderRepetido(res, campo, datos);
  }

  // 23514 = check_violation (categoría o estado fuera de los permitidos)
  if (error.code === '23514') {
    return res.status(400).json({
      error: 'Datos inválidos',
      mensaje: 'Los datos del conductor no cumplen las restricciones de la base de datos.',
    });
  }

  // 42P01 = tabla inexistente
  if (error.code === '42P01') {
    return res.status(503).json({
      error: 'Base de datos desactualizada',
      mensaje: 'La base de datos aún no tiene la tabla de conductores. Ejecuta "npm run migrate up".',
    });
  }

  return next(error);
};

/**
 * GET /api/admin/conductores — Listar conductores (RF-10)
 */
export const listar = async (req, res, next) => {
  try {
    const conductores = await listarConductores(req.consulta);
    return res.status(200).json({ datos: conductores });
  } catch (error) {
    return manejarErrorConductor(error, res, next);
  }
};

/**
 * GET /api/admin/conductores/:id — Consultar un conductor (RF-10)
 */
export const obtenerPorId = async (req, res, next) => {
  try {
    const conductor = await obtenerConductorPorId(req.parametros.id);
    if (!conductor) return responderNoEncontrado(res);
    return res.status(200).json({ datos: conductor });
  } catch (error) {
    return manejarErrorConductor(error, res, next);
  }
};

/**
 * POST /api/admin/conductores — Registrar conductor (RF-10, RF-11, RF-12)
 */
export const crear = async (req, res, next) => {
  try {
    const repetido = await buscarDatoRepetido(req.body);
    if (repetido) return responderRepetido(res, repetido, req.body);

    const conductor = await crearConductor(req.body);
    return res.status(201).json({
      mensaje: 'Conductor registrado correctamente.',
      datos: conductor,
    });
  } catch (error) {
    return manejarErrorConductor(error, res, next, req.body);
  }
};

/**
 * PUT / PATCH /api/admin/conductores/:id — Editar conductor (RF-10, RF-11, RF-12)
 */
export const actualizar = async (req, res, next) => {
  try {
    const { id } = req.parametros;
    const repetido = await buscarDatoRepetido(req.body, id);
    if (repetido) return responderRepetido(res, repetido, req.body);

    const conductor = await actualizarConductor(id, req.body);
    if (!conductor) return responderNoEncontrado(res);

    return res.status(200).json({
      mensaje: 'Conductor actualizado correctamente.',
      datos: conductor,
    });
  } catch (error) {
    return manejarErrorConductor(error, res, next, req.body);
  }
};

/**
 * PATCH /api/admin/conductores/:id/estado — Activar o desactivar (RF-10).
 * Desactivar no borra: el conductor queda con estado "inactivo" y conserva su historial.
 */
export const cambiarEstado = async (req, res, next) => {
  try {
    const conductor = await actualizarConductor(req.parametros.id, { estado: req.body.estado });
    if (!conductor) return responderNoEncontrado(res);

    return res.status(200).json({
      mensaje:
        conductor.estado === 'inactivo'
          ? 'Conductor desactivado correctamente. Su registro se conserva en el historial.'
          : 'Conductor activado correctamente.',
      datos: conductor,
    });
  } catch (error) {
    return manejarErrorConductor(error, res, next);
  }
};

/**
 * DELETE /api/admin/conductores/:id — Igual que desactivar: NO borra el registro (RF-10).
 */
export const desactivar = async (req, res, next) => {
  try {
    const conductor = await actualizarConductor(req.parametros.id, { estado: 'inactivo' });
    if (!conductor) return responderNoEncontrado(res);

    return res.status(200).json({
      mensaje: 'Conductor desactivado correctamente. Su registro se conserva en el historial.',
      datos: conductor,
    });
  } catch (error) {
    return manejarErrorConductor(error, res, next);
  }
};

// ---------- Foto del conductor (/api/admin/conductores/:id/foto) ----------

/** GET /:id/foto -> la imagen, o 404 si el conductor no existe o no tiene foto */
export const consultarFoto = async (req, res, next) => {
  try {
    const fila = await leerFoto('conductor', req.parametros.id);
    if (!fila) return responderSinFoto(res, 'Este conductor no tiene foto.');
    return enviarFoto(res, fila);
  } catch (error) {
    return next(error);
  }
};

/** PUT /:id/foto { foto: { tipo, datos } } -> crea o reemplaza la foto */
export const subirFoto = async (req, res, next) => {
  try {
    const conductor = await obtenerConductorPorId(req.parametros.id);
    if (!conductor) return responderNoEncontrado(res);
    const foto = fotoRevisada(req, res);
    if (!foto) return undefined;
    const actualizadoEn = await guardarFoto('conductor', conductor.id, foto);
    return res.status(200).json({
      mensaje: 'Foto del conductor actualizada.',
      datos: { ...conductor, foto_actualizada_en: actualizadoEn },
    });
  } catch (error) {
    return next(error);
  }
};

/** DELETE /:id/foto -> quita la foto (vuelven las iniciales) */
export const quitarFoto = async (req, res, next) => {
  try {
    const conductor = await obtenerConductorPorId(req.parametros.id);
    if (!conductor) return responderNoEncontrado(res);
    const habia = await borrarFoto('conductor', conductor.id);
    if (!habia) return responderSinFoto(res, 'Este conductor no tenía foto.');
    return res.status(200).json({
      mensaje: 'Foto del conductor eliminada.',
      datos: { ...conductor, foto_actualizada_en: null },
    });
  } catch (error) {
    return next(error);
  }
};
