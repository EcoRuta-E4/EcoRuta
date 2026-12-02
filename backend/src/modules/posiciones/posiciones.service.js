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

    const { rows: ultimaRows } = await cliente.query(
      `INSERT INTO ultima_posicion (vehiculo_id, programacion_id, latitud, longitud, registrado_en)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (vehiculo_id) DO UPDATE
         SET programacion_id = EXCLUDED.programacion_id,
             latitud         = EXCLUDED.latitud,
             longitud        = EXCLUDED.longitud,
             registrado_en   = EXCLUDED.registrado_en
       RETURNING vehiculo_id, programacion_id, latitud, longitud, registrado_en`,
      [vehiculo_id, programacion_id, latitud, longitud, registrado_en]
    );

    await cliente.query('COMMIT');

    return {
      datos: {
        ...formatearPosicion(historialRows[0]),
        ultima_posicion: formatearPosicion(ultimaRows[0]),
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
