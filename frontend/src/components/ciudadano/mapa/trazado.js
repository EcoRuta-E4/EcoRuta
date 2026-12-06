// Utilidades de geometría para dibujar el trazado de una ruta en el mapa ciudadano.

const R = 6371000;
const rad = (g) => (g * Math.PI) / 180;

/** Distancia en metros entre dos puntos [lat, lng] (fórmula de haversine). */
export function distancia(a, b) {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Convierte el trazado guardado (JSONB) en una lista [[lat, lng], ...] válida. */
export function normalizarTrazado(trazado) {
  if (!Array.isArray(trazado)) return [];
  return trazado
    .map((p) => (Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.lat), Number(p?.lng)]))
    .filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng));
}

/**
 * Parte el trazado según el avance (0 a 1) del camión:
 * devuelve { recorrido, pendiente } para dibujar lo recorrido punteado y lo que falta continuo.
 */
export function partirTrazado(puntos, avance) {
  if (puntos.length < 2 || avance === null || avance === undefined) return { recorrido: [], pendiente: puntos };
  const tramos = [];
  let total = 0;
  for (let i = 1; i < puntos.length; i += 1) {
    const d = distancia(puntos[i - 1], puntos[i]);
    tramos.push(d);
    total += d;
  }
  const objetivo = Math.min(Math.max(avance, 0), 1) * total;
  let acumulado = 0;
  for (let i = 0; i < tramos.length; i += 1) {
    if (acumulado + tramos[i] >= objetivo) {
      const f = tramos[i] === 0 ? 0 : (objetivo - acumulado) / tramos[i];
      const a = puntos[i];
      const b = puntos[i + 1];
      const corte = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
      return { recorrido: [...puntos.slice(0, i + 1), corte], pendiente: [corte, ...puntos.slice(i + 1)] };
    }
    acumulado += tramos[i];
  }
  return { recorrido: puntos, pendiente: [] };
}
