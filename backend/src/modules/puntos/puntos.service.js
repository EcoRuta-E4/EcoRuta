import { query } from '../../config/db.js';

/*
 * Puntos de recolección de cada barrio (ECO-19 / RF-17). Tabla puntos_recoleccion (migración 007).
 * "Desactivar" no borra: cambia activo a false, para no perder el historial.
 */

// NUMERIC llega como texto desde pg: se convierte a número para el mapa
const SELECT_PUNTO = `
  SELECT id, barrio_id, nombre, referencia,
         latitud::float8 AS latitud, longitud::float8 AS longitud,
         activo, creado_en
    FROM puntos_recoleccion`;

const CAMPOS_ACTUALIZABLES = ['nombre', 'referencia', 'latitud', 'longitud', 'activo'];

/** Barrio mínimo para validar que existe y está activo. null si no existe. */
export const obtenerBarrio = async (barrioId) => {
  const { rows } = await query('SELECT id, nombre, activo FROM barrios WHERE id = $1', [barrioId]);
  return rows[0] || null;
};

export const listarPuntos = async (barrioId, { activo = 'true' } = {}) => {
  const parametros = [barrioId];
  let filtro = '';
  if (activo === 'true') filtro = 'AND activo = TRUE';
  else if (activo === 'false') filtro = 'AND activo = FALSE';
  const { rows } = await query(
    `${SELECT_PUNTO} WHERE barrio_id = $1 ${filtro} ORDER BY activo DESC, nombre`,
    parametros
  );
  return rows;
};

export const obtenerPunto = async (barrioId, puntoId) => {
  const { rows } = await query(`${SELECT_PUNTO} WHERE barrio_id = $1 AND id = $2`, [barrioId, puntoId]);
  return rows[0] || null;
};

/**
 * ¿Ya hay otro punto activo con ese nombre en el barrio? (sin distinguir mayúsculas).
 * Así "Esquina del parque" y "esquina del parque" no quedan repetidos en el mismo barrio.
 */
export const nombreRepetido = async (barrioId, nombre, excluirId = null) => {
  const { rows } = await query(
    `SELECT 1 FROM puntos_recoleccion
      WHERE barrio_id = $1 AND activo AND LOWER(nombre) = LOWER($2) AND ($3::int IS NULL OR id <> $3)
      LIMIT 1`,
    [barrioId, nombre, excluirId]
  );
  return rows.length > 0;
};

export const crearPunto = async (barrioId, { nombre, referencia = null, latitud, longitud }) => {
  const { rows } = await query(
    `INSERT INTO puntos_recoleccion (barrio_id, nombre, referencia, latitud, longitud)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, barrio_id, nombre, referencia, latitud::float8 AS latitud, longitud::float8 AS longitud, activo, creado_en`,
    [barrioId, nombre, referencia, latitud, longitud]
  );
  return rows[0];
};

/** Actualiza solo los campos enviados. null si el punto no existe en ese barrio. */
export const actualizarPunto = async (barrioId, puntoId, cambios) => {
  const asignaciones = [];
  const parametros = [];
  for (const campo of CAMPOS_ACTUALIZABLES) {
    if (cambios[campo] !== undefined) {
      parametros.push(cambios[campo]);
      asignaciones.push(`${campo} = $${parametros.length}`);
    }
  }
  parametros.push(barrioId, puntoId);
  const { rows } = await query(
    `UPDATE puntos_recoleccion SET ${asignaciones.join(', ')}
      WHERE barrio_id = $${parametros.length - 1} AND id = $${parametros.length}
      RETURNING id, barrio_id, nombre, referencia, latitud::float8 AS latitud, longitud::float8 AS longitud, activo, creado_en`,
    parametros
  );
  return rows[0] || null;
};
