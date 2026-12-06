import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import DiasSemana from '../../components/ciudadano/DiasSemana.jsx';
import { obtenerBarrioPublico } from '../../api/publico.js';
import { generarIcs, descargarIcs } from '../../components/ciudadano/calendario.js';
import {
  fechaRelativa,
  hora12,
  rangoHoras,
  mensajeDeError,
  hoyBogota,
  TIPOS_SERVICIO,
  ZONAS,
} from '../../components/ciudadano/utilidades.js';
import './rutas-horarios.css';

const MiniMapa = lazy(() => import('../../components/ciudadano/mapa/MiniMapa.jsx'));

function EstadoHoy({ estado }) {
  if (!estado) return null;
  if (estado.tipo === 'en_camino') {
    return <span className="cz-live">Camión en camino · llega ~{estado.etaMin} min</span>;
  }
  if (estado.tipo === 'hoy') {
    const h = estado.horarios[0];
    return <span className="cz-live">Hoy hay recolección · {rangoHoras(h.horaInicio, h.horaFin)}</span>;
  }
  return <span className="cz-live cz-live--off">Sin servicio hoy</span>;
}

export default function BarrioDetallePage() {
  const { barrioId } = useParams();
  const [barrio, setBarrio] = useState(null);
  const [error, setError] = useState('');
  useTitulo(barrio ? `Rutas y horarios de ${barrio.nombre}` : 'Rutas y horarios');

  useEffect(() => {
    let vigente = true;
    setBarrio(null);
    setError('');
    obtenerBarrioPublico(barrioId)
      .then((r) => vigente && setBarrio(r.datos))
      .catch((err) => vigente && setError(mensajeDeError(err)));
    return () => {
      vigente = false;
    };
  }, [barrioId]);

  if (error) {
    return (
      <section className="cz-section cz-section--alt">
        <div className="cz-wrap">
          <Link to="/rutas-horarios" className="cz-volver">← Volver a Rutas y horarios</Link>
          <Aviso tipo="error" titulo="No pudimos mostrar este barrio.">{error}</Aviso>
        </div>
      </section>
    );
  }

  if (!barrio) {
    return (
      <section className="cz-section cz-section--alt">
        <div className="cz-wrap">
          <p className="cz-loading">Cargando el barrio…</p>
          <div className="cz-skeleton" aria-hidden="true" />
        </div>
      </section>
    );
  }

  const prox = barrio.proximoServicio;
  const conTurnos = barrio.rutas.filter((r) => r.turnos.length > 0);

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap">
        <Link to="/rutas-horarios" className="cz-volver">← Volver a Rutas y horarios</Link>
        <div className="cz-head">
          <div>
            <p className="cz-eyebrow">Servicio de recolección</p>
            <h1 className="cz-h1">Rutas y horarios de {barrio.nombre}</h1>
            <p className="cz-lead">
              {barrio.comuna?.nombre || 'Sin comuna'} · Zona {ZONAS[barrio.zona]?.toLowerCase() || 'sin definir'}
            </p>
          </div>
          <EstadoHoy estado={barrio.estadoHoy} />
        </div>

        <div className="cz-detalle">
          <div>
            {prox && (
              <div className="cz-proximo">
                <span className="cz-proximo__icono" aria-hidden="true">🚛</span>
                <div>
                  <p>{prox.enCurso ? 'Servicio en curso' : 'Próximo servicio'}</p>
                  <b>
                    {fechaRelativa(prox.fecha)} · {hora12(prox.horaInicio)}
                  </b>
                  <p>{barrio.rutas.find((r) => r.id === prox.rutaId)?.nombre}</p>
                </div>
              </div>
            )}

            {barrio.rutas.length === 0 && (
              <div className="cz-empty">
                <strong>Este barrio todavía no tiene una ruta asignada.</strong>
                Pronto aparecerán aquí los días y horarios del camión.
              </div>
            )}

            {barrio.rutas.map((r) => (
              <article key={r.id} className="cz-rcard">
                <div className="cz-rcard__top">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 17 }}>{r.nombre}</h2>
                    <span className="cz-rcard__meta">{TIPOS_SERVICIO[r.tipoServicio] || r.tipoServicio}</span>
                  </div>
                  <span className="cz-pill">Activa</span>
                </div>
                <DiasSemana dias={r.dias} />
                {r.turnos.length ? (
                  r.turnos.map((t, i) => (
                    <p key={i} className="cz-hora">
                      <span>Turno {t.turno.toLowerCase()}</span>
                      <b>{rangoHoras(t.horaInicio, t.horaFin)}</b>
                    </p>
                  ))
                ) : (
                  <p className="cz-hora"><span>Horario</span><b>Sin programación vigente</b></p>
                )}
                <div className="cz-rcard__acciones">
                  <span className="cz-small">
                    {r.totalPuntos} {r.totalPuntos === 1 ? 'punto de recolección' : 'puntos de recolección'}
                  </span>
                  {r.tieneTrazado && (
                    <Link className="cz-btn cz-btn--out cz-btn--sm" to={`/mapa?barrio=${barrio.id}&ruta=${r.id}`}>
                      Ver en el mapa
                    </Link>
                  )}
                </div>
              </article>
            ))}

            {conTurnos.length > 0 && (
              <button
                type="button"
                className="cz-btn cz-btn--ghost"
                style={{ marginTop: 12 }}
                onClick={() =>
                  descargarIcs(`recoleccion-${barrio.nombre.toLowerCase().replace(/\s+/g, '-')}.ics`, generarIcs(barrio, conTurnos, hoyBogota()))
                }
              >
                <span aria-hidden="true">📅</span> Agregar a mi calendario
              </button>
            )}
            <p className="cz-nota-lluvia">Los horarios pueden variar por lluvias o daños en los vehículos.</p>
          </div>

          <div>
            <div className="cz-rcard">
              <h2 style={{ margin: 0, fontSize: 16 }}>Puntos de recolección del barrio ({barrio.puntos.length})</h2>
              {barrio.puntos.length ? (
                <>
                  <ul className="cz-puntos">
                    {barrio.puntos.map((p) => (
                      <li key={p.id}>
                        <span>
                          {p.nombre}
                          {p.referencia && <small>{p.referencia}</small>}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Suspense fallback={<div className="cz-skeleton" style={{ height: 300 }} aria-hidden="true" />}>
                    <div style={{ marginTop: 14 }}>
                      <MiniMapa puntos={barrio.puntos} alto={320} etiqueta={`Mapa de los puntos de recolección de ${barrio.nombre}`} />
                    </div>
                  </Suspense>
                </>
              ) : (
                <p className="cz-muted" style={{ marginBottom: 0 }}>
                  Este barrio aún no tiene puntos de recolección registrados. Saca la basura al paso del camión.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
