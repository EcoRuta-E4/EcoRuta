import { apiFetch } from './client.js';

/**
 * Barrios o sectores de Buenaventura (ECO-16 / RF-13).
 * Usa apiFetch: toma el token de sesión (ecoruta_token) y lanza ApiError / NetworkError.
 */

export async function listarBarrios(params = {}) {
  const qs = new URLSearchParams();
  if (params.activo !== undefined) qs.set('activo', params.activo);
  else qs.set('activo', 'todos');
  if (params.comuna_id) qs.set('comuna_id', String(params.comuna_id));
  if (params.comuna) qs.set('comuna', String(params.comuna));
  if (params.zona) qs.set('zona', params.zona);
  if (params.buscar) qs.set('buscar', params.buscar);
  const query = qs.toString();
  const { datos } = await apiFetch(`/api/admin/barrios${query ? `?${query}` : ''}`);
  return datos ?? [];
}

export async function listarComunas() {
  const { datos } = await apiFetch('/api/admin/barrios/comunas');
  return datos ?? [];
}

export async function obtenerBarrio(id) {
  const { datos } = await apiFetch(`/api/admin/barrios/${id}`);
  return datos;
}

export async function crearBarrio(datos) {
  return apiFetch('/api/admin/barrios', { method: 'POST', body: datos });
}

export async function actualizarBarrio(id, datos) {
  return apiFetch(`/api/admin/barrios/${id}`, { method: 'PUT', body: datos });
}
