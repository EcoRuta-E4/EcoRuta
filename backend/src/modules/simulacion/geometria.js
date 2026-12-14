export const RADIO_TIERRA_METROS = 6371000;

const aRadianes = (grados) => (grados * Math.PI) / 180;

/**
 * Calcula la distancia superficial en metros entre dos coordenadas [lat, lng]
 * usando la fórmula de Haversine.
 */
export const distanciaHaversineMetros = ([lat1, lng1], [lat2, lng2]) => {
  const dLat = aRadianes(lat2 - lat1);
  const dLng = aRadianes(lng2 - lng1);
  const lat1Rad = aRadianes(lat1);
  const lat2Rad = aRadianes(lat2);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return RADIO_TIERRA_METROS * c;
};

/**
 * Construye los tramos acumulados de un trazado [[lat, lng], ...] y su longitud total.
 */
export const construirSegmentos = (trazado) => {
  if (!Array.isArray(trazado) || trazado.length < 2) {
    throw new Error('El trazado debe tener al menos 2 puntos [lat, lng].');
  }

  const segmentos = [];
  let acumulado = 0;

  for (let i = 0; i < trazado.length - 1; i += 1) {
    const inicio = trazado[i];
    const fin = trazado[i + 1];
    const largoMetros = distanciaHaversineMetros(inicio, fin);

    segmentos.push({
      inicio,
      fin,
      desdeMetros: acumulado,
      hastaMetros: acumulado + largoMetros,
      largoMetros,
    });
    acumulado += largoMetros;
  }

  return {
    segmentos,
    longitudTotalMetros: acumulado,
  };
};

/**
 * Calcula la longitud total en metros de una polilínea [[lat, lng], ...].
 */
export const longitudTrazadoMetros = (trazado) =>
  construirSegmentos(trazado).longitudTotalMetros;

/**
 * Calcula los metros recorridos en un intervalo dado una velocidad en km/h.
 */
export const metrosPorTick = (velocidadKmh, intervaloMs) =>
  ((velocidadKmh * 1000) / 3600) * (intervaloMs / 1000);

/**
 * Interpola la coordenada exacta sobre un trazado dada una distancia recorrida en metros.
 * Devuelve latitud, longitud, distancia recorrida, distancia restante, porcentaje y si completó.
 */
export const avanzarSobreTrazado = (
  trazado,
  distanciaObjetivoMetros,
  { bucle = false } = {}
) => {
  const { segmentos, longitudTotalMetros } = construirSegmentos(trazado);

  if (longitudTotalMetros === 0) {
    const [lat, lng] = trazado[0];
    return {
      latitud: Number(lat.toFixed(6)),
      longitud: Number(lng.toFixed(6)),
      distanciaRecorridaMetros: 0,
      distanciaRestanteMetros: 0,
      longitudTotalMetros: 0,
      progresoPorcentaje: 100,
      completado: !bucle,
    };
  }

  let objetivo = Math.max(0, distanciaObjetivoMetros);
  let completado = false;

  if (bucle) {
    objetivo = objetivo % longitudTotalMetros;
  } else if (objetivo >= longitudTotalMetros) {
    objetivo = longitudTotalMetros;
    completado = true;
  }

  let punto = trazado[trazado.length - 1];
  if (!completado) {
    for (const seg of segmentos) {
      if (objetivo <= seg.hastaMetros || seg === segmentos[segmentos.length - 1]) {
        if (seg.largoMetros === 0) {
          punto = seg.fin;
        } else {
          const fraccion = Math.min(1, Math.max(0, (objetivo - seg.desdeMetros) / seg.largoMetros));
          punto = [
            seg.inicio[0] + (seg.fin[0] - seg.inicio[0]) * fraccion,
            seg.inicio[1] + (seg.fin[1] - seg.inicio[1]) * fraccion,
          ];
        }
        break;
      }
    }
  }

  const restante = Math.max(0, longitudTotalMetros - objetivo);
  const progreso = Math.min(100, Math.max(0, (objetivo / longitudTotalMetros) * 100));

  return {
    latitud: Number(punto[0].toFixed(6)),
    longitud: Number(punto[1].toFixed(6)),
    distanciaRecorridaMetros: Number(objetivo.toFixed(2)),
    distanciaRestanteMetros: Number(restante.toFixed(2)),
    longitudTotalMetros: Number(longitudTotalMetros.toFixed(2)),
    progresoPorcentaje: Number(progreso.toFixed(1)),
    completado,
  };
};
