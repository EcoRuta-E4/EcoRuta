import { apiFetch } from './client.js';

/**
 * Rutas de recolección (ECO-16 / ECO-17 / ECO-18).
 * Usa apiFetch: toma el token de la sesión (ecoruta_token) y lanza ApiError / NetworkError.
 * El backend responde { datos } y, al guardar, { mensaje, datos }.
 */

/** Lista de rutas: [{ id, nombre, descripcion, tipo_servicio, estado, tiene_trazado, total_puntos, trazado?, barrios }] */
export async function listarRutas(params = {}) {
  const qs = new URLSearchParams();
  if (params.estado) qs.set('estado', params.estado);
  if (params.tipo_servicio) qs.set('tipo_servicio', params.tipo_servicio);
  if (params.barrio_id) qs.set('barrio_id', String(params.barrio_id));
  if (params.buscar) qs.set('buscar', params.buscar);
  if (params.con_trazado) qs.set('con_trazado', String(params.con_trazado));
  const query = qs.toString();
  const { datos } = await apiFetch(`/api/admin/rutas${query ? `?${query}` : ''}`);
  return datos ?? [];
}

/** Una ruta con su trazado: { ..., trazado: [[lat, lng], ...] } */
export async function obtenerRuta(id) {
  const { datos } = await apiFetch(`/api/admin/rutas/${id}`);
  return datos;
}

/** Crea una nueva ruta (RF-14). */
export async function crearRuta(datos) {
  return apiFetch('/api/admin/rutas', { method: 'POST', body: datos });
}

/** Actualiza los datos y barrios de una ruta (RF-14). */
export async function actualizarRuta(id, datos) {
  return apiFetch(`/api/admin/rutas/${id}`, { method: 'PUT', body: datos });
}

/** Activa o suspende una ruta (RF-14). estado: 'activa' | 'suspendida' */
export async function cambiarEstadoRuta(id, estado) {
  return apiFetch(`/api/admin/rutas/${id}/estado`, {
    method: 'PATCH',
    body: { estado },
  });
}

/** Guarda el trazado dibujado. puntos: [[lat, lng], ...] (mínimo 2). */
export async function guardarTrazado(id, puntos) {
  return apiFetch(`/api/admin/rutas/${id}/trazado`, {
    method: 'PUT',
    body: { trazado: puntos },
  });
}

/** Convierte lo que llegue ([[lat,lng]] o [{lat,lng}]) a [[lat,lng]] con números válidos. */
export function normalizarTrazado(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((pt) => {
      const lat = Number(Array.isArray(pt) ? pt[0] : pt?.lat);
      const lng = Number(Array.isArray(pt) ? pt[1] : pt?.lng);
      return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
    })
    .filter(Boolean);
}
