import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enviarCorreo, separarRemitente } from '../src/utils/correo.js';

// Envío por la API HTTP de Brevo. No sale a internet: se simula fetch.
const correo = { para: 'ana@correo.co', asunto: 'Confirma tu correo en EcoRuta', texto: 'Hola', html: '<p>Hola</p>' };
const variables = ['BREVO_API_KEY', 'SMTP_HOST', 'CORREO_REMITENTE'];
let guardadas;

beforeEach(() => {
  guardadas = Object.fromEntries(variables.map((v) => [v, process.env[v]]));
  variables.forEach((v) => delete process.env[v]);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  variables.forEach((v) => (guardadas[v] === undefined ? delete process.env[v] : (process.env[v] = guardadas[v])));
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Envío de correos', () => {
  it('separa el nombre y el correo del remitente', () => {
    expect(separarRemitente('EcoRuta <no-responder@ecoruta.co>')).toEqual({ name: 'EcoRuta', email: 'no-responder@ecoruta.co' });
    expect(separarRemitente('"Equipo EcoRuta" <equipo@correo.co>')).toEqual({ name: 'Equipo EcoRuta', email: 'equipo@correo.co' });
    expect(separarRemitente('equipo@correo.co')).toEqual({ email: 'equipo@correo.co' });
  });

  it('sin BREVO_API_KEY ni SMTP_HOST no envía nada', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await enviarCorreo(correo)).toEqual({ enviado: false, motivo: 'sin_smtp' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('con BREVO_API_KEY usa la API de Brevo por HTTPS con el remitente configurado', async () => {
    process.env.BREVO_API_KEY = 'clave-de-prueba';
    process.env.CORREO_REMITENTE = 'EcoRuta <equipo@correo.co>';
    const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ messageId: '<1@brevo>' }) }));
    vi.stubGlobal('fetch', fetch);

    expect(await enviarCorreo(correo)).toEqual({ enviado: true });
    const [url, opciones] = fetch.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(opciones.headers['api-key']).toBe('clave-de-prueba');
    expect(JSON.parse(opciones.body)).toEqual({
      sender: { name: 'EcoRuta', email: 'equipo@correo.co' },
      to: [{ email: 'ana@correo.co' }],
      subject: 'Confirma tu correo en EcoRuta',
      textContent: 'Hola',
      htmlContent: '<p>Hola</p>',
    });
  });

  it('si Brevo rechaza el correo responde error_smtp sin lanzar', async () => {
    process.env.BREVO_API_KEY = 'clave-de-prueba';
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 400, json: async () => ({ message: 'sender not valid' }) })));
    expect(await enviarCorreo(correo)).toEqual({ enviado: false, motivo: 'error_smtp' });
    expect(console.error.mock.calls[0][0]).toMatch(/Brevo respondió 400: sender not valid/);
  });

  it('si no hay conexión con Brevo responde error_smtp sin lanzar', async () => {
    process.env.BREVO_API_KEY = 'clave-de-prueba';
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('fetch failed'); }));
    expect(await enviarCorreo(correo)).toEqual({ enviado: false, motivo: 'error_smtp' });
  });
});
