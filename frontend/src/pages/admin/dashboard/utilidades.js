/**
 * Utilidades del dashboard final (ECO-26): fecha de hoy en Buenaventura y estado de cada servicio.
 */

/**
 * Fecha de hoy en Buenaventura como 'AAAA-MM-DD'.
 * No se usa toISOString(): da la fecha en UTC y, después de las 7:00 p. m. en Colombia, ya sería mañana.
 */
export function hoyEnBuenaventura(ahora = new Date()) {
  // en-CA escribe las fechas como AAAA-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

export const ETIQUETA_ESTADO = {
  en_curso: 'En curso',
  programada: 'Programada',
  conflicto: 'Conflicto',
  cancelada: 'Cancelada',
  inactiva: 'Inactiva',
};

// Color de la franja y del punto de cada fila (clases row--* y dot--* del dashboard)
export const COLOR_ESTADO = { en_curso: 'ok', conflicto: 'warn', programada: 'idle', cancelada: 'off', inactiva: 'off' };

/**
 * Estado que se muestra en la tabla para una programación.
 * - Cancelada o inactiva: ese estado.
 * - Si la fecha elegida es hoy: el estado que calcula el backend en /servicios-hoy
 *   (en_curso, conflicto o programada).
 * - Otro día: programada.
 */
export function estadoDeServicio(programacion, serviciosHoyPorId) {
  if (programacion.estado !== 'programada') return programacion.estado;
  return serviciosHoyPorId?.get(programacion.id)?.estado || 'programada';
}

/** Nombre completo de un conductor de la lista de /api/admin/conductores. */
export const nombreConductor = (c) => [c.nombres, c.apellidos].filter(Boolean).join(' ') || c.nombre || `Conductor ${c.id}`;
