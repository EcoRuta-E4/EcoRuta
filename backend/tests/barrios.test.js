import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const cadena = process.env.TEST_DATABASE_URL;
const ruta = '/api/admin/barrios';

describe.skipIf(!cadena)('Barrios (RF-13) con PostgreSQL real', () => {
  const prefijo = 'ECO-38 ' + randomUUID().replaceAll('-', '');
  const nombres = ['crear', 'listar', 'editar', 'editado', 'duplicado']
    .map((caso) => prefijo + ' ' + caso);
  let api;
  let pool;
  let token;

  beforeAll(async () => {
    process.env.DATABASE_URL = cadena;
    process.env.JWT_SECRET ||= randomUUID();
    const { default: app } = await import('../src/app.js');
    ({ default: pool } = await import('../src/config/db.js'));
    api = request(app);
    token = jwt.sign({ id: 1, rol: 'admin' }, process.env.JWT_SECRET, { expiresIn: '5m' });
  });

  afterAll(async () => {
    if (!pool) return;
    try {
      await pool.query('DELETE FROM barrios WHERE LOWER(nombre) = ANY($1::text[])', [
        nombres.map((nombre) => nombre.toLowerCase()),
      ]);
    } finally {
      await pool.end();
    }
  });

  const admin = (peticion) => peticion.auth(token, { type: 'bearer' });
  const crear = (nombre) => admin(api.post(ruta)).send({ nombre });

  it('crea un barrio y devuelve sus datos normalizados', async () => {
    const nombre = nombres[0];
    const { body } = await crear('  ' + nombre.replace(' ', '   ') + ' ').expect(201);

    expect(body.datos).toMatchObject({ id: expect.any(Number), nombre, activo: true });
  });

  it('lista el barrio registrado al buscarlo por nombre', async () => {
    const nombre = nombres[1];
    const creado = await crear(nombre).expect(201);
    const { body } = await admin(api.get(ruta)).query({ buscar: nombre }).expect(200);

    expect(body.datos).toEqual([
      expect.objectContaining({ id: creado.body.datos.id, nombre }),
    ]);
  });

  it('edita el nombre y recupera el valor guardado en otra petición', async () => {
    const creado = await crear(nombres[2]).expect(201);
    const { id } = creado.body.datos;
    const detalle = ruta + '/' + id;

    const cambio = await admin(api.put(detalle)).send({ nombre: nombres[3] }).expect(200);
    expect(cambio.body.datos).toMatchObject({ id, nombre: nombres[3] });

    const consulta = await admin(api.get(detalle)).expect(200);
    expect(consulta.body.datos).toMatchObject({ id, nombre: nombres[3] });
  });

  it('rechaza un nombre repetido con distinta capitalización y espacios', async () => {
    const nombre = nombres[4];
    const creado = await crear(nombre).expect(201);
    const repetido = await crear('  ' + nombre.toLowerCase() + '  ').expect(409);

    expect(repetido.body).toMatchObject({ error: 'Barrio duplicado', campo: 'nombre' });
    const { body } = await admin(api.get(ruta)).query({ buscar: nombre }).expect(200);
    expect(body.datos).toEqual([
      expect.objectContaining({ id: creado.body.datos.id, nombre }),
    ]);
  });
});
