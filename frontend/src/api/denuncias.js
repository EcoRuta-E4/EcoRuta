import { apiFetch } from './client.js';
import { conFiltros } from './publico.js';

/*
 * Denuncias ciudadanas (backend/src/modules/denuncias):
 *   GET    /api/denuncias?barrioId=&categoria=&estado=&orden=recientes|apoyadas&pagina=
 *            -> { datos: { elementos, pagina, porPagina, total, totalPaginas } }   (público; con sesión trae yoApoyo)
 *   GET    /api/denuncias/:id        -> { datos: { ..., historial, apoyos, yoApoyo } }
 *   GET    /api/denuncias/:id/foto   -> la imagen
 *   GET    /api/denuncias/mias       -> { datos: [...] }                          (ciudadano)
 *   POST   /api/denuncias            { barrioId, categoria, titulo, descripcion, lat?, lng?, foto?: { tipo, datos } }
 *   POST   /api/denuncias/:id/apoyo · DELETE /api/denuncias/:id/apoyo -> { datos: { apoyos, yoApoyo } }
 */

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

export const listarDenuncias = (filtros) => apiFetch(conFiltros('/api/denuncias', filtros));
export const obtenerDenuncia = (id) => apiFetch(`/api/denuncias/${id}`);
export const misDenuncias = () => apiFetch('/api/denuncias/mias');
export const crearDenuncia = (datos) => apiFetch('/api/denuncias', { method: 'POST', body: datos });
export const apoyarDenuncia = (id) => apiFetch(`/api/denuncias/${id}/apoyo`, { method: 'POST' });
export const quitarApoyo = (id) => apiFetch(`/api/denuncias/${id}/apoyo`, { method: 'DELETE' });

/** URL pública de la foto de una denuncia */
export const urlFotoDenuncia = (id) => `${BASE}/api/denuncias/${id}/foto`;
