import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Puntos de recolección por barrio (ECO-19 / RF-17), sin PostgreSQL: la base se simula en memoria.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';

process.env.JWT_SECRET = 'clave-de-prueba-puntos';

const tokenDe = (rol) =>
  jwt.sign({ id: 1, nombre: 'Prueba', correo: 'admin@ecoruta.co', rol }, process.env.JWT_SECRET, { expiresIn: '1h' });
const admin = () => ({ Authorization: `Bearer ${tokenDe('admin')}` });

const URL = '/api/admin/barrios/84/puntos';
const nuevo = { nombre: 'Galería de Bellavista', referencia: 'Calle 1, sector comercial', latitud: 3.877904, longitud: -77.024978 };

/** Base simulada con las mismas reglas que las sentencias de puntos.service.js */
function simularBase() {
  const barrios = [
    { id: 84, nombre: 'Bella Vista', activo: true },
    { id: 90, nombre: 'Barrio Cerrado', activo: false },
  ];
  const puntos = [
    { id: 1, barrio_id: 84, nombre: 'Iglesia de Bellavista', referencia: null, latitud: 3.881063, longitud: -77.023963, activo: true },
    { id: 2, barrio_id: 84, nombre: 'Punto viejo', referencia: null, latitud: 3.88, longitud: -77.02, activo: false },
  ];
  query.mockImplementation(async (sql, p = []) => {
    if (/FROM barrios WHERE id = \$1/.test(sql)) return { rows: barrios.filter((b) => b.id === p[0]) };
    if (/SELECT 1 FROM puntos_recoleccion/.test(sql)) {
      const [barrioId, nombre, excluir] = p;
      const choca = puntos.some(
        (x) => x.barrio_id === barrioId && x.activo && x.nombre.toLowerCase() === nombre.toLowerCase() && x.id !== excluir
      );
      return { rows: choca ? [{}] : [] };
    }
    if (/INSERT INTO puntos_recoleccion/.test(sql)) {
      const punto = { id: puntos.length + 1, barrio_id: p[0], nombre: p[1], referencia: p[2], latitud: p[3], longitud: p[4], activo: true };
      puntos.push(punto);
      return { rows: [punto] };
    }
    if (/UPDATE puntos_recoleccion SET/.test(sql)) {
      const [barrioId, puntoId] = p.slice(-2);
      const punto = puntos.find((x) => x.barrio_id === barrioId && x.id === puntoId);
      if (!punto) return { rows: [] };
      const campos = [...sql.matchAll(/(\w+) = \$(\d+)/g)].filter(([, c]) => c !== 'barrio_id' && c !== 'id');
      for (const [, campo, n] of campos) punto[campo] = p[Number(n) - 1];
      return { rows: [punto] };
    }
    if (/WHERE barrio_id = \$1 AND id = \$2/.test(sql)) {
      return { rows: puntos.filter((x) => x.barrio_id === p[0] && x.id === p[1]) };
    }
    if (/WHERE barrio_id = \$1/.test(sql)) {
      let lista = puntos.filter((x) => x.barrio_id === p[0]);
      if (/activo = TRUE/.test(sql)) lista = lista.filter((x) => x.activo);
      if (/activo = FALSE/.test(sql)) lista = lista.filter((x) => !x.activo);
      return { rows: lista };
    }
    return { rows: [] };
  });
  return { puntos };
}

beforeEach(() => query.mockReset());

describe('Seguridad de /api/admin/barrios/:id/puntos (RF-04)', () => {
  it.each([
    ['get', URL],
    ['post', URL],
    ['patch', `${URL}/1`],
  ])('%s %s sin token responde 401', async (metodo, ruta) => {
    const res = await request(app)[metodo](ruta).send({});
    expect(res.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it('un usuario que no es administrador recibe 403', async () => {
    const res = await request(app).get(URL).set({ Authorization: `Bearer ${tokenDe('operador')}` });
    expect(res.status).toBe(403);
  });
});

describe('Listar puntos de un barrio', () => {
  it('por defecto devuelve solo los activos', async () => {
    simularBase();
    const res = await request(app).get(URL).set(admin());
    expect(res.status).toBe(200);
    expect(res.body.datos.map((x) => x.nombre)).toEqual(['Iglesia de Bellavista']);
  });

  it('con activo=todos incluye los desactivados', async () => {
    simularBase();
    const res = await request(app).get(`${URL}?activo=todos`).set(admin());
    expect(res.body.datos).toHaveLength(2);
  });

  it('un barrio que no existe responde 404', async () => {
    simularBase();
    const res = await request(app).get('/api/admin/barrios/999/puntos').set(admin());
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Barrio no encontrado');
  });

  it('un filtro activo desconocido responde 400', async () => {
    const res = await request(app).get(`${URL}?activo=quizas`).set(admin());
    expect(res.status).toBe(400);
  });
});

describe('Registrar un punto', () => {
  it('crea el punto con 201 y lo devuelve con coordenadas numéricas', async () => {
    const { puntos } = simularBase();
    const res = await request(app).post(URL).set(admin()).send(nuevo);
    expect(res.status).toBe(201);
    expect(res.body.mensaje).toBe('Punto registrado en Bella Vista.');
    expect(res.body.datos).toMatchObject({ nombre: 'Galería de Bellavista', latitud: 3.877904, longitud: -77.024978, activo: true });
    expect(puntos).toHaveLength(3);
  });

  it('limpia los espacios del nombre y deja la referencia vacía como null', async () => {
    simularBase();
    const res = await request(app).post(URL).set(admin()).send({ ...nuevo, nombre: '  Galería   de Bellavista ', referencia: '   ' });
    expect(res.status).toBe(201);
    expect(res.body.datos.nombre).toBe('Galería de Bellavista');
    expect(res.body.datos.referencia).toBeNull();
  });

  it('acepta coordenadas que llegan como texto', async () => {
    simularBase();
    const res = await request(app).post(URL).set(admin()).send({ ...nuevo, latitud: '3.877904', longitud: '-77.024978' });
    expect(res.status).toBe(201);
  });

  it('rechaza un nombre repetido en el mismo barrio, sin importar mayúsculas (409)', async () => {
    simularBase();
    const res = await request(app).post(URL).set(admin()).send({ ...nuevo, nombre: 'IGLESIA DE BELLAVISTA' });
    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('nombre');
  });

  it('permite reutilizar el nombre de un punto desactivado', async () => {
    simularBase();
    const res = await request(app).post(URL).set(admin()).send({ ...nuevo, nombre: 'Punto viejo' });
    expect(res.status).toBe(201);
  });

  it('no deja agregar puntos a un barrio desactivado (409)', async () => {
    simularBase();
    const res = await request(app).post('/api/admin/barrios/90/puntos').set(admin()).send(nuevo);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Barrio inactivo');
  });

  it.each([
    [{ ...nuevo, nombre: undefined }, 'El nombre del punto es obligatorio.'],
    [{ ...nuevo, nombre: 'ab' }, 'El nombre del punto debe tener al menos 3 caracteres.'],
    [{ ...nuevo, latitud: undefined }, 'La latitud es obligatoria y debe ser un número.'],
    [{ ...nuevo, longitud: 'abc' }, 'La longitud es obligatoria y debe ser un número.'],
    [{ ...nuevo, latitud: 4.71, longitud: -74.07 }, 'El punto debe quedar dentro del Distrito de Buenaventura.'],
    [{ ...nuevo, referencia: 'x'.repeat(201) }, 'La referencia no puede superar 200 caracteres.'],
  ])('rechaza datos inválidos con 400 y mensaje claro (%#)', async (cuerpo, mensaje) => {
    const res = await request(app).post(URL).set(admin()).send(cuerpo);
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toBe(mensaje);
    expect(query).not.toHaveBeenCalled();
  });

  it('si falta la tabla (migraciones sin correr) responde 503 con instrucciones', async () => {
    query.mockRejectedValueOnce(Object.assign(new Error('no existe'), { code: '42P01' }));
    const res = await request(app).get(URL).set(admin());
    expect(res.status).toBe(503);
    expect(res.body.mensaje).toMatch(/npm run migrate up/);
  });
});

describe('Editar, mover y desactivar un punto', () => {
  it('desactiva sin borrar', async () => {
    const { puntos } = simularBase();
    const res = await request(app).patch(`${URL}/1`).set(admin()).send({ activo: false });
    expect(res.status).toBe(200);
    expect(res.body.mensaje).toMatch(/Punto desactivado/);
    expect(puntos.find((x) => x.id === 1)).toMatchObject({ activo: false });
    expect(puntos).toHaveLength(2);
  });

  it('mueve el punto con latitud y longitud juntas', async () => {
    simularBase();
    const res = await request(app).patch(`${URL}/1`).set(admin()).send({ latitud: 3.8811, longitud: -77.024 });
    expect(res.status).toBe(200);
    expect(res.body.datos).toMatchObject({ latitud: 3.8811, longitud: -77.024 });
  });

  it('rechaza mover solo una coordenada', async () => {
    const res = await request(app).patch(`${URL}/1`).set(admin()).send({ latitud: 3.8811 });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toBe('Para mover el punto envía la latitud y la longitud juntas.');
  });

  it('rechaza una edición vacía', async () => {
    const res = await request(app).patch(`${URL}/1`).set(admin()).send({});
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/al menos un campo/);
  });

  it('un punto de otro barrio responde 404', async () => {
    simularBase();
    const res = await request(app).patch('/api/admin/barrios/84/puntos/77').set(admin()).send({ activo: false });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Punto no encontrado');
  });

  it('al reactivar revisa que el nombre no choque con otro punto activo', async () => {
    const { puntos } = simularBase();
    puntos.push({ id: 3, barrio_id: 84, nombre: 'Punto viejo', referencia: null, latitud: 3.879, longitud: -77.021, activo: true });
    const res = await request(app).patch(`${URL}/2`).set(admin()).send({ activo: true });
    expect(res.status).toBe(409);
  });

  it('renombrar al mismo nombre que ya tiene no es un duplicado', async () => {
    simularBase();
    const res = await request(app).patch(`${URL}/1`).set(admin()).send({ nombre: 'Iglesia de Bellavista', referencia: 'Frente al templo' });
    expect(res.status).toBe(200);
    expect(res.body.datos.referencia).toBe('Frente al templo');
  });
});
