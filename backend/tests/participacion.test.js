import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Moderación del panel ciudadano (/api/admin/participacion, bloque F). Sin PostgreSQL: se simula la capa de datos.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';

process.env.JWT_SECRET = 'clave-de-prueba-participacion';

const ADMIN_ID = 1;
const comoAdmin = { Authorization: `Bearer ${jwt.sign({ id: ADMIN_ID, nombre: 'Victor', correo: 'admin@ecoruta.co', rol: 'admin' }, process.env.JWT_SECRET)}` };
const comoCiudadano = { Authorization: `Bearer ${jwt.sign({ id: 7, nombre: 'Carlos', correo: 'c@c.co', rol: 'ciudadano' }, process.env.JWT_SECRET)}` };

/** Base simulada con una denuncia (id 3) y su historial en memoria. */
const simularDenuncia = (estadoInicial = 'pendiente') => {
  const denuncia = { id: 3, estado: estadoInicial, respuesta: null, oculta: false };
  const historial = [{ estado: 'pendiente', comentario: 'Denuncia recibida.', usuario_id: null }];
  query.mockImplementation(async (sql, p) => {
    if (/SELECT estado FROM denuncias/.test(sql)) return { rows: p[0] === 3 ? [{ estado: denuncia.estado }] : [] };
    if (/WITH cambio AS/.test(sql)) {
      // Reproduce el UPDATE + INSERT del historial con los mismos parámetros que manda el servicio
      const [, estado, conRespuesta, respuesta, oculta, adminId, registrar] = p;
      if (estado) denuncia.estado = estado;
      if (conRespuesta) denuncia.respuesta = respuesta || null;
      if (oculta !== null) denuncia.oculta = oculta;
      if (registrar) historial.push({ estado: denuncia.estado, comentario: respuesta || null, usuario_id: adminId });
      return { rows: [{ id: 3, estado: denuncia.estado }] };
    }
    if (/FROM denuncia_historial h/.test(sql)) {
      return {
        rows: historial.map((h) => ({ ...h, creado_en: '2026-12-05T15:00:00Z', admin_nombre: h.usuario_id ? 'Victor' : null })),
      };
    }
    return { rows: [] };
  });
  return { denuncia, historial };
};

beforeEach(() => {
  query.mockReset();
});

describe('PATCH /api/admin/participacion/denuncias/:id', () => {
  it('el admin cambia el estado y queda en el historial con su respuesta', async () => {
    const { denuncia, historial } = simularDenuncia('pendiente');

    const res = await request(app)
      .patch('/api/admin/participacion/denuncias/3')
      .set(comoAdmin)
      .send({ estado: 'en_revision', respuesta: '  Ya enviamos una cuadrilla.  ' });

    expect(res.status).toBe(200);
    expect(denuncia.estado).toBe('en_revision');
    expect(denuncia.respuesta).toBe('Ya enviamos una cuadrilla.');
    expect(historial).toHaveLength(2);
    expect(historial[1]).toEqual({ estado: 'en_revision', comentario: 'Ya enviamos una cuadrilla.', usuario_id: ADMIN_ID });
    expect(res.body.datos.historial.at(-1)).toMatchObject({ estado: 'en_revision', por: 'Victor' });
  });

  it('rechaza un salto de estado no permitido (409)', async () => {
    simularDenuncia('pendiente');
    const res = await request(app).patch('/api/admin/participacion/denuncias/3').set(comoAdmin).send({ estado: 'atendida' });
    expect(res.status).toBe(409);
    expect(res.body.mensaje).toMatch(/pendiente solo puede pasar a en revisión o rechazada/);
  });

  it('ocultar no cambia el estado ni agrega historial', async () => {
    const { denuncia, historial } = simularDenuncia('en_revision');
    const res = await request(app).patch('/api/admin/participacion/denuncias/3').set(comoAdmin).send({ oculta: true });
    expect(res.status).toBe(200);
    expect(denuncia).toMatchObject({ oculta: true, estado: 'en_revision' });
    expect(historial).toHaveLength(1);
  });

  it('valida el cuerpo y responde 404 si no existe', async () => {
    simularDenuncia();
    expect((await request(app).patch('/api/admin/participacion/denuncias/3').set(comoAdmin).send({})).status).toBe(400);
    expect((await request(app).patch('/api/admin/participacion/denuncias/3').set(comoAdmin).send({ estado: 'cerrada' })).status).toBe(400);
    expect((await request(app).patch('/api/admin/participacion/denuncias/99').set(comoAdmin).send({ oculta: true })).status).toBe(404);
  });

  it('un ciudadano recibe 403', async () => {
    const res = await request(app).patch('/api/admin/participacion/denuncias/3').set(comoCiudadano).send({ oculta: true });
    expect(res.status).toBe(403);
  });
});

describe('Ciudadanos, foro y jornadas', () => {
  it('solo cambia cuentas con rol ciudadano', async () => {
    query.mockResolvedValue({ rows: [] });
    const res = await request(app).patch('/api/admin/participacion/ciudadanos/1').set(comoAdmin).send({ activo: false });
    expect(res.status).toBe(404);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toMatch(/rol = 'ciudadano'/);
    expect(params).toEqual([1, false]);
  });

  it('desactiva un ciudadano', async () => {
    query.mockResolvedValue({ rows: [{ id: 7, nombre: 'Carlos', activo: false }] });
    const res = await request(app).patch('/api/admin/participacion/ciudadanos/7').set(comoAdmin).send({ activo: false });
    expect(res.status).toBe(200);
    expect(res.body.mensaje).toBe('Cuenta desactivada.');
  });

  it('oculta una publicación y un comentario', async () => {
    query.mockImplementation(async (sql) =>
      /UPDATE publicaciones/.test(sql) ? { rows: [{ id: 4, oculta: true }] } : { rows: [{ id: 9, oculto: true }] }
    );
    expect((await request(app).patch('/api/admin/participacion/publicaciones/4').set(comoAdmin).send({ oculta: true })).body.mensaje).toBe('Publicación oculta.');
    expect((await request(app).patch('/api/admin/participacion/comentarios/9').set(comoAdmin).send({ oculta: true })).body.mensaje).toBe('Comentario oculto.');
  });

  it('crea una jornada validando fecha y hora', async () => {
    const mala = await request(app)
      .post('/api/admin/participacion/jornadas')
      .set(comoAdmin)
      .send({ titulo: 'Hola', descripcion: 'corta', fecha: '12/12/2026', horaInicio: '8am', lugar: 'P' });
    expect(mala.status).toBe(400);
    expect(mala.body.detalles.map((d) => d.campo)).toEqual(expect.arrayContaining(['titulo', 'descripcion', 'fecha', 'horaInicio', 'lugar']));

    query.mockImplementation(async (sql) => {
      if (/INSERT INTO jornadas/.test(sql)) return { rows: [{ id: 5 }] };
      return { rows: [{ id: 5, titulo: 'Minga de reciclaje', descripcion: 'Traer material limpio', fecha: '2026-12-19', hora_inicio: '09:00', lugar: 'Parque', barrio_id: null, asistentes: 0 }] };
    });
    const buena = await request(app)
      .post('/api/admin/participacion/jornadas')
      .set(comoAdmin)
      .send({ titulo: 'Minga de reciclaje', descripcion: 'Traer material limpio', fecha: '2026-12-19', horaInicio: '09:00', lugar: 'Parque' });
    expect(buena.status).toBe(201);
    expect(buena.body.datos).toMatchObject({ id: 5, fecha: '2026-12-19', horaInicio: '09:00' });
    const params = query.mock.calls.find(([sql]) => /INSERT INTO jornadas/.test(sql))[1];
    expect(params.at(-1)).toBe(ADMIN_ID);
  });
});
