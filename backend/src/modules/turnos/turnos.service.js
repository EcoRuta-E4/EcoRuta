import { query } from '../../config/db.js';

/**
 * Error para casos de negocio que el controlador convierte en respuesta HTTP.
 */
export class ErrorTurno extends Error {
  constructor(codigo, mensaje, detalle = {}) {
    super(mensaje);
    this.codigo = codigo;
    this.detalle = detalle;
  }
}

// Las horas salen como 'HH:MM'. cruza_medianoche marca turnos como 22:00 a 06:00 y
// duracion_minutos tiene en cuenta ese cruce. programaciones_vigentes cuenta las que lo usan.
const COLUMNAS_TURNO = `
  t.id, t.nombre,
  TO_CHAR(t.hora_inicio, 'HH24:MI') AS hora_inicio,
  TO_CHAR(t.hora_fin, 'HH24:MI') AS hora_fin,
  (t.hora_fin < t.hora_inicio) AS cruza_medianoche,
  (EXTRACT(EPOCH FROM (t.hora_fin - t.hora_inicio + CASE WHEN t.hora_fin < t.hora_inicio THEN INTERVAL '24 hours' ELSE INTERVAL '0' END)) / 60)::INTEGER AS duracion_minutos,
  t.activo, t.creado_en,
  (SELECT COUNT(*)::INTEGER FROM programaciones p WHERE p.turno_id = t.id AND p.estado = 'programada') AS programaciones_vigentes`;

/**
 * Lista los turnos (RF-18). Filtro activo: true, false o todos.
 */
export const listarTurnos = async ({ activo = 'todos' } = {}) => {
  const donde = activo === 'true' ? 'WHERE t.activo' : activo === 'false' ? 'WHERE NOT t.activo' : '';
  const { rows } = await query(`SELECT ${COLUMNAS_TURNO} FROM turnos t ${donde} ORDER BY t.hora_inicio, t.id`);
  return rows;
};

export const obtenerTurnoPorId = async (id) => {
  const { rows } = await query(`SELECT ${COLUMNAS_TURNO} FROM turnos t WHERE t.id = $1`, [id]);
  return rows[0] || null;
};

/**
 * Crea un turno con hora de inicio y de finalización (RF-18).
 */
export const crearTurno = async ({ nombre, hora_inicio, hora_fin, activo = true }) => {
  const { rows } = await query(
    `INSERT INTO turnos (nombre, hora_inicio, hora_fin, activo) VALUES ($1, $2, $3, $4) RETURNING id`,
    [nombre, hora_inicio, hora_fin, activo]
  );
  return obtenerTurnoPorId(rows[0].id);
};

const CAMPOS_ACTUALIZABLES = ['nombre', 'hora_inicio', 'hora_fin', 'activo'];

/**
 * Edita un turno. Devuelve null si no existe.
 * No deja cambiar el horario de un turno que ya usan programaciones vigentes: el cambio
 * movería servicios ya acordados y podría crear cruces que nadie revisó (RF-21).
 */
export const actualizarTurno = async (id, cambios) => {
  const actual = await obtenerTurnoPorId(id);
  if (!actual) return null;

  const cambiaHorario =
    (cambios.hora_inicio !== undefined && cambios.hora_inicio !== actual.hora_inicio) ||
    (cambios.hora_fin !== undefined && cambios.hora_fin !== actual.hora_fin);

  if (cambiaHorario && actual.programaciones_vigentes > 0) {
    throw new ErrorTurno(
      'TURNO_EN_USO',
      `El turno "${actual.nombre}" tiene ${actual.programaciones_vigentes} programación(es) vigente(s), por eso no se puede cambiar su horario. Crea un turno nuevo con el horario que necesitas.`,
      { programaciones_vigentes: actual.programaciones_vigentes }
    );
  }

  const asignaciones = [];
  const parametros = [];
  for (const campo of CAMPOS_ACTUALIZABLES) {
    if (cambios[campo] !== undefined) {
      parametros.push(cambios[campo]);
      asignaciones.push(`${campo} = $${parametros.length}`);
    }
  }

  parametros.push(id);
  const { rowCount } = await query(
    `UPDATE turnos SET ${asignaciones.join(', ')} WHERE id = $${parametros.length}`,
    parametros
  );
  if (!rowCount) return null;
  return obtenerTurnoPorId(id);
};

/**
 * Activa o desactiva un turno sin borrarlo. Un turno inactivo no se puede usar en
 * programaciones nuevas; las que ya existen se conservan.
 */
export const cambiarActivoTurno = async (id, activo) => {
  const { rowCount } = await query('UPDATE turnos SET activo = $1 WHERE id = $2', [activo, id]);
  if (!rowCount) return null;
  return obtenerTurnoPorId(id);
};
