import { Fragment, useEffect, useState } from 'react';
import { actualizarDenunciaAdmin, historialDenunciaAdmin, listarDenunciasAdmin } from '../../../api/participacion.js';
import { useSesionVencida } from '../conductores/utilidades.js';
import { Avisos, Paginas, Pill } from './piezas.jsx';
import { CATEGORIAS, ESTADOS, TRANSICIONES, fechaHora, useAvisoTemporal, useBusqueda, useLista } from './comun.js';

/** Cambiar el estado (solo a los permitidos), responder, ocultar y ver el historial de una denuncia. */
function Gestion({ denuncia, onGuardado, sesionVencida }) {
  const [estado, setEstado] = useState('');
  const [respuesta, setRespuesta] = useState(denuncia.respuestaAdmin || '');
  const [historial, setHistorial] = useState([]);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    historialDenunciaAdmin(denuncia.id)
      .then((r) => vivo && setHistorial(r.datos))
      .catch((err) => vivo && !sesionVencida(err) && setError(err.message));
    return () => {
      vivo = false;
    };
  }, [denuncia.id, sesionVencida]);

  async function guardar(cambios, mensaje) {
    setGuardando(true);
    setError('');
    try {
      const r = await actualizarDenunciaAdmin(denuncia.id, cambios);
      setHistorial(r.datos.historial);
      setEstado('');
      onGuardado(mensaje || r.mensaje);
    } catch (err) {
      if (!sesionVencida(err)) setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  function enviar(e) {
    e.preventDefault();
    const cambios = {};
    if (estado) cambios.estado = estado;
    if (respuesta.trim() !== (denuncia.respuestaAdmin || '')) cambios.respuesta = respuesta.trim();
    if (!Object.keys(cambios).length) {
      setError('Elige un nuevo estado o escribe una respuesta.');
      return;
    }
    guardar(cambios);
  }

  return (
    <div className="par-gestion">
      <div className="par-gestion__texto">
        <p>
          <b>{CATEGORIAS[denuncia.categoria] || denuncia.categoria}</b> · {denuncia.barrio.nombre} · {denuncia.apoyos}{' '}
          {denuncia.apoyos === 1 ? 'apoyo' : 'apoyos'}
        </p>
        <p className="par-pre">{denuncia.descripcion}</p>
        <p className="par-sutil">
          Autor: {denuncia.autor.nombre} ({denuncia.autor.correo})
        </p>
        <a className="cond-enlace" href={`/denuncias/${denuncia.id}`} target="_blank" rel="noopener noreferrer">
          Ver como la ve el público ↗
        </a>
      </div>

      <form className="par-gestion__form" onSubmit={enviar}>
        <label className="cond-fila cond-fila--campo">
          <span>Nuevo estado</span>
          <select value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Sin cambio ({ESTADOS[denuncia.estado]})</option>
            {TRANSICIONES[denuncia.estado].map((o) => (
              <option key={o} value={o}>
                {ESTADOS[o]}
              </option>
            ))}
          </select>
        </label>
        <label className="cond-fila cond-fila--campo">
          <span>Respuesta pública (opcional, la ve el ciudadano)</span>
          <textarea rows={3} maxLength={1000} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} />
        </label>
        {error && (
          <p className="par-error" role="alert">
            {error}
          </p>
        )}
        <div className="par-acciones">
          <button type="submit" className="cond-btn cond-btn--sm" disabled={guardando}>
            Guardar
          </button>
          <button
            type="button"
            className={`cond-btn cond-btn--sm ${denuncia.oculta ? 'cond-btn--borde' : 'cond-btn--peligro'}`}
            disabled={guardando}
            onClick={() =>
              guardar(
                { oculta: !denuncia.oculta },
                denuncia.oculta ? 'La denuncia es visible de nuevo.' : 'Denuncia oculta al público.',
              )
            }
          >
            {denuncia.oculta ? 'Mostrar al público' : 'Ocultar'}
          </button>
        </div>

        <h3 className="par-subtitulo">Historial</h3>
        <ol className="par-historial">
          {historial.map((h, i) => (
            <li key={i}>
              <Pill estado={h.estado} />{' '}
              <span className="par-sutil">
                {fechaHora(h.creadoEn)}
                {h.por ? ` · ${h.por}` : ''}
              </span>
              {h.comentario && <p>{h.comentario}</p>}
            </li>
          ))}
        </ol>
      </form>
    </div>
  );
}

export default function TabDenuncias() {
  const sesionVencida = useSesionVencida();
  const [filtros, setFiltros] = useState({ estado: '', oculta: '', q: '', pagina: 1 });
  const [q, setQ] = useBusqueda((texto) => setFiltros((f) => (f.q === texto ? f : { ...f, q: texto, pagina: 1 })));
  const [abierta, setAbierta] = useState(null);
  const [exito, setExito] = useAvisoTemporal();
  const [recarga, setRecarga] = useState(0);
  const { datos, error } = useLista(() => listarDenunciasAdmin(filtros), [filtros, recarga], sesionVencida);

  const filtro = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value, pagina: 1 }));

  return (
    <section aria-label="Denuncias">
      <Avisos error={error} exito={exito} />
      <div className="par-filtros">
        <label className="cond-buscar par-buscar">
          <span className="cond-oculto">Buscar denuncia</span>
          <input
            type="search"
            placeholder="Buscar por título o descripción..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <select aria-label="Filtrar por estado" value={filtros.estado} onChange={filtro('estado')}>
          <option value="">Todos los estados</option>
          {Object.entries(ESTADOS).map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
        <select aria-label="Filtrar por visibilidad" value={filtros.oculta} onChange={filtro('oculta')}>
          <option value="">Visibles y ocultas</option>
          <option value="false">Solo visibles</option>
          <option value="true">Solo ocultas</option>
        </select>
      </div>

      <div className="par-tabla-marco">
        <table className="par-tabla">
          <thead>
            <tr>
              <th scope="col">Denuncia</th>
              <th scope="col">Barrio</th>
              <th scope="col">Estado</th>
              <th scope="col">Apoyos</th>
              <th scope="col">Fecha</th>
              <th scope="col">
                <span className="cond-oculto">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {!datos && !error && (
              <tr>
                <td colSpan={6} className="cond-vacio">
                  Cargando denuncias…
                </td>
              </tr>
            )}
            {datos && !datos.elementos.length && (
              <tr>
                <td colSpan={6} className="cond-vacio">
                  No hay denuncias con esos filtros.
                </td>
              </tr>
            )}
            {datos?.elementos.map((d) => (
              <Fragment key={d.id}>
                <tr className={d.oculta ? 'is-oculta' : ''}>
                  <td>
                    <b>{d.titulo}</b>
                    <small>
                      {CATEGORIAS[d.categoria] || d.categoria}
                      {d.tieneFoto ? ' · con foto' : ''}
                      {d.oculta ? ' · oculta' : ''}
                    </small>
                  </td>
                  <td>{d.barrio.nombre}</td>
                  <td>
                    <Pill estado={d.estado} />
                  </td>
                  <td>{d.apoyos}</td>
                  <td>{fechaHora(d.creadoEn)}</td>
                  <td>
                    <button
                      type="button"
                      className="cond-btn cond-btn--borde cond-btn--sm"
                      aria-expanded={abierta === d.id}
                      onClick={() => setAbierta(abierta === d.id ? null : d.id)}
                    >
                      {abierta === d.id ? 'Cerrar' : 'Gestionar'}
                    </button>
                  </td>
                </tr>
                {abierta === d.id && (
                  <tr className="par-tabla__detalle">
                    <td colSpan={6}>
                      <Gestion
                        denuncia={d}
                        sesionVencida={sesionVencida}
                        onGuardado={(m) => {
                          setExito(m);
                          setRecarga((n) => n + 1);
                        }}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <Paginas datos={datos} onCambiar={(p) => setFiltros((f) => ({ ...f, pagina: p }))} />
    </section>
  );
}
