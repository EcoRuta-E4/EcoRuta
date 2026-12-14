import { apiFetch } from './client.js';

/*
 * API de turnos (ECO-24, backend/src/modules/turnos/). Todas las rutas piden
 * Authorization: Bearer <token> y rol admin; apiFetch pone el token (ecoruta_token).
 *
 *   GET    /api/admin/turnos?activo=true|false|todos     200 -> { datos: [turno, ...] }
 *   POST   /api/admin/turnos                             201 -> { mensaje, datos: turno }
 *   PUT    /api/admin/turnos/:id                         200 -> { mensaje, datos: turno }
 *   PATCH  /api/admin/turnos/:id/estado  { activo }      200 -> { mensaje, datos: turno }
 *
 *   Errores: 400 -> { error, mensaje, detalles: [{ campo, mensaje }] }
 *            409 -> { error, mensaje, campo }  (nombre repetido o turno con programaciones vigentes)
 *
 *   turno = { id, nombre, hora_inicio: 'HH:MM', hora_fin: 'HH:MM', cruza_medianoche,
 *             duracion_minutos, activo, creado_en, programaciones_vigentes }
 */

const BASE = '/api/admin/turnos';

/** activo: 'true' | 'false' | 'todos' (por defecto todos). */
export async function listarTurnos(activo = 'todos') {
  const respuesta = await apiFetch(`${BASE}?activo=${encodeURIComponent(activo)}`);
  return respuesta?.datos ?? [];
}

export function crearTurno(datos) {
  return apiFetch(BASE, { method: 'POST', body: datos });
}

export function actualizarTurno(id, datos) {
  return apiFetch(`${BASE}/${id}`, { method: 'PUT', body: datos });
}

/** Activa o desactiva el turno (no lo borra). */
export function cambiarActivoTurno(id, activo) {
  return apiFetch(`${BASE}/${id}/estado`, { method: 'PATCH', body: { activo } });
}
