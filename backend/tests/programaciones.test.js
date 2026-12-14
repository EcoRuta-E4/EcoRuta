import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Pruebas rápidas sin PostgreSQL (ECO-24): seguridad, validaciones, reglas de RF-20,
// conflictos de RF-21 y la transacción BEGIN / COMMIT / ROLLBACK.
// Lo que toca la base real está en integracion-programaciones.test.js.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import pool, { query } from '../src/config/db.js';
import {
  algunDiaEnRango,
  diaSemanaIso,
  nombrarDias,
  revisarFechasYDias,
} from '../src/modules/programaciones/programaciones.schema.js';

process.env.JWT_SECRET = 'clave-de-prueba-programaciones';

const tokenDe = (rol) =>
  jwt.sign({ id: 1, nombre: 'Prueba', correo: 'admin@ecoruta.co', rol }, process.env.JWT_SECRET, { expiresIn: '1h' });
const admin = () => ({ Authorization: `Bearer ${tokenDe('admin')}` });

const VALIDA = {
  ruta_id: 1,
  vehiculo_id: 3,
  conductor_id: 3,
  turno_id: 2,
  fecha_inicio: '2026-12-14',
  fecha_fin: '2026-12-31',
  dias_semana: [5, 1, 3, 1],
};

const DETALLE = {
  id: 9,
  estado: 'programada',
  fecha_inicio: '2026-12-14',
  fecha_fin: '2026-12-31',
  dias_semana: [1, 3, 5],
  ruta_id: 1,
  ruta: 'Ruta 1 · Centro',
  ruta_con_trazado: true,
  vehiculo_id: 3,
  placa: 'TUR103',
  conductor_id: 3,
  conductor: 'Jhon Edison Angulo Preciado',
  turno_id: 2,
  turno: 'Tarde',
  hora_inicio: '14:00',
  hora_fin: '22:00',
  creado_en: '2026-12-10T20:00:00.000Z',
};

/**
 * Cliente de transacción simulado. Responde según el SQL que recibe y anota cada
 * sentencia para comprobar el orden BEGIN ... COMMIT o ROLLBACK.
 */
const crearCliente = (cambios = {}) => {
  const datos = {
    ruta: { id: 1, nombre: 'Ruta 1 · Centro', estado: 'activa', tiene_trazado: true },
    vehiculo: { id: 3, placa: 'TUR103', estado: 'en_servicio', activo: true },
    conductor: { id: 3, nombre: 'Jhon Edison Angulo Preciado', estado: 'activo' },
    turno: { id: 2, nombre: 'Tarde', activo: true },
    conflictos: [],
    actual: null,
    fallarDias: false,
    ...cambios,
  };
  const sentencias = [];
  const cliente = {
    sentencias,
    release: vi.fn(),
    query: vi.fn(async (sql) => {
      const texto = sql.trim();
      sentencias.push(texto.split(/\s+/).slice(0, 3).join(' '));
      if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(texto)) return { rows: [] };
      if (texto.includes('fn_conflictos_programacion')) return { rows: datos.conflictos };
      if (texto.startsWith('INSERT INTO programaciones')) return { rows: [{ id: 9 }] };
      if (texto.startsWith('INSERT INTO programacion_dias')) {
        if (datos.fallarDias) throw new Error('falla simulada al guardar los días');
        return { rows: [] };
      }
      if (texto.startsWith('DELETE FROM programacion_dias') || texto.startsWith('UPDATE')) return { rows: [], rowCount: 1 };
      if (texto.includes('FOR UPDATE') && texto.includes('FROM programaciones p WHERE p.id')) {
        return { rows: datos.actual ? [datos.actual] : [] };
      }
      if (texto.includes('FROM v_programaciones_detalle')) return { rows: [DETALLE] };
      if (texto.includes('FROM rutas')) return { rows: datos.ruta ? [datos.ruta] : [] };
      if (texto.includes('FROM vehiculos')) return { rows: datos.vehiculo ? [datos.vehiculo] : [] };
      if (texto.includes('FROM conductores')) return { rows: datos.conductor ? [datos.conductor] : [] };
      if (texto.includes('FROM turnos')) return { rows: datos.turno ? [datos.turno] : [] };
      throw new Error(`SQL no esperado en la prueba: ${texto.slice(0, 60)}`);
    }),
  };
  pool.connect.mockResolvedValue(cliente);
  return cliente;
};

beforeEach(() => {
  query.mockReset();
  pool.connect.mockReset();
});

describe('Seguridad de /api/admin/turnos y /api/admin/programaciones (RF-04)', () => {
  it.each([
    ['get', '/api/admin/turnos'],
    ['post', '/api/admin/turnos'],
    ['put', '/api/admin/turnos/1'],
    ['delete', '/api/admin/turnos/1'],
    ['get', '/api/admin/programaciones'],
    ['get', '/api/admin/programaciones/1'],
    ['post', '/api/admin/programaciones'],
    ['post', '/api/admin/programaciones/verificar'],
    ['patch', '/api/admin/programaciones/1'],
    ['patch', '/api/admin/programaciones/1/estado'],
    ['delete', '/api/admin/programaciones/1'],
  ])('%s %s sin token responde 401', async (metodo, ruta) => {
    const res = await request(app)[metodo](ruta).send({});
    expect(res.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('un usuario que no es administrador recibe 403', async () => {
    const res = await request(app).get('/api/admin/programaciones').set({ Authorization: `Bearer ${tokenDe('operador')}` });
    expect(res.status).toBe(403);
  });
});

describe('Turnos (RF-18)', () => {
  it('normaliza la hora 6:00 a 06:00 al crear', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ id: 4 }] })
      .mockResolvedValueOnce({ rows: [{ id: 4, nombre: 'Refuerzo', hora_inicio: '06:00', hora_fin: '12:00' }] });
    const res = await request(app).post('/api/admin/turnos').set(admin()).send({ nombre: ' Refuerzo ', hora_inicio: '6:00', hora_fin: '12:00:00' });
    expect(res.status).toBe(201);
    expect(query.mock.calls[0][1]).toEqual(['Refuerzo', '06:00', '12:00', true]);
  });

  it.each([
    ['25:00', 'La hora de inicio debe tener formato HH:MM'],
    ['6.30', 'La hora de inicio debe tener formato HH:MM'],
    ['06:00:30', 'La hora de inicio debe tener formato HH:MM'],
  ])('rechaza la hora %s', async (hora, mensaje) => {
    const res = await request(app).post('/api/admin/turnos').set(admin()).send({ nombre: 'Turno X', hora_inicio: hora, hora_fin: '12:00' });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toContain(mensaje);
  });

  it('rechaza un turno con la misma hora de inicio y fin', async () => {
    const res = await request(app).post('/api/admin/turnos').set(admin()).send({ nombre: 'Turno X', hora_inicio: '07:00', hora_fin: '7:00' });
    expect(res.status).toBe(400);
    expect(res.body.detalles[0].campo).toBe('hora_fin');
  });

  it('acepta un turno nocturno que cruza la medianoche', async () => {
    query.mockResolvedValueOnce({ rows: [{ id: 5 }] }).mockResolvedValueOnce({ rows: [{ id: 5, cruza_medianoche: true }] });
    const res = await request(app).post('/api/admin/turnos').set(admin()).send({ nombre: 'Noche 2', hora_inicio: '22:00', hora_fin: '06:00' });
    expect(res.status).toBe(201);
  });

  it('traduce el nombre repetido (23505) a 409', async () => {
    query.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: '23505' }));
    const res = await request(app).post('/api/admin/turnos').set(admin()).send({ nombre: 'mañana', hora_inicio: '05:00', hora_fin: '13:00' });
    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('nombre');
  });

  it('no deja cambiar el horario de un turno con programaciones vigentes', async () => {
    query.mockResolvedValueOnce({
      rows: [{ id: 1, nombre: 'Mañana', hora_inicio: '06:00', hora_fin: '14:00', programaciones_vigentes: 2 }],
    });
    const res = await request(app).put('/api/admin/turnos/1').set(admin()).send({ hora_inicio: '05:00' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Turno en uso');
    expect(res.body.programaciones_vigentes).toBe(2);
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('sí deja cambiar el nombre de un turno con programaciones vigentes', async () => {
    const turno = { id: 1, nombre: 'Mañana', hora_inicio: '06:00', hora_fin: '14:00', programaciones_vigentes: 2 };
    query
      .mockResolvedValueOnce({ rows: [turno] })
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce({ rows: [{ ...turno, nombre: 'Mañana larga' }] });
    const res = await request(app).put('/api/admin/turnos/1').set(admin()).send({ nombre: 'Mañana larga', hora_inicio: '06:00' });
    expect(res.status).toBe(200);
  });

  it('DELETE desactiva el turno sin borrarlo', async () => {
    query.mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValueOnce({ rows: [{ id: 4, activo: false }] });
    const res = await request(app).delete('/api/admin/turnos/4').set(admin());
    expect(res.status).toBe(200);
    expect(query.mock.calls[0][0]).toMatch(/^UPDATE turnos SET activo/);
  });
});

describe('Validación de datos de la programación (RF-19)', () => {
  const crear = (cuerpo) => request(app).post('/api/admin/programaciones').set(admin()).send(cuerpo);

  it.each([
    [{ ...VALIDA, ruta_id: undefined }, 'ruta'],
    [{ ...VALIDA, vehiculo_id: 'abc' }, 'vehículo'],
    [{ ...VALIDA, fecha_inicio: '2026-02-30' }, 'no es una fecha válida'],
    [{ ...VALIDA, fecha_fin: '31/12/2026' }, 'AAAA-MM-DD'],
    [{ ...VALIDA, dias_semana: [] }, 'al menos un día'],
    [{ ...VALIDA, dias_semana: [0, 1] }, 'del 1 (lunes) al 7 (domingo)'],
    [{ ...VALIDA, dias_semana: [1.5] }, 'del 1 (lunes) al 7 (domingo)'],
    [{ ...VALIDA, dias_semana: 'lunes' }, 'lista'],
    [{ ...VALIDA, fecha_inicio: '2026-12-31', fecha_fin: '2026-12-14' }, 'no puede ser anterior'],
    [{ ...VALIDA, fecha_fin: '2028-01-01' }, 'como máximo'],
    [{ ...VALIDA, fecha_fin: '2026-12-15', dias_semana: [5] }, 'nunca se ejecutaría'],
  ])('rechaza datos inválidos (%#)', async (cuerpo, texto) => {
    const res = await crear(cuerpo);
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toContain(texto);
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('rechaza el año 0000 y los id que no caben en la base con 400, sin consultarla', async () => {
    const fecha = await request(app)
      .post('/api/admin/programaciones')
      .set(admin())
      .send({ ...VALIDA, fecha_inicio: '0000-01-01' });
    expect(fecha.status).toBe(400);

    const vehiculo = await request(app)
      .post('/api/admin/programaciones')
      .set(admin())
      .send({ ...VALIDA, vehiculo_id: 3000000000 });
    expect(vehiculo.status).toBe(400);

    expect((await request(app).get('/api/admin/programaciones/3000000000').set(admin())).status).toBe(400);
    expect((await request(app).get('/api/admin/turnos/3000000000').set(admin())).status).toBe(400);
    expect(pool.connect).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it('rechaza un filtro de fecha imposible', async () => {
    const res = await request(app).get('/api/admin/programaciones?fecha=2026-13-01').set(admin());
    expect(res.status).toBe(400);
  });

  it('rechaza una edición vacía', async () => {
    const res = await request(app).patch('/api/admin/programaciones/1').set(admin()).send({});
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/al menos un campo/);
  });

  it('el filtro fecha usa el día de la semana ISO', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/api/admin/programaciones?fecha=2026-12-14&estado=programada').set(admin());
    expect(res.status).toBe(200);
    expect(query.mock.calls[0][0]).toContain('ISODOW');
    expect(query.mock.calls[0][1]).toEqual(['programada', '2026-12-14']);
  });
});

describe('Crear programación en una transacción (RF-19)', () => {
  it('guarda la programación y sus días entre BEGIN y COMMIT', async () => {
    const cliente = crearCliente();
    const res = await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    expect(res.status).toBe(201);
    expect(res.body.datos.placa).toBe('TUR103');
    expect(cliente.sentencias[0]).toBe('BEGIN');
    expect(cliente.sentencias.at(-1)).toBe('COMMIT');
    const insertDias = cliente.query.mock.calls.find(([sql]) => sql.startsWith('INSERT INTO programacion_dias'));
    expect(insertDias[1]).toEqual([9, [1, 3, 5]]);
    expect(cliente.release).toHaveBeenCalled();
  });

  it('bloquea el vehículo y el conductor con FOR UPDATE', async () => {
    const cliente = crearCliente();
    await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    const sqls = cliente.query.mock.calls.map(([sql]) => sql);
    expect(sqls.find((s) => s.includes('FROM vehiculos'))).toContain('FOR UPDATE');
    expect(sqls.find((s) => s.includes('FROM conductores'))).toContain('FOR UPDATE');
  });

  it('hace ROLLBACK si falla guardar los días (no queda una programación a medias)', async () => {
    const cliente = crearCliente({ fallarDias: true });
    const res = await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    expect(res.status).toBe(500);
    expect(cliente.sentencias).toContain('ROLLBACK');
    expect(cliente.sentencias).not.toContain('COMMIT');
    expect(cliente.release).toHaveBeenCalled();
  });
});

describe('Reglas de RF-20: qué no se puede programar', () => {
  it.each([
    [{ vehiculo: { id: 4, placa: 'TUR104', estado: 'mantenimiento', activo: true } }, 'vehiculo_id', 'en mantenimiento'],
    [{ vehiculo: { id: 5, placa: 'TUR105', estado: 'fuera_de_servicio', activo: true } }, 'vehiculo_id', 'fuera de servicio'],
    [{ vehiculo: { id: 6, placa: 'TUR106', estado: 'disponible', activo: false } }, 'vehiculo_id', 'desactivado'],
    [{ conductor: { id: 4, nombre: 'Wilson Valencia Cuero', estado: 'inactivo' } }, 'conductor_id', 'inactivo'],
    [{ ruta: { id: 3, nombre: 'Ruta 3', estado: 'suspendida', tiene_trazado: true } }, 'ruta_id', 'suspendida'],
    [{ ruta: { id: 4, nombre: 'Ruta 4', estado: 'activa', tiene_trazado: false } }, 'ruta_id', 'no tiene trazado'],
    [{ turno: { id: 4, nombre: 'Refuerzo', activo: false } }, 'turno_id', 'desactivado'],
  ])('responde 422 (%#)', async (cambios, campo, texto) => {
    const cliente = crearCliente(cambios);
    const res = await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('No se puede programar');
    expect(res.body.campo).toBe(campo);
    expect(res.body.mensaje).toContain(texto);
    expect(cliente.sentencias).toContain('ROLLBACK');
    expect(cliente.sentencias.some((s) => s.startsWith('INSERT INTO programaciones'))).toBe(false);
  });

  it('devuelve todos los motivos a la vez', async () => {
    crearCliente({
      vehiculo: { id: 4, placa: 'TUR104', estado: 'mantenimiento', activo: true },
      conductor: { id: 4, nombre: 'Wilson Valencia Cuero', estado: 'inactivo' },
    });
    const res = await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    expect(res.body.motivos.map((m) => m.campo)).toEqual(['vehiculo_id', 'conductor_id']);
  });

  it('el vehículo en servicio sí se puede programar', async () => {
    crearCliente({ vehiculo: { id: 3, placa: 'TUR103', estado: 'en_servicio', activo: true } });
    const res = await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    expect(res.status).toBe(201);
  });

  it('responde 400 si el vehículo no existe', async () => {
    crearCliente({ vehiculo: null });
    const res = await request(app).post('/api/admin/programaciones').set(admin()).send({ ...VALIDA, vehiculo_id: 999 });
    expect(res.status).toBe(400);
    expect(res.body.campo).toBe('vehiculo_id');
    expect(res.body.mensaje).toContain('999');
  });
});

describe('Conflictos de RF-21', () => {
  const CONFLICTO = {
    ...DETALLE,
    tipo: 'vehiculo',
    id: 1,
    placa: 'TUR101',
    turno: 'Mañana',
    hora_inicio: '06:00',
    hora_fin: '14:00',
    fecha_inicio: '2026-12-01',
    fecha_fin: '2026-12-20',
    dias_semana: [1, 3, 5],
  };

  it('responde 409 con la advertencia y el detalle del cruce', async () => {
    const cliente = crearCliente({ conflictos: [CONFLICTO] });
    const res = await request(app)
      .post('/api/admin/programaciones')
      .set(admin())
      .send({ ...VALIDA, vehiculo_id: 1, dias_semana: [1, 2] });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Conflicto de programación');
    expect(res.body.campo).toBe('vehiculo_id');
    expect(res.body.conflictos[0]).toMatchObject({
      tipo: 'vehiculo',
      programacion_id: 1,
      dias_en_comun: [1],
      cruce_desde: '2026-12-14',
      cruce_hasta: '2026-12-20',
    });
    expect(res.body.mensaje).toContain('El vehículo TUR101 ya está programado');
    expect(res.body.mensaje).toContain('Se cruzan los lunes entre 2026-12-14 y 2026-12-20');
    expect(cliente.sentencias).toContain('ROLLBACK');
  });

  it('envía a la función de conflictos los días como smallint[] y sin id a ignorar', async () => {
    const cliente = crearCliente();
    await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    const [sql, parametros] = cliente.query.mock.calls.find(([s]) => s.includes('fn_conflictos_programacion'));
    expect(sql).toContain('$6::smallint[]');
    expect(parametros).toEqual([3, 3, 2, '2026-12-14', '2026-12-31', [1, 3, 5], null]);
  });

  it('marca el campo conductor_id cuando el cruce es del conductor', async () => {
    crearCliente({ conflictos: [{ ...CONFLICTO, tipo: 'conductor', conductor: 'Carlos Andrés Mosquera Rivas' }] });
    const res = await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    expect(res.body.campo).toBe('conductor_id');
    expect(res.body.mensaje).toContain('El conductor Carlos Andrés Mosquera Rivas');
  });

  it('cuenta los conflictos cuando hay más de uno', async () => {
    crearCliente({ conflictos: [CONFLICTO, { ...CONFLICTO, tipo: 'conductor', id: 2 }] });
    const res = await request(app).post('/api/admin/programaciones').set(admin()).send(VALIDA);
    expect(res.body.conflictos).toHaveLength(2);
    expect(res.body.mensaje).toContain('Hay 2 conflictos en total.');
  });

  it('no da conflicto si el día en común no cae en las fechas que comparten', async () => {
    // La otra programación tiene los lunes del 1 al 16 de diciembre y la nueva los lunes del 15 al 31.
    // Solo comparten el martes 15 y el miércoles 16, así que nunca coinciden en un lunes.
    const cliente = crearCliente({
      conflictos: [{ ...CONFLICTO, fecha_inicio: '2026-12-01', fecha_fin: '2026-12-16', dias_semana: [1] }],
    });
    const res = await request(app)
      .post('/api/admin/programaciones')
      .set(admin())
      .send({ ...VALIDA, vehiculo_id: 1, fecha_inicio: '2026-12-15', fecha_fin: '2026-12-31', dias_semana: [1] });
    expect(res.status).toBe(201);
    expect(cliente.sentencias).toContain('COMMIT');
  });

  it('verificar devuelve 200 con el conflicto y no guarda nada', async () => {
    const cliente = crearCliente({ conflictos: [CONFLICTO] });
    const res = await request(app).post('/api/admin/programaciones/verificar').set(admin()).send(VALIDA);
    expect(res.status).toBe(200);
    expect(res.body.datos.se_puede_programar).toBe(false);
    expect(res.body.datos.conflictos).toHaveLength(1);
    expect(cliente.sentencias.some((s) => s.startsWith('INSERT'))).toBe(false);
  });
});

describe('Editar, cancelar y desactivar (RF-19)', () => {
  const ACTUAL = {
    id: 9,
    ruta_id: 1,
    vehiculo_id: 3,
    conductor_id: 3,
    turno_id: 2,
    estado: 'programada',
    fecha_inicio: '2026-12-14',
    fecha_fin: '2026-12-31',
    dias_semana: [1, 3, 5],
  };

  it('al editar ignora la misma programación al buscar conflictos', async () => {
    const cliente = crearCliente({ actual: ACTUAL });
    const res = await request(app).patch('/api/admin/programaciones/9').set(admin()).send({ dias_semana: [2, 4] });
    expect(res.status).toBe(200);
    const [, parametros] = cliente.query.mock.calls.find(([s]) => s.includes('fn_conflictos_programacion'));
    expect(parametros.at(-1)).toBe(9);
    expect(parametros[5]).toEqual([2, 4]);
  });

  it('no revisa conflictos si solo cambia la ruta', async () => {
    const cliente = crearCliente({ actual: ACTUAL });
    const res = await request(app).patch('/api/admin/programaciones/9').set(admin()).send({ ruta_id: 2 });
    expect(res.status).toBe(200);
    expect(cliente.query.mock.calls.some(([s]) => s.includes('fn_conflictos_programacion'))).toBe(false);
  });

  it('si cambian las fechas revisa también el vehículo aunque no cambie (RF-20)', async () => {
    crearCliente({ actual: ACTUAL, vehiculo: { id: 3, placa: 'TUR103', estado: 'fuera_de_servicio', activo: true } });
    const res = await request(app)
      .patch('/api/admin/programaciones/9')
      .set(admin())
      .send({ fecha_fin: '2027-06-30', dias_semana: [1, 2, 3, 4, 5, 6, 7] });
    expect(res.status).toBe(422);
    expect(res.body.campo).toBe('vehiculo_id');
  });

  it('si solo cambia la ruta no revisa el vehículo que no cambió', async () => {
    crearCliente({ actual: ACTUAL, vehiculo: { id: 3, placa: 'TUR103', estado: 'fuera_de_servicio', activo: true } });
    const res = await request(app).patch('/api/admin/programaciones/9').set(admin()).send({ ruta_id: 2 });
    expect(res.status).toBe(200);
  });

  it('revisa las fechas combinadas con lo guardado', async () => {
    crearCliente({ actual: ACTUAL });
    const res = await request(app).patch('/api/admin/programaciones/9').set(admin()).send({ fecha_fin: '2026-12-01' });
    expect(res.status).toBe(400);
    expect(res.body.campo).toBe('fecha_fin');
  });

  it('no deja editar una programación cancelada', async () => {
    crearCliente({ actual: { ...ACTUAL, estado: 'cancelada' } });
    const res = await request(app).put('/api/admin/programaciones/9').set(admin()).send({ fecha_fin: '2026-12-24' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Programación no editable');
  });

  it('responde 404 si la programación no existe', async () => {
    crearCliente({ actual: null });
    const res = await request(app).patch('/api/admin/programaciones/999').set(admin()).send({ ruta_id: 2 });
    expect(res.status).toBe(404);
  });

  it('cancelar cambia el estado sin validar de nuevo', async () => {
    const cliente = crearCliente({ actual: ACTUAL });
    const res = await request(app).patch('/api/admin/programaciones/9/estado').set(admin()).send({ estado: 'cancelada' });
    expect(res.status).toBe(200);
    expect(res.body.mensaje).toContain('cancelada');
    expect(cliente.query.mock.calls.some(([s]) => s.includes('fn_conflictos_programacion'))).toBe(false);
  });

  it('volver a programar repite RF-20 y RF-21', async () => {
    const cliente = crearCliente({
      actual: { ...ACTUAL, estado: 'cancelada' },
      vehiculo: { id: 3, placa: 'TUR103', estado: 'mantenimiento', activo: true },
    });
    const res = await request(app).patch('/api/admin/programaciones/9/estado').set(admin()).send({ estado: 'programada' });
    expect(res.status).toBe(422);
    expect(cliente.sentencias).toContain('ROLLBACK');
  });

  it('DELETE deja la programación inactiva, no la borra', async () => {
    const cliente = crearCliente({ actual: ACTUAL });
    const res = await request(app).delete('/api/admin/programaciones/9').set(admin());
    expect(res.status).toBe(200);
    const update = cliente.query.mock.calls.find(([s]) => s.startsWith('UPDATE programaciones SET estado'));
    expect(update[1]).toEqual(['inactiva', 9]);
    expect(cliente.query.mock.calls.some(([s]) => s.startsWith('DELETE FROM programaciones'))).toBe(false);
  });

  it('rechaza un estado desconocido', async () => {
    const res = await request(app).patch('/api/admin/programaciones/9/estado').set(admin()).send({ estado: 'borrada' });
    expect(res.status).toBe(400);
  });
});

describe('Funciones de apoyo de fechas y días', () => {
  it('calcula el día ISO (1 = lunes, 7 = domingo)', () => {
    expect(diaSemanaIso('2026-12-14')).toBe(1);
    expect(diaSemanaIso('2026-12-20')).toBe(7);
  });

  it('sabe si algún día elegido cae dentro del rango', () => {
    expect(algunDiaEnRango('2026-12-14', '2026-12-15', [2])).toBe(true);
    expect(algunDiaEnRango('2026-12-14', '2026-12-15', [5])).toBe(false);
    expect(algunDiaEnRango('2026-12-19', '2026-12-21', [1])).toBe(true);
    expect(algunDiaEnRango('2026-12-01', '2026-12-31', [7])).toBe(true);
  });

  it('nombra los días en español', () => {
    expect(nombrarDias([5, 1, 3])).toBe('lunes, miércoles y viernes');
    expect(nombrarDias([6])).toBe('sábado');
  });

  it('revisarFechasYDias devuelve el campo del problema', () => {
    expect(revisarFechasYDias({ fecha_inicio: '2026-12-14', fecha_fin: '2026-12-31', dias_semana: [1] })).toBeNull();
    expect(revisarFechasYDias({ fecha_inicio: '2026-12-31', fecha_fin: '2026-12-01', dias_semana: [1] }).campo).toBe('fecha_fin');
  });
});
