import { apiFetch } from './client.js';

/*
 * Contrato con la API de conductores (ECO-9, backend/src/modules/conductores/).
 * Todas las rutas piden Authorization: Bearer <token> y rol admin (apiFetch pone el token).
 *
 *   GET    /api/admin/conductores                ?estado=activo|inactivo  &categoria=C2  &buscar=texto
 *            200 -> { datos: [conductor, ...] }      (sin ?estado devuelve activos e inactivos)
 *   GET    /api/admin/conductores/:id            200 -> { datos: conductor }   404 -> { error, mensaje }
 *   POST   /api/admin/conductores                201 -> { mensaje, datos: conductor }
 *   PUT    /api/admin/conductores/:id            200 -> { mensaje, datos: conductor }
 *   PATCH  /api/admin/conductores/:id/estado     body { estado }  200 -> { mensaje, datos: conductor }
 *
 *   Errores: 400 -> { error, mensaje, detalles: [{ campo, mensaje }] }
 *            409 -> { error, mensaje, campo: 'documento' | 'numero_licencia' }   (RF-11)
 *
 *   conductor = { id, nombres, apellidos, documento, telefono, numero_licencia,
 *                 categoria_licencia, vencimiento_licencia: 'AAAA-MM-DD', estado, creado_en }
 */

const BASE = '/api/admin/conductores';

// Valores permitidos por la tabla conductores (CHECK de la migración 1795219200003).
export const CATEGORIAS_LICENCIA = ['A1', 'A2', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'];
export const ESTADOS_CONDUCTOR = ['activo', 'inactivo'];

// Arma ?clave=valor solo con los filtros que tienen valor.
function conFiltros(filtros = {}) {
  const params = new URLSearchParams();
  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== undefined && valor !== null && String(valor).trim() !== '') {
      params.set(clave, String(valor).trim());
    }
  });
  const texto = params.toString();
  return texto ? `${BASE}?${texto}` : BASE;
}

export async function listarConductores(filtros) {
  const respuesta = await apiFetch(conFiltros(filtros));
  return respuesta?.datos ?? [];
}

export async function obtenerConductor(id) {
  const respuesta = await apiFetch(`${BASE}/${id}`);
  return respuesta?.datos ?? null;
}

export function crearConductor(datos) {
  return apiFetch(BASE, { method: 'POST', body: datos });
}

export function actualizarConductor(id, datos) {
  return apiFetch(`${BASE}/${id}`, { method: 'PUT', body: datos });
}

export function cambiarEstadoConductor(id, estado) {
  return apiFetch(`${BASE}/${id}/estado`, { method: 'PATCH', body: { estado } });
}