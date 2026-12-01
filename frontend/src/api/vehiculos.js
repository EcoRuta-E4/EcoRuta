import { apiFetch } from './client.js';

/*
 * API de vehículos (ECO-8, backend/src/modules/vehiculos/). Todas las rutas piden
 * Authorization: Bearer <token> y rol admin; apiFetch pone el token (ecoruta_token).
 *
 *   GET    /api/admin/vehiculos?activo=true|false|todos&estado=&buscar=
 *            200 -> { datos: [vehiculo, ...] }   (sin ?activo solo devuelve los activos)
 *   GET    /api/admin/vehiculos/:id               200 -> { datos }   404 -> { error, mensaje }
 *   POST   /api/admin/vehiculos                   201 -> { mensaje, datos }
 *   PUT    /api/admin/vehiculos/:id               200 -> { mensaje, datos }
 *   PATCH  /api/admin/vehiculos/:id/desactivar    200 -> { mensaje, datos }   (no borra: activo = false)
 *   PATCH  /api/admin/vehiculos/:id/activar       200 -> { mensaje, datos }
 *
 *   Errores: 400 -> { error, mensaje, detalles: [{ campo, mensaje }] }
 *            409 -> { error: 'Placa duplicada', mensaje }   (RF-08)
 *
 *   vehiculo = { id, placa, numero_interno, marca, modelo, capacidad_toneladas,
 *                estado, activo, creado_en }
 *   La placa llega normalizada: sin guiones ni espacios y en mayúsculas (ABC123).
 */

const BASE = '/api/admin/vehiculos';

// Estados operativos permitidos por la tabla vehiculos (RF-09).
export const ESTADOS_VEHICULO = ['disponible', 'en_servicio', 'mantenimiento', 'fuera_de_servicio'];

/** Lista todos los vehículos, activos e inactivos; los filtros se aplican en la pantalla. */
export async function listarVehiculos() {
  const respuesta = await apiFetch(`${BASE}?activo=todos`);
  return respuesta?.datos ?? [];
}

export async function obtenerVehiculo(id) {
  const respuesta = await apiFetch(`${BASE}/${id}`);
  return respuesta?.datos ?? null;
}

export function crearVehiculo(datos) {
  return apiFetch(BASE, { method: 'POST', body: datos });
}

export function actualizarVehiculo(id, datos) {
  return apiFetch(`${BASE}/${id}`, { method: 'PUT', body: datos });
}

export function desactivarVehiculo(id) {
  return apiFetch(`${BASE}/${id}/desactivar`, { method: 'PATCH' });
}

export function activarVehiculo(id) {
  return apiFetch(`${BASE}/${id}/activar`, { method: 'PATCH' });
}
