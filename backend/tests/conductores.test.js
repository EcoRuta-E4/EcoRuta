import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Simula la capa de datos para probar sin PostgreSQL.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';
import { CATEGORIAS_LICENCIA } from '../src/modules/conductores/conductores.schema.js';

process.env.JWT_SECRET = 'clave-de-prueba-conductores';

const tokenDe = (rol = 'admin') =>
  jwt.sign({ id: 1, nombre: 'Admin Prueba', correo: 'admin@ecoruta.co', rol }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
const admin = () => `Bearer ${tokenDe('admin')}`;

const FILA = {
  id: 1,
  nombres: 'Carlos Andrés',
  apellidos: 'Mosquera Rivas',
  documento: '1111111101',
  telefono: '3000000001',
  numero_licencia: 'LIC-0001',
  categoria_licencia: 'C2',
  vencimiento_licencia: '2028-05-30',
  estado: 'activo',
  creado_en: '2026-11-28T05:00:00.000Z',
};

const VALIDO = {
  nombres: 'María',
  apellidos: 'Riascos Hurtado',
  documento: '1111111199',
  telefono: '3001234567',
  numero_licencia: 'LIC0099',
  categoria_licencia: 'C3',
  vencimiento_licencia: '2029-03-15',
};

// Respuesta de la revisión de repetidos (buscarDatoRepetido): sin repetidos por defecto.
const sinRepetidos = { rows: [{ documento: false, numero_licencia: false }] };

beforeEach(() => {
  query.mockReset();
});

describe('Seguridad en /api/admin/conductores (RF-04)', () => {
  it.each([
    ['get', '/api/admin/conductores'],
    ['get', '/api/admin/conductores/1'],
    ['post', '/api/admin/conductores'],
    ['put', '/api/admin/conductores/1'],
    ['patch', '/api/admin/conductores/1'],
    ['patch', '/api/admin/conductores/1/estado'],
    ['delete', '/api/admin/conductores/1'],
  ])('%s %s responde 401 sin token y no consulta la base', async (metodo, ruta) => {
    const res = await request(app)[metodo](ruta);
    expect(res.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it('responde 403 si el usuario no es administrador', async () => {
    const res = await request(app)
      .post('/api/admin/conductores')
      .set('Authorization', `Bearer ${tokenDe('ciudadano')}`)
      .send(VALIDO);
    expect(res.status).toBe(403);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('GET /api/admin/conductores (RF-10)', () => {
  it('lista activos e inactivos por defecto, ordenados por nombre, con la fecha como AAAA-MM-DD', async () => {
    query.mockResolvedValue({ rows: [FILA, { ...FILA, id: 4, estado: 'inactivo' }] });

    const res = await request(app).get('/api/admin/conductores').set('Authorization', admin());

    expect(res.status).toBe(200);
    expect(res.body.datos).toHaveLength(2);
    expect(res.body.datos[0].vencimiento_licencia).toBe('2028-05-30');
    const [sql, params] = query.mock.calls[0];
    // Sin filtros no hay WHERE del listado (la subconsulta de la foto tiene el suyo, dentro de la línea)
    expect(sql).not.toMatch(/^\s*WHERE/m);
    expect(sql).toMatch(/TO_CHAR\(vencimiento_licencia, 'YYYY-MM-DD'\)/);
    expect(sql).toMatch(/ORDER BY nombres, apellidos, id/);
    expect(params).toEqual([]);
  });

  it('aplica estado, categoría y búsqueda con parámetros ($1, $2, $3)', async () => {
    query.mockResolvedValue({ rows: [FILA] });

    const res = await request(app)
      .get('/api/admin/conductores?estado=activo&categoria=c2&buscar=Mosquera')
      .set('Authorization', admin());

    expect(res.status).toBe(200);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toMatch(/WHERE estado = \$1 AND categoria_licencia = \$2 AND \(\(nombres \|\| ' ' \|\| apellidos\) ILIKE \$3/);
    expect(params).toEqual(['activo', 'C2', '%Mosquera%']);
  });

  it('estado=todos no filtra por estado', async () => {
    query.mockResolvedValue({ rows: [] });
    await request(app).get('/api/admin/conductores?estado=todos').set('Authorization', admin());
    expect(query.mock.calls[0][0]).not.toMatch(/^\s*WHERE/m);
  });

  it.each(['estado=suspendido', 'categoria=D1', "estado=activo'%20OR%201=1"])(
    'rechaza el filtro inválido (%s) con 400 sin consultar la base',
    async (consulta) => {
      const res = await request(app).get(`/api/admin/conductores?${consulta}`).set('Authorization', admin());
      expect(res.status).toBe(400);
      expect(res.body.mensaje).toBeTruthy();
      expect(query).not.toHaveBeenCalled();
    }
  );
});

describe('GET /api/admin/conductores/:id (RF-10)', () => {
  it('devuelve el conductor', async () => {
    query.mockResolvedValue({ rows: [FILA] });
    const res = await request(app).get('/api/admin/conductores/1').set('Authorization', admin());
    expect(res.status).toBe(200);
    expect(res.body.datos.documento).toBe('1111111101');
    expect(query).toHaveBeenCalledWith(expect.stringMatching(/WHERE id = \$1/), [1]);
  });

  it('responde 404 con mensaje en español si no existe', async () => {
    query.mockResolvedValue({ rows: [] });
    const res = await request(app).get('/api/admin/conductores/999').set('Authorization', admin());
    expect(res.status).toBe(404);
    expect(res.body.mensaje).toBe('No existe un conductor registrado con ese identificador.');
  });

  it('rechaza un id que no es número con 400', async () => {
    const res = await request(app).get('/api/admin/conductores/abc').set('Authorization', admin());
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('POST /api/admin/conductores (RF-10, RF-11, RF-12)', () => {
  it('registra con 201, normaliza documento, licencia, categoría y teléfono, y usa estado activo por defecto', async () => {
    query.mockResolvedValueOnce(sinRepetidos).mockResolvedValueOnce({ rows: [{ ...FILA, id: 5 }] });

    const res = await request(app)
      .post('/api/admin/conductores')
      .set('Authorization', admin())
      .send({
        ...VALIDO,
        nombres: '  María ',
        documento: '1.111.111.199',
        numero_licencia: 'lic-0099',
        categoria_licencia: 'c3',
        telefono: '300 123 4567',
      });

    expect(res.status).toBe(201);
    expect(res.body.mensaje).toBe('Conductor registrado correctamente.');
    // Primera consulta: revisión de repetidos con los valores normalizados
    expect(query.mock.calls[0][1]).toEqual(['1111111199', 'LIC0099', null]);
    // Segunda consulta: INSERT con los valores normalizados
    expect(query.mock.calls[1][0]).toMatch(/INSERT INTO conductores/);
    expect(query.mock.calls[1][1]).toEqual([
      'María',
      'Riascos Hurtado',
      '1111111199',
      '3001234567',
      'LIC0099',
      'C3',
      '2029-03-15',
      'activo',
    ]);
  });

  it.each(CATEGORIAS_LICENCIA)('acepta la categoría %s', async (categoria) => {
    query.mockResolvedValueOnce(sinRepetidos).mockResolvedValueOnce({ rows: [{ ...FILA, categoria_licencia: categoria }] });
    const res = await request(app)
      .post('/api/admin/conductores')
      .set('Authorization', admin())
      .send({ ...VALIDO, categoria_licencia: categoria });
    expect(res.status).toBe(201);
  });

  it('responde 409 con campo "documento" si la cédula ya existe (aunque se escriba con puntos)', async () => {
    query.mockResolvedValueOnce({ rows: [{ documento: true, numero_licencia: false }] });

    const res = await request(app)
      .post('/api/admin/conductores')
      .set('Authorization', admin())
      .send({ ...VALIDO, documento: '1.111.111.101' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: 'Documento duplicado', campo: 'documento' });
    expect(res.body.mensaje).toBe(
      'Ya existe un conductor registrado con el documento 1111111101. El documento no puede repetirse.'
    );
    expect(query).toHaveBeenCalledTimes(1); // no intenta el INSERT
  });

  it('responde 409 con campo "numero_licencia" si la licencia ya existe (LIC-0002 = lic0002)', async () => {
    query.mockResolvedValueOnce({ rows: [{ documento: false, numero_licencia: true }] });

    const res = await request(app)
      .post('/api/admin/conductores')
      .set('Authorization', admin())
      .send({ ...VALIDO, numero_licencia: 'lic0002' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: 'Licencia duplicada', campo: 'numero_licencia' });
    expect(res.body.mensaje).toMatch(/licencia LIC0002/);
  });

  it('si dos guardan al mismo tiempo, el UNIQUE de la base (23505) también responde 409 con el campo', async () => {
    const errorPg = new Error('duplicate key value violates unique constraint "conductores_numero_licencia_key"');
    errorPg.code = '23505';
    errorPg.constraint = 'conductores_numero_licencia_key';
    query.mockResolvedValueOnce(sinRepetidos).mockRejectedValueOnce(errorPg);

    const res = await request(app).post('/api/admin/conductores').set('Authorization', admin()).send(VALIDO);

    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('numero_licencia');
  });

  it.each([
    ['sin nombres', { nombres: undefined }, 'nombres'],
    ['nombres vacíos', { nombres: '   ' }, 'nombres'],
    ['sin apellidos', { apellidos: undefined }, 'apellidos'],
    ['sin documento', { documento: undefined }, 'documento'],
    ['documento con letras', { documento: '12ab345' }, 'documento'],
    ['documento muy corto', { documento: '1234' }, 'documento'],
    ['sin número de licencia', { numero_licencia: undefined }, 'numero_licencia'],
    ['licencia muy corta', { numero_licencia: 'A-1' }, 'numero_licencia'],
    ['categoría inexistente', { categoria_licencia: 'D1' }, 'categoria_licencia'],
    ['sin vencimiento', { vencimiento_licencia: undefined }, 'vencimiento_licencia'],
    ['fecha con otro formato', { vencimiento_licencia: '15/03/2029' }, 'vencimiento_licencia'],
    ['fecha que no existe', { vencimiento_licencia: '2027-02-30' }, 'vencimiento_licencia'],
    ['fecha fuera de rango', { vencimiento_licencia: '1990-01-01' }, 'vencimiento_licencia'],
    ['teléfono con letras', { telefono: 'tres cero cero' }, 'telefono'],
    ['estado inválido', { estado: 'suspendido' }, 'estado'],
  ])('rechaza la petición inválida (%s) con 400 y mensaje en español, sin consultar la base', async (_caso, cambio, campo) => {
    const res = await request(app)
      .post('/api/admin/conductores')
      .set('Authorization', admin())
      .send({ ...VALIDO, ...cambio });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Datos inválidos');
    expect(res.body.mensaje).toBeTruthy();
    expect(res.body.detalles).toEqual(expect.arrayContaining([expect.objectContaining({ campo })]));
    expect(query).not.toHaveBeenCalled();
  });

  it('acepta registrar sin teléfono (guarda null)', async () => {
    query.mockResolvedValueOnce(sinRepetidos).mockResolvedValueOnce({ rows: [FILA] });
    const res = await request(app)
      .post('/api/admin/conductores')
      .set('Authorization', admin())
      .send({ ...VALIDO, telefono: '' });
    expect(res.status).toBe(201);
    expect(query.mock.calls[1][1][3]).toBeNull();
  });

  it('responde 503 claro si la tabla no existe (faltan migraciones)', async () => {
    const errorPg = new Error('relation "conductores" does not exist');
    errorPg.code = '42P01';
    query.mockRejectedValueOnce(errorPg);
    const res = await request(app).post('/api/admin/conductores').set('Authorization', admin()).send(VALIDO);
    expect(res.status).toBe(503);
    expect(res.body.mensaje).toMatch(/npm run migrate up/);
  });
});

describe('PUT / PATCH /api/admin/conductores/:id (RF-10, RF-11, RF-12)', () => {
  it('actualiza solo los campos enviados y revisa repetidos excluyendo al mismo conductor', async () => {
    query.mockResolvedValueOnce(sinRepetidos).mockResolvedValueOnce({ rows: [{ ...FILA, telefono: '3009998877' }] });

    const res = await request(app)
      .put('/api/admin/conductores/1')
      .set('Authorization', admin())
      .send({ telefono: '300 999 8877', documento: '1111111101' });

    expect(res.status).toBe(200);
    expect(res.body.mensaje).toBe('Conductor actualizado correctamente.');
    expect(query.mock.calls[0][1]).toEqual(['1111111101', null, 1]); // excluye al conductor 1
    expect(query.mock.calls[1][0]).toMatch(/UPDATE conductores[\s\S]*SET documento = \$1, telefono = \$2[\s\S]*WHERE id = \$3/);
    expect(query.mock.calls[1][1]).toEqual(['1111111101', '3009998877', 1]);
  });

  it('si solo cambia el nombre, no revisa repetidos', async () => {
    query.mockResolvedValueOnce({ rows: [{ ...FILA, nombres: 'Carlos' }] });
    const res = await request(app).patch('/api/admin/conductores/1').set('Authorization', admin()).send({ nombres: 'Carlos' });
    expect(res.status).toBe(200);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0]).toMatch(/UPDATE conductores/);
  });

  it('responde 409 si el documento nuevo es de otro conductor', async () => {
    query.mockResolvedValueOnce({ rows: [{ documento: true, numero_licencia: false }] });
    const res = await request(app).put('/api/admin/conductores/1').set('Authorization', admin()).send({ documento: '1111111102' });
    expect(res.status).toBe(409);
    expect(res.body.campo).toBe('documento');
  });

  it('responde 404 si el conductor no existe', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).put('/api/admin/conductores/999').set('Authorization', admin()).send({ nombres: 'X' });
    expect(res.status).toBe(404);
  });

  it('rechaza el cuerpo vacío con 400', async () => {
    const res = await request(app).put('/api/admin/conductores/1').set('Authorization', admin()).send({});
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/al menos un campo/);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('Activar y desactivar sin borrar (RF-10)', () => {
  it('PATCH /:id/estado con inactivo desactiva y lo dice en el mensaje', async () => {
    query.mockResolvedValue({ rows: [{ ...FILA, estado: 'inactivo' }] });
    const res = await request(app)
      .patch('/api/admin/conductores/1/estado')
      .set('Authorization', admin())
      .send({ estado: 'inactivo' });
    expect(res.status).toBe(200);
    expect(res.body.mensaje).toMatch(/desactivado/);
    expect(query.mock.calls[0][0]).toMatch(/UPDATE conductores[\s\S]*SET estado = \$1/);
    expect(query.mock.calls[0][0]).not.toMatch(/DELETE/);
  });

  it('PATCH /:id/estado con activo lo activa', async () => {
    query.mockResolvedValue({ rows: [FILA] });
    const res = await request(app).patch('/api/admin/conductores/1/estado').set('Authorization', admin()).send({ estado: 'activo' });
    expect(res.status).toBe(200);
    expect(res.body.mensaje).toBe('Conductor activado correctamente.');
  });

  it('rechaza un estado inválido con 400', async () => {
    const res = await request(app).patch('/api/admin/conductores/1/estado').set('Authorization', admin()).send({ estado: 'borrado' });
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('DELETE /:id no borra: cambia el estado a inactivo', async () => {
    query.mockResolvedValue({ rows: [{ ...FILA, estado: 'inactivo' }] });
    const res = await request(app).delete('/api/admin/conductores/1').set('Authorization', admin());
    expect(res.status).toBe(200);
    expect(query.mock.calls[0][0]).toMatch(/UPDATE conductores/);
    expect(query.mock.calls[0][0]).not.toMatch(/DELETE FROM/);
    expect(query.mock.calls[0][1]).toEqual(['inactivo', 1]);
  });

  it('responde 404 al desactivar un conductor que no existe', async () => {
    query.mockResolvedValue({ rows: [] });
    const res = await request(app).patch('/api/admin/conductores/999/estado').set('Authorization', admin()).send({ estado: 'inactivo' });
    expect(res.status).toBe(404);
  });
});
