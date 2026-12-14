import { beforeEach, describe, expect, it, vi } from 'vitest';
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

// Clave del dispositivo (simulador o GPS) que exige POST /api/posiciones.
const TOKEN_DISPOSITIVO = 'clave-dispositivo-de-prueba';
process.env.POSICIONES_TOKEN = TOKEN_DISPOSITIVO;

const POSICION_BASE = {
  vehiculo_id: 1,
  latitud: 3.8801,
  longitud: -77.0312,
  velocidad_kmh: 32.5,
  registrado_en: '2026-12-02T14:30:00.000Z',
};

const configurarTransaccionExitosa = ({
  id = 10,
  vehiculo_id = 1,
  programacion_id = null,
  latitud = '3.880100',
  longitud = '-77.031200',
  velocidad_kmh = '32.5',
  registrado_en = '2026-12-02T14:30:00.000Z',
} = {}) => {
  query.mockResolvedValueOnce({ rows: [{ id: vehiculo_id }] });
  if (programacion_id !== null) {
    query.mockResolvedValueOnce({ rows: [{ id: programacion_id }] });
  }

  mockClient.query.mockImplementation(async (sql) => {
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
      return { rows: [] };
    }
    if (sql.includes('INSERT INTO posiciones')) {
      return {
        rows: [
          {
            id: String(id),
            vehiculo_id,
            programacion_id,
            latitud,
            longitud,
            velocidad_kmh,
            registrado_en,
          },
        ],
      };
    }
    if (sql.includes('INSERT INTO ultima_posicion')) {
      return {
        rows: [
          {
            vehiculo_id,
            programacion_id,
            latitud,
            longitud,
            registrado_en,
          },
        ],
      };
    }
    return { rows: [] };
  });
};

beforeEach(() => {
  query.mockReset();
  pool.connect.mockReset();
  pool.connect.mockResolvedValue(mockClient);
  mockClient.query.mockReset();
  mockClient.release.mockReset();
});

describe('POST /api/posiciones (RF-28)', () => {
  it('registra en posiciones y actualiza ultima_posicion dentro de una transacción', async () => {
    configurarTransaccionExitosa();

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send(POSICION_BASE);

    expect(res.status).toBe(201);
    expect(res.body.mensaje).toMatch(/registrada correctamente/i);
    expect(res.body.datos).toEqual({
      id: 10,
      vehiculo_id: 1,
      programacion_id: null,
      latitud: 3.8801,
      longitud: -77.0312,
      velocidad_kmh: 32.5,
      registrado_en: '2026-12-02T14:30:00.000Z',
      ultima_posicion: {
        vehiculo_id: 1,
        programacion_id: null,
        latitud: 3.8801,
        longitud: -77.0312,
        registrado_en: '2026-12-02T14:30:00.000Z',
      },
      ultima_posicion_actualizada: true,
    });

    expect(query).toHaveBeenCalledWith('SELECT id FROM vehiculos WHERE id = $1', [1]);
    expect(mockClient.query).toHaveBeenNthCalledWith(1, 'BEGIN');
    expect(mockClient.query).toHaveBeenNthCalledWith(
      2,
      expect.stringMatching(/INSERT INTO posiciones/i),
      [1, null, 3.8801, -77.0312, 32.5, '2026-12-02T14:30:00.000Z']
    );
    expect(mockClient.query).toHaveBeenNthCalledWith(
      3,
      expect.stringMatching(/INSERT INTO ultima_posicion[\s\S]*ON CONFLICT \(vehiculo_id\) DO UPDATE/i),
      [1, null, 3.8801, -77.0312, '2026-12-02T14:30:00.000Z']
    );
    expect(mockClient.query).toHaveBeenNthCalledWith(4, 'COMMIT');
    expect(mockClient.release).toHaveBeenCalledTimes(1);
  });

  it('funciona para un GPS mínimo sin velocidad, hora ni programacion_id', async () => {
    configurarTransaccionExitosa({
      id: 11,
      velocidad_kmh: null,
      registrado_en: '2026-12-02T15:00:00.000Z',
    });

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      vehiculo_id: 1,
      latitud: 3.8801,
      longitud: -77.0312,
    });

    expect(res.status).toBe(201);
    expect(res.body.datos.velocidad_kmh).toBeNull();
    expect(res.body.datos.programacion_id).toBeNull();
    const paramsHistorial = mockClient.query.mock.calls[1][1];
    expect(paramsHistorial[1]).toBeNull();
    expect(paramsHistorial[4]).toBeNull();
    expect(typeof paramsHistorial[5]).toBe('string');
    expect(Number.isNaN(Date.parse(paramsHistorial[5]))).toBe(false);
  });

  it('acepta alias en español (vehiculo, velocidad, hora) y cadenas numéricas', async () => {
    configurarTransaccionExitosa({
      vehiculo_id: 2,
      latitud: '3.875618',
      longitud: '-77.063032',
      velocidad_kmh: '0.0',
      registrado_en: '2026-12-02T14:30:00.000Z',
    });

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      vehiculo: '2',
      latitud: '3.875618',
      longitud: '-77.063032',
      velocidad: '0',
      hora: '2026-12-02T09:30:00-05:00',
    });

    expect(res.status).toBe(201);
    expect(res.body.datos.vehiculo_id).toBe(2);
    expect(res.body.datos.velocidad_kmh).toBe(0);
    expect(mockClient.query.mock.calls[1][1][5]).toBe('2026-12-02T14:30:00.000Z');
  });

  it('acepta los límites válidos de coordenadas (-90..90 y -180..180)', async () => {
    configurarTransaccionExitosa({ latitud: '-90.000000', longitud: '180.000000', velocidad_kmh: null });
    const resMin = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      vehiculo_id: 1,
      latitud: -90,
      longitud: 180,
    });
    expect(resMin.status).toBe(201);

    configurarTransaccionExitosa({ latitud: '90.000000', longitud: '-180.000000', velocidad_kmh: null });
    const resMax = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      vehiculo_id: 1,
      latitud: 90,
      longitud: -180,
    });
    expect(resMax.status).toBe(201);
  });

  it('acepta programacion_id opcional cuando existe en la base', async () => {
    configurarTransaccionExitosa({ programacion_id: 3 });

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      ...POSICION_BASE,
      programacion_id: 3,
    });

    expect(res.status).toBe(201);
    expect(res.body.datos.programacion_id).toBe(3);
    expect(query).toHaveBeenCalledWith('SELECT id FROM programaciones WHERE id = $1', [3]);
  });
});

describe('Validaciones Zod (400) en POST /api/posiciones', () => {
  it.each([
    ['falta vehiculo_id', { latitud: 3.88, longitud: -77.03 }],
    ['vehiculo_id es 0', { vehiculo_id: 0, latitud: 3.88, longitud: -77.03 }],
    ['vehiculo_id negativo', { vehiculo_id: -2, latitud: 3.88, longitud: -77.03 }],
    ['vehiculo_id decimal', { vehiculo_id: 1.5, latitud: 3.88, longitud: -77.03 }],
    ['vehiculo_id texto no numérico', { vehiculo_id: 'abc', latitud: 3.88, longitud: -77.03 }],
    ['vehiculo_id booleano', { vehiculo_id: true, latitud: 3.88, longitud: -77.03 }],
    ['vehiculo_id y vehiculo distintos', { vehiculo_id: 1, vehiculo: 2, latitud: 3.88, longitud: -77.03 }],
    ['falta latitud', { vehiculo_id: 1, longitud: -77.03 }],
    ['latitud menor a -90', { vehiculo_id: 1, latitud: -90.0001, longitud: -77.03 }],
    ['latitud mayor a 90', { vehiculo_id: 1, latitud: 90.0001, longitud: -77.03 }],
    ['latitud booleana', { vehiculo_id: 1, latitud: true, longitud: -77.03 }],
    ['latitud vacía', { vehiculo_id: 1, latitud: '', longitud: -77.03 }],
    ['falta longitud', { vehiculo_id: 1, latitud: 3.88 }],
    ['longitud menor a -180', { vehiculo_id: 1, latitud: 3.88, longitud: -180.0001 }],
    ['longitud mayor a 180', { vehiculo_id: 1, latitud: 3.88, longitud: 180.0001 }],
    ['longitud booleana', { vehiculo_id: 1, latitud: 3.88, longitud: false }],
    ['velocidad negativa', { vehiculo_id: 1, latitud: 3.88, longitud: -77.03, velocidad_kmh: -0.1 }],
    ['velocidad superior al límite NUMERIC(5,1)', { vehiculo_id: 1, latitud: 3.88, longitud: -77.03, velocidad_kmh: 10000 }],
    ['hora con formato inválido', { vehiculo_id: 1, latitud: 3.88, longitud: -77.03, hora: 'ayer' }],
    ['hora con fecha calendario imposible', { vehiculo_id: 1, latitud: 3.88, longitud: -77.03, registrado_en: '2026-02-30T10:00:00Z' }],
    ['hora fuera de rango horario', { vehiculo_id: 1, latitud: 3.88, longitud: -77.03, hora: '2026-12-02T25:00:00Z' }],
  ])('responde 400 sin consultar la base cuando %s', async (_caso, payload) => {
    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send(payload);

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Datos inválidos');
    expect(res.body.mensaje).toBeTruthy();
    expect(query).not.toHaveBeenCalled();
    expect(pool.connect).not.toHaveBeenCalled();
  });
});

describe('Vehículo existente y manejo de errores en POST /api/posiciones', () => {
  it('responde 404 si el vehículo no existe y no abre transacción', async () => {
    query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      ...POSICION_BASE,
      vehiculo_id: 9999,
    });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Vehículo no encontrado');
    expect(res.body.mensaje).toContain('9999');
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('responde 404 si se envía una programacion_id inexistente', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      ...POSICION_BASE,
      programacion_id: 777,
    });

    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Programación no encontrada');
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('hace ROLLBACK y libera el cliente si falla una sentencia dentro de la transacción', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    mockClient.query.mockImplementation(async (sql) => {
      if (sql === 'BEGIN' || sql === 'ROLLBACK') return { rows: [] };
      if (sql.includes('INSERT INTO posiciones')) {
        const err = new Error('violación de check');
        err.code = '23514';
        throw err;
      }
      return { rows: [] };
    });

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send(POSICION_BASE);

    expect(res.status).toBe(400);
    expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    expect(mockClient.release).toHaveBeenCalledTimes(1);
  });

  it('responde 503 si faltan las tablas de posiciones (42P01)', async () => {
    const err = new Error('relation "posiciones" does not exist');
    err.code = '42P01';
    query.mockRejectedValueOnce(err);

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send(POSICION_BASE);

    expect(res.status).toBe(503);
    expect(res.body.error).toBe('Base de datos desactualizada');
    expect(res.body.mensaje).toMatch(/migrate up/i);
  });
});

describe('Clave del dispositivo en POST /api/posiciones', () => {
  it('sin el encabezado X-Dispositivo-Token responde 401 y no toca la base', async () => {
    const res = await request(app).post('/api/posiciones').send(POSICION_BASE);
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Dispositivo no autorizado');
    expect(query).not.toHaveBeenCalled();
  });

  it('con una clave equivocada responde 401', async () => {
    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', 'otra-clave').send(POSICION_BASE);
    expect(res.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it('si el servidor no tiene POSICIONES_TOKEN responde 503 en vez de quedar abierto', async () => {
    delete process.env.POSICIONES_TOKEN;
    try {
      const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send(POSICION_BASE);
      expect(res.status).toBe(503);
      expect(res.body.mensaje).toMatch(/POSICIONES_TOKEN/);
    } finally {
      process.env.POSICIONES_TOKEN = TOKEN_DISPOSITIVO;
    }
  });
});

describe('Hora de la posición', () => {
  it('rechaza una hora en el futuro', async () => {
    const futuro = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const res = await request(app)
      .post('/api/posiciones')
      .set('X-Dispositivo-Token', TOKEN_DISPOSITIVO)
      .send({ ...POSICION_BASE, registrado_en: futuro });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/futuro/);
  });

  it('acepta un reloj adelantado menos de 5 minutos', async () => {
    const casiAhora = new Date(Date.now() + 60 * 1000).toISOString();
    configurarTransaccionExitosa({ registrado_en: casiAhora });
    pool.connect.mockResolvedValueOnce(mockClient);
    const res = await request(app)
      .post('/api/posiciones')
      .set('X-Dispositivo-Token', TOKEN_DISPOSITIVO)
      .send({ ...POSICION_BASE, registrado_en: casiAhora });
    expect(res.status).toBe(201);
  });

  it('una posición atrasada queda en el historial sin mover la última posición', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    const vigente = { vehiculo_id: 1, programacion_id: null, latitud: '3.881000', longitud: '-77.030000', registrado_en: '2026-12-02T15:00:00.000Z' };
    mockClient.query.mockImplementation(async (sql) => {
      if (sql === 'BEGIN' || sql === 'COMMIT') return { rows: [] };
      if (sql.includes('INSERT INTO posiciones')) {
        return { rows: [{ id: '11', vehiculo_id: 1, programacion_id: null, latitud: '3.880100', longitud: '-77.031200', velocidad_kmh: null, registrado_en: '2026-12-02T14:30:00.000Z' }] };
      }
      if (sql.includes('INSERT INTO ultima_posicion')) return { rows: [] }; // el WHERE no dejó actualizar
      if (sql.includes('FROM ultima_posicion')) return { rows: [vigente] };
      return { rows: [] };
    });
    pool.connect.mockResolvedValueOnce(mockClient);

    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send(POSICION_BASE);

    expect(res.status).toBe(201);
    expect(res.body.mensaje).toMatch(/anterior a la última/);
    expect(res.body.datos.ultima_posicion_actualizada).toBe(false);
    expect(res.body.datos.ultima_posicion).toMatchObject({ latitud: 3.881, registrado_en: vigente.registrado_en });
  });
});

process.env.JWT_SECRET = process.env.JWT_SECRET || 'clave-de-prueba-posiciones';
const tokenDe = (rol) =>
  jwt.sign({ id: 1, nombre: 'Prueba', correo: 'prueba@ecoruta.co', rol }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
const ULTIMAS = '/api/admin/posiciones/ultimas';

describe('GET /api/admin/posiciones/ultimas (RF-29, RNF-09, RNF-19)', () => {
  it('ya no es pública: la ruta vieja da 404, sin token 401 y un ciudadano 403, sin consultar la base', async () => {
    expect((await request(app).get('/api/posiciones/ultimas')).status).toBe(404);
    expect((await request(app).get(ULTIMAS)).status).toBe(401);
    const res = await request(app).get(ULTIMAS).set('Authorization', `Bearer ${tokenDe('ciudadano')}`);
    expect(res.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });

  it('devuelve las últimas posiciones con coordenadas numéricas y sin datos de personas', async () => {
    query.mockResolvedValueOnce({
      rows: [
        {
          vehiculo_id: 1,
          placa: 'TUR101',
          numero_interno: 'C-01',
          vehiculo_estado: 'disponible',
          programacion_id: 1,
          ruta_id: 1,
          ruta: 'Ruta 1 · Centro',
          latitud: '3.880100',
          longitud: '-77.031200',
          registrado_en: '2026-12-07T16:00:00.000Z',
        },
      ],
    });

    const res = await request(app).get(ULTIMAS).set('Authorization', `Bearer ${tokenDe('admin')}`);

    expect(res.status).toBe(200);
    expect(res.body.datos).toHaveLength(1);
    expect(res.body.datos[0]).toMatchObject({
      vehiculo_id: 1,
      placa: 'TUR101',
      ruta: 'Ruta 1 · Centro',
      latitud: 3.8801,
      longitud: -77.0312,
    });
    expect(typeof res.body.datos[0].latitud).toBe('number');
    expect(res.body.datos[0].conductor).toBeUndefined();
    expect(query.mock.calls[0][0]).not.toMatch(/conductores/i);
  });

  it('aplica filtros vehiculo_id y minutos con parámetros ($1, $2)', async () => {
    query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).get(`${ULTIMAS}?vehiculo_id=2&minutos=15`).set('Authorization', `Bearer ${tokenDe('admin')}`);

    expect(res.status).toBe(200);
    expect(res.body.datos).toEqual([]);
    expect(query).toHaveBeenCalledWith(
      expect.stringMatching(/up\.vehiculo_id = \$1[\s\S]*INTERVAL '1 minute'/i),
      [2, 15]
    );
  });

  it('responde 400 si vehiculo_id o minutos no son válidos sin consultar la base', async () => {
    const res1 = await request(app).get(`${ULTIMAS}?vehiculo_id=abc`).set('Authorization', `Bearer ${tokenDe('admin')}`);
    expect(res1.status).toBe(400);

    const res2 = await request(app).get(`${ULTIMAS}?minutos=0`).set('Authorization', `Bearer ${tokenDe('admin')}`);
    expect(res2.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});
