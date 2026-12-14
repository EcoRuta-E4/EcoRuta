import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Clave del dispositivo (simulador o GPS) que exige POST /api/posiciones.
const TOKEN_DISPOSITIVO = 'clave-dispositivo-de-prueba';
process.env.POSICIONES_TOKEN = TOKEN_DISPOSITIVO;

// Pruebas de POST /api/posiciones contra PostgreSQL real (RF-28, ECO-20).
// Solo corren cuando TEST_DATABASE_URL está definida; sin ella se omiten limpiamente.
const cadena = process.env.TEST_DATABASE_URL;

describe.skipIf(!cadena)('Posiciones GPS contra PostgreSQL real (ECO-20)', () => {
  let app;
  let pool;
  let vehiculoId;
  const sello = Date.now();
  const letras = Array.from({ length: 3 }, (_, i) =>
    String.fromCharCode(65 + ((sello >> (i * 5)) % 26))
  ).join('');
  const placa = `${letras}${String(sello % 1000).padStart(3, '0')}`;

  beforeAll(async () => {
    process.env.DATABASE_URL = cadena;
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'clave-de-integracion-posiciones';

    ({ default: app } = await import('../src/app.js'));
    ({ default: pool } = await import('../src/config/db.js'));

    const { rows } = await pool.query(
      `INSERT INTO vehiculos (placa, marca, modelo, estado, activo)
       VALUES ($1, 'Hino', 'Prueba GPS', 'en_servicio', TRUE)
       RETURNING id`,
      [placa]
    );
    vehiculoId = rows[0].id;
  }, 30000);

  afterAll(async () => {
    if (!pool) return;
    if (vehiculoId) {
      await pool.query('DELETE FROM vehiculos WHERE id = $1', [vehiculoId]);
    }
    await pool.end();
  });

  it('existe el índice posiciones_vehiculo_fecha_idx en posiciones', async () => {
    const { rows } = await pool.query(
      `SELECT indexname, indexdef
         FROM pg_indexes
        WHERE tablename = 'posiciones'
          AND indexname = 'posiciones_vehiculo_fecha_idx'`
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].indexdef).toMatch(/vehiculo_id.*registrado_en/i);
  });

  it('guarda historial en posiciones y mantiene una sola fila en ultima_posicion (ON CONFLICT)', async () => {
    const primera = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      vehiculo_id: vehiculoId,
      latitud: 3.8801,
      longitud: -77.0312,
      velocidad_kmh: 24.5,
      registrado_en: '2026-12-02T13:00:00Z',
    });
    expect(primera.status).toBe(201);

    const segunda = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      vehiculo_id: vehiculoId,
      latitud: 3.88125,
      longitud: -77.0298,
      velocidad_kmh: 31.2,
      registrado_en: '2026-12-02T13:00:10Z',
    });
    expect(segunda.status).toBe(201);

    const hist = await pool.query(
      'SELECT COUNT(*)::int AS total FROM posiciones WHERE vehiculo_id = $1',
      [vehiculoId]
    );
    expect(hist.rows[0].total).toBe(2);

    const ult = await pool.query(
      'SELECT latitud, longitud, registrado_en FROM ultima_posicion WHERE vehiculo_id = $1',
      [vehiculoId]
    );
    expect(ult.rows).toHaveLength(1);
    expect(Number(ult.rows[0].latitud)).toBeCloseTo(3.88125, 5);
    expect(Number(ult.rows[0].longitud)).toBeCloseTo(-77.0298, 5);
  });

  it('una posición atrasada no reemplaza la última, pero sí queda en el historial', async () => {
    const atrasada = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      vehiculo_id: vehiculoId,
      latitud: 3.8700,
      longitud: -77.0400,
      registrado_en: '2026-12-02T12:59:00Z',
    });
    expect(atrasada.status).toBe(201);
    expect(atrasada.body.datos.ultima_posicion_actualizada).toBe(false);

    const hist = await pool.query('SELECT COUNT(*)::int AS total FROM posiciones WHERE vehiculo_id = $1', [vehiculoId]);
    expect(hist.rows[0].total).toBe(3);

    const ult = await pool.query('SELECT latitud FROM ultima_posicion WHERE vehiculo_id = $1', [vehiculoId]);
    expect(Number(ult.rows[0].latitud)).toBeCloseTo(3.88125, 5);
  });

  it('sin la clave del dispositivo responde 401', async () => {
    const res = await request(app).post('/api/posiciones').send({ vehiculo_id: vehiculoId, latitud: 3.88, longitud: -77.03 });
    expect(res.status).toBe(401);
  });

  it('responde 404 para un vehículo inexistente', async () => {
    const res = await request(app).post('/api/posiciones').set('X-Dispositivo-Token', TOKEN_DISPOSITIVO).send({
      vehiculo_id: 99999999,
      latitud: 3.88,
      longitud: -77.03,
    });
    expect(res.status).toBe(404);
  });

  it('GET /api/admin/posiciones/ultimas devuelve la última posición del camión sin datos personales', async () => {
    const token = jwt.sign({ id: 1, nombre: 'Admin', correo: 'admin@ecoruta.co', rol: 'admin' }, process.env.JWT_SECRET, {
      expiresIn: '1h',
    });
    const res = await request(app)
      .get(`/api/admin/posiciones/ultimas?vehiculo_id=${vehiculoId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.datos).toHaveLength(1);
    expect(res.body.datos[0]).toMatchObject({
      vehiculo_id: vehiculoId,
      placa,
    });
    expect(res.body.datos[0].latitud).toBeCloseTo(3.88125, 5);
    expect(res.body.datos[0].conductor).toBeUndefined();
  });
});
