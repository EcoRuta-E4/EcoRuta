import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

// Rutas contra PostgreSQL REAL (ECO-16, RF-14 a RF-16).
// Solo corre con TEST_DATABASE_URL (rama `test` de Neon o base local) y deja la base como estaba.
const cadena = process.env.TEST_DATABASE_URL;

describe.skipIf(!cadena)('Rutas y trazado contra PostgreSQL real (ECO-16)', () => {
  let app;
  let pool;
  let token;
  const sello = Date.now();
  const correo = `rutas.${sello}@ecoruta.co`;
  const password = 'ClaveIntegracion123*';
  const ids = { usuario: null, rutas: [], barrios: [] };
  const admin = () => ({ Authorization: `Bearer ${token}` });
  const trazado = [
    [3.8801, -77.0312],
    [3.8815, -77.029],
    [3.8832, -77.0265],
  ];

  beforeAll(async () => {
    process.env.DATABASE_URL = cadena;
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'clave-de-integracion-rutas';
    ({ default: app } = await import('../src/app.js'));
    ({ default: pool } = await import('../src/config/db.js'));

    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, activo) VALUES ($1, $2, $3, 'admin', TRUE) RETURNING id`,
      ['Integración rutas', correo, hash]
    );
    ids.usuario = rows[0].id;

    for (const sufijo of ['A', 'B']) {
      const r = await pool.query('INSERT INTO barrios (nombre) VALUES ($1) RETURNING id', [`QA Rutas ${sello} ${sufijo}`]);
      ids.barrios.push(r.rows[0].id);
    }

    const login = await request(app).post('/api/auth/login').send({ correo, contrasena: password });
    token = login.body.token;
  }, 30000);

  afterAll(async () => {
    if (!pool) return;
    if (ids.rutas.length) await pool.query('DELETE FROM rutas WHERE id = ANY($1)', [ids.rutas]);
    if (ids.barrios.length) await pool.query('DELETE FROM barrios WHERE id = ANY($1)', [ids.barrios]);
    if (ids.usuario) await pool.query('DELETE FROM usuarios WHERE id = $1', [ids.usuario]);
  });

  it('crea una ruta con barrios y sin trazado', async () => {
    const res = await request(app)
      .post('/api/admin/rutas')
      .set(admin())
      .send({ nombre: `QA Ruta ${sello}`, descripcion: 'Prueba', tipo_servicio: 'recoleccion', barrios: ids.barrios });
    expect(res.status).toBe(201);
    ids.rutas.push(res.body.datos.id);
    expect(res.body.datos).toMatchObject({ estado: 'activa', tiene_trazado: false, trazado: null });
    expect(res.body.datos.barrios.map((b) => b.id).sort()).toEqual([...ids.barrios].sort());
  });

  it('no permite repetir el nombre aunque cambien mayúsculas', async () => {
    const res = await request(app).post('/api/admin/rutas').set(admin()).send({ nombre: `qa ruta ${sello}` });
    expect(res.status).toBe(409);
  });

  it('rechaza barrios inexistentes sin crear la ruta', async () => {
    const res = await request(app).post('/api/admin/rutas').set(admin()).send({ nombre: `QA Huérfana ${sello}`, barrios: [999999] });
    expect(res.status).toBe(400);
    expect(res.body.faltantes).toEqual([999999]);
    const { rowCount } = await pool.query('SELECT 1 FROM rutas WHERE nombre = $1', [`QA Huérfana ${sello}`]);
    expect(rowCount).toBe(0);
  });

  it('guarda el trazado y lo devuelve igual para reconstruirlo (RF-16)', async () => {
    const id = ids.rutas[0];
    const guardado = await request(app).put(`/api/admin/rutas/${id}/trazado`).set(admin()).send({ trazado });
    expect(guardado.status).toBe(200);
    expect(guardado.body.datos.total_puntos).toBe(3);

    const consultado = await request(app).get(`/api/admin/rutas/${id}`).set(admin());
    expect(consultado.body.datos.trazado).toEqual(trazado);
  });

  it('suspende y vuelve a activar la ruta', async () => {
    const id = ids.rutas[0];
    const s = await request(app).patch(`/api/admin/rutas/${id}/estado`).set(admin()).send({ estado: 'suspendida' });
    expect(s.body.datos.estado).toBe('suspendida');
    const a = await request(app).patch(`/api/admin/rutas/${id}/estado`).set(admin()).send({ estado: 'activa' });
    expect(a.body.datos.estado).toBe('activa');
  });

  it('edita la ruta y reemplaza sus barrios', async () => {
    const id = ids.rutas[0];
    const res = await request(app).patch(`/api/admin/rutas/${id}`).set(admin()).send({ tipo_servicio: 'barrido', barrios: [ids.barrios[0]] });
    expect(res.status).toBe(200);
    expect(res.body.datos.tipo_servicio).toBe('barrido');
    expect(res.body.datos.barrios).toHaveLength(1);
    expect(res.body.datos.trazado).toEqual(trazado); // editar no borra el trazado
  });

  it('filtra el listado por barrio y puede incluir el trazado', async () => {
    const res = await request(app).get(`/api/admin/rutas?barrio_id=${ids.barrios[0]}&con_trazado=true`).set(admin());
    expect(res.status).toBe(200);
    expect(res.body.datos.map((r) => r.id)).toContain(ids.rutas[0]);
    expect(res.body.datos[0].trazado).toBeDefined();
  });
});
