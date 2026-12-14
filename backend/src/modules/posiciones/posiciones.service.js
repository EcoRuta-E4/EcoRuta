import pool, { query } from '../../config/db.js';

const formatearPosicion = (fila) => {
  if (!fila) return null;
  const formateada = {
    ...fila,
    latitud: Number(fila.latitud),
    longitud: Number(fila.longitud),
  };

  if (fila.id !== undefined) {
    formateada.id = Number(fila.id);
  }

  if (Object.prototype.hasOwnProperty.call(fila, 'velocidad_kmh')) {
    formateada.velocidad_kmh =
      fila.velocidad_kmh === null || fila.velocidad_kmh === undefined
        ? null
        : Number(fila.velocidad_kmh);
  }

  return formateada;
};

/**
 * Registra una posición en el historial (`posiciones`) y actualiza `ultima_posicion`
 * dentro de una misma transacción (RF-28).
 */
export const registrarPosicion = async ({
  vehiculo_id,
  programacion_id = null,
  latitud,
  longitud,
  velocidad_kmh = null,
  registrado_en,
}) => {
  const { rows: vehiculos } = await query(
    'SELECT id FROM vehiculos WHERE id = $1',
    [vehiculo_id]
  );

  if (vehiculos.length === 0) {
    return { error: 'VEHICULO_NO_ENCONTRADO' };
  }

  if (programacion_id !== null) {
    const { rows: programaciones } = await query(
      'SELECT id FROM programaciones WHERE id = $1',
      [programacion_id]
    );

    if (programaciones.length === 0) {
      return { error: 'PROGRAMACION_NO_ENCONTRADA' };
    }
  }

  const cliente = await pool.connect();

  try {
    await cliente.query('BEGIN');

    const { rows: historialRows } = await cliente.query(
      `INSERT INTO posiciones (vehiculo_id, programacion_id, latitud, longitud, velocidad_kmh, registrado_en)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, vehiculo_id, programacion_id, latitud, longitud, velocidad_kmh, registrado_en`,
      [vehiculo_id, programacion_id, latitud, longitud, velocidad_kmh, registrado_en]
    );

    // Solo se reemplaza la última posición si la nueva es igual o más reciente.
    // Un GPS que reenvía posiciones atrasadas (por ejemplo, tras perder señal) no debe
    // devolver el camión a un punto viejo en el mapa; esas posiciones quedan solo en el historial.
    const { rows: ultimaRows } = await cliente.query(
      `INSERT INTO ultima_posicion (vehiculo_id, programacion_id, latitud, longitud, registrado_en)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (vehiculo_id) DO UPDATE
         SET programacion_id = EXCLUDED.programacion_id,
             latitud         = EXCLUDED.latitud,
             longitud        = EXCLUDED.longitud,
             registrado_en   = EXCLUDED.registrado_en
         WHERE ultima_posicion.registrado_en <= EXCLUDED.registrado_en
       RETURNING vehiculo_id, programacion_id, latitud, longitud, registrado_en`,
      [vehiculo_id, programacion_id, latitud, longitud, registrado_en]
    );

    // Si la posición era atrasada, RETURNING no devuelve filas: se informa la última vigente.
    let ultima = ultimaRows[0];
    const ultimaActualizada = Boolean(ultima);
    if (!ultimaActualizada) {
      const { rows } = await cliente.query(
        `SELECT vehiculo_id, programacion_id, latitud, longitud, registrado_en
           FROM ultima_posicion WHERE vehiculo_id = $1`,
        [vehiculo_id]
      );
      ultima = rows[0];
    }

    await cliente.query('COMMIT');

    return {
      datos: {
        ...formatearPosicion(historialRows[0]),
        ultima_posicion: formatearPosicion(ultima),
        ultima_posicion_actualizada: ultimaActualizada,
      },
    };
  } catch (error) {
    try {
      await cliente.query('ROLLBACK');
    } catch {
      // Se conserva el error original de PostgreSQL si falla el rollback
    }
    throw error;
  } finally {
    cliente.release();
  }
};

/**
 * Lista la última posición conocida de cada vehículo (RF-29, RNF-09).
 * No devuelve ningún dato de personas/conductores (RNF-19).
 */
export const listarUltimasPosiciones = async ({ vehiculo_id, minutos } = {}) => {
  const condiciones = [];
  const parametros = [];

  if (vehiculo_id !== undefined) {
    parametros.push(vehiculo_id);
    condiciones.push(`up.vehiculo_id = $${parametros.length}`);
  }

  if (minutos !== undefined) {
    parametros.push(minutos);
    condiciones.push(`up.registrado_en >= NOW() - ($${parametros.length} * INTERVAL '1 minute')`);
  }

  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT up.vehiculo_id,
            v.placa,
            v.numero_interno,
            v.estado AS vehiculo_estado,
            up.programacion_id,
            p.ruta_id,
            r.nombre AS ruta,
            up.latitud,
            up.longitud,
            up.registrado_en
       FROM ultima_posicion up
       JOIN vehiculos v ON v.id = up.vehiculo_id
       LEFT JOIN programaciones p ON p.id = up.programacion_id
       LEFT JOIN rutas r ON r.id = p.ruta_id
       ${donde}
      ORDER BY up.vehiculo_id ASC`,
    parametros
  );

  return rows.map(formatearPosicion);
};
