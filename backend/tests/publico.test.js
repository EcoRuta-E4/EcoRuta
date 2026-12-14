import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// API pública del panel ciudadano (/api/publico, bloque B). Sin PostgreSQL: se simula la capa de datos.
vi.mock('../src/config/db.js', () => ({
  query: vi.fn(),
  default: { query: vi.fn(), connect: vi.fn() },
}));

import app from '../src/app.js';
import { query } from '../src/config/db.js';
import { proximoServicio, serviciosDeHoy, diasDeServicio } from '../src/modules/publico/programacion.js';
import { proyectarEnTrazado, distanciaMetros } from '../src/utils/geometria.js';
import { ahoraBogota } from '../src/utils/horaBogota.js';

beforeEach(() => {
  query.mockReset();
});

const TRAZADO = [
  [3.8801, -77.0312],
  [3.8815, -77.029],
  [3.8832, -77.0265],
];

describe('GET /api/publico/posiciones', () => {
  it('no contiene placa, conductor, teléfono ni id del vehículo', async () => {
    query.mockImplementation(async (sql) => {
      if (/FROM ultima_posicion/.test(sql)) {
        return {
          rows: [{ numero: 1, latitud: '3.881200', longitud: '-77.029500', registrado_en: '2026-12-05T15:00:00Z', ruta_id: 1, trazado: TRAZADO }],
        };
      }
      // Puntos de la ruta
      return { rows: [{ ruta_id: 1, id: 10, nombre: 'Iglesia de Bellavista', referencia: 'Calle 4 (OSM node/1)', latitud: '3.8828', longitud: '-77.0270', barrio_id: 84 }] };
    });

    const res = await request(app).get('/api/publico/posiciones');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const [camion] = res.body.datos;
    expect(camion).toMatchObject({ camion: 'Camión 1', rutaId: 1, lat: 3.8812, lng: -77.0295 });
    expect(camion.proximoPunto).toMatchObject({ nombre: 'Iglesia de Bellavista' });
    expect(camion.etaMin).toBeGreaterThanOrEqual(1);
    expect(camion.progreso).toBeGreaterThan(0);
    expect(camion.progreso).toBeLessThan(1);

    const texto = JSON.stringify(res.body).toLowerCase();
    for (const prohibido of ['placa', 'conductor', 'telefono', 'teléfono', 'vehiculo', 'documento', 'tur10']) {
      expect(texto).not.toContain(prohibido);
    }
    // La consulta tampoco pide datos del conductor
    expect(query.mock.calls[0][0]).not.toMatch(/conductor|placa|telefono/i);
  });

  it('sin camiones en servicio devuelve una lista vacía', async () => {
    query.mockResolvedValue({ rows: [] });
    const res = await request(app).get('/api/publico/posiciones?rutaId=1');
    expect(res.status).toBe(200);
    expect(res.body.datos).toEqual([]);
  });

  it('valida los filtros', async () => {
    const res = await request(app).get('/api/publico/posiciones?rutaId=abc');
    expect(res.status).toBe(400);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('GET /api/publico/barrios', () => {
  it('lista barrios paginados con rutas y días, sin token', async () => {
    query.mockResolvedValue({
      rows: [{ id: 84, nombre: 'Bella Vista', comuna_id: 10, comuna_numero: 8, comuna_nombre: 'Comuna 8', zona: 'continente', total: 1, total_rutas: 1, dias: [1, 3, 5] }],
    });

    const res = await request(app).get('/api/publico/barrios?q=bella&zona=continente&pagina=1');

    expect(res.status).toBe(200);
    expect(res.body.datos).toMatchObject({ pagina: 1, total: 1, totalPaginas: 1 });
    expect(res.body.datos.elementos[0]).toEqual({
      id: 84,
      nombre: 'Bella Vista',
      comuna: { id: 10, numero: 8, nombre: 'Comuna 8' },
      zona: 'continente',
      totalRutas: 1,
      dias: [1, 3, 5],
    });
    const [sql, params] = query.mock.calls[0];
    expect(sql).toMatch(/translate/);
    expect(params).toContain('%bella%');
    expect(params).toContain('continente');
  });

  it('rechaza una zona inválida', async () => {
    const res = await request(app).get('/api/publico/barrios?zona=luna');
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toMatch(/isla o continente/);
  });

  it('GET /barrios/:id responde 404 con mensaje amable si no existe', async () => {
    query.mockResolvedValue({ rows: [] });
    const res = await request(app).get('/api/publico/barrios/9999');
    expect(res.status).toBe(404);
    expect(res.body.mensaje).toMatch(/no encontramos ese barrio/i);
  });

  it('GET /rutas/:id responde 404 si la ruta no está activa', async () => {
    query.mockResolvedValue({ rows: [] });
    const res = await request(app).get('/api/publico/rutas/3');
    expect(res.status).toBe(404);
  });

  it('GET /resumen devuelve las cifras públicas', async () => {
    query.mockResolvedValue({ rows: [{ barrios_con_servicio: 6, rutas_activas: 3, puntos_recoleccion: 42, total_barrios: 104 }] });
    const res = await request(app).get('/api/publico/resumen');
    expect(res.status).toBe(200);
    expect(res.body.datos).toEqual({ barriosConServicio: 6, rutasActivas: 3, puntosRecoleccion: 42, totalBarrios: 104 });
  });

  it('responde 503 claro si faltan migraciones', async () => {
    query.mockImplementation(async () => {
      throw Object.assign(new Error('no existe'), { code: '42P01' });
    });
    const res = await request(app).get('/api/publico/comunas');
    expect(res.status).toBe(503);
  });
});

describe('Cálculo de horarios (programación)', () => {
  // Sábado 5 de diciembre de 2026, 10:00 a. m. en Bogotá (15:00 UTC)
  const SABADO_10AM = new Date('2026-12-05T15:00:00Z');
  const lunesMiercolesViernes = { rutaId: 1, fechaInicio: '2026-12-01', fechaFin: '2026-12-31', horaInicio: '06:00', horaFin: '14:00', dias: [1, 3, 5] };
  const sabadoManana = { rutaId: 2, fechaInicio: '2026-12-01', fechaFin: '2026-12-31', horaInicio: '06:00', horaFin: '09:00', dias: [6] };

  it('ahoraBogota usa UTC-5', () => {
    expect(ahoraBogota(SABADO_10AM)).toMatchObject({ fecha: '2026-12-05', hora: '10:00', diaSemana: 6 });
    // 2:00 a. m. UTC del domingo = 9:00 p. m. del sábado en Bogotá
    expect(ahoraBogota(new Date('2026-12-06T02:00:00Z'))).toMatchObject({ fecha: '2026-12-05', diaSemana: 6 });
  });

  it('el próximo servicio salta al siguiente día con programación', () => {
    const prox = proximoServicio([lunesMiercolesViernes], SABADO_10AM);
    expect(prox).toMatchObject({ fecha: '2026-12-07', horaInicio: '06:00', enCurso: false });
    expect(prox.inicio).toBe('2026-12-07T11:00:00.000Z');
  });

  it('un turno de hoy que ya terminó no cuenta; uno en curso sí', () => {
    expect(proximoServicio([sabadoManana], SABADO_10AM).fecha).toBe('2026-12-12');
    const enCurso = proximoServicio([{ ...sabadoManana, horaFin: '12:00' }], SABADO_10AM);
    expect(enCurso).toMatchObject({ fecha: '2026-12-05', enCurso: true });
  });

  it('no hay próximo servicio si la programación ya terminó', () => {
    expect(proximoServicio([{ ...lunesMiercolesViernes, fechaFin: '2026-12-04' }], SABADO_10AM)).toBeNull();
  });

  it('servicios de hoy y días de servicio', () => {
    expect(serviciosDeHoy([lunesMiercolesViernes, sabadoManana], SABADO_10AM)).toHaveLength(1);
    expect(diasDeServicio([lunesMiercolesViernes, sabadoManana, { ...sabadoManana, dias: [1, 6] }])).toEqual([1, 3, 5, 6]);
  });
});

describe('Geometría del trazado', () => {
  it('proyecta un punto y mide lo recorrido', () => {
    const inicio = proyectarEnTrazado(TRAZADO, TRAZADO[0]);
    const fin = proyectarEnTrazado(TRAZADO, TRAZADO[2]);
    expect(inicio.recorrido).toBeCloseTo(0, 5);
    expect(fin.recorrido).toBeCloseTo(fin.total, 5);
    // De un extremo a otro hay unos 640 m
    expect(fin.total).toBeGreaterThan(550);
    expect(fin.total).toBeLessThan(750);
    expect(distanciaMetros(TRAZADO[0], TRAZADO[1])).toBeGreaterThan(250);
  });

  it('devuelve null con un trazado inválido', () => {
    expect(proyectarEnTrazado(null, [3.88, -77.03])).toBeNull();
    expect(proyectarEnTrazado([[3.88, -77.03]], [3.88, -77.03])).toBeNull();
  });
});
