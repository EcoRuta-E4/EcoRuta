import { apiFetch } from './client.js';

export async function listarTurnos() {
  const data = await apiFetch('/api/admin/turnos');
  return data?.datos ?? data ?? [];
}

export async function crearTurno(payload) {
  return apiFetch('/api/admin/turnos', { method: 'POST', body: payload });
}

export async function listarProgramaciones() {
  const data = await apiFetch('/api/admin/programaciones');
  return data?.datos ?? data ?? [];
}

export async function obtenerCatalogosProgramacion() {
  const [rutas, vehiculos, conductores, turnos] = await Promise.all([
    apiFetch('/api/admin/rutas'),
    apiFetch('/api/admin/vehiculos'),
    apiFetch('/api/admin/conductores'),
    listarTurnos(),
  ]);
  return {
    rutas: rutas?.datos ?? rutas ?? [],
    vehiculos: vehiculos?.datos ?? vehiculos ?? [],
    conductores: conductores?.datos ?? conductores ?? [],
    turnos: Array.isArray(turnos) ? turnos : [],
  };
}

export async function guardarProgramacion(payload, id = null) {
  if (id) {
    return apiFetch(`/api/admin/programaciones/${id}`, { method: 'PUT', body: payload });
  }
  return apiFetch('/api/admin/programaciones', { method: 'POST', body: payload });
}

export async function cambiarEstadoProgramacion(id, estado) {
  return apiFetch(`/api/admin/programaciones/${id}/estado`, { method: 'PATCH', body: { estado } });
}
