import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

// "Mi cuenta" del administrador (/admin/cuenta en el frontend): usa los mismos endpoints de la cuenta
// del ciudadano. Sin PostgreSQL: se simula la capa de datos.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';

process.env.JWT_SECRET = 'clave-de-prueba-cuenta-admin';

const ADMIN = { id: 1, nombre: 'Administrador EcoRuta', correo: 'admin@ecoruta.co', rol: 'admin' };
const conTokenAdmin = () => ({
  Authorization: `Bearer ${jwt.sign(ADMIN, process.env.JWT_SECRET, { expiresIn: '1h' })}`,
});
const filaAdmin = (nombre = ADMIN.nombre) => ({
  id: 1, nombre, correo: ADMIN.correo, rol: 'admin', barrio_id: null, barrio_nombre: null, creado_en: '2026-11-20',
});

beforeEach(() => {
  query.mockReset();
});

describe('Mi cuenta del administrador', () => {
  it('GET /api/auth/perfil devuelve los datos del administrador, sin la contraseña', async () => {
    query.mockResolvedValue({ rows: [filaAdmin()] });

    const res = await request(app).get('/api/auth/perfil').set(conTokenAdmin());

    expect(res.status).toBe(200);
    expect(res.body.datos).toMatchObject({ id: 1, correo: 'admin@ecoruta.co', rol: 'admin', barrioId: null });
    expect(res.body.datos).not.toHaveProperty('contrasena_hash');
  });

  it('PUT /api/auth/perfil cambia el nombre y el token nuevo conserva el rol admin', async () => {
    query.mockImplementation(async (sql) => {
      if (/^\s*UPDATE/.test(String(sql))) return { rowCount: 1, rows: [] };
      return { rows: [filaAdmin('Victor Manuel Vera')] };
    });

    const res = await request(app)
      .put('/api/auth/perfil')
      .set(conTokenAdmin())
      .send({ nombre: '  Victor   Manuel Vera ', rol: 'ciudadano', correo: 'otro@correo.co' });

    expect(res.status).toBe(200);
    const [sql, params] = query.mock.calls[0];
    // Solo cambia el nombre: ni el correo ni el rol llegan a la base
    expect(sql).not.toMatch(/correo|rol/);
    expect(params).toEqual(['Victor Manuel Vera', 1]);
    const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
    expect(payload).toMatchObject({ id: 1, nombre: 'Victor Manuel Vera', rol: 'admin' });
  });

  it('PUT /api/auth/perfil rechaza un nombre muy corto con mensaje en español', async () => {
    const res = await request(app).put('/api/auth/perfil').set(conTokenAdmin()).send({ nombre: 'Vi' });

    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toMatch(/entre 3 y 100 caracteres/);
    expect(query).not.toHaveBeenCalled();
  });

  it('PUT /api/auth/contrasena cambia la contraseña del administrador solo con la actual correcta', async () => {
    const hash = await bcrypt.hash('Actual1234', 4);
    query.mockResolvedValue({ rows: [{ contrasena_hash: hash }], rowCount: 1 });

    const mala = await request(app)
      .put('/api/auth/contrasena')
      .set(conTokenAdmin())
      .send({ actual: 'Equivocada1', nueva: 'Nueva12345' });
    // 400 (no 401): una contraseña actual equivocada no cierra la sesión del panel
    expect(mala.status).toBe(400);
    expect(mala.body.mensaje).toMatch(/actual no es correcta/);
    expect(query.mock.calls.some(([sql]) => /UPDATE/.test(sql))).toBe(false);

    const buena = await request(app)
      .put('/api/auth/contrasena')
      .set(conTokenAdmin())
      .send({ actual: 'Actual1234', nueva: 'Nueva12345' });
    expect(buena.status).toBe(200);
    const update = query.mock.calls.find(([sql]) => /UPDATE usuarios SET contrasena_hash/.test(sql));
    expect(update[1][1]).toBe(1);
    expect(await bcrypt.compare('Nueva12345', update[1][0])).toBe(true);
  });

  it('sin sesión no se puede consultar ni cambiar la cuenta (401)', async () => {
    const perfil = await request(app).put('/api/auth/perfil').send({ nombre: 'Intruso' });
    const clave = await request(app).put('/api/auth/contrasena').send({ actual: 'x', nueva: 'Nueva12345' });

    expect(perfil.status).toBe(401);
    expect(clave.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });
});
