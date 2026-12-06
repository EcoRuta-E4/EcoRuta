import pool, { query } from '../../config/db.js';

/**
 * Error para casos de negocio que el controlador convierte en respuesta HTTP.
 */
export class ErrorRuta extends Error {
  constructor(codigo, mensaje, detalle = {}) {
    super(mensaje);
    this.codigo = codigo;
    this.detalle = detalle;
  }
}

// Columnas comunes. total_puntos y tiene_trazado sirven para listar sin enviar el trazado completo.
const columnasRuta = (conTrazado) => `
  r.id, r.nombre, r.descripcion, r.tipo_servicio, r.estado, r.creado_en,
  (r.trazado IS NOT NULL) AS tiene_trazado,
  COALESCE(jsonb_array_length(r.trazado), 0) AS total_puntos,
  ${conTrazado ? 'r.trazado,' : ''}
  COALESCE(
    (SELECT json_agg(json_build_object('id', b.id, 'nombre', b.nombre) ORDER BY b.nombre)
       FROM ruta_barrios rb JOIN barrios b ON b.id = rb.barrio_id
      WHERE rb.ruta_id = r.id),
    '[]'::json
  ) AS barrios`;

/**
 * Lista las rutas (RF-14). Con con_trazado=true incluye el trazado de cada una.
 */
export const listarRutas = async ({ estado, tipo_servicio, barrio_id, buscar, con_trazado } = {}) => {
  const condiciones = [];
  const parametros = [];

  if (estado) {
    parametros.push(estado);
    condiciones.push(`r.estado = $${parametros.length}`);
  }
  if (tipo_servicio) {
    parametros.push(tipo_servicio);
    condiciones.push(`r.tipo_servicio = $${parametros.length}`);
  }
  if (barrio_id) {
    parametros.push(barrio_id);
    condiciones.push(`EXISTS (SELECT 1 FROM ruta_barrios rb WHERE rb.ruta_id = r.id AND rb.barrio_id = $${parametros.length})`);
  }
  if (buscar) {
    parametros.push(`%${buscar}%`);
    condiciones.push(`(r.nombre ILIKE $${parametros.length} OR COALESCE(r.descripcion, '') ILIKE $${parametros.length})`);
  }

  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT ${columnasRuta(con_trazado === 'true')} FROM rutas r ${donde} ORDER BY r.id`,
    parametros
  );
  return rows;
};

/**
 * Ruta completa con su trazado para reconstruirlo en el mapa (RF-16).
 */
export const obtenerRutaPorId = async (id, cliente = { query }) => {
  const { rows } = await cliente.query(`SELECT ${columnasRuta(true)} FROM rutas r WHERE r.id = $1`, [id]);
  return rows[0] || null;
};

/**
 * Reemplaza los barrios de la ruta dentro de la transacción abierta.
 * Comprueba antes que todos existan, para responder con los ids que faltan.
 */
const reemplazarBarrios = async (cliente, rutaId, barrios) => {
  if (barrios.length) {
    const { rows } = await cliente.query('SELECT id FROM barrios WHERE id = ANY($1::int[])', [barrios]);
    const existentes = new Set(rows.map((fila) => fila.id));
    const faltantes = barrios.filter((id) => !existentes.has(id));
    if (faltantes.length) {
      throw new ErrorRuta('BARRIOS_INEXISTENTES', `No existen los barrios con identificador ${faltantes.join(', ')}.`, {
        faltantes,
      });
    }
  }

  await cliente.query('DELETE FROM ruta_barrios WHERE ruta_id = $1', [rutaId]);
  if (barrios.length) {
    await cliente.query(
      'INSERT INTO ruta_barrios (ruta_id, barrio_id) SELECT $1, UNNEST($2::int[])',
      [rutaId, barrios]
    );
  }
};

/**
 * Ejecuta fn dentro de BEGIN/COMMIT y hace ROLLBACK si algo falla.
 */
const enTransaccion = async (fn) => {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    cliente.release();
  }
};

export const crearRuta = async ({ nombre, descripcion = null, tipo_servicio, estado, barrios, trazado = null }) =>
  enTransaccion(async (cliente) => {
    const { rows } = await cliente.query(
      `INSERT INTO rutas (nombre, descripcion, tipo_servicio, estado, trazado)
       VALUES ($1, $2, $3, $4, $5::jsonb) RETURNING id`,
      [nombre, descripcion, tipo_servicio, estado, trazado ? JSON.stringify(trazado) : null]
    );
    const id = rows[0].id;
    if (barrios) await reemplazarBarrios(cliente, id, barrios);
    return obtenerRutaPorId(id, cliente);
  });

const CAMPOS_ACTUALIZABLES = ['nombre', 'descripcion', 'tipo_servicio', 'estado'];

/**
 * Edita los datos de la ruta y, si vienen, sus barrios. Devuelve null si no existe.
 */
export const actualizarRuta = async (id, cambios) =>
  enTransaccion(async (cliente) => {
    const asignaciones = [];
    const parametros = [];
    for (const campo of CAMPOS_ACTUALIZABLES) {
      if (cambios[campo] !== undefined) {
        parametros.push(cambios[campo]);
        asignaciones.push(`${campo} = $${parametros.length}`);
      }
    }

    if (asignaciones.length) {
      parametros.push(id);
      const { rowCount } = await cliente.query(
        `UPDATE rutas SET ${asignaciones.join(', ')} WHERE id = $${parametros.length}`,
        parametros
      );
      if (!rowCount) return null;
    } else {
      // Solo cambian los barrios: se bloquea la fila para confirmar que existe.
      const { rowCount } = await cliente.query('SELECT 1 FROM rutas WHERE id = $1 FOR UPDATE', [id]);
      if (!rowCount) return null;
    }

    if (cambios.barrios) await reemplazarBarrios(cliente, id, cambios.barrios);
    return obtenerRutaPorId(id, cliente);
  });

/** Activa o suspende la ruta (RF-14). */
export const cambiarEstadoRuta = async (id, estado) => {
  const { rowCount } = await query('UPDATE rutas SET estado = $1 WHERE id = $2', [estado, id]);
  return rowCount ? obtenerRutaPorId(id) : null;
};

/** Guarda el trazado dibujado en el mapa (RF-16). Reemplaza el anterior. */
export const guardarTrazado = async (id, trazado) => {
  const { rowCount } = await query('UPDATE rutas SET trazado = $1::jsonb WHERE id = $2', [
    JSON.stringify(trazado),
    id,
  ]);
  return rowCount ? obtenerRutaPorId(id) : null;
};
