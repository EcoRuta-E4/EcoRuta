// Cálculos sobre el trazado de una ruta ([[lat, lng], ...], formato de Leaflet).
// Para distancias cortas dentro de una ciudad basta una proyección plana alrededor de la latitud media.
const METROS_POR_GRADO_LAT = 110540;
const METROS_POR_GRADO_LNG_ECUADOR = 111320;

const aPlano = ([lat, lng], latRef) => ({
  x: lng * METROS_POR_GRADO_LNG_ECUADOR * Math.cos((latRef * Math.PI) / 180),
  y: lat * METROS_POR_GRADO_LAT,
});

/** Distancia aproximada en metros entre dos puntos [lat, lng]. */
export const distanciaMetros = (a, b) => {
  const latRef = (a[0] + b[0]) / 2;
  const p = aPlano(a, latRef);
  const q = aPlano(b, latRef);
  return Math.hypot(p.x - q.x, p.y - q.y);
};

/** Distancias acumuladas a lo largo del trazado: [0, d1, d1+d2, ...]. */
export const distanciasAcumuladas = (trazado) => {
  const acumuladas = [0];
  for (let i = 1; i < trazado.length; i += 1) {
    acumuladas.push(acumuladas[i - 1] + distanciaMetros(trazado[i - 1], trazado[i]));
  }
  return acumuladas;
};

/**
 * Proyecta un punto sobre el trazado. Devuelve:
 *  - recorrido: metros desde el inicio del trazado hasta la proyección
 *  - separacion: metros entre el punto y el trazado
 *  - indice: tramo (i → i+1) donde cae la proyección
 *  - punto: coordenadas [lat, lng] de la proyección
 */
export const proyectarEnTrazado = (trazado, punto) => {
  if (!Array.isArray(trazado) || trazado.length < 2) return null;
  const latRef = trazado[0][0];
  const acumuladas = distanciasAcumuladas(trazado);
  const p = aPlano(punto, latRef);
  let mejor = null;

  for (let i = 0; i < trazado.length - 1; i += 1) {
    const a = aPlano(trazado[i], latRef);
    const b = aPlano(trazado[i + 1], latRef);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const largo2 = dx * dx + dy * dy;
    const t = largo2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / largo2));
    const separacion = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    if (!mejor || separacion < mejor.separacion) {
      const [lat1, lng1] = trazado[i];
      const [lat2, lng2] = trazado[i + 1];
      mejor = {
        indice: i,
        separacion,
        recorrido: acumuladas[i] + t * (acumuladas[i + 1] - acumuladas[i]),
        punto: [lat1 + t * (lat2 - lat1), lng1 + t * (lng2 - lng1)],
      };
    }
  }

  return { ...mejor, total: acumuladas[acumuladas.length - 1] };
};
