import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import Avatar from '../../components/ciudadano/Avatar.jsx';
import EstadoDenuncia from '../../components/ciudadano/EstadoDenuncia.jsx';
import BotonApoyo from '../../components/ciudadano/BotonApoyo.jsx';
import { CATEGORIAS_DENUNCIA, ESTADOS_DENUNCIA } from '../../components/ciudadano/etiquetas.js';
import { fechaCorta, mensajeDeError } from '../../components/ciudadano/utilidades.js';
import { obtenerDenuncia, urlFotoDenuncia } from '../../api/denuncias.js';
import './denuncias.css';

const MiniMapa = lazy(() => import('../../components/ciudadano/mapa/MiniMapa.jsx'));

export default function DenunciaDetallePage() {
  const { id } = useParams();
  const location = useLocation();
  const recienCreada = location.state?.creada === true;
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  useTitulo(d ? d.titulo : 'Denuncia');

  useEffect(() => {
    let vigente = true;
    setD(null);
    setError('');
    obtenerDenuncia(id)
      .then((r) => vigente && setD(r.datos))
      .catch((err) => vigente && setError(mensajeDeError(err)));
    return () => {
      vigente = false;
    };
  }, [id]);

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap cz-wrap--angosto">
        <Link to="/denuncias" className="cz-volver">← Volver a Denuncias</Link>

        {recienCreada && d && (
          <Aviso tipo="ok" titulo="¡Tu denuncia quedó publicada!">
            <p className="cz-m0">Puedes seguir su estado aquí o en Mi cuenta → Mis denuncias.</p>
          </Aviso>
        )}
        {error && <Aviso tipo="error" titulo="No pudimos mostrar esta denuncia.">{error}</Aviso>}
        {!error && !d && <p className="cz-loading">Cargando la denuncia…</p>}

        {d && (
          <article className="cz-denuncia">
            {d.tieneFoto && <img className="cz-denuncia__foto" src={urlFotoDenuncia(d.id)} alt={`Foto de la denuncia: ${d.titulo}`} />}
            <div className="cz-denuncia__cuerpo">
              <div className="cz-post__fila">
                <EstadoDenuncia estado={d.estado} />
                <span className="cz-badge cz-badge--neutral">{CATEGORIAS_DENUNCIA[d.categoria]}</span>
              </div>
              <h1 className="cz-h2">{d.titulo}</h1>
              <p className="cz-denuncia__autor">
                <Avatar nombre={d.autorNombre} />
                <span>
                  <b>{d.autorNombre}</b>
                  <br />
                  <span className="cz-small">
                    <span aria-hidden="true">📍</span> {d.barrio.nombre} · {fechaCorta(d.creadoEn)}
                  </span>
                </span>
              </p>
              <p className="cz-denuncia__texto">{d.descripcion}</p>
              <BotonApoyo denunciaId={d.id} apoyos={d.apoyos} yoApoyo={d.yoApoyo} />

              {d.lat !== null && d.lng !== null && (
                <div className="cz-denuncia__mapa">
                  <h2 className="cz-h3">Ubicación</h2>
                  <Suspense fallback={<p className="cz-loading">Cargando el mapa…</p>}>
                    <MiniMapa ubicacion={{ lat: d.lat, lng: d.lng }} alto={260} etiqueta="Ubicación de la denuncia" />
                  </Suspense>
                </div>
              )}

              <h2 className="cz-h3">Seguimiento</h2>
              <ol className="cz-historial">
                {d.historial.map((h, i) => (
                  <li key={i} className={`cz-historial__item cz-historial__item--${h.estado}`}>
                    <b>{ESTADOS_DENUNCIA[h.estado]}</b> <span className="cz-small">· {fechaCorta(h.creadoEn)}</span>
                    {h.comentario && <p>{h.comentario}</p>}
                  </li>
                ))}
              </ol>
              {d.respuestaAdmin && (
                <Aviso tipo="ok" titulo="Respuesta de la administración">
                  <p className="cz-m0">{d.respuestaAdmin}</p>
                </Aviso>
              )}
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
