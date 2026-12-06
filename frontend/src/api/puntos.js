import { apiFetch } from './client.js';

/**
 * Puntos de recolección por barrio (ECO-19 / RF-17).
 * Usa apiFetch: toma el token de la sesión (ecoruta_token) y lanza ApiError / NetworkError
 * con el `mensaje` en español que devuelve el backend.
 */

/** Barrios activos para el selector: [{ id, nombre, comuna_numero, total_puntos, ... }] */
export async function listarBarriosActivos() {
  const { datos } = await apiFetch('/api/admin/barrios');
  return datos ?? [];
}

/** Puntos del barrio, activos e inactivos: [{ id, nombre, referencia, latitud, longitud, activo }] */
export async function listarPuntos(barrioId) {
  const { datos } = await apiFetch(`/api/admin/barrios/${barrioId}/puntos?activo=todos`);
  return datos ?? [];
}

/** Registra un punto. punto: { nombre, referencia?, latitud, longitud } → { mensaje, datos } */
export function crearPunto(barrioId, punto) {
  return apiFetch(`/api/admin/barrios/${barrioId}/puntos`, { method: 'POST', body: punto });
}

/** Edita, mueve, activa o desactiva un punto. cambios: { activo } o { nombre, referencia } ... */
export function actualizarPunto(barrioId, puntoId, cambios) {
  return apiFetch(`/api/admin/barrios/${barrioId}/puntos/${puntoId}`, { method: 'PATCH', body: cambios });
}
