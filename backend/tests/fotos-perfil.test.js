import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// Foto de perfil (/api/auth/perfil/foto) y foto de conductores (/api/admin/conductores/:id/foto).
// Migración 1795219200020. Sin PostgreSQL: se simula la capa de datos.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';

process.env.JWT_SECRET = 'clave-de-prueba-fotos';

const token = (rol, id = 1) =>
  `Bearer ${jwt.sign({ id, nombre: 'Prueba', correo: 'prueba@ecoruta.co', rol }, process.env.JWT_SECRET, { expiresIn: '1h' })}`;

// JPEG mínimo: los primeros bytes (FF D8 FF) son los que revisa el backend
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 7)]);
const fotoJpeg = { tipo: 'image/jpeg', datos: `data:image/jpeg;base64,${JPEG.toString('base64')}` };
const FECHA = '2026-12-14T22:00:00.000Z';

const CONDUCTOR = {
  id: 3,
  nombres: 'Jhon Edison',
  apellidos: 'Angulo Preciado',
  documento: '1111222233',
  telefono: null,
  numero_licencia: 'LIC0003',
  categoria_licencia: 'C2',
  vencimiento_licencia: '2028-05-30',
  estado: 'activo',
  creado_en: '2026-11-21',
  foto_actualizada_en: null,
};

beforeEach(() => {
  query.mockReset();
});

describe('Foto de perfil de la cuenta con sesión', () => {
  it('PUT guarda la foto del dueño del token (crea o reemplaza)', async () => {
    query.mockResolvedValue({ rows: [{ actualizado_en: FECHA }], rowCount: 1 });

    const res = await request(app).put('/api/auth/perfil/foto').set('Authorization', token('admin', 1)).send({ foto: fotoJpeg });

    expect(res.status).toBe(200);
    expect(res.body.mensaje).toBe('Foto de perfil actualizada.');
    expect(res.body.datos.fotoActualizadaEn).toBe(FECHA);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toMatch(/INSERT INTO usuario_fotos .*ON CONFLICT \(usuario_id\) DO UPDATE/s);
    expect(params[0]).toBe(1);
    expect(params[1]).toBe('image/jpeg');
    expect(Buffer.compare(params[2], JPEG)).toBe(0);
  });

  it('PUT rechaza un archivo que no es imagen aunque diga image/jpeg (se revisan los bytes)', async () => {
    const texto = { tipo: 'image/jpeg', datos: Buffer.from('esto no es una imagen, es texto').toString('base64') };

    const res = await request(app).put('/api/auth/perfil/foto').set('Authorization', token('admin')).send({ foto: texto });

    expect(res.status).toBe(400);
    expect(res.body.mensaje).toBe('La foto debe ser JPG, PNG o WebP.');
    expect(res.body.detalles[0].campo).toBe('foto');
    expect(query).not.toHaveBeenCalled();
  });

  it('PUT rechaza una foto de más de 500 KB con mensaje en español', async () => {
    const grande = Buffer.concat([JPEG, Buffer.alloc(600 * 1024)]);

    const res = await request(app)
      .put('/api/auth/perfil/foto')
      .set('Authorization', token('admin'))
      .send({ foto: { tipo: 'image/jpeg', datos: grande.toString('base64') } });

    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/más de 500 KB/);
    expect(query).not.toHaveBeenCalled();
  });

  it('PUT sin foto responde 400', async () => {
    const res = await request(app).put('/api/auth/perfil/foto').set('Authorization', token('admin')).send({});
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });

  it('GET devuelve la imagen con su tipo, o 404 si no tiene', async () => {
    query.mockResolvedValueOnce({ rows: [{ tipo_mime: 'image/jpeg', datos: JPEG, actualizado_en: FECHA }] });
    const con = await request(app).get('/api/auth/perfil/foto').set('Authorization', token('ciudadano', 9));
    expect(con.status).toBe(200);
    expect(con.headers['content-type']).toBe('image/jpeg');
    expect(con.headers['cache-control']).toMatch(/private/);
    expect(Buffer.compare(con.body, JPEG)).toBe(0);
    expect(query.mock.calls[0][1]).toEqual([9]);

    query.mockResolvedValueOnce({ rows: [] });
    const sin = await request(app).get('/api/auth/perfil/foto').set('Authorization', token('ciudadano', 9));
    expect(sin.status).toBe(404);
    expect(sin.body.mensaje).toBe('Tu cuenta no tiene foto de perfil.');
  });

  it('DELETE quita la foto, y responde 404 si no había', async () => {
    query.mockResolvedValueOnce({ rowCount: 1, rows: [] });
    const ok = await request(app).delete('/api/auth/perfil/foto').set('Authorization', token('admin', 1));
    expect(ok.status).toBe(200);
    expect(query.mock.calls[0][0]).toMatch(/DELETE FROM usuario_fotos WHERE usuario_id = \$1/);

    query.mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const no = await request(app).delete('/api/auth/perfil/foto').set('Authorization', token('admin', 1));
    expect(no.status).toBe(404);
  });

  it('GET /api/auth/perfil informa la fecha de la foto', async () => {
    query.mockResolvedValue({
      rows: [{ id: 1, nombre: 'Admin', correo: 'admin@ecoruta.co', rol: 'admin', creado_en: '2026-11-20', foto_actualizada_en: FECHA }],
    });
    const res = await request(app).get('/api/auth/perfil').set('Authorization', token('admin', 1));
    expect(res.status).toBe(200);
    expect(res.body.datos.fotoActualizadaEn).toBe(FECHA);
    expect(query.mock.calls[0][0]).toMatch(/LEFT JOIN usuario_fotos/);
  });

  it('sin sesión no se puede ver, subir ni quitar (401)', async () => {
    const a = await request(app).get('/api/auth/perfil/foto');
    const b = await request(app).put('/api/auth/perfil/foto').send({ foto: fotoJpeg });
    const c = await request(app).delete('/api/auth/perfil/foto');
    expect([a.status, b.status, c.status]).toEqual([401, 401, 401]);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('Foto de los conductores (/api/admin/conductores/:id/foto)', () => {
  it('PUT guarda la foto del conductor y devuelve el conductor con la fecha de la foto', async () => {
    query.mockImplementation(async (sql) => {
      if (/FROM conductores/.test(sql)) return { rows: [CONDUCTOR] };
      return { rows: [{ actualizado_en: FECHA }], rowCount: 1 };
    });

    const res = await request(app).put('/api/admin/conductores/3/foto').set('Authorization', token('admin')).send({ foto: fotoJpeg });

    expect(res.status).toBe(200);
    expect(res.body.mensaje).toBe('Foto del conductor actualizada.');
    expect(res.body.datos).toMatchObject({ id: 3, nombres: 'Jhon Edison', foto_actualizada_en: FECHA });
    const insert = query.mock.calls.find(([sql]) => /INSERT INTO conductor_fotos/.test(sql));
    expect(insert[1].slice(0, 2)).toEqual([3, 'image/jpeg']);
  });

  it('PUT responde 404 si el conductor no existe, sin guardar nada', async () => {
    query.mockResolvedValue({ rows: [] });

    const res = await request(app).put('/api/admin/conductores/999/foto').set('Authorization', token('admin')).send({ foto: fotoJpeg });

    expect(res.status).toBe(404);
    expect(res.body.mensaje).toBe('No existe un conductor registrado con ese identificador.');
    expect(query.mock.calls.some(([sql]) => /INSERT/.test(sql))).toBe(false);
  });

  it('GET devuelve la imagen del conductor, o 404 si no tiene', async () => {
    query.mockResolvedValueOnce({ rows: [{ tipo_mime: 'image/jpeg', datos: JPEG, actualizado_en: FECHA }] });
    const con = await request(app).get('/api/admin/conductores/3/foto').set('Authorization', token('admin'));
    expect(con.status).toBe(200);
    expect(con.headers['content-type']).toBe('image/jpeg');
    expect(query.mock.calls[0][0]).toMatch(/FROM conductor_fotos WHERE conductor_id = \$1/);

    query.mockResolvedValueOnce({ rows: [] });
    const sin = await request(app).get('/api/admin/conductores/3/foto').set('Authorization', token('admin'));
    expect(sin.status).toBe(404);
  });

  it('DELETE quita la foto y vuelve el conductor sin fecha de foto', async () => {
    query.mockImplementation(async (sql) => {
      if (/FROM conductores/.test(sql)) return { rows: [{ ...CONDUCTOR, foto_actualizada_en: FECHA }] };
      return { rowCount: 1, rows: [] };
    });
    const res = await request(app).delete('/api/admin/conductores/3/foto').set('Authorization', token('admin'));
    expect(res.status).toBe(200);
    expect(res.body.datos.foto_actualizada_en).toBeNull();
  });

  it('un ciudadano no puede ver ni cambiar fotos de conductores (403)', async () => {
    const ver = await request(app).get('/api/admin/conductores/3/foto').set('Authorization', token('ciudadano'));
    const subir = await request(app).put('/api/admin/conductores/3/foto').set('Authorization', token('ciudadano')).send({ foto: fotoJpeg });
    expect([ver.status, subir.status]).toEqual([403, 403]);
    expect(query).not.toHaveBeenCalled();
  });

  it('el listado trae la fecha de la foto, no los bytes', async () => {
    query.mockResolvedValue({ rows: [{ ...CONDUCTOR, foto_actualizada_en: FECHA }] });
    const res = await request(app).get('/api/admin/conductores').set('Authorization', token('admin'));
    expect(res.status).toBe(200);
    expect(res.body.datos[0].foto_actualizada_en).toBe(FECHA);
    const sql = query.mock.calls[0][0];
    expect(sql).toMatch(/SELECT f\.actualizado_en FROM conductor_fotos/);
    expect(sql).not.toMatch(/f\.datos/);
  });
});
