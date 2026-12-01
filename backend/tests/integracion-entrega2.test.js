import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

// Pruebas de los endpoints de la entrega 2 contra PostgreSQL REAL (RNF-16).
// Solo corren si se define TEST_DATABASE_URL (rama `test` de Neon o base local);
// sin esa variable el archivo se omite y `npm test` sigue funcionando sin base.
//
// Cada ejecución crea sus propios datos con valores únicos (no depende del seed)
// y los borra al terminar, así no ensucia la base de pruebas.
const cadena = process.env.TEST_DATABASE_URL;

describe.skipIf(!cadena)('Entrega 2 contra PostgreSQL real: vehículos y conductores (RNF-16)', () => {
  let app;
  let pool;
  let token;
  const ids = { usuario: null, vehiculos: [], conductores: [] };

  // Valores únicos por ejecución.
  const sello = Date.now();
  const letras = Array.from({ length: 3 }, (_, i) => String.fromCharCode(65 + ((sello >> (i * 5)) % 26))).join('');
  const placa = `${letras}${String(sello % 1000).padStart(3, '0')}`; // ABC123
  const documento = `9${String(sello).slice(-9)}`; // 10 dígitos
  const licencia = `QA${String(sello).slice(-8)}`;
  const correo = `calidad.e2.${sello}@ecoruta.co`;
  const password = 'ClaveIntegracion123*';

  const admin = () => ({ Authorization: `Bearer ${token}` });
  const conductorValido = (cambios = {}) => ({
    nombres: 'Prueba',
    apellidos: 'Integración',
    documento,
    numero_licencia: licencia,
    categoria_licencia: 'C2',
    vencimiento_licencia: '2030-06-15',
    ...cambios,
  });

  beforeAll(async () => {
    // db.js lee DATABASE_URL al importarse: se define antes del import dinámico.
    process.env.DATABASE_URL = cadena;
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'clave-de-integracion-calidad';

    ({ default: app } = await import('../src/app.js'));
    ({ default: pool } = await import('../src/config/db.js'));

    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, activo)
       VALUES ($1, $2, $3, 'admin', TRUE) RETURNING id`,
      ['Usuario de integración entrega 2', correo, hash]
    );
    ids.usuario = rows[0].id;
  }, 30000);

  afterAll(async () => {
    if (!pool) return;
    if (ids.vehiculos.length) await pool.query('DELETE FROM vehiculos WHERE id = ANY($1)', [ids.vehiculos]);
    if (ids.conductores.length) await pool.query('DELETE FROM conductores WHERE id = ANY($1)', [ids.conductores]);
    if (ids.usuario) await pool.query('DELETE FROM usuarios WHERE id = $1', [ids.usuario]);
    await pool.end();
  });

  it('login correcto devuelve un token; login incorrecto responde 401', async () => {
    const mal = await request(app).post('/api/auth/login').send({ correo, contrasena: 'equivocada-123' });
    expect(mal.status).toBe(401);

    const bien = await request(app).post('/api/auth/login').send({ correo, contrasena: password });
    expect(bien.status).toBe(200);
    token = bien.body.token;
    expect(token).toBeTruthy();
  });

  it('sin token, vehículos y conductores responden 401', async () => {
    expect((await request(app).get('/api/admin/vehiculos')).status).toBe(401);
    expect((await request(app).get('/api/admin/conductores')).status).toBe(401);
  });

  // ---------- Vehículos ----------

  it('crea un vehículo (201) y guarda la placa sin guiones', async () => {
    const res = await request(app)
      .post('/api/admin/vehiculos')
      .set(admin())
      .send({ placa: `${placa.slice(0, 3).toLowerCase()}-${placa.slice(3)}`, marca: 'Hino', modelo: '500', capacidad_toneladas: 12 });

    expect(res.status).toBe(201);
    expect(res.body.datos.placa).toBe(placa);
    ids.vehiculos.push(res.body.datos.id);
  });

  it('placa repetida (escrita con espacio) responde 409 con mensaje claro y no duplica', async () => {
    const res = await request(app)
      .post('/api/admin/vehiculos')
      .set(admin())
      .send({ placa: `${placa.slice(0, 3)} ${placa.slice(3)}`, marca: 'Isuzu' });

    expect(res.status).toBe(409);
    expect(res.body.mensaje).toContain(placa);
    expect(res.body.mensaje).toMatch(/no puede repetirse/i);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM vehiculos WHERE placa = $1', [placa]);
    expect(rows[0].n).toBe(1);
  });

  it('formato de placa inválido responde 400 sin tocar la base', async () => {
    const res = await request(app).post('/api/admin/vehiculos').set(admin()).send({ placa: 'AB-12' });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/3 letras y 3 números/);
  });

  it('desactivar un vehículo no lo borra (activo = false)', async () => {
    const id = ids.vehiculos[0];
    const res = await request(app).patch(`/api/admin/vehiculos/${id}/desactivar`).set(admin());
    expect(res.status).toBe(200);
    expect(res.body.datos.activo).toBe(false);
    const { rows } = await pool.query('SELECT activo FROM vehiculos WHERE id = $1', [id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].activo).toBe(false);
  });

  // ---------- Conductores ----------

  it('crea un conductor (201) y normaliza la cédula escrita con puntos', async () => {
    const conPuntos = `${documento.slice(0, 1)}.${documento.slice(1, 4)}.${documento.slice(4, 7)}.${documento.slice(7)}`;
    const res = await request(app).post('/api/admin/conductores').set(admin()).send(conductorValido({ documento: conPuntos }));

    expect(res.status).toBe(201);
    expect(res.body.datos.documento).toBe(documento);
    expect(res.body.datos.vencimiento_licencia).toBe('2030-06-15');
    ids.conductores.push(res.body.datos.id);
  });

  it('documento repetido responde 409 con campo "documento" y no duplica', async () => {
    const res = await request(app)
      .post('/api/admin/conductores')
      .set(admin())
      .send(conductorValido({ numero_licencia: `${licencia}X` }));

    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('documento');
    expect(res.body.mensaje).toContain(documento);
    const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM conductores WHERE documento = $1', [documento]);
    expect(rows[0].n).toBe(1);
  });

  it('licencia repetida (en minúsculas y con guion) responde 409 con campo "numero_licencia"', async () => {
    const res = await request(app)
      .post('/api/admin/conductores')
      .set(admin())
      .send(conductorValido({ documento: `8${documento.slice(1)}`, numero_licencia: `${licencia.slice(0, 2).toLowerCase()}-${licencia.slice(2)}` }));

    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('numero_licencia');
    expect(res.body.mensaje).toContain(licencia);
  });

  it('fecha de vencimiento imposible responde 400', async () => {
    const res = await request(app)
      .post('/api/admin/conductores')
      .set(admin())
      .send(conductorValido({ documento: `7${documento.slice(1)}`, numero_licencia: `${licencia}Z`, vencimiento_licencia: '2027-02-30' }));
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toBe('La fecha de vencimiento no es una fecha válida.');
  });

  it('desactivar un conductor no lo borra (estado = inactivo)', async () => {
    const id = ids.conductores[0];
    const res = await request(app).patch(`/api/admin/conductores/${id}/estado`).set(admin()).send({ estado: 'inactivo' });
    expect(res.status).toBe(200);
    const { rows } = await pool.query('SELECT estado FROM conductores WHERE id = $1', [id]);
    expect(rows).toHaveLength(1);
    expect(rows[0].estado).toBe('inactivo');
  });
});
