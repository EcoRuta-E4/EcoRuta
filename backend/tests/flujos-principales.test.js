import { beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

// Pruebas de los flujos principales de punta a punta (ECO-29, RNF-16).
// A diferencia de las demás pruebas, que revisan cada endpoint por separado, aquí cada flujo es una
// secuencia de pasos como los haría el administrador: lo que se crea en un paso se usa en el siguiente.
// No necesitan PostgreSQL: la base es simulada en memoria (tests/apoyo/baseSimulada.js).
// Las mismas reglas contra una base real están en integracion-*.test.js (necesitan TEST_DATABASE_URL).
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import pool, { query } from '../src/config/db.js';
import { crearBaseSimulada } from './apoyo/baseSimulada.js';

process.env.JWT_SECRET = 'clave-de-prueba-flujos';
process.env.JWT_EXPIRES_IN = '1h';

const CONTRASENA = 'ClaveDeFlujo123*';
const ADMIN = { nombre: 'Admin de Flujos', correo: 'admin@ecoruta.test', rol: 'admin' };
const BARRIOS = ['Bella Vista', 'Kennedy', 'Miraflores', 'El Cristal'];

let hash;
beforeAll(async () => {
  // 4 rondas: el mínimo de bcrypt, basta para la prueba y es rápido.
  hash = await bcrypt.hash(CONTRASENA, 4);
});

/** Crea una base vacía (con el administrador y algunos barrios) y conecta los mocks a ella. */
const nuevaBase = () => {
  const base = crearBaseSimulada({
    usuarios: [{ ...ADMIN, contrasena_hash: hash }],
    barrios: BARRIOS,
  });
  query.mockImplementation(base.ejecutar);
  pool.query.mockImplementation(base.ejecutar);
  pool.connect.mockImplementation(async () => ({ query: base.ejecutar, release: () => {} }));
  return base;
};

/** Inicia sesión de verdad (POST /api/auth/login) y devuelve el encabezado con el token recibido. */
const iniciarSesion = async () => {
  const res = await request(app).post('/api/auth/login').send({ correo: ADMIN.correo, contrasena: CONTRASENA });
  expect(res.status).toBe(200);
  return { Authorization: `Bearer ${res.body.token}` };
};

// Datos que se repiten en varios flujos
const VEHICULO = { placa: 'TUR-201', numero_interno: 'C-21', marca: 'Hino', modelo: '300 2023', capacidad_toneladas: 6 };
const CONDUCTOR = {
  nombres: 'Ana María',
  apellidos: 'Prueba Ficticia',
  documento: '2.222.222.201',
  telefono: '3000000201',
  numero_licencia: 'lic-0201',
  categoria_licencia: 'C2',
  vencimiento_licencia: '2028-06-30',
};
const TRAZADO = [
  [3.8801, -77.0312],
  [3.8815, -77.029],
  [3.8832, -77.0265],
];

describe('Flujo 1: iniciar sesión y entrar al panel (RF-01 a RF-04)', () => {
  let auth;
  beforeAll(() => nuevaBase());

  it('sin sesión, el panel responde 401 y no deja crear nada', async () => {
    const res = await request(app).post('/api/admin/vehiculos').send(VEHICULO);
    expect(res.status).toBe(401);
    expect(res.body.mensaje).toMatch(/token/i);
  });

  it('con la contraseña equivocada responde 401 con un mensaje comprensible', async () => {
    const res = await request(app).post('/api/auth/login').send({ correo: ADMIN.correo, contrasena: 'otra-clave' });
    expect(res.status).toBe(401);
    expect(res.body.mensaje).toBe('Correo o contraseña incorrectos. Verifica tus datos e intenta nuevamente.');
    expect(res.body.token).toBeUndefined();
  });

  it('con la contraseña correcta entrega un token que abre el panel', async () => {
    auth = await iniciarSesion();
    const res = await request(app).get('/api/admin/verificar').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.admin).toMatchObject({ correo: ADMIN.correo, rol: 'admin' });
  });

  it('un token alterado deja de servir', async () => {
    const alterado = { Authorization: `${auth.Authorization.slice(0, -2)}xx` };
    const res = await request(app).get('/api/admin/verificar').set(alterado);
    expect(res.status).toBe(401);
  });

  it('cerrar sesión responde 200', async () => {
    const res = await request(app).post('/api/auth/logout').set(auth);
    expect(res.status).toBe(200);
  });
});

describe('Flujo 2: vehículos, de registrar a desactivar (RF-07 a RF-09)', () => {
  let base;
  let auth;
  let id;
  beforeAll(async () => {
    base = nuevaBase();
    auth = await iniciarSesion();
  });

  it('registra un vehículo; la placa se guarda sin guion y en mayúsculas, estado disponible', async () => {
    const res = await request(app).post('/api/admin/vehiculos').set(auth).send(VEHICULO);
    expect(res.status).toBe(201);
    expect(res.body.datos).toMatchObject({ placa: 'TUR201', estado: 'disponible', activo: true, capacidad_toneladas: 6 });
    id = res.body.datos.id;
  });

  it('la misma placa escrita de otra forma (tur 201) responde 409 y no se duplica', async () => {
    const res = await request(app).post('/api/admin/vehiculos').set(auth).send({ ...VEHICULO, placa: 'tur 201' });
    expect(res.status).toBe(409);
    expect(res.body.mensaje).toContain('TUR201');
    expect(base.tablas.vehiculos).toHaveLength(1);
  });

  it('se consulta y se pasa a mantenimiento', async () => {
    const consulta = await request(app).get(`/api/admin/vehiculos/${id}`).set(auth);
    expect(consulta.status).toBe(200);
    expect(consulta.body.datos.placa).toBe('TUR201');

    const res = await request(app).patch(`/api/admin/vehiculos/${id}/estado`).set(auth).send({ estado: 'mantenimiento' });
    expect(res.status).toBe(200);
    expect(res.body.datos.estado).toBe('mantenimiento');
  });

  it('un estado que no existe responde 400', async () => {
    const res = await request(app).patch(`/api/admin/vehiculos/${id}/estado`).set(auth).send({ estado: 'dañado' });
    expect(res.status).toBe(400);
  });

  it('desactivar no borra: el vehículo sigue en la base con activo = false', async () => {
    const res = await request(app).patch(`/api/admin/vehiculos/${id}/desactivar`).set(auth);
    expect(res.status).toBe(200);
    expect(base.tablas.vehiculos).toHaveLength(1);
    expect(base.tablas.vehiculos[0].activo).toBe(false);

    const activos = await request(app).get('/api/admin/vehiculos').set(auth);
    expect(activos.body.datos).toHaveLength(0);
    const todos = await request(app).get('/api/admin/vehiculos?activo=todos').set(auth);
    expect(todos.body.datos.map((v) => v.placa)).toEqual(['TUR201']);
  });
});

describe('Flujo 3: conductores, de registrar a desactivar (RF-10 a RF-12)', () => {
  let base;
  let auth;
  let id;
  beforeAll(async () => {
    base = nuevaBase();
    auth = await iniciarSesion();
  });

  it('registra un conductor; documento y licencia quedan en un solo formato', async () => {
    const res = await request(app).post('/api/admin/conductores').set(auth).send(CONDUCTOR);
    expect(res.status).toBe(201);
    expect(res.body.datos).toMatchObject({ documento: '2222222201', numero_licencia: 'LIC0201', estado: 'activo' });
    id = res.body.datos.id;
  });

  it('el mismo documento escrito sin puntos responde 409 en el campo documento', async () => {
    const res = await request(app)
      .post('/api/admin/conductores')
      .set(auth)
      .send({ ...CONDUCTOR, documento: '2222222201', numero_licencia: 'LIC-0999' });
    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('documento');
  });

  it('la misma licencia con otro formato responde 409 en el campo numero_licencia', async () => {
    const res = await request(app)
      .post('/api/admin/conductores')
      .set(auth)
      .send({ ...CONDUCTOR, documento: '2222222299', numero_licencia: 'LIC 0201' });
    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('numero_licencia');
    expect(base.tablas.conductores).toHaveLength(1);
  });

  it('una categoría de licencia que no existe responde 400', async () => {
    const res = await request(app)
      .post('/api/admin/conductores')
      .set(auth)
      .send({ ...CONDUCTOR, documento: '2222222298', numero_licencia: 'LIC-0298', categoria_licencia: 'Z9' });
    expect(res.status).toBe(400);
  });

  it('desactivar no borra: queda inactivo y se puede consultar', async () => {
    const res = await request(app).delete(`/api/admin/conductores/${id}`).set(auth);
    expect(res.status).toBe(200);
    const consulta = await request(app).get(`/api/admin/conductores/${id}`).set(auth);
    expect(consulta.status).toBe(200);
    expect(consulta.body.datos.estado).toBe('inactivo');
  });
});

describe('Flujo 4: rutas con barrios y trazado (RF-14 a RF-16)', () => {
  let auth;
  let id;
  beforeAll(async () => {
    nuevaBase();
    auth = await iniciarSesion();
  });

  it('crea una ruta con barrios y todavía sin trazado', async () => {
    const res = await request(app)
      .post('/api/admin/rutas')
      .set(auth)
      .send({ nombre: 'Ruta Flujo Centro', descripcion: 'Ruta de prueba', barrios: [1, 2] });
    expect(res.status).toBe(201);
    expect(res.body.datos).toMatchObject({ estado: 'activa', tiene_trazado: false, total_puntos: 0 });
    expect(res.body.datos.barrios.map((b) => b.nombre)).toEqual(['Bella Vista', 'Kennedy']);
    id = res.body.datos.id;
  });

  it('un barrio que no existe responde 400 y no crea la ruta', async () => {
    const res = await request(app).post('/api/admin/rutas').set(auth).send({ nombre: 'Ruta Fantasma', barrios: [1, 99] });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toContain('99');
  });

  it('guarda el trazado y al consultarla lo devuelve igual para reconstruirlo en el mapa', async () => {
    const guardar = await request(app).put(`/api/admin/rutas/${id}/trazado`).set(auth).send({ trazado: TRAZADO });
    expect(guardar.status).toBe(200);

    const res = await request(app).get(`/api/admin/rutas/${id}`).set(auth);
    expect(res.body.datos.tiene_trazado).toBe(true);
    expect(res.body.datos.trazado).toEqual(TRAZADO);
  });

  it('un trazado fuera de Buenaventura (lat y lng invertidas) responde 400', async () => {
    const res = await request(app)
      .put(`/api/admin/rutas/${id}/trazado`)
      .set(auth)
      .send({ trazado: TRAZADO.map(([lat, lng]) => [lng, lat]) });
    expect(res.status).toBe(400);
  });

  it('se suspende y se vuelve a activar', async () => {
    const suspender = await request(app).patch(`/api/admin/rutas/${id}/estado`).set(auth).send({ estado: 'suspendida' });
    expect(suspender.body.datos.estado).toBe('suspendida');
    const activar = await request(app).patch(`/api/admin/rutas/${id}/estado`).set(auth).send({ estado: 'activa' });
    expect(activar.body.datos.estado).toBe('activa');
  });
});

describe('Flujo 5: programación del servicio con sus validaciones y conflictos (RF-18 a RF-21)', () => {
  let base;
  let auth;
  // Identificadores de lo que se crea en la preparación
  const ids = {};
  // Del lunes 4 al domingo 31 de enero de 2027, lunes, miércoles y viernes
  const FECHAS = { fecha_inicio: '2027-01-04', fecha_fin: '2027-01-31', dias_semana: [5, 1, 3] };
  const programar = (cambios = {}) =>
    request(app)
      .post('/api/admin/programaciones')
      .set(auth)
      .send({
        ruta_id: ids.ruta,
        vehiculo_id: ids.vehiculo,
        conductor_id: ids.conductor,
        turno_id: ids.manana,
        ...FECHAS,
        ...cambios,
      });

  beforeAll(async () => {
    base = nuevaBase();
    auth = await iniciarSesion();

    // Preparación: todo se crea con la API, como lo haría el administrador.
    const crear = async (ruta, cuerpo) => {
      const res = await request(app).post(ruta).set(auth).send(cuerpo);
      expect(res.status).toBe(201);
      return res.body.datos.id;
    };
    ids.vehiculo = await crear('/api/admin/vehiculos', VEHICULO);
    ids.vehiculo2 = await crear('/api/admin/vehiculos', { ...VEHICULO, placa: 'TUR202', numero_interno: 'C-22' });
    ids.conductor = await crear('/api/admin/conductores', CONDUCTOR);
    ids.conductor2 = await crear('/api/admin/conductores', {
      ...CONDUCTOR,
      nombres: 'Pedro',
      documento: '2222222202',
      numero_licencia: 'LIC-0202',
    });
    ids.ruta = await crear('/api/admin/rutas', { nombre: 'Ruta Flujo Centro', barrios: [1, 2], trazado: TRAZADO });
    ids.rutaSinTrazado = await crear('/api/admin/rutas', { nombre: 'Ruta Flujo Norte', barrios: [3] });
    ids.manana = await crear('/api/admin/turnos', { nombre: 'Mañana', hora_inicio: '6:00', hora_fin: '14:00' });
    ids.tarde = await crear('/api/admin/turnos', { nombre: 'Tarde', hora_inicio: '14:00', hora_fin: '22:00' });
  });

  it('el turno guarda la hora con dos dígitos (6:00 → 06:00)', async () => {
    const res = await request(app).get(`/api/admin/turnos/${ids.manana}`).set(auth);
    expect(res.body.datos).toMatchObject({ hora_inicio: '06:00', hora_fin: '14:00', cruza_medianoche: false });
  });

  it('rechaza (422) una ruta que todavía no tiene trazado', async () => {
    const res = await programar({ ruta_id: ids.rutaSinTrazado });
    expect(res.status).toBe(422);
    expect(res.body.campo).toBe('ruta_id');
    expect(res.body.mensaje).toContain('no tiene trazado');
  });

  it('rechaza (422) un vehículo en mantenimiento y no guarda nada', async () => {
    await request(app).patch(`/api/admin/vehiculos/${ids.vehiculo}/estado`).set(auth).send({ estado: 'mantenimiento' });
    const res = await programar();
    expect(res.status).toBe(422);
    expect(res.body.campo).toBe('vehiculo_id');
    expect(res.body.mensaje).toBe('El vehículo TUR201 está en mantenimiento y no se puede programar.');
    expect(base.tablas.programaciones).toHaveLength(0);
    await request(app).patch(`/api/admin/vehiculos/${ids.vehiculo}/estado`).set(auth).send({ estado: 'disponible' });
  });

  it('rechaza (422) un conductor inactivo', async () => {
    await request(app).patch(`/api/admin/conductores/${ids.conductor}/estado`).set(auth).send({ estado: 'inactivo' });
    const res = await programar();
    expect(res.status).toBe(422);
    expect(res.body.campo).toBe('conductor_id');
    expect(res.body.mensaje).toContain('está inactivo');
    await request(app).patch(`/api/admin/conductores/${ids.conductor}/estado`).set(auth).send({ estado: 'activo' });
  });

  it('rechaza (422) una ruta suspendida', async () => {
    await request(app).patch(`/api/admin/rutas/${ids.ruta}/estado`).set(auth).send({ estado: 'suspendida' });
    const res = await programar();
    expect(res.status).toBe(422);
    expect(res.body.campo).toBe('ruta_id');
    expect(res.body.mensaje).toContain('está suspendida');
    await request(app).patch(`/api/admin/rutas/${ids.ruta}/estado`).set(auth).send({ estado: 'activa' });
  });

  it('rechaza (400) fechas al revés y días que nunca caen en el rango', async () => {
    const alReves = await programar({ fecha_inicio: '2027-01-31', fecha_fin: '2027-01-04' });
    expect(alReves.status).toBe(400);
    // Del lunes 4 al martes 5 no hay ningún sábado
    const sinDias = await programar({ fecha_inicio: '2027-01-04', fecha_fin: '2027-01-05', dias_semana: [6] });
    expect(sinDias.status).toBe(400);
    expect(base.tablas.programaciones).toHaveLength(0);
  });

  it('con todo válido la guarda (201) con los días ordenados', async () => {
    const res = await programar();
    expect(res.status).toBe(201);
    expect(res.body.datos).toMatchObject({
      estado: 'programada',
      placa: 'TUR201',
      turno: 'Mañana',
      hora_inicio: '06:00',
      dias_semana: [1, 3, 5],
    });
    ids.primera = res.body.datos.id;
  });

  it('advierte el conflicto (409) si el mismo camión se programa en el mismo horario', async () => {
    // Otra ruta y otro conductor, pero el mismo vehículo, el mismo turno y un viernes en común
    const res = await programar({ conductor_id: ids.conductor2, fecha_inicio: '2027-01-15', fecha_fin: '2027-02-15', dias_semana: [5] });
    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('vehiculo_id');
    expect(res.body.mensaje).toContain('El vehículo TUR201 ya está programado');
    expect(res.body.conflictos[0]).toMatchObject({ programacion_id: ids.primera, dias_en_comun: [5] });
    expect(base.tablas.programaciones).toHaveLength(1);
  });

  it('advierte el conflicto (409) si el mismo conductor se programa en otro camión a la misma hora', async () => {
    const res = await programar({ vehiculo_id: ids.vehiculo2 });
    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('conductor_id');
  });

  it('verificar avisa del conflicto antes de guardar y no guarda nada', async () => {
    const res = await request(app)
      .post('/api/admin/programaciones/verificar')
      .set(auth)
      .send({ ruta_id: ids.ruta, vehiculo_id: ids.vehiculo, conductor_id: ids.conductor2, turno_id: ids.manana, ...FECHAS });
    expect(res.status).toBe(200);
    expect(res.body.datos.se_puede_programar).toBe(false);
    expect(res.body.datos.conflictos).toHaveLength(1);
    expect(base.tablas.programaciones).toHaveLength(1);
  });

  it('el mismo camión en el turno de la tarde no tiene conflicto (14:00 no se cruza con 06:00-14:00)', async () => {
    const res = await programar({ conductor_id: ids.conductor2, turno_id: ids.tarde });
    expect(res.status).toBe(201);
    ids.tardeProgramada = res.body.datos.id;
  });

  it('el filtro por fecha muestra solo lo que se ejecuta ese día', async () => {
    const lunes = await request(app).get('/api/admin/programaciones?fecha=2027-01-04').set(auth);
    expect(lunes.body.datos.map((p) => p.turno)).toEqual(['Mañana', 'Tarde']);
    // El martes 5 no hay servicio (lunes, miércoles y viernes)
    const martes = await request(app).get('/api/admin/programaciones?fecha=2027-01-05').set(auth);
    expect(martes.body.datos).toHaveLength(0);
  });

  it('no deja cambiar el horario de un turno que ya usan programaciones vigentes (409)', async () => {
    const res = await request(app).put(`/api/admin/turnos/${ids.manana}`).set(auth).send({ hora_fin: '15:00' });
    expect(res.status).toBe(409);
    expect(res.body.mensaje).toContain('no se puede cambiar su horario');
  });

  it('al cancelar la primera, el camión queda libre y la otra programación ya se puede guardar', async () => {
    const cancelar = await request(app)
      .patch(`/api/admin/programaciones/${ids.primera}/estado`)
      .set(auth)
      .send({ estado: 'cancelada' });
    expect(cancelar.status).toBe(200);
    expect(cancelar.body.datos.estado).toBe('cancelada');

    const res = await programar({ conductor_id: ids.conductor2, fecha_inicio: '2027-01-15', fecha_fin: '2027-02-15', dias_semana: [5] });
    expect(res.status).toBe(201);
  });

  it('volver a programar la cancelada revisa otra vez los conflictos (409)', async () => {
    const res = await request(app)
      .patch(`/api/admin/programaciones/${ids.primera}/estado`)
      .set(auth)
      .send({ estado: 'programada' });
    expect(res.status).toBe(409);
    expect(base.tablas.programaciones.find((p) => p.id === ids.primera).estado).toBe('cancelada');
  });

  it('desactivar no borra: queda inactiva y se puede consultar', async () => {
    const res = await request(app).delete(`/api/admin/programaciones/${ids.tardeProgramada}`).set(auth);
    expect(res.status).toBe(200);
    const consulta = await request(app).get(`/api/admin/programaciones/${ids.tardeProgramada}`).set(auth);
    expect(consulta.status).toBe(200);
    expect(consulta.body.datos.estado).toBe('inactiva');
    expect(base.tablas.programaciones).toHaveLength(3);
  });
});
