import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

const mockClient = {
  query: vi.fn(),
  release: vi.fn(),
};

vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: {
    query: vi.fn(),
    connect: vi.fn(),
  },
}));

import app from '../src/app.js';
import pool, { query } from '../src/config/db.js';
import {
  avanzarSobreTrazado,
  distanciaHaversineMetros,
  longitudTrazadoMetros,
} from '../src/modules/simulacion/geometria.js';
import { detenerTodasLasSimulaciones } from '../src/modules/simulacion/simulacion.service.js';
import {
  enviarPosicionGps,
  parsearOpcionesSimulador,
} from '../scripts/simulador.js';

process.env.JWT_SECRET = 'clave-de-prueba-simulacion';

const tokenDe = (rol = 'admin') =>
  jwt.sign(
    { id: 1, nombre: 'Admin Prueba', correo: 'admin@ecoruta.co', rol },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

const tokenAdmin = () => tokenDe('admin');

const SERVICIO_1 = {
  programacion_id: 1,
  programacion_estado: 'programada',
  vehiculo_id: 1,
  placa: 'TUR101',
  numero_interno: 'C-01',
  vehiculo_activo: true,
  ruta_id: 1,
  ruta: 'Ruta 1 · Centro',
  ruta_estado: 'activa',
  trazado: [
    [3.8801, -77.0312],
    [3.8811, -77.0312],
    [3.8821, -77.0312],
  ],
};

const SERVICIO_2 = {
  programacion_id: 2,
  programacion_estado: 'programada',
  vehiculo_id: 2,
  placa: 'TUR102',
  numero_interno: 'C-02',
  vehiculo_activo: true,
  ruta_id: 2,
  ruta: 'Ruta 2 · Sur',
  ruta_estado: 'activa',
  trazado: [
    [3.875, -77.02],
    [3.876, -77.02],
  ],
};

const SERVICIO_3 = {
  programacion_id: 3,
  programacion_estado: 'programada',
  vehiculo_id: 3,
  placa: 'TUR103',
  numero_interno: 'C-03',
  vehiculo_activo: true,
  ruta_id: 3,
  ruta: 'Ruta 3 · Este',
  ruta_estado: 'activa',
  trazado: [
    [3.873, -77.01],
    [3.874, -77.01],
  ],
};

const configurarMocksBase = (servicios = [SERVICIO_1]) => {
  const mapaVehiculos = new Map(servicios.map((s) => [s.vehiculo_id, s]));

  query.mockImplementation(async (sql, params) => {
    if (sql.includes('FROM programaciones p')) {
      if (params && Array.isArray(params[0]) && sql.includes('WHERE p.id = ANY')) {
        return { rows: servicios.filter((s) => params[0].includes(s.programacion_id)) };
      }
      return { rows: servicios };
    }
    if (sql.includes('SELECT id FROM vehiculos WHERE id = $1')) {
      const existe = mapaVehiculos.has(params[0]);
      return { rows: existe ? [{ id: params[0] }] : [] };
    }
    if (sql.includes('SELECT id FROM programaciones WHERE id = $1')) {
      return { rows: [{ id: params[0] }] };
    }
    return { rows: [] };
  });

  mockClient.query.mockImplementation(async (sql, params) => {
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
      return { rows: [] };
    }
    if (sql.includes('INSERT INTO posiciones')) {
      return {
        rows: [
          {
            id: '100',
            vehiculo_id: params[0],
            programacion_id: params[1],
            latitud: String(params[2]),
            longitud: String(params[3]),
            velocidad_kmh: String(params[4]),
            registrado_en: params[5],
          },
        ],
      };
    }
    if (sql.includes('INSERT INTO ultima_posicion')) {
      return {
        rows: [
          {
            vehiculo_id: params[0],
            programacion_id: params[1],
            latitud: String(params[2]),
            longitud: String(params[3]),
            registrado_en: params[4],
          },
        ],
      };
    }
    return { rows: [] };
  });
};

beforeEach(() => {
  detenerTodasLasSimulaciones();
  query.mockReset();
  pool.connect.mockReset();
  pool.connect.mockResolvedValue(mockClient);
  mockClient.query.mockReset();
  mockClient.release.mockReset();
});

afterEach(() => {
  detenerTodasLasSimulaciones();
  vi.useRealTimers();
});

describe('Geometría Haversine de simulación', () => {
  it('calcula distancia Haversine entre dos puntos en Buenaventura', () => {
    const cero = distanciaHaversineMetros([3.8801, -77.0312], [3.8801, -77.0312]);
    expect(cero).toBe(0);

    // 0.001 grados de latitud son aproximadamente 111.2 metros
    const metros = distanciaHaversineMetros([3.8801, -77.0312], [3.8811, -77.0312]);
    expect(metros).toBeGreaterThan(110);
    expect(metros).toBeLessThan(113);
  });

  it('avanza sobre el trazado, calcula lo que falta y termina en 100% sin bucle', () => {
    const trazado = SERVICIO_1.trazado;
    const total = longitudTrazadoMetros(trazado);

    const inicio = avanzarSobreTrazado(trazado, 0);
    expect(inicio.latitud).toBe(3.8801);
    expect(inicio.progresoPorcentaje).toBe(0);
    expect(inicio.completado).toBe(false);
    expect(inicio.distanciaRestanteMetros).toBeCloseTo(total, 1);

    const mitad = avanzarSobreTrazado(trazado, total / 2);
    expect(mitad.latitud).toBeCloseTo(3.8811, 4);
    expect(mitad.progresoPorcentaje).toBe(50);
    expect(mitad.completado).toBe(false);

    const fin = avanzarSobreTrazado(trazado, total + 50);
    expect(fin.latitud).toBe(3.8821);
    expect(fin.distanciaRestanteMetros).toBe(0);
    expect(fin.progresoPorcentaje).toBe(100);
    expect(fin.completado).toBe(true);
  });

  it('reinicia el recorrido cuando bucle=true', () => {
    const trazado = SERVICIO_1.trazado;
    const total = longitudTrazadoMetros(trazado);
    const vuelta = avanzarSobreTrazado(trazado, total + 10, { bucle: true });

    expect(vuelta.completado).toBe(false);
    expect(vuelta.distanciaRecorridaMetros).toBeCloseTo(10, 1);
  });
});

describe('Seguridad en /api/admin/simulacion (RF-04)', () => {
  it.each([
    ['get', '/api/admin/simulacion/estado'],
    ['post', '/api/admin/simulacion/iniciar'],
    ['post', '/api/admin/simulacion/detener'],
  ])('%s %s responde 401 sin token y no consulta la base', async (metodo, ruta) => {
    const res = await request(app)[metodo](ruta);
    expect(res.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it('responde 403 si el usuario no es administrador', async () => {
    const res = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenDe('ciudadano')}`)
      .send({});
    expect(res.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('Endpoints POST /api/admin/simulacion/iniciar, /detener y GET /estado (RF-26, RF-27, RNF-19)', () => {
  it('inicia la simulación de un servicio programado, guarda posición inicial y no usa datos de conductores', async () => {
    configurarMocksBase([SERVICIO_1]);

    const res = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_id: 1, velocidad_kmh: 30 });

    expect(res.status).toBe(200);
    expect(res.body.datos.iniciadas).toHaveLength(1);
    expect(res.body.datos.iniciadas[0]).toMatchObject({
      vehiculo_id: 1,
      placa: 'TUR101',
      programacion_id: 1,
      velocidad_kmh: 30,
      progreso_porcentaje: 0,
    });
    expect(res.body.datos.iniciadas[0].conductor).toBeUndefined();
    expect(res.body.datos.iniciadas[0].conductor_id).toBeUndefined();

    const consultaServicio = query.mock.calls[0][0];
    expect(consultaServicio).not.toMatch(/conductores/i);
    expect(mockClient.query).toHaveBeenCalledWith(
      expect.stringMatching(/INSERT INTO ultima_posicion[\s\S]*ON CONFLICT \(vehiculo_id\) DO UPDATE/i),
      expect.any(Array)
    );
  });

  it('permite 2 camiones a la vez con velocidades independientes (RF-27) y rechaza un 3ro (409)', async () => {
    configurarMocksBase([SERVICIO_1, SERVICIO_2, SERVICIO_3]);

    const resInicio = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({
        camiones: [
          { programacion_id: 1, velocidad_kmh: 20 },
          { programacion_id: 2, velocidad_kmh: 40 },
        ],
      });

    expect(resInicio.status).toBe(200);
    expect(resInicio.body.datos.activas).toHaveLength(2);
    expect(resInicio.body.datos.activas.map((c) => c.velocidad_kmh)).toEqual([20, 40]);

    const resTercero = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_id: 3, velocidad_kmh: 25 });

    expect(resTercero.status).toBe(409);
    expect(resTercero.body.mensaje).toMatch(/2 camiones/);
  });

  it('avanza cada 5 segundos y se detiene automáticamente al llegar al final del trazado', async () => {
    vi.useFakeTimers();
    // Velocidad rápida (120 km/h => ~166.67 m cada 5s) para completar ~222 m en 2 ticks
    configurarMocksBase([SERVICIO_1]);

    const res = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_id: 1, velocidad_kmh: 120, bucle: false });

    expect(res.status).toBe(200);

    await vi.advanceTimersByTimeAsync(5000);
    let estadoRes = await request(app)
      .get('/api/admin/simulacion/estado')
      .set('Authorization', `Bearer ${tokenAdmin()}`);
    expect(estadoRes.body.datos.total_activas).toBe(1);
    expect(estadoRes.body.datos.activas[0].progreso_porcentaje).toBeGreaterThan(50);

    await vi.advanceTimersByTimeAsync(5000);
    estadoRes = await request(app)
      .get('/api/admin/simulacion/estado')
      .set('Authorization', `Bearer ${tokenAdmin()}`);
    expect(estadoRes.body.datos.total_activas).toBe(0);
  });

  it('detiene un camión específico o todos con POST /api/simulacion/detener', async () => {
    configurarMocksBase([SERVICIO_1, SERVICIO_2]);

    await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_ids: [1, 2], velocidad_kmh: 25 });

    const detUno = await request(app)
      .post('/api/admin/simulacion/detener')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_id: 1 });

    expect(detUno.status).toBe(200);
    expect(detUno.body.datos.detenidas).toHaveLength(1);
    expect(detUno.body.datos.activas).toHaveLength(1);

    const detTodos = await request(app)
      .post('/api/admin/simulacion/detener')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({});

    expect(detTodos.status).toBe(200);
    expect(detTodos.body.datos.detenidas).toHaveLength(1);
    expect(detTodos.body.datos.activas).toHaveLength(0);
  });

  it('rechaza velocidades inválidas o más de 2 camiones en la petición (400)', async () => {
    const resVel = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_id: 1, velocidad_kmh: 0 });
    expect(resVel.status).toBe(400);

    const resTres = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_ids: [1, 2, 3] });
    expect(resTres.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('responde 404 si la programación no existe y 409 si la ruta no tiene trazado', async () => {
    configurarMocksBase([SERVICIO_1]);
    const res404 = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_id: 999 });
    expect(res404.status).toBe(404);

    configurarMocksBase([{ ...SERVICIO_1, trazado: null }]);
    const resSinTrazado = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_id: 1 });
    expect(resSinTrazado.status).toBe(409);
  });
});

describe('Inicio de la simulación: doble clic, claves desconocidas e inicio a medias', () => {
  // La base tarda un poco en responder: así las dos peticiones se cruzan como en un doble clic real.
  const conDemoraEnLaBase = () => {
    const original = query.getMockImplementation();
    query.mockImplementation(async (...args) => {
      await new Promise((resolver) => setTimeout(resolver, 30));
      return original(...args);
    });
  };
  it('dos POST /iniciar al mismo tiempo para el mismo camión: uno inicia y el otro responde 409', async () => {
    configurarMocksBase([SERVICIO_1]);
    conDemoraEnLaBase();

    const [a, b] = await Promise.all([
      request(app)
        .post('/api/admin/simulacion/iniciar')
        .set('Authorization', `Bearer ${tokenAdmin()}`)
        .send({ programacion_id: 1 }),
      request(app)
        .post('/api/admin/simulacion/iniciar')
        .set('Authorization', `Bearer ${tokenAdmin()}`)
        .send({ programacion_id: 1 }),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);

    const estado = await request(app)
      .get('/api/admin/simulacion/estado')
      .set('Authorization', `Bearer ${tokenAdmin()}`);
    expect(estado.body.datos.total_activas).toBe(1);
  });

  it('dos POST /iniciar sin programación al mismo tiempo no pasan el límite de 2 camiones', async () => {
    configurarMocksBase([SERVICIO_1, SERVICIO_2]);
    conDemoraEnLaBase();

    const respuestas = await Promise.all(
      [1, 2].map(() =>
        request(app)
          .post('/api/admin/simulacion/iniciar')
          .set('Authorization', `Bearer ${tokenAdmin()}`)
          .send({})
      )
    );

    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 409]);

    const estado = await request(app)
      .get('/api/admin/simulacion/estado')
      .set('Authorization', `Bearer ${tokenAdmin()}`);
    expect(estado.body.datos.total_activas).toBe(2);
  });

  it('rechaza claves desconocidas (400) en vez de iniciar 2 camiones automáticos', async () => {
    const res = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion: 5 });

    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('si falla la posición inicial del 2.º camión, también se detiene el 1.º', async () => {
    configurarMocksBase([SERVICIO_1, SERVICIO_2]);
    const original = mockClient.query.getMockImplementation();
    mockClient.query.mockImplementation(async (sql, params) => {
      if (sql.includes('INSERT INTO posiciones') && params[0] === 2) {
        throw new Error('fallo simulado al guardar');
      }
      return original(sql, params);
    });

    const res = await request(app)
      .post('/api/admin/simulacion/iniciar')
      .set('Authorization', `Bearer ${tokenAdmin()}`)
      .send({ programacion_ids: [1, 2] });
    expect(res.status).toBe(500);

    const estado = await request(app)
      .get('/api/admin/simulacion/estado')
      .set('Authorization', `Bearer ${tokenAdmin()}`);
    expect(estado.body.datos.total_activas).toBe(0);
  });

  it('la ruta vieja /api/simulacion ya no existe (ahora va bajo /api/admin)', async () => {
    const res = await request(app)
      .get('/api/simulacion/estado')
      .set('Authorization', `Bearer ${tokenAdmin()}`);
    expect(res.status).toBe(404);
  });
});

describe('Script simulador.js (modo GPS con fetch)', () => {
  it('una VELOCIDAD_SIMULADA_KMH vacía usa la velocidad por defecto y no 1 km/h', () => {
    const opts = parsearOpcionesSimulador([], { VELOCIDAD_SIMULADA_KMH: '', POSICIONES_TOKEN: 'x' });
    expect(opts.velocidades).toEqual([25, 25]);
  });

  it('parsea argumentos CLI de velocidad, intervalo, bucle y pasos', () => {
    const opts = parsearOpcionesSimulador(
      ['--velocidad1=28', '--velocidad2=35', '--intervalo=2000', '--bucle', '--pasos=4', '--url=http://127.0.0.1:4000'],
      { POSICIONES_TOKEN: 'clave-gps' }
    );

    expect(opts).toEqual({
      velocidades: [28, 35],
      intervaloMs: 2000,
      pasosMax: 4,
      bucle: true,
      apiUrl: 'http://127.0.0.1:4000',
      token: 'clave-gps',
    });
  });

  it('envía la posición por fetch a POST /api/posiciones con X-Dispositivo-Token', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ mensaje: 'ok' }),
    });

    await enviarPosicionGps(
      {
        apiUrl: 'http://localhost:3000',
        token: 'mi-token-gps',
        vehiculo_id: 1,
        programacion_id: 1,
        latitud: 3.8801,
        longitud: -77.0312,
        velocidad_kmh: 25,
        registrado_en: '2026-12-07T16:00:00.000Z',
      },
      fetchMock
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/posiciones',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Dispositivo-Token': 'mi-token-gps',
        },
      })
    );
  });
});
