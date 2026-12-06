import { query } from '../../config/db.js';

// Barrio con su comuna y localidad, para que el frontend no tenga que hacer otra consulta.
const SELECT_BARRIO = `
  SELECT b.id, b.nombre, b.activo, b.creado_en,
         b.comuna_id, c.numero AS comuna_numero, c.nombre AS comuna_nombre,
         l.id AS localidad_id, l.nombre AS localidad_nombre, l.zona,
         (SELECT COUNT(*) FROM puntos_recoleccion p WHERE p.barrio_id = b.id AND p.activo)::INTEGER AS total_puntos,
         (SELECT COUNT(*) FROM ruta_barrios rb WHERE rb.barrio_id = b.id)::INTEGER AS total_rutas
    FROM barrios b
    LEFT JOIN comunas c     ON c.id = b.comuna_id
    LEFT JOIN localidades l ON l.id = c.localidad_id`;

// Lista blanca de columnas modificables en UPDATE (evita inyección en nombres de campo).
const CAMPOS_ACTUALIZABLES = ['nombre', 'comuna_id', 'activo'];

/**
 * Lista los barrios con filtros opcionales (RF-13). Por defecto solo los activos.
 */
export const listarBarrios = async ({ comuna_id, comuna, zona, activo = 'true', buscar } = {}) => {
  const condiciones = [];
  const parametros = [];

  if (activo === 'true') condiciones.push('b.activo = TRUE');
  else if (activo === 'false') condiciones.push('b.activo = FALSE');

  if (comuna_id) {
    parametros.push(comuna_id);
    condiciones.push(`b.comuna_id = $${parametros.length}`);
  }

  if (comuna) {
    parametros.push(comuna);
    condiciones.push(`c.numero = $${parametros.length}`);
  }

  if (zona) {
    parametros.push(zona);
    condiciones.push(`l.zona = $${parametros.length}`);
  }

  if (buscar) {
    parametros.push(`%${buscar}%`);
    condiciones.push(`b.nombre ILIKE $${parametros.length}`);
  }

  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const { rows } = await query(`${SELECT_BARRIO} ${donde} ORDER BY c.numero NULLS LAST, b.nombre`, parametros);
  return rows;
};

export const obtenerBarrioPorId = async (id) => {
  const { rows } = await query(`${SELECT_BARRIO} WHERE b.id = $1`, [id]);
  return rows[0] || null;
};

/**
 * Comunas con su localidad, para llenar el selector del formulario de barrios.
 */
export const listarComunas = async () => {
  const { rows } = await query(
    `SELECT c.id, c.numero, c.nombre, l.id AS localidad_id, l.nombre AS localidad_nombre, l.zona,
            (SELECT COUNT(*) FROM barrios b WHERE b.comuna_id = c.id AND b.activo)::INTEGER AS total_barrios
       FROM comunas c
       JOIN localidades l ON l.id = c.localidad_id
      ORDER BY c.numero`
  );
  return rows;
};

export const crearBarrio = async ({ nombre, comuna_id = null }) => {
  const { rows } = await query(
    'INSERT INTO barrios (nombre, comuna_id) VALUES ($1, $2) RETURNING id',
    [nombre, comuna_id]
  );
  return obtenerBarrioPorId(rows[0].id);
};

/**
 * Actualiza solo los campos enviados. Devuelve null si el barrio no existe.
 */
export const actualizarBarrio = async (id, cambios) => {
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
    `UPDATE barrios SET ${asignaciones.join(', ')} WHERE id = $${parametros.length} RETURNING id`,
    parametros
  );
  return rows[0] ? obtenerBarrioPorId(rows[0].id) : null;
};
