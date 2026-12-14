import crypto from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

// Confirmación de correo y recuperación de contraseña. Sin PostgreSQL ni SMTP: se simulan la base y el envío.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));
vi.mock('../src/utils/correo.js', () => ({
  enviarCorreo: vi.fn(async () => ({ enviado: true })),
  urlFrontend: () => 'https://ecoruta.test',
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';
import { enviarCorreo } from '../src/utils/correo.js';

process.env.JWT_SECRET = 'clave-de-prueba-correos';

const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');
const enlaceDe = (llamada) => llamada[0].texto.match(/https:\/\/ecoruta\.test\/[a-z-]+\?token=([A-Za-z0-9_-]+)/);
const comoCiudadano = (id = 7) => ({
  Authorization: `Bearer ${jwt.sign({ id, nombre: 'Carlos Mosquera', correo: 'carlos@correo.co', rol: 'ciudadano' }, process.env.JWT_SECRET)}`,
});

/** Base simulada: usuarios y tokens en memoria, con las mismas reglas que las sentencias reales. */
function simularBase({ verificado = false } = {}) {
  const usuarios = [
    { id: 7, nombre: 'Carlos Mosquera', correo: 'carlos@correo.co', activo: true, contrasena_hash: 'viejo', correo_verificado_en: verificado ? 'ayer' : null },
  ];
  const tokens = [];
  query.mockImplementation(async (sql, p = []) => {
    if (/INSERT INTO usuarios/.test(sql)) {
      const u = { id: 8, nombre: p[0], correo: p[1], activo: true, correo_verificado_en: null, rol: 'ciudadano' };
      usuarios.push(u);
      return { rows: [u] };
    }
    if (/INSERT INTO tokens_cuenta/.test(sql)) {
      tokens.filter((t) => t.usuario_id === p[0] && t.tipo === p[1] && !t.usado).forEach((t) => (t.usado = true));
      tokens.push({ usuario_id: p[0], tipo: p[1], token_hash: p[2], usado: false, vence: Date.now() + p[3] * 60000 });
      return { rows: [] };
    }
    if (/UPDATE tokens_cuenta SET usado_en = NOW\(\)\s+WHERE token_hash/.test(sql)) {
      const t = tokens.find((x) => x.token_hash === p[0] && x.tipo === p[1] && !x.usado && x.vence > Date.now());
      if (!t) return { rows: [] };
      t.usado = true;
      return { rows: [{ usuario_id: t.usuario_id }] };
    }
    if (/SET contrasena_hash = \$1, correo_verificado_en/.test(sql)) {
      const u = usuarios.find((x) => x.id === p[1]);
      u.contrasena_hash = p[0];
      u.correo_verificado_en ??= 'ahora';
      return { rowCount: 1, rows: [] };
    }
    if (/UPDATE usuarios SET correo_verificado_en/.test(sql)) {
      const u = usuarios.find((x) => x.id === p[0]);
      u.correo_verificado_en ??= 'ahora';
      return { rowCount: 1, rows: [] };
    }
    if (/WHERE LOWER\(correo\) = LOWER\(\$1\) AND activo/.test(sql)) {
      return { rows: usuarios.filter((u) => u.correo === p[0].toLowerCase() && u.activo) };
    }
    if (/SELECT id, nombre, correo, correo_verificado_en FROM usuarios/.test(sql)) {
      return { rows: usuarios.filter((u) => u.id === p[0]) };
    }
    if (/SELECT activo, correo_verificado_en FROM usuarios/.test(sql)) {
      return { rows: usuarios.filter((u) => u.id === p[0]) };
    }
    return { rows: [] };
  });
  return { usuarios, tokens };
}

beforeEach(() => {
  query.mockReset();
  enviarCorreo.mockClear();
});

describe('Confirmación del correo', () => {
  it('al registrarse llega un correo con el enlace y en la base solo queda el hash del token', async () => {
    const { tokens } = simularBase();
    const res = await request(app).post('/api/auth/registro').send({
      nombre: 'Ana Rentería',
      correo: 'Ana@Correo.co',
      contrasena: 'Clave1234',
      aceptaDatos: true,
    });

    expect(res.status).toBe(201);
    expect(res.body.datos).toEqual({ correoVerificado: false, correoEnviado: true });
    expect(enviarCorreo).toHaveBeenCalledTimes(1);
    expect(enviarCorreo.mock.calls[0][0]).toMatchObject({ para: 'ana@correo.co', asunto: 'Confirma tu correo en EcoRuta' });
    const [, token] = enlaceDe(enviarCorreo.mock.calls[0]);
    expect(tokens).toHaveLength(1);
    expect(tokens[0].token_hash).toBe(sha256(token));
    expect(tokens[0].token_hash).not.toContain(token);
  });

  it('el enlace confirma la cuenta y no sirve dos veces', async () => {
    const { usuarios } = simularBase();
    await request(app).post('/api/auth/reenviar-verificacion').set(comoCiudadano());
    const [, token] = enlaceDe(enviarCorreo.mock.calls[0]);

    const ok = await request(app).post('/api/auth/verificar-correo').send({ token });
    expect(ok.status).toBe(200);
    expect(usuarios[0].correo_verificado_en).toBeTruthy();

    const otraVez = await request(app).post('/api/auth/verificar-correo').send({ token });
    expect(otraVez.status).toBe(400);
    expect(otraVez.body.mensaje).toMatch(/ya se usó o venció/);
  });

  it('un enlace inventado o mal formado responde 400', async () => {
    simularBase();
    expect((await request(app).post('/api/auth/verificar-correo').send({ token: 'x'.repeat(43) })).status).toBe(400);
    expect((await request(app).post('/api/auth/verificar-correo').send({ token: "abc' OR 1=1" })).status).toBe(400);
  });

  it('pedir un enlace nuevo anula el anterior', async () => {
    simularBase();
    await request(app).post('/api/auth/reenviar-verificacion').set(comoCiudadano());
    await request(app).post('/api/auth/reenviar-verificacion').set(comoCiudadano());
    const [, viejo] = enlaceDe(enviarCorreo.mock.calls[0]);
    const [, nuevo] = enlaceDe(enviarCorreo.mock.calls[1]);
    expect((await request(app).post('/api/auth/verificar-correo').send({ token: viejo })).status).toBe(400);
    expect((await request(app).post('/api/auth/verificar-correo').send({ token: nuevo })).status).toBe(200);
  });

  it('si ya está confirmado no envía otro correo; sin sesión responde 401', async () => {
    simularBase({ verificado: true });
    const res = await request(app).post('/api/auth/reenviar-verificacion').set(comoCiudadano());
    expect(res.body.mensaje).toBe('Tu correo ya está confirmado.');
    expect(enviarCorreo).not.toHaveBeenCalled();
    expect((await request(app).post('/api/auth/reenviar-verificacion')).status).toBe(401);
  });

  it('sin confirmar el correo no se puede publicar una denuncia ni en el foro (403)', async () => {
    simularBase();
    const denuncia = await request(app).post('/api/denuncias').set(comoCiudadano()).send({});
    expect(denuncia.status).toBe(403);
    expect(denuncia.body.error).toBe('Correo sin confirmar');
    const foro = await request(app).post('/api/comunidad/publicaciones').set(comoCiudadano()).send({});
    expect(foro.status).toBe(403);
  });
});

describe('Recuperar la contraseña', () => {
  it('responde lo mismo exista o no el correo, y solo envía correo si existe', async () => {
    simularBase();
    const existe = await request(app).post('/api/auth/olvide-contrasena').send({ correo: 'CARLOS@correo.co' });
    const noExiste = await request(app).post('/api/auth/olvide-contrasena').send({ correo: 'nadie@correo.co' });
    expect(existe.status).toBe(200);
    expect(noExiste.status).toBe(200);
    expect(existe.body.mensaje).toBe(noExiste.body.mensaje);
    expect(enviarCorreo).toHaveBeenCalledTimes(1);
    expect(enviarCorreo.mock.calls[0][0].asunto).toBe('Restablece tu contraseña de EcoRuta');
  });

  it('con el enlace se elige una contraseña nueva (bcrypt) y el enlace queda usado', async () => {
    const { usuarios } = simularBase();
    await request(app).post('/api/auth/olvide-contrasena').send({ correo: 'carlos@correo.co' });
    const [, token] = enlaceDe(enviarCorreo.mock.calls[0]);

    const res = await request(app).post('/api/auth/restablecer-contrasena').send({ token, nueva: 'NuevaClave99' });
    expect(res.status).toBe(200);
    expect(await bcrypt.compare('NuevaClave99', usuarios[0].contrasena_hash)).toBe(true);
    expect(usuarios[0].correo_verificado_en).toBeTruthy();

    const otraVez = await request(app).post('/api/auth/restablecer-contrasena').send({ token, nueva: 'OtraClave77' });
    expect(otraVez.status).toBe(400);
  });

  it('valida la contraseña nueva y no acepta un enlace de confirmación', async () => {
    simularBase();
    await request(app).post('/api/auth/reenviar-verificacion').set(comoCiudadano());
    const [, tokenVerificacion] = enlaceDe(enviarCorreo.mock.calls[0]);

    const debil = await request(app).post('/api/auth/restablecer-contrasena').send({ token: tokenVerificacion, nueva: '123' });
    expect(debil.status).toBe(400);
    expect(debil.body.detalles.map((d) => d.campo)).toContain('nueva');

    const tipoEquivocado = await request(app)
      .post('/api/auth/restablecer-contrasena')
      .send({ token: tokenVerificacion, nueva: 'NuevaClave99' });
    expect(tipoEquivocado.status).toBe(400);
  });
});
