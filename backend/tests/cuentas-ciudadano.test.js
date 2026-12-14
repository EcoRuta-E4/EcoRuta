import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

// Cuentas de ciudadano (panel ciudadano, bloque A). Sin PostgreSQL: se simula la capa de datos.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';
import { crearLimitador } from '../src/middlewares/limiteIntentos.js';
import { soloCiudadano } from '../src/middlewares/soloCiudadano.js';
import { autenticar } from '../src/middlewares/autenticar.js';
import { nombreCorto, iniciales } from '../src/utils/autor.js';
import { limpiarTexto, limpiarLinea } from '../src/utils/texto.js';

process.env.JWT_SECRET = 'clave-de-prueba-ciudadanos';

const tokenDe = (rol, id = 5) =>
  jwt.sign({ id, nombre: 'Carlos Mosquera', correo: 'carlos@correo.co', rol }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
const conToken = (rol, id) => ({ Authorization: `Bearer ${tokenDe(rol, id)}` });

const REGISTRO = {
  nombre: '  Carlos   Mosquera ',
  correo: 'Carlos@Correo.co',
  contrasena: 'Clave1234',
  barrioId: 46,
  aceptaDatos: true,
};

// Simula el INSERT ... RETURNING de usuarios devolviendo lo que se insertó
const simularInsertUsuario = () =>
  query.mockImplementation(async (sql, params) => {
    if (/INSERT INTO usuarios/.test(sql)) {
      return { rows: [{ id: 31, nombre: params[0], correo: params[1], rol: 'ciudadano' }] };
    }
    return { rows: [] };
  });

beforeEach(() => {
  query.mockReset();
});

describe('POST /api/auth/registro', () => {
  it('crea la cuenta de ciudadano, inicia sesión y devuelve token y usuario (201)', async () => {
    simularInsertUsuario();

    const res = await request(app).post('/api/auth/registro').send(REGISTRO);

    expect(res.status).toBe(201);
    expect(res.body.usuario).toEqual({ id: 31, nombre: 'Carlos Mosquera', correo: 'carlos@correo.co', rol: 'ciudadano' });
    const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(payload).toMatchObject({ id: 31, rol: 'ciudadano' });

    const [sql, params] = query.mock.calls[0];
    expect(sql).toMatch(/'ciudadano'/);
    // nombre normalizado, correo en minúsculas, contraseña con bcrypt (nunca en texto plano)
    expect(params[0]).toBe('Carlos Mosquera');
    expect(params[1]).toBe('carlos@correo.co');
    expect(params[2]).not.toBe(REGISTRO.contrasena);
    expect(await bcrypt.compare(REGISTRO.contrasena, params[2])).toBe(true);
    expect(params[2]).toMatch(/^\$2[aby]\$12\$/);
    expect(params[3]).toBe(46);
  });

  it('responde 409 con mensaje claro si el correo ya existe', async () => {
    query.mockImplementation(async () => {
      throw Object.assign(new Error('duplicado'), { code: '23505' });
    });

    const res = await request(app).post('/api/auth/registro').send(REGISTRO);

    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Correo ya registrado');
    expect(res.body.mensaje).toMatch(/ya existe una cuenta con ese correo/i);
  });

  it('si alguien intenta registrarse como admin, la cuenta queda como ciudadano', async () => {
    simularInsertUsuario();

    const res = await request(app)
      .post('/api/auth/registro')
      .send({ ...REGISTRO, rol: 'admin', activo: false });

    expect(res.status).toBe(201);
    expect(res.body.usuario.rol).toBe('ciudadano');
    expect(jwt.verify(res.body.token, process.env.JWT_SECRET).rol).toBe('ciudadano');
    const [sql, params] = query.mock.calls[0];
    expect(sql).toMatch(/'ciudadano'/);
    expect(params).not.toContain('admin');
  });

  it.each([
    [{ contrasena: 'solamente' }, /mínimo 8 caracteres/],
    [{ contrasena: '12345678' }, /al menos una letra y un número/],
    [{ contrasena: 'Ab1' }, /mínimo 8/],
    [{ aceptaDatos: false }, /Ley 1581/],
    [{ aceptaDatos: undefined }, /Ley 1581/],
    [{ nombre: 'Al' }, /entre 3 y 100/],
    [{ correo: 'sin-arroba' }, /correo/],
  ])('rechaza datos inválidos %o con 400', async (cambio, mensaje) => {
    const res = await request(app).post('/api/auth/registro').send({ ...REGISTRO, ...cambio });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(mensaje);
    expect(query).not.toHaveBeenCalled();
  });

  it('el barrio es opcional', async () => {
    simularInsertUsuario();
    const { barrioId: _omitido, ...sinBarrio } = REGISTRO;
    const res = await request(app).post('/api/auth/registro').send(sinBarrio);
    expect(res.status).toBe(201);
    expect(query.mock.calls[0][1][3]).toBeNull();
  });

  it('responde 400 si el barrio no existe', async () => {
    query.mockImplementation(async () => {
      throw Object.assign(new Error('fk'), { code: '23503' });
    });
    const res = await request(app).post('/api/auth/registro').send({ ...REGISTRO, barrioId: 9999 });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/barrio/i);
  });
});

describe('Seguridad: un ciudadano no entra al panel administrativo', () => {
  it.each([
    ['get', '/api/admin/verificar'],
    ['get', '/api/admin/dashboard-resumen'],
    ['get', '/api/admin/servicios-hoy'],
    ['get', '/api/admin/vehiculos'],
    ['get', '/api/admin/conductores'],
    ['get', '/api/admin/barrios'],
    ['get', '/api/admin/barrios/1/puntos'],
    ['post', '/api/admin/rutas'],
    ['get', '/api/admin/participacion/denuncias'],
    ['patch', '/api/admin/participacion/denuncias/1'],
    ['get', '/api/admin/participacion/ciudadanos'],
  ])('%s %s con token de ciudadano responde 403', async (metodo, ruta) => {
    const res = await request(app)[metodo](ruta).set(conToken('ciudadano')).send({});
    expect(res.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('Perfil y contraseña (/api/auth/perfil, /api/auth/contrasena)', () => {
  it('GET /perfil devuelve los datos de la cuenta con su barrio', async () => {
    query.mockResolvedValue({
      rows: [{ id: 5, nombre: 'Carlos Mosquera', correo: 'carlos@correo.co', rol: 'ciudadano', barrio_id: 46, barrio_nombre: 'Bella Vista', creado_en: '2026-12-01' }],
    });
    const res = await request(app).get('/api/auth/perfil').set(conToken('ciudadano'));
    expect(res.status).toBe(200);
    expect(res.body.datos).toMatchObject({ id: 5, barrioId: 46, barrioNombre: 'Bella Vista', rol: 'ciudadano' });
    expect(res.body.datos).not.toHaveProperty('contrasena_hash');
  });

  it('GET /perfil sin token responde 401', async () => {
    const res = await request(app).get('/api/auth/perfil');
    expect(res.status).toBe(401);
  });

  it('PUT /perfil cambia nombre y barrio, sin tocar el correo, y devuelve un token nuevo', async () => {
    query.mockImplementation(async (sql) => {
      if (/^\s*UPDATE/.test(String(sql))) return { rowCount: 1, rows: [] };
      return { rows: [{ id: 5, nombre: 'Carlos A. Mosquera', correo: 'carlos@correo.co', rol: 'ciudadano', barrio_id: 12, barrio_nombre: 'Kennedy' }] };
    });
    const res = await request(app)
      .put('/api/auth/perfil')
      .set(conToken('ciudadano'))
      .send({ nombre: 'Carlos A. Mosquera', barrioId: 12, correo: 'otro@correo.co', rol: 'admin' });

    expect(res.status).toBe(200);
    const [sql, params] = query.mock.calls[0];
    expect(sql).not.toMatch(/correo|rol/);
    expect(params).toEqual(['Carlos A. Mosquera', 12, 5]);
    expect(jwt.verify(res.body.token, process.env.JWT_SECRET)).toMatchObject({ nombre: 'Carlos A. Mosquera', rol: 'ciudadano' });
  });

  it('PUT /contrasena exige la contraseña actual correcta', async () => {
    const hash = await bcrypt.hash('Actual1234', 4);
    query.mockResolvedValue({ rows: [{ contrasena_hash: hash }], rowCount: 1 });

    const mala = await request(app)
      .put('/api/auth/contrasena')
      .set(conToken('ciudadano'))
      .send({ actual: 'Equivocada1', nueva: 'Nueva12345' });
    expect(mala.status).toBe(400);
    expect(mala.body.mensaje).toMatch(/actual no es correcta/);

    const buena = await request(app)
      .put('/api/auth/contrasena')
      .set(conToken('ciudadano'))
      .send({ actual: 'Actual1234', nueva: 'Nueva12345' });
    expect(buena.status).toBe(200);
    const update = query.mock.calls.find(([sql]) => /UPDATE usuarios SET contrasena_hash/.test(sql));
    expect(await bcrypt.compare('Nueva12345', update[1][0])).toBe(true);
  });

  it('PUT /contrasena rechaza una nueva contraseña débil', async () => {
    const res = await request(app)
      .put('/api/auth/contrasena')
      .set(conToken('ciudadano'))
      .send({ actual: 'Actual1234', nueva: 'debil' });
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('Middleware soloCiudadano', () => {
  const mini = express();
  mini.get('/x', autenticar, soloCiudadano, (req, res) => res.json({ ok: true }));

  it('deja pasar a un ciudadano activo', async () => {
    query.mockResolvedValue({ rows: [{ activo: true }] });
    const res = await request(mini).get('/x').set(conToken('ciudadano'));
    expect(res.status).toBe(200);
  });

  it('rechaza con 403 a un administrador', async () => {
    const res = await request(mini).get('/x').set(conToken('admin'));
    expect(res.status).toBe(403);
    expect(res.body.mensaje).toMatch(/solo para cuentas de ciudadano/);
  });

  it('rechaza con 403 una cuenta desactivada aunque su token siga vigente', async () => {
    query.mockResolvedValue({ rows: [{ activo: false }] });
    const res = await request(mini).get('/x').set(conToken('ciudadano'));
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Cuenta inactiva');
  });
});

describe('Límite de intentos (express-rate-limit)', () => {
  it('responde 429 en español al pasar el máximo de intentos', async () => {
    const mini = express();
    mini.post('/login', crearLimitador({ max: 2, omitirEnPruebas: false }), (req, res) => res.json({ ok: true }));

    expect((await request(mini).post('/login')).status).toBe(200);
    expect((await request(mini).post('/login')).status).toBe(200);
    const bloqueado = await request(mini).post('/login');
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body.mensaje).toMatch(/demasiados intentos/i);
  });

  it('con omitirExitosos solo cuentan los intentos fallidos', async () => {
    const mini = express();
    mini.post('/login/:resultado', crearLimitador({ max: 2, omitirEnPruebas: false, omitirExitosos: true }), (req, res) =>
      res.status(req.params.resultado === 'bien' ? 200 : 401).json({})
    );

    for (let i = 0; i < 5; i += 1) {
      expect((await request(mini).post('/login/bien')).status).toBe(200);
    }
    expect((await request(mini).post('/login/mal')).status).toBe(401);
    expect((await request(mini).post('/login/mal')).status).toBe(401);
    expect((await request(mini).post('/login/mal')).status).toBe(429);
  });
});

describe('Utilidades de texto y autor', () => {
  it.each([
    ['Carlos Mosquera', 'Carlos M.'],
    ['carlos andrés mosquera rivas', 'carlos M.'],
    ['María José Pérez', 'María J.'],
    ['Ana', 'Ana'],
    ['', 'Vecino'],
  ])('nombreCorto(%s) = %s', (entrada, salida) => {
    expect(nombreCorto(entrada)).toBe(salida);
  });

  it('iniciales del avatar', () => {
    expect(iniciales('Carlos Mosquera')).toBe('CM');
  });

  it('limpiarTexto quita espacios sobrantes y conserva saltos de línea', () => {
    expect(limpiarTexto('  Hola    vecinos \r\n\r\n\r\n\r\n  segunda   línea  ')).toBe('Hola vecinos\n\nsegunda línea');
    expect(limpiarLinea(' Título \n con salto ')).toBe('Título con salto');
  });
});
