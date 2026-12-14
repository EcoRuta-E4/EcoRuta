import { apiFetch } from './client.js';

/*
 * Consultas públicas del panel ciudadano (backend/src/modules/publico), sin token:
 *   GET /api/publico/resumen                     -> { datos: { barriosConServicio, rutasActivas, puntosRecoleccion, totalBarrios } }
 *   GET /api/publico/comunas                     -> { datos: [ { id, numero, nombre, localidad, zona } ] }
 *   GET /api/publico/barrios?q=&zona=&comunaId=&pagina=&porPagina=
 *                                                -> { datos: { elementos, pagina, porPagina, total, totalPaginas } }
 *   GET /api/publico/barrios/:id                 -> { datos: { ...barrio, rutas, puntos, proximoServicio, estadoHoy } }
 *   GET /api/publico/rutas/:id                   -> { datos: { id, nombre, trazado, barrios, puntos, dias, turnos, proximoServicio } }
 *   GET /api/publico/posiciones?rutaId=&barrioId= -> { datos: [ { camion, rutaId, lat, lng, actualizadoEn, proximoPunto, etaMin, horaEstimada, progreso } ] }
 */

const conFiltros = (ruta, filtros = {}) => {
  const params = new URLSearchParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== null && valor !== '') params.set(clave, valor);
  }
  const qs = params.toString();
  return qs ? `${ruta}?${qs}` : ruta;
};

export const obtenerResumenPublico = () => apiFetch('/api/publico/resumen', { auth: false });
export const listarComunasPublico = () => apiFetch('/api/publico/comunas', { auth: false });
export const buscarBarrios = (filtros) => apiFetch(conFiltros('/api/publico/barrios', filtros), { auth: false });
export const obtenerBarrioPublico = (id) => apiFetch(`/api/publico/barrios/${id}`, { auth: false });
export const obtenerRutaPublica = (id) => apiFetch(`/api/publico/rutas/${id}`, { auth: false });
export const obtenerPosiciones = (filtros) => apiFetch(conFiltros('/api/publico/posiciones', filtros), { auth: false });

export { conFiltros };
