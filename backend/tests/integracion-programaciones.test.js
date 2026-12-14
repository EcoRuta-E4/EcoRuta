import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';

// Turnos y programaciones contra PostgreSQL REAL (ECO-24, RF-18 a RF-21).
// Solo corre con TEST_DATABASE_URL (rama `test` de Neon o base local) y deja la base como estaba:
// crea sus propios vehículos, conductores, rutas y turnos con un sello y los borra al final.
const cadena = process.env.TEST_DATABASE_URL;

describe.skipIf(!cadena)('Turnos y programaciones contra PostgreSQL real (ECO-24)', () => {
  let app;
  let pool;
  let token;
  const sello = Date.now();
  const marca = String(sello).slice(-6);
  const correo = `programaciones.${sello}@ecoruta.co`;
  const password = 'ClaveIntegracion123*';
  const ids = { usuario: null, programaciones: [], turnos: [], vehiculos: {}, conductores: {}, rutas: {} };
  const admin = () => ({ Authorization: `Bearer ${token}` });
  const trazado = JSON.stringify([
    [3.8801, -77.0312],
    [3.8815, -77.029],
  ]);

  // Fechas de 2030 para no cruzarse con los datos de prueba del seed (diciembre de 2026).
  const base = () => ({
    ruta_id: ids.rutas.activa,
    vehiculo_id: ids.vehiculos.disponible,
    conductor_id: ids.conductores.activo,
    turno_id: ids.turnos[0],
    fecha_inicio: '2030-03-04',
    fecha_fin: '2030-03-31',
    dias_semana: [1, 3, 5],
  });

  const crear = (cuerpo) => request(app).post('/api/admin/programaciones').set(admin()).send(cuerpo);

  beforeAll(async () => {
    process.env.DATABASE_URL = cadena;
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'clave-de-integracion-programaciones';
    ({ default: app } = await import('../src/app.js'));
    ({ default: pool } = await import('../src/config/db.js'));

    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, activo) VALUES ($1, $2, $3, 'admin', TRUE) RETURNING id`,
      ['Integración programaciones', correo, hash]
    );
    ids.usuario = rows[0].id;

    const vehiculo = async (clave, letras, estado, activo = true) => {
      const r = await pool.query(
        'INSERT INTO vehiculos (placa, estado, activo) VALUES ($1, $2, $3) RETURNING id',
        [`${letras}${marca.slice(-3)}`, estado, activo]
      );
      ids.vehiculos[clave] = r.rows[0].id;
    };
    await vehiculo('disponible', 'QAA', 'disponible');
    await vehiculo('otro', 'QAB', 'disponible');
    await vehiculo('mantenimiento', 'QAC', 'mantenimiento');

    const conductor = async (clave, n, estado) => {
      const r = await pool.query(
        `INSERT INTO conductores (nombres, apellidos, documento, numero_licencia, categoria_licencia, vencimiento_licencia, estado)
         VALUES ($1, 'Prueba', $2, $3, 'C2', '2031-01-01', $4) RETURNING id`,
        [`QA ${clave}`, `9${marca}${n}`, `QA${marca}${n}`, estado]
      );
      ids.conductores[clave] = r.rows[0].id;
    };
    await conductor('activo', 1, 'activo');
    await conductor('otro', 2, 'activo');
    await conductor('inactivo', 3, 'inactivo');

    const ruta = async (clave, estado, conTrazado) => {
      const r = await pool.query(
        'INSERT INTO rutas (nombre, estado, trazado) VALUES ($1, $2, $3::jsonb) RETURNING id',
        [`QA Programación ${sello} ${clave}`, estado, conTrazado ? trazado : null]
      );
      ids.rutas[clave] = r.rows[0].id;
    };
    await ruta('activa', 'activa', true);
    await ruta('suspendida', 'suspendida', true);
    await ruta('sinTrazado', 'activa', false);

    const login = await request(app).post('/api/auth/login').send({ correo, contrasena: password });
    token = login.body.token;
  }, 30000);

  afterAll(async () => {
    if (!pool) return;
    // Borra todo lo programado con los vehículos y conductores de la prueba, aunque un caso fallara
    // antes de anotar su id (si quedara alguna, no se podrían borrar los vehículos por la clave foránea).
    await pool.query('DELETE FROM programaciones WHERE vehiculo_id = ANY($1) OR conductor_id = ANY($2)', [
      Object.values(ids.vehiculos),
      Object.values(ids.conductores),
    ]);
    if (ids.turnos.length) await pool.query('DELETE FROM turnos WHERE id = ANY($1)', [ids.turnos]);
    await pool.query('DELETE FROM rutas WHERE id = ANY($1)', [Object.values(ids.rutas)]);
    await pool.query('DELETE FROM vehiculos WHERE id = ANY($1)', [Object.values(ids.vehiculos)]);
    await pool.query('DELETE FROM conductores WHERE id = ANY($1)', [Object.values(ids.conductores)]);
    if (ids.usuario) await pool.query('DELETE FROM usuarios WHERE id = $1', [ids.usuario]);
  });

  it('crea turnos de día y de noche (RF-18)', async () => {
    const dia = await request(app)
      .post('/api/admin/turnos')
      .set(admin())
      .send({ nombre: `QA Día ${sello}`, hora_inicio: '6:00', hora_fin: '14:00' });
    expect(dia.status).toBe(201);
    expect(dia.body.datos).toMatchObject({ hora_inicio: '06:00', hora_fin: '14:00', cruza_medianoche: false, duracion_minutos: 480 });
    ids.turnos.push(dia.body.datos.id);

    const noche = await request(app)
      .post('/api/admin/turnos')
      .set(admin())
      .send({ nombre: `QA Noche ${sello}`, hora_inicio: '22:00', hora_fin: '06:00' });
    expect(noche.status).toBe(201);
    expect(noche.body.datos).toMatchObject({ cruza_medianoche: true, duracion_minutos: 480 });
    ids.turnos.push(noche.body.datos.id);

    const repetido = await request(app)
      .post('/api/admin/turnos')
      .set(admin())
      .send({ nombre: `qa día ${sello}`, hora_inicio: '07:00', hora_fin: '15:00' });
    expect(repetido.status).toBe(409);
  });

  it('guarda la programación con sus días en la base (RF-19)', async () => {
    const res = await crear({ ...base(), dias_semana: [5, 1, 3] });
    expect(res.status).toBe(201);
    ids.programaciones.push(res.body.datos.id);
    expect(res.body.datos).toMatchObject({ estado: 'programada', fecha_inicio: '2030-03-04', dias_semana: [1, 3, 5] });

    const { rows } = await pool.query(
      'SELECT dia_semana FROM programacion_dias WHERE programacion_id = $1 ORDER BY dia_semana',
      [res.body.datos.id]
    );
    expect(rows.map((r) => r.dia_semana)).toEqual([1, 3, 5]);
  });

  it.each([
    ['vehículo en mantenimiento', () => ({ vehiculo_id: ids.vehiculos.mantenimiento }), 'vehiculo_id'],
    ['conductor inactivo', () => ({ conductor_id: ids.conductores.inactivo }), 'conductor_id'],
    ['ruta suspendida', () => ({ ruta_id: ids.rutas.suspendida }), 'ruta_id'],
    ['ruta sin trazado', () => ({ ruta_id: ids.rutas.sinTrazado }), 'ruta_id'],
  ])('rechaza con 422: %s (RF-20)', async (_nombre, cambio, campo) => {
    const antes = await pool.query('SELECT COUNT(*)::int AS n FROM programaciones');
    const res = await crear({ ...base(), fecha_inicio: '2030-06-03', fecha_fin: '2030-06-30', ...cambio() });
    expect(res.status).toBe(422);
    expect(res.body.campo).toBe(campo);
    const despues = await pool.query('SELECT COUNT(*)::int AS n FROM programaciones');
    expect(despues.rows[0].n).toBe(antes.rows[0].n);
  });

  it('advierte el conflicto de vehículo y de conductor (RF-21)', async () => {
    const vehiculo = await crear({
      ...base(),
      conductor_id: ids.conductores.otro,
      fecha_inicio: '2030-03-11',
      fecha_fin: '2030-03-17',
      dias_semana: [3],
    });
    expect(vehiculo.status).toBe(409);
    expect(vehiculo.body.conflictos[0]).toMatchObject({ tipo: 'vehiculo', dias_en_comun: [3], cruce_desde: '2030-03-11', cruce_hasta: '2030-03-17' });

    const conductor = await crear({ ...base(), vehiculo_id: ids.vehiculos.otro, dias_semana: [1] });
    expect(conductor.status).toBe(409);
    expect(conductor.body.conflictos.map((c) => c.tipo)).toEqual(['conductor']);
  });

  it('no hay conflicto en otro turno ni en otro día', async () => {
    const otroTurno = await crear({ ...base(), turno_id: ids.turnos[1] });
    expect(otroTurno.status).toBe(201);
    ids.programaciones.push(otroTurno.body.datos.id);

    const otroDia = await crear({ ...base(), turno_id: ids.turnos[0], dias_semana: [2, 4] });
    expect(otroDia.status).toBe(201);
    ids.programaciones.push(otroDia.body.datos.id);
  });

  it('edita, cancela, reactiva y desactiva sin borrar (RF-19)', async () => {
    const id = ids.programaciones[2]; // martes y jueves en el turno de día

    const conflicto = await request(app).patch(`/api/admin/programaciones/${id}`).set(admin()).send({ dias_semana: [1, 2] });
    expect(conflicto.status).toBe(409);

    const editada = await request(app).patch(`/api/admin/programaciones/${id}`).set(admin()).send({ dias_semana: [2, 6] });
    expect(editada.status).toBe(200);
    expect(editada.body.datos.dias_semana).toEqual([2, 6]);

    const cancelada = await request(app).patch(`/api/admin/programaciones/${id}/estado`).set(admin()).send({ estado: 'cancelada' });
    expect(cancelada.status).toBe(200);
    expect(cancelada.body.datos.estado).toBe('cancelada');

    const noEditable = await request(app).put(`/api/admin/programaciones/${id}`).set(admin()).send({ fecha_fin: '2030-03-20' });
    expect(noEditable.status).toBe(409);

    const reactivada = await request(app).patch(`/api/admin/programaciones/${id}/estado`).set(admin()).send({ estado: 'programada' });
    expect(reactivada.status).toBe(200);

    const desactivada = await request(app).delete(`/api/admin/programaciones/${id}`).set(admin());
    expect(desactivada.status).toBe(200);
    const { rows } = await pool.query('SELECT estado FROM programaciones WHERE id = $1', [id]);
    expect(rows[0].estado).toBe('inactiva');
  });

  it('filtra por fecha con el día de la semana', async () => {
    const lunes = await request(app)
      .get(`/api/admin/programaciones?fecha=2030-03-04&vehiculo_id=${ids.vehiculos.disponible}`)
      .set(admin());
    expect(lunes.status).toBe(200);
    expect(lunes.body.datos.map((p) => p.id).sort()).toEqual([ids.programaciones[0], ids.programaciones[1]].sort());

    const domingo = await request(app)
      .get(`/api/admin/programaciones?fecha=2030-03-10&vehiculo_id=${ids.vehiculos.disponible}`)
      .set(admin());
    expect(domingo.body.datos).toHaveLength(0);
  });

  it('no deja cambiar el horario de un turno con programaciones vigentes', async () => {
    const res = await request(app).put(`/api/admin/turnos/${ids.turnos[0]}`).set(admin()).send({ hora_fin: '15:00' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Turno en uso');
  });
});
