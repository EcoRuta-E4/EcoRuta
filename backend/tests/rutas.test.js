import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Pruebas rápidas sin PostgreSQL (ECO-16): seguridad y validaciones de barrios y rutas.
// Lo que toca la base real está en integracion-rutas.test.js.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';
import { trazadoSchema, LIMITES_BUENAVENTURA } from '../src/modules/rutas/rutas.schema.js';

process.env.JWT_SECRET = 'clave-de-prueba-rutas';

const tokenDe = (rol) =>
  jwt.sign({ id: 1, nombre: 'Prueba', correo: 'admin@ecoruta.co', rol }, process.env.JWT_SECRET, { expiresIn: '1h' });
const admin = () => ({ Authorization: `Bearer ${tokenDe('admin')}` });

beforeEach(() => query.mockReset());

describe('Seguridad de /api/admin/barrios y /api/admin/rutas (RF-04)', () => {
  it.each([
    ['get', '/api/admin/barrios'],
    ['get', '/api/admin/barrios/comunas'],
    ['post', '/api/admin/barrios'],
    ['put', '/api/admin/barrios/1'],
    ['get', '/api/admin/rutas'],
    ['get', '/api/admin/rutas/1'],
    ['post', '/api/admin/rutas'],
    ['patch', '/api/admin/rutas/1/estado'],
    ['put', '/api/admin/rutas/1/trazado'],
  ])('%s %s sin token responde 401', async (metodo, ruta) => {
    const res = await request(app)[metodo](ruta).send({});
    expect(res.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it('un usuario que no es administrador recibe 403', async () => {
    const res = await request(app).get('/api/admin/rutas').set({ Authorization: `Bearer ${tokenDe('operador')}` });
    expect(res.status).toBe(403);
  });
});

describe('Validaciones de barrios (RF-13)', () => {
  it('rechaza un barrio sin nombre', async () => {
    const res = await request(app).post('/api/admin/barrios').set(admin()).send({ comuna_id: 1 });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toBe('El nombre del barrio es obligatorio.');
  });

  it('rechaza un identificador que no es número', async () => {
    const res = await request(app).get('/api/admin/barrios/abc').set(admin());
    expect(res.status).toBe(400);
  });

  it('rechaza una edición vacía', async () => {
    const res = await request(app).put('/api/admin/barrios/1').set(admin()).send({});
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/al menos un campo/);
  });

  it('traduce el nombre repetido (23505) a 409', async () => {
    query.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: '23505' }));
    const res = await request(app).post('/api/admin/barrios').set(admin()).send({ nombre: 'Bella Vista' });
    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('nombre');
  });

  it('rechaza un número de comuna mayor que 12', async () => {
    const res = await request(app).get('/api/admin/barrios?comuna=13').set(admin());
    expect(res.status).toBe(400);
  });
});

describe('Validaciones de rutas (RF-14)', () => {
  it('rechaza un tipo de servicio desconocido', async () => {
    const res = await request(app).post('/api/admin/rutas').set(admin()).send({ nombre: 'Ruta X', tipo_servicio: 'poda' });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/recoleccion o barrido/);
  });

  it('solo acepta activa o suspendida al cambiar el estado', async () => {
    const res = await request(app).patch('/api/admin/rutas/1/estado').set(admin()).send({ estado: 'borrada' });
    expect(res.status).toBe(400);
  });

  it('rechaza barrios que no son números', async () => {
    const res = await request(app).post('/api/admin/rutas').set(admin()).send({ nombre: 'Ruta X', barrios: ['uno'] });
    expect(res.status).toBe(400);
  });

  it('responde 404 al suspender una ruta que no existe', async () => {
    query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const res = await request(app).patch('/api/admin/rutas/999/estado').set(admin()).send({ estado: 'suspendida' });
    expect(res.status).toBe(404);
  });
});

describe('Validación del trazado (RF-16)', () => {
  const dentro = [3.8801, -77.0312];

  it('exige al menos 2 puntos', () => {
    expect(trazadoSchema.safeParse([dentro]).success).toBe(false);
    expect(trazadoSchema.safeParse([]).success).toBe(false);
  });

  it('acepta pares [lat, lng] y objetos {lat, lng} de Leaflet', () => {
    const r = trazadoSchema.safeParse([dentro, { lat: 3.8815, lng: -77.029 }]);
    expect(r.success).toBe(true);
    expect(r.data).toEqual([dentro, [3.8815, -77.029]]);
  });

  it('redondea a 6 decimales', () => {
    const r = trazadoSchema.parse([[3.12345678, -77.1234567], dentro]);
    expect(r[0]).toEqual([3.123457, -77.123457]);
  });

  it('rechaza puntos fuera de Buenaventura o con lat/lng invertidas', () => {
    expect(trazadoSchema.safeParse([[-77.0312, 3.8801], dentro]).success).toBe(false);
    expect(trazadoSchema.safeParse([[4.711, -74.072], dentro]).success).toBe(false); // Bogotá
    expect(LIMITES_BUENAVENTURA.latMin).toBeLessThan(3.88);
  });

  it('rechaza texto y puntos incompletos', () => {
    expect(trazadoSchema.safeParse([['3.88', '-77.03'], dentro]).success).toBe(false);
    expect(trazadoSchema.safeParse([[3.88], dentro]).success).toBe(false);
  });

  it('PUT /trazado con un solo punto responde 400 sin tocar la base', async () => {
    const res = await request(app).put('/api/admin/rutas/1/trazado').set(admin()).send({ trazado: [dentro] });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/al menos 2 puntos/);
    expect(query).not.toHaveBeenCalled();
  });
});
