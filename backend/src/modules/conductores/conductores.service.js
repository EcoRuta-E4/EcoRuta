import { query } from '../../config/db.js';

// foto_actualizada_en: fecha de la foto (null si no tiene). La imagen va aparte, en GET /:id/foto,
// para que el listado no cargue los bytes de todas las fotos.
// vencimiento_licencia se devuelve como texto 'AAAA-MM-DD' (TO_CHAR) para que la zona horaria
// no corra la fecha un día: Neon trabaja en UTC y Buenaventura en UTC-5.
const COLUMNAS_CONDUCTOR = `id, nombres, apellidos, documento, telefono, numero_licencia, categoria_licencia,
  TO_CHAR(vencimiento_licencia, 'YYYY-MM-DD') AS vencimiento_licencia, estado, creado_en,
  (SELECT f.actualizado_en FROM conductor_fotos f WHERE f.conductor_id = conductores.id) AS foto_actualizada_en`;

// Lista blanca de columnas modificables en UPDATE (evita inyección en nombres de campo).
const CAMPOS_ACTUALIZABLES = [
  'nombres',
  'apellidos',
  'documento',
  'telefono',
  'numero_licencia',
  'categoria_licencia',
  'vencimiento_licencia',
  'estado',
];

/**
 * Lista conductores con filtros opcionales (RF-10).
 * Sin filtro de estado devuelve activos e inactivos (la pantalla los separa con sus filtros).
 */
export const listarConductores = async ({ estado, categoria, buscar } = {}) => {
  const condiciones = [];
  const parametros = [];

  if (estado && estado !== 'todos') {
    parametros.push(estado);
    condiciones.push(`estado = $${parametros.length}`);
  }

  if (categoria) {
    parametros.push(categoria);
    condiciones.push(`categoria_licencia = $${parametros.length}`);
  }

  if (buscar) {
    parametros.push(`%${buscar}%`);
    const i = parametros.length;
    condiciones.push(
      `((nombres || ' ' || apellidos) ILIKE $${i} OR documento ILIKE $${i} OR numero_licencia ILIKE $${i} OR COALESCE(telefono, '') ILIKE $${i})`
    );
  }

  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT ${COLUMNAS_CONDUCTOR}
       FROM conductores
       ${donde}
      ORDER BY nombres, apellidos, id`,
    parametros
  );

  return rows;
};

/**
 * Obtiene un conductor por su identificador.
 */
export const obtenerConductorPorId = async (id) => {
  const { rows } = await query(
    `SELECT ${COLUMNAS_CONDUCTOR}
       FROM conductores
      WHERE id = $1`,
    [id]
  );

  return rows[0] || null;
};

/**
 * Busca si el documento o el número de licencia ya pertenecen a OTRO conductor (RF-11).
 * Compara sin puntos, espacios ni guiones, para detectar también registros antiguos
 * guardados con otro formato (por ejemplo "LIC-0001" del seed frente a "LIC0001").
 * Devuelve 'documento', 'numero_licencia' o null.
 */
export const buscarDatoRepetido = async ({ documento, numero_licencia }, exceptoId = null) => {
  if (documento === undefined && numero_licencia === undefined) return null;

  const { rows } = await query(
    `SELECT
        BOOL_OR(regexp_replace(documento, '[^0-9]', '', 'g') = $1) AS documento,
        BOOL_OR(regexp_replace(UPPER(numero_licencia), '[^A-Z0-9]', '', 'g') = $2) AS numero_licencia
       FROM conductores
      WHERE ($3::INTEGER IS NULL OR id <> $3)`,
    [documento ?? null, numero_licencia ?? null, exceptoId]
  );

  if (rows[0]?.documento) return 'documento';
  if (rows[0]?.numero_licencia) return 'numero_licencia';
  return null;
};

/**
 * Registra un conductor (RF-10, RF-12).
 */
export const crearConductor = async ({
  nombres,
  apellidos,
  documento,
  telefono = null,
  numero_licencia,
  categoria_licencia,
  vencimiento_licencia,
  estado = 'activo',
}) => {
  const { rows } = await query(
    `INSERT INTO conductores
       (nombres, apellidos, documento, telefono, numero_licencia, categoria_licencia, vencimiento_licencia, estado)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${COLUMNAS_CONDUCTOR}`,
    [nombres, apellidos, documento, telefono, numero_licencia, categoria_licencia, vencimiento_licencia, estado]
  );

  return rows[0];
};

/**
 * Actualiza solo los campos enviados de un conductor existente.
 */
export const actualizarConductor = async (id, cambios) => {
  const asignaciones = [];
  const parametros = [];

  for (const campo of CAMPOS_ACTUALIZABLES) {
    if (cambios[campo] !== undefined) {
      parametros.push(cambios[campo]);
      asignaciones.push(`${campo} = $${parametros.length}`);
    }
  }

  parametros.push(id);
  const { rows } = await query(
    `UPDATE conductores
        SET ${asignaciones.join(', ')}
      WHERE id = $${parametros.length}
     RETURNING ${COLUMNAS_CONDUCTOR}`,
    parametros
  );

  return rows[0] || null;
};
