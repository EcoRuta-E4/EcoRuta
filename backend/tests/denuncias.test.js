import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Denuncias ciudadanas (/api/denuncias, bloque D). Sin PostgreSQL: se simula la capa de datos.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';
import { revisarFoto } from '../src/modules/denuncias/foto.js';

process.env.JWT_SECRET = 'clave-de-prueba-denuncias';

const conToken = (rol = 'ciudadano', id = 7) => ({
  Authorization: `Bearer ${jwt.sign({ id, nombre: 'Carlos Mosquera', correo: 'carlos@correo.co', rol }, process.env.JWT_SECRET)}`,
});

// JPEG mínimo: firma FF D8 FF + relleno
const jpeg = (bytes = 2000) => {
  const b = Buffer.alloc(bytes, 0x11);
  b[0] = 0xff;
  b[1] = 0xd8;
  b[2] = 0xff;
  return b.toString('base64');
};

const DENUNCIA = {
  barrioId: 84,
  categoria: 'basura_acumulada',
  titulo: '  Basura acumulada en la Calle 4 ',
  descripcion: 'Bolsas abiertas junto al punto de recolección desde el sábado.',
  lat: 3.881,
  lng: -77.024,
};

const FILA = {
  id: 21,
  categoria: 'basura_acumulada',
  titulo: 'Basura acumulada en la Calle 4',
  descripcion: 'Bolsas abiertas junto al punto de recolección desde el sábado.',
  extracto: 'Bolsas abiertas…',
  estado: 'pendiente',
  respuesta_admin: null,
  barrio_id: 84,
  barrio_nombre: 'Bella Vista',
  latitud: '3.881000',
  longitud: '-77.024000',
  tiene_foto: true,
  apoyos: 2,
  yo_apoyo: false,
  autor_nombre: 'Carlos Andrés Mosquera Rivas',
  creado_en: '2026-12-05T15:00:00Z',
  actualizado_en: '2026-12-05T15:00:00Z',
  oculta: false,
  total: 1,
};

/** Simula la base: ciudadano activo, 0 denuncias recientes y el INSERT. */
const simularBase = ({ recientes = 0 } = {}) =>
  query.mockImplementation(async (sql) => {
    if (/SELECT activo, correo_verificado_en FROM usuarios/.test(sql)) return { rows: [{ activo: true, correo_verificado_en: '2026-12-01T12:00:00Z' }] };
    if (/COUNT\(\*\)::INT AS total FROM denuncias/.test(sql)) return { rows: [{ total: recientes }] };
    if (/WITH nueva AS/.test(sql)) return { rows: [{ id: 21 }] };
    if (/FROM denuncia_historial/.test(sql)) return { rows: [{ estado: 'pendiente', comentario: 'Denuncia recibida.', creado_en: FILA.creado_en }] };
    if (/FROM denuncias d/.test(sql)) return { rows: [FILA] };
    return { rows: [] };
  });

beforeEach(() => {
  query.mockReset();
});

describe('POST /api/denuncias', () => {
  it('sin token responde 401', async () => {
    const res = await request(app).post('/api/denuncias').send(DENUNCIA);
    expect(res.status).toBe(401);
    expect(query).not.toHaveBeenCalled();
  });

  it('un administrador no puede crear denuncias (403)', async () => {
    const res = await request(app).post('/api/denuncias').set(conToken('admin')).send(DENUNCIA);
    expect(res.status).toBe(403);
  });

  it('una denuncia válida con foto responde 201 y no expone correo ni id del autor', async () => {
    simularBase();
    const res = await request(app)
      .post('/api/denuncias')
      .set(conToken())
      .send({ ...DENUNCIA, foto: { tipo: 'image/jpeg', datos: `data:image/jpeg;base64,${jpeg()}` } });

    expect(res.status).toBe(201);
    expect(res.body.mensaje).toMatch(/publicada/);
    expect(res.body.datos).toMatchObject({ id: 21, autorNombre: 'Carlos M.', tieneFoto: true, lat: 3.881 });
    const texto = JSON.stringify(res.body);
    expect(texto).not.toMatch(/correo|usuario_id|usuarioId|Mosquera/);

    const insert = query.mock.calls.find(([sql]) => /WITH nueva AS/.test(sql));
    const params = insert[1];
    expect(params[0]).toBe(7); // el autor sale del token, no del cuerpo
    expect(params[3]).toBe('Basura acumulada en la Calle 4'); // título limpio
    expect(params[7]).toBe('image/jpeg'); // tipo detectado por los bytes
    expect(Buffer.isBuffer(params[8])).toBe(true);
  });

  it('una denuncia sin foto ni ubicación también es válida', async () => {
    simularBase();
    const { lat: _lat, lng: _lng, ...sinUbicacion } = DENUNCIA;
    const res = await request(app).post('/api/denuncias').set(conToken()).send(sinUbicacion);
    expect(res.status).toBe(201);
    const params = query.mock.calls.find(([sql]) => /WITH nueva AS/.test(sql))[1];
    expect(params.slice(5)).toEqual([null, null, null, null]);
  });

  it('una foto de más de 500 KB responde 400', async () => {
    simularBase();
    const res = await request(app)
      .post('/api/denuncias')
      .set(conToken())
      .send({ ...DENUNCIA, foto: { tipo: 'image/jpeg', datos: jpeg(600 * 1024) } });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/500 KB/);
    expect(query.mock.calls.some(([sql]) => /WITH nueva AS/.test(sql))).toBe(false);
  });

  it('un archivo que no es imagen responde 400 aunque diga image/png', async () => {
    simularBase();
    const res = await request(app)
      .post('/api/denuncias')
      .set(conToken())
      .send({ ...DENUNCIA, foto: { tipo: 'image/png', datos: Buffer.from('<script>alert(1)</script>....').toString('base64') } });
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/JPG, PNG o WebP/);
  });

  it('coordenadas fuera de Buenaventura responden 400', async () => {
    simularBase();
    const res = await request(app)
      .post('/api/denuncias')
      .set(conToken())
      .send({ ...DENUNCIA, lat: 4.711, lng: -74.072 }); // Bogotá
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/dentro de Buenaventura/);
  });

  it('latitud sin longitud responde 400', async () => {
    simularBase();
    const res = await request(app).post('/api/denuncias').set(conToken()).send({ ...DENUNCIA, lng: null });
    expect(res.status).toBe(400);
  });

  it('valida título, descripción y categoría', async () => {
    simularBase();
    const res = await request(app)
      .post('/api/denuncias')
      .set(conToken())
      .send({ ...DENUNCIA, titulo: 'Hey', descripcion: 'corta', categoria: 'ruido' });
    expect(res.status).toBe(400);
    const campos = res.body.detalles.map((d) => d.campo);
    expect(campos).toEqual(expect.arrayContaining(['titulo', 'descripcion', 'categoria']));
  });

  it('máximo 5 denuncias cada 24 horas (429)', async () => {
    simularBase({ recientes: 5 });
    const res = await request(app).post('/api/denuncias').set(conToken()).send(DENUNCIA);
    expect(res.status).toBe(429);
    expect(res.body.mensaje).toMatch(/5 denuncias/);
  });

  it('un barrio inexistente responde 400', async () => {
    query.mockImplementation(async (sql) => {
      if (/SELECT activo/.test(sql)) return { rows: [{ activo: true, correo_verificado_en: '2026-12-01T12:00:00Z' }] };
      if (/COUNT\(\*\)::INT AS total FROM denuncias/.test(sql)) return { rows: [{ total: 0 }] };
      throw Object.assign(new Error('fk'), { code: '23503' });
    });
    const res = await request(app).post('/api/denuncias').set(conToken()).send(DENUNCIA);
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/barrio/);
  });
});

describe('Apoyos', () => {
  it('apoyar dos veces es idempotente (ON CONFLICT DO NOTHING) y el conteo no se duplica', async () => {
    const apoyos = new Set();
    query.mockImplementation(async (sql, params) => {
      if (/SELECT activo/.test(sql)) return { rows: [{ activo: true, correo_verificado_en: '2026-12-01T12:00:00Z' }] };
      if (/SELECT 1 FROM denuncias/.test(sql)) return { rows: [{ '?column?': 1 }] };
      if (/INSERT INTO denuncia_apoyos/.test(sql)) {
        expect(sql).toMatch(/ON CONFLICT DO NOTHING/);
        apoyos.add(`${params[0]}-${params[1]}`);
        return { rows: [] };
      }
      if (/BOOL_OR/.test(sql)) return { rows: [{ apoyos: apoyos.size, yo_apoyo: apoyos.size > 0 }] };
      return { rows: [] };
    });

    const primera = await request(app).post('/api/denuncias/21/apoyo').set(conToken());
    const segunda = await request(app).post('/api/denuncias/21/apoyo').set(conToken());

    expect(primera.status).toBe(200);
    expect(segunda.status).toBe(200);
    expect(segunda.body.datos).toEqual({ apoyos: 1, yoApoyo: true });
  });

  it('quitar el apoyo y apoyar una denuncia inexistente (404)', async () => {
    query.mockImplementation(async (sql) => {
      if (/SELECT activo/.test(sql)) return { rows: [{ activo: true, correo_verificado_en: '2026-12-01T12:00:00Z' }] };
      if (/SELECT 1 FROM denuncias/.test(sql)) return { rows: [] };
      return { rows: [] };
    });
    const res = await request(app).delete('/api/denuncias/999/apoyo').set(conToken());
    expect(res.status).toBe(404);
  });

  it('apoyar sin sesión responde 401', async () => {
    const res = await request(app).post('/api/denuncias/21/apoyo');
    expect(res.status).toBe(401);
  });
});

describe('Lectura pública', () => {
  it('GET /api/denuncias lista sin token, excluye ocultas y pagina', async () => {
    simularBase();
    const res = await request(app).get('/api/denuncias?estado=pendiente&orden=apoyadas&pagina=1');
    expect(res.status).toBe(200);
    expect(res.body.datos).toMatchObject({ pagina: 1, total: 1, totalPaginas: 1 });
    expect(res.body.datos.elementos[0]).toMatchObject({ autorNombre: 'Carlos M.', barrio: { nombre: 'Bella Vista' } });
    const [sql, params] = query.mock.calls[0];
    expect(sql).toMatch(/NOT d\.oculta/);
    expect(sql).toMatch(/apoyos DESC/);
    expect(params).toContain('pendiente');
    expect(JSON.stringify(res.body)).not.toMatch(/correo|usuario_id/);
  });

  it('rechaza filtros inválidos', async () => {
    const res = await request(app).get('/api/denuncias?categoria=ruido');
    expect(res.status).toBe(400);
  });

  it('GET /api/denuncias/:id trae historial y yoApoyo con sesión', async () => {
    simularBase();
    const res = await request(app).get('/api/denuncias/21').set(conToken());
    expect(res.status).toBe(200);
    expect(res.body.datos.historial).toHaveLength(1);
    expect(res.body.datos).toHaveProperty('yoApoyo', false);
    expect(res.body.datos.descripcion).toMatch(/Bolsas/);
  });

  it('GET /api/denuncias/:id responde 404 si no existe o está oculta', async () => {
    query.mockResolvedValue({ rows: [] });
    const res = await request(app).get('/api/denuncias/77');
    expect(res.status).toBe(404);
  });

  it('GET /api/denuncias/:id/foto devuelve la imagen con su tipo y caché', async () => {
    const datos = Buffer.from(jpeg(100), 'base64');
    query.mockResolvedValue({ rows: [{ tipo_mime: 'image/jpeg', datos }] });
    const res = await request(app).get('/api/denuncias/21/foto');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/jpeg');
    expect(res.headers['cache-control']).toMatch(/max-age/);
    expect(res.body.length).toBe(100);
  });

  it('GET /api/denuncias/mias exige cuenta de ciudadano', async () => {
    const sinToken = await request(app).get('/api/denuncias/mias');
    expect(sinToken.status).toBe(401);
    simularBase();
    const res = await request(app).get('/api/denuncias/mias').set(conToken());
    expect(res.status).toBe(200);
    expect(res.body.datos[0]).toHaveProperty('oculta', false);
  });
});

describe('revisarFoto', () => {
  it('reconoce PNG y WebP por sus bytes', () => {
    const png = Buffer.alloc(20);
    png.set([0x89, 0x50, 0x4e, 0x47]);
    expect(revisarFoto({ tipo: 'image/png', datos: png.toString('base64') }).tipo).toBe('image/png');
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(8)]);
    expect(revisarFoto({ tipo: 'image/webp', datos: webp.toString('base64') }).tipo).toBe('image/webp');
  });

  it('rechaza base64 inválido', () => {
    expect(revisarFoto({ tipo: 'image/jpeg', datos: '###' }).error).toBeTruthy();
  });
});
