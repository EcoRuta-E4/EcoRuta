import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Comunidad: foro y jornadas (/api/comunidad, bloque E). Sin PostgreSQL: se simula la capa de datos.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';

process.env.JWT_SECRET = 'clave-de-prueba-comunidad';

const conToken = (id, rol = 'ciudadano', nombre = 'María Angulo') => ({
  Authorization: `Bearer ${jwt.sign({ id, nombre, correo: 'maria@correo.co', rol }, process.env.JWT_SECRET)}`,
});

const AUTORA = 11;
const OTRO = 12;

const PUBLICACION = {
  id: 4,
  categoria: 'consejo',
  titulo: 'Cómo separar el reciclaje en casa',
  usuario_id: AUTORA,
  creado_en: '2026-12-04T15:00:00Z',
  oculta: false,
  barrio_id: null,
  barrio_nombre: null,
  autor_nombre: 'María Angulo',
  total_comentarios: 1,
  extracto: 'Tres bolsas…',
  total: 1,
};

/** Base simulada: ciudadanos activos y una publicación (id 4) de la autora. */
const simularBase = () => {
  const borradas = [];
  query.mockImplementation(async (sql, params) => {
    if (/SELECT activo, correo_verificado_en FROM usuarios/.test(sql)) return { rows: [{ activo: true, correo_verificado_en: '2026-12-01T12:00:00Z' }] };
    if (/SELECT usuario_id FROM publicaciones/.test(sql)) return { rows: params[0] === 4 ? [{ usuario_id: AUTORA }] : [] };
    if (/SELECT usuario_id FROM comentarios/.test(sql)) return { rows: params[0] === 9 ? [{ usuario_id: OTRO }] : [] };
    if (/DELETE FROM (publicaciones|comentarios)/.test(sql)) {
      borradas.push(params[0]);
      return { rows: [] };
    }
    if (/INSERT INTO publicaciones/.test(sql)) return { rows: [{ id: 4 }] };
    if (/SELECT 1 FROM publicaciones/.test(sql)) return { rows: params[0] === 4 ? [{}] : [] };
    if (/INSERT INTO comentarios/.test(sql)) return { rows: [{ id: 30, contenido: params[2], creado_en: '2026-12-05T15:00:00Z' }] };
    if (/FROM comentarios c JOIN usuarios/.test(sql)) {
      return { rows: [{ id: 9, contenido: 'Muy útil', usuario_id: OTRO, creado_en: '2026-12-05T10:00:00Z', autor_nombre: 'Carlos Mosquera' }] };
    }
    if (/FROM publicaciones p/.test(sql)) return { rows: [{ ...PUBLICACION, contenido: 'Tres bolsas: aprovechables, orgánicos y no aprovechables.' }] };
    return { rows: [] };
  });
  return borradas;
};

beforeEach(() => {
  query.mockReset();
});

describe('Foro', () => {
  it('la autora borra su publicación y otra persona recibe 403', async () => {
    const borradas = simularBase();

    const ajeno = await request(app).delete('/api/comunidad/publicaciones/4').set(conToken(OTRO));
    expect(ajeno.status).toBe(403);
    expect(ajeno.body.mensaje).toMatch(/Solo quien escribió/);
    expect(borradas).toEqual([]);

    const propia = await request(app).delete('/api/comunidad/publicaciones/4').set(conToken(AUTORA));
    expect(propia.status).toBe(200);
    expect(borradas).toEqual([4]);
  });

  it('borrar una publicación inexistente responde 404 y sin sesión 401', async () => {
    simularBase();
    expect((await request(app).delete('/api/comunidad/publicaciones/99').set(conToken(AUTORA))).status).toBe(404);
    expect((await request(app).delete('/api/comunidad/publicaciones/4')).status).toBe(401);
  });

  it('un comentario ajeno no se puede borrar (403); el propio sí', async () => {
    const borradas = simularBase();
    expect((await request(app).delete('/api/comunidad/comentarios/9').set(conToken(AUTORA))).status).toBe(403);
    expect((await request(app).delete('/api/comunidad/comentarios/9').set(conToken(OTRO))).status).toBe(200);
    expect(borradas).toEqual([9]);
  });

  it('crea una publicación con texto limpio (201)', async () => {
    simularBase();
    const res = await request(app)
      .post('/api/comunidad/publicaciones')
      .set(conToken(AUTORA))
      .send({ categoria: 'consejo', titulo: '  Cómo   separar el reciclaje en casa ', contenido: 'Tres bolsas:\n\n\n\naprovechables, orgánicos.  ' });
    expect(res.status).toBe(201);
    const params = query.mock.calls.find(([sql]) => /INSERT INTO publicaciones/.test(sql))[1];
    expect(params).toEqual([AUTORA, null, 'consejo', 'Cómo separar el reciclaje en casa', 'Tres bolsas:\n\naprovechables, orgánicos.']);
    expect(res.body.datos).toMatchObject({ autorNombre: 'María A.', esMia: true });
  });

  it('valida los límites de título, contenido y comentario', async () => {
    simularBase();
    const corta = await request(app)
      .post('/api/comunidad/publicaciones')
      .set(conToken(AUTORA))
      .send({ categoria: 'consejo', titulo: 'Hola', contenido: 'corto' });
    expect(corta.status).toBe(400);
    expect(corta.body.detalles.map((d) => d.campo)).toEqual(expect.arrayContaining(['titulo', 'contenido']));

    const comentario = await request(app).post('/api/comunidad/publicaciones/4/comentarios').set(conToken(OTRO)).send({ contenido: ' x ' });
    expect(comentario.status).toBe(400);
    expect(comentario.body.mensaje).toMatch(/entre 2 y 1000/);
  });

  it('comentar responde 201 con el nombre corto del autor', async () => {
    simularBase();
    const res = await request(app)
      .post('/api/comunidad/publicaciones/4/comentarios')
      .set(conToken(OTRO, 'ciudadano', 'Carlos Andrés Mosquera Rivas'))
      .send({ contenido: 'Gracias por el consejo' });
    expect(res.status).toBe(201);
    expect(res.body.datos).toMatchObject({ autorNombre: 'Carlos M.', esMio: true, contenido: 'Gracias por el consejo' });
  });

  it('el detalle trae los comentarios sin correo ni ids de usuario', async () => {
    simularBase();
    const res = await request(app).get('/api/comunidad/publicaciones/4');
    expect(res.status).toBe(200);
    expect(res.body.datos.comentarios).toEqual([
      { id: 9, contenido: 'Muy útil', autorNombre: 'Carlos M.', esMio: false, creadoEn: '2026-12-05T10:00:00Z' },
    ]);
    expect(JSON.stringify(res.body)).not.toMatch(/usuario_id|usuarioId|correo|Mosquera|Angulo/);
  });

  it('la lista es pública y excluye las ocultas', async () => {
    simularBase();
    const res = await request(app).get('/api/comunidad/publicaciones?categoria=consejo');
    expect(res.status).toBe(200);
    expect(res.body.datos.elementos[0]).toMatchObject({ id: 4, totalComentarios: 1, esMia: false });
    expect(query.mock.calls[0][0]).toMatch(/NOT p\.oculta/);
  });
});

describe('Jornadas', () => {
  it('lista las próximas con fecha y hora en texto', async () => {
    query.mockResolvedValue({
      rows: [{ id: 1, titulo: 'Minga de reciclaje', descripcion: 'Traer guantes', fecha: '2026-12-12', hora_inicio: '08:00', lugar: 'Parque', barrio_id: null, asistentes: 3, yo_asisto: false }],
    });
    const res = await request(app).get('/api/comunidad/jornadas');
    expect(res.status).toBe(200);
    expect(res.body.datos[0]).toEqual({
      id: 1,
      titulo: 'Minga de reciclaje',
      descripcion: 'Traer guantes',
      fecha: '2026-12-12',
      horaInicio: '08:00',
      lugar: 'Parque',
      barrio: null,
      asistentes: 3,
      yoAsisto: false,
    });
    expect(query.mock.calls[0][0]).toMatch(/j\.fecha >= \$1/);
  });

  it('marcar "Asistiré" dos veces no duplica', async () => {
    const asistentes = new Set();
    query.mockImplementation(async (sql, params) => {
      if (/SELECT activo/.test(sql)) return { rows: [{ activo: true, correo_verificado_en: '2026-12-01T12:00:00Z' }] };
      if (/SELECT 1 FROM jornadas/.test(sql)) return { rows: [{}] };
      if (/INSERT INTO jornada_asistentes/.test(sql)) {
        asistentes.add(params[1]);
        return { rows: [] };
      }
      if (/BOOL_OR/.test(sql)) return { rows: [{ asistentes: asistentes.size, yo_asisto: true }] };
      return { rows: [] };
    });
    await request(app).post('/api/comunidad/jornadas/1/asistencia').set(conToken(AUTORA));
    const res = await request(app).post('/api/comunidad/jornadas/1/asistencia').set(conToken(AUTORA));
    expect(res.status).toBe(200);
    expect(res.body.datos).toEqual({ asistentes: 1, yoAsisto: true });
  });
});
