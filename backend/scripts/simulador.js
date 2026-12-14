// Simulador tipo GPS real para 2 camiones a la vez (RF-26, RF-27, RF-28, RNF-19).
// Lee los trazados guardados en PostgreSQL (sin datos de conductores) y envía cada
// coordenada con fetch a POST /api/posiciones usando X-Dispositivo-Token.
//
// Uso desde backend/:
//   npm run simulador
//   node scripts/simulador.js --velocidad=30 --intervalo=5000 --bucle
//   node scripts/simulador.js --velocidad1=25 --velocidad2=40 --pasos=5
import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import {
  avanzarSobreTrazado,
  longitudTrazadoMetros,
  metrosPorTick,
} from '../src/modules/simulacion/geometria.js';
import {
  INTERVALO_SIMULACION_MS,
  MAX_CAMIONES_SIMULTANEOS,
  VELOCIDAD_DEFECTO_KMH,
  VELOCIDAD_MAX_KMH,
  VELOCIDAD_MIN_KMH,
} from '../src/modules/simulacion/simulacion.schema.js';

const leerNumeroFlag = (args, nombre, defecto) => {
  const prefijo = `--${nombre}=`;
  const encontrado = args.find((a) => a.startsWith(prefijo));
  if (!encontrado) return defecto;
  const numero = Number(encontrado.slice(prefijo.length));
  return Number.isFinite(numero) ? numero : defecto;
};

const leerTextoFlag = (args, nombre, defecto) => {
  const prefijo = `--${nombre}=`;
  const encontrado = args.find((a) => a.startsWith(prefijo));
  return encontrado ? encontrado.slice(prefijo.length).trim() : defecto;
};

/**
 * Parsea argumentos CLI y variables de entorno del simulador GPS.
 */
export const parsearOpcionesSimulador = (argv = process.argv.slice(2), env = process.env) => {
  // Una variable vacía (VELOCIDAD_SIMULADA_KMH=) no debe convertirse en 0 km/h y terminar en 1 km/h.
  const velocidadEnv = Number(env.VELOCIDAD_SIMULADA_KMH || NaN);
  const velocidadBase = Number.isFinite(velocidadEnv) ? velocidadEnv : VELOCIDAD_DEFECTO_KMH;
  const velocidadGeneral = Math.min(
    VELOCIDAD_MAX_KMH,
    Math.max(VELOCIDAD_MIN_KMH, leerNumeroFlag(argv, 'velocidad', velocidadBase))
  );
  const velocidad1 = Math.min(
    VELOCIDAD_MAX_KMH,
    Math.max(VELOCIDAD_MIN_KMH, leerNumeroFlag(argv, 'velocidad1', velocidadGeneral))
  );
  const velocidad2 = Math.min(
    VELOCIDAD_MAX_KMH,
    Math.max(VELOCIDAD_MIN_KMH, leerNumeroFlag(argv, 'velocidad2', velocidadGeneral))
  );
  const intervaloMs = Math.max(500, leerNumeroFlag(argv, 'intervalo', INTERVALO_SIMULACION_MS));
  const pasosMax = argv.includes('--una-vez')
    ? 1
    : leerNumeroFlag(argv, 'pasos', null);
  const bucle = argv.includes('--bucle');
  const apiUrl = leerTextoFlag(
    argv,
    'url',
    env.API_URL || `http://localhost:${env.PORT || 3000}`
  ).replace(/\/$/, '');

  return {
    velocidades: [velocidad1, velocidad2],
    intervaloMs,
    pasosMax,
    bucle,
    apiUrl,
    token: env.POSICIONES_TOKEN || '',
  };
};

/**
 * Envía una posición al endpoint POST /api/posiciones como lo haría un GPS real.
 */
export const enviarPosicionGps = async (
  { apiUrl, token, vehiculo_id, programacion_id, latitud, longitud, velocidad_kmh, registrado_en },
  fetchFn = fetch
) => {
  const respuesta = await fetchFn(`${apiUrl}/api/posiciones`, {
    method: 'POST',
    // Si la API no responde en 15 s (Render dormido o sin red) se corta y el siguiente paso vuelve a intentar.
    signal: AbortSignal.timeout(15000),
    headers: {
      'Content-Type': 'application/json',
      'X-Dispositivo-Token': token,
    },
    body: JSON.stringify({
      vehiculo_id,
      programacion_id,
      latitud,
      longitud,
      velocidad_kmh,
      registrado_en,
    }),
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => '');
    throw new Error(`HTTP ${respuesta.status} al enviar posición: ${detalle}`);
  }

  return respuesta.json();
};

const cargarCamionesDesdeBase = async (databaseUrl, velocidades) => {
  const local = /localhost|127\.0\.0\.1|[?&]host=\//.test(databaseUrl);
  const cliente = new pg.Client({
    connectionString: databaseUrl,
    ssl: local ? false : { rejectUnauthorized: true },
  });

  await cliente.connect();
  try {
    // Solo consulta programación, vehículo y ruta; no toca conductores (RNF-19).
    const { rows } = await cliente.query(
      `SELECT p.id     AS programacion_id,
              p.vehiculo_id,
              v.placa,
              r.nombre AS ruta,
              r.trazado
         FROM programaciones p
         JOIN vehiculos v ON v.id = p.vehiculo_id
         JOIN rutas     r ON r.id = p.ruta_id
        WHERE p.estado = 'programada'
          AND v.activo = TRUE
          AND r.estado = 'activa'
          AND r.trazado IS NOT NULL
          AND jsonb_typeof(r.trazado) = 'array'
          AND jsonb_array_length(r.trazado) >= 2
        ORDER BY p.id ASC
        LIMIT $1`,
      [MAX_CAMIONES_SIMULTANEOS]
    );

    return rows.map((fila, idx) => {
      const trazado = fila.trazado.map(([lat, lng]) => [Number(lat), Number(lng)]);
      return {
        vehiculo_id: fila.vehiculo_id,
        programacion_id: fila.programacion_id,
        placa: fila.placa,
        ruta: fila.ruta,
        trazado,
        velocidad_kmh: velocidades[idx] ?? velocidades[0],
        longitudTotalMetros: longitudTrazadoMetros(trazado),
        distanciaRecorrida: 0,
        completado: false,
      };
    });
  } finally {
    await cliente.end();
  }
};

const ejecutar = async () => {
  const opciones = parsearOpcionesSimulador();

  if (!process.env.DATABASE_URL) {
    console.error('Falta DATABASE_URL en backend/.env');
    process.exit(1);
  }
  if (!opciones.token) {
    console.error('Falta POSICIONES_TOKEN en backend/.env (requerido por POST /api/posiciones).');
    process.exit(1);
  }

  const camiones = await cargarCamionesDesdeBase(process.env.DATABASE_URL, opciones.velocidades);
  if (camiones.length === 0) {
    console.error('No se encontraron servicios programados activos con trazado para simular.');
    process.exit(1);
  }

  console.log(
    `Simulador GPS iniciado (${camiones.length} camión(es), intervalo ${opciones.intervaloMs} ms, destino ${opciones.apiUrl}/api/posiciones):`
  );
  for (const c of camiones) {
    console.log(
      `  - ${c.placa} (prog ${c.programacion_id}) | ${c.ruta} | ${c.velocidad_kmh} km/h | ${(c.longitudTotalMetros / 1000).toFixed(2)} km`
    );
  }

  let paso = 0;
  let activo = true;
  let enTick = false;
  let timer = null;

  const detener = () => {
    if (!activo) return;
    activo = false;
    if (timer) clearInterval(timer);
    console.log('Simulador GPS detenido.');
  };

  process.on('SIGINT', () => {
    detener();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    detener();
    process.exit(0);
  });

  const tick = async () => {
    if (!activo || enTick) return;
    enTick = true;

    try {
      paso += 1;
      const ahora = new Date().toISOString();

      await Promise.all(
        camiones.map(async (camion) => {
          if (camion.completado) return;

          if (paso > 1) {
            camion.distanciaRecorrida += metrosPorTick(camion.velocidad_kmh, opciones.intervaloMs);
          }

          const punto = avanzarSobreTrazado(camion.trazado, camion.distanciaRecorrida, {
            bucle: opciones.bucle,
          });

          await enviarPosicionGps({
            apiUrl: opciones.apiUrl,
            token: opciones.token,
            vehiculo_id: camion.vehiculo_id,
            programacion_id: camion.programacion_id,
            latitud: punto.latitud,
            longitud: punto.longitud,
            velocidad_kmh: camion.velocidad_kmh,
            registrado_en: ahora,
          });

          camion.completado = punto.completado;
          console.log(
            `[paso ${paso}] ${camion.placa} -> (${punto.latitud}, ${punto.longitud}) | ${punto.progresoPorcentaje}% | faltan ${Math.round(punto.distanciaRestanteMetros)} m`
          );
        })
      );

      const todosCompletos = camiones.every((c) => c.completado);
      const alcanzoPasos = opciones.pasosMax !== null && paso >= opciones.pasosMax;
      if ((todosCompletos && !opciones.bucle) || alcanzoPasos) {
        detener();
      }
    } finally {
      enTick = false;
    }
  };

  await tick();
  if (activo) {
    timer = setInterval(() => {
      tick().catch((err) => {
        console.error('Error en envío GPS:', err.message);
      });
    }, opciones.intervaloMs);
  }
};

const esEjecucionDirecta =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (esEjecucionDirecta) {
  ejecutar().catch((err) => {
    console.error('Error fatal del simulador GPS:', err.message);
    process.exit(1);
  });
}
