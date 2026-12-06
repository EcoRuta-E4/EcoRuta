import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import Paginacion from '../../components/ciudadano/Paginacion.jsx';
import TarjetaPublicacion from '../../components/ciudadano/TarjetaPublicacion.jsx';
import TarjetaJornada from '../../components/ciudadano/TarjetaJornada.jsx';
import { CATEGORIAS_FORO } from '../../components/ciudadano/etiquetas.js';
import { mensajeDeError } from '../../components/ciudadano/utilidades.js';
import { listarJornadas, listarPublicaciones } from '../../api/comunidad.js';
import './comunidad.css';

function Foro({ params, setParams }) {
  const categoria = params.get('categoria') || '';
  const pagina = Number(params.get('pagina')) || 1;
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    listarPublicaciones({ categoria, pagina })
      .then((r) => {
        if (!vigente) return;
        setResultado(r.datos);
        setError('');
      })
      .catch((err) => vigente && setError(mensajeDeError(err)));
    return () => {
      vigente = false;
    };
  }, [categoria, pagina]);

  const cambiar = (campo, valor) => {
    const nuevos = new URLSearchParams(params);
    if (valor) nuevos.set(campo, valor);
    else nuevos.delete(campo);
    if (campo !== 'pagina') nuevos.delete('pagina');
    setParams(nuevos);
  };

  return (
    <div role="tabpanel" id="panel-foro" aria-labelledby="tab-foro">
      <div className="cz-chips" role="group" aria-label="Filtrar por categoría">
        <button type="button" className="cz-chip" aria-pressed={!categoria} onClick={() => cambiar('categoria', '')}>Todas</button>
        {Object.entries(CATEGORIAS_FORO).map(([v, t]) => (
          <button key={v} type="button" className="cz-chip" aria-pressed={categoria === v} onClick={() => cambiar('categoria', v)}>{t}</button>
        ))}
      </div>
      {error && <Aviso tipo="error" titulo="No pudimos cargar el foro.">{error}</Aviso>}
      {!error && !resultado && <p className="cz-loading">Cargando publicaciones…</p>}
      {resultado && resultado.elementos.length === 0 && (
        <div className="cz-empty">
          <strong>Todavía no hay publicaciones{categoria ? ' en esta categoría' : ''}.</strong>
          Comparte un consejo, una pregunta o una iniciativa para tu barrio.
        </div>
      )}
      {resultado && resultado.elementos.length > 0 && (
        <>
          <div className="cz-foro">
            {resultado.elementos.map((p) => <TarjetaPublicacion key={p.id} publicacion={p} />)}
          </div>
          <Paginacion pagina={resultado.pagina} totalPaginas={resultado.totalPaginas} onCambiar={(p) => cambiar('pagina', p > 1 ? String(p) : '')} />
        </>
      )}
    </div>
  );
}

function Jornadas() {
  const [proximas, setProximas] = useState(null);
  const [pasadas, setPasadas] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    listarJornadas()
      .then((r) => vigente && setProximas(r.datos))
      .catch((err) => vigente && setError(mensajeDeError(err)));
    listarJornadas({ pasadas: true })
      .then((r) => vigente && setPasadas(r.datos.slice(0, 4)))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);

  return (
    <div role="tabpanel" id="panel-jornadas" aria-labelledby="tab-jornadas">
      <p className="cz-lead cz-m0">Jornadas de limpieza y reciclaje organizadas con la administración. Marca "Asistiré" para que sepan cuántos van.</p>
      {error && <Aviso tipo="error" titulo="No pudimos cargar las jornadas.">{error}</Aviso>}
      {!error && !proximas && <p className="cz-loading">Cargando jornadas…</p>}
      {proximas && proximas.length === 0 && (
        <div className="cz-empty"><strong>No hay jornadas programadas por ahora.</strong>Vuelve pronto: la administración las publica aquí.</div>
      )}
      {proximas && proximas.length > 0 && (
        <div className="cz-grid cz-grid--2 cz-jornadas">
          {proximas.map((j) => <TarjetaJornada key={j.id} jornada={j} />)}
        </div>
      )}
      {pasadas.length > 0 && (
        <>
          <h2 className="cz-h3">Jornadas anteriores</h2>
          <div className="cz-grid cz-grid--2 cz-jornadas cz-jornadas--pasadas">
            {pasadas.map((j) => <TarjetaJornada key={j.id} jornada={j} pasada />)}
          </div>
        </>
      )}
    </div>
  );
}

export default function ComunidadPage() {
  useTitulo('Comunidad');
  const { esCiudadano, esAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'jornadas' ? 'jornadas' : 'foro';

  const elegirTab = (t) => setParams(t === 'jornadas' ? { tab: 'jornadas' } : {});
  const alTeclear = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const otra = tab === 'foro' ? 'jornadas' : 'foro';
      elegirTab(otra);
      document.getElementById(`tab-${otra}`)?.focus();
    }
  };
  const nueva = esCiudadano ? '/comunidad/nueva' : `/ingresar?volver=${encodeURIComponent('/comunidad/nueva')}`;

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap">
        <div className="cz-head">
          <div>
            <p className="cz-eyebrow">Entre vecinos</p>
            <h1 className="cz-h1">Comunidad</h1>
            <p className="cz-lead">Consejos, preguntas e iniciativas para cuidar Buenaventura, y las jornadas de limpieza.</p>
          </div>
          {tab === 'foro' && !esAdmin && <Link to={nueva} className="cz-btn">+ Nueva publicación</Link>}
        </div>

        <div className="cz-tabs" role="tablist" aria-label="Secciones de la comunidad" onKeyDown={alTeclear}>
          <button type="button" role="tab" id="tab-foro" aria-controls="panel-foro" aria-selected={tab === 'foro'} tabIndex={tab === 'foro' ? 0 : -1} onClick={() => elegirTab('foro')}>
            Foro
          </button>
          <button type="button" role="tab" id="tab-jornadas" aria-controls="panel-jornadas" aria-selected={tab === 'jornadas'} tabIndex={tab === 'jornadas' ? 0 : -1} onClick={() => elegirTab('jornadas')}>
            Jornadas
          </button>
        </div>

        {tab === 'foro' ? <Foro params={params} setParams={setParams} /> : <Jornadas />}
      </div>
    </section>
  );
}
