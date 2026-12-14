import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import { buscarBarrios, listarComunasPublico } from '../../api/publico.js';
import { diasCortos, mensajeDeError, ZONAS } from '../../components/ciudadano/utilidades.js';
import './rutas-horarios.css';

const POR_PAGINA = 12;

export default function RutasHorariosPage() {
  useTitulo('Rutas y horarios');
  const [params, setParams] = useSearchParams();
  const zona = params.get('zona') || '';
  const comunaId = params.get('comuna') || '';
  const [q, setQ] = useState(params.get('q') || '');
  const [busqueda, setBusqueda] = useState(q.trim());
  const [comunas, setComunas] = useState([]);
  const [barrios, setBarrios] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [totales, setTotales] = useState({ total: 0, totalPaginas: 1 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    listarComunasPublico().then((r) => setComunas(r.datos)).catch(() => setComunas([]));
  }, []);

  // Espera 300 ms después de escribir antes de buscar
  useEffect(() => {
    const t = setTimeout(() => setBusqueda(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  // Al cambiar los filtros se vuelve a la primera página
  useEffect(() => {
    setPagina(1);
  }, [busqueda, zona, comunaId]);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError('');
    buscarBarrios({ q: busqueda, zona, comunaId, pagina, porPagina: POR_PAGINA })
      .then((res) => {
        if (!vigente) return;
        setBarrios((prev) => (pagina === 1 ? res.datos.elementos : [...prev, ...res.datos.elementos]));
        setTotales({ total: res.datos.total, totalPaginas: res.datos.totalPaginas });
      })
      .catch((err) => vigente && setError(mensajeDeError(err)))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [busqueda, zona, comunaId, pagina]);

  function cambiarFiltro(clave, valor) {
    const nuevos = new URLSearchParams(params);
    if (valor) nuevos.set(clave, valor);
    else nuevos.delete(clave);
    if (clave === 'zona') nuevos.delete('comuna');
    setParams(nuevos, { replace: true });
  }

  const comunasVisibles = zona ? comunas.filter((c) => c.zona === zona) : comunas;

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap">
        <div className="cz-head">
          <div>
            <p className="cz-eyebrow">Servicio de recolección</p>
            <h1 className="cz-h1">Rutas y horarios</h1>
            <p className="cz-lead">Busca tu barrio para ver qué días pasa el camión, a qué hora y dónde están los puntos de recolección.</p>
          </div>
        </div>

        <form className="cz-filtros" role="search" onSubmit={(e) => e.preventDefault()}>
          <div className="cz-field">
            <label className="cz-label" htmlFor="buscar-barrio">Nombre del barrio</label>
            <input
              id="buscar-barrio"
              className="cz-input"
              type="search"
              placeholder="Por ejemplo, Bella Vista"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="cz-field">
            <label className="cz-label" htmlFor="filtro-zona">Zona</label>
            <select id="filtro-zona" className="cz-select" value={zona} onChange={(e) => cambiarFiltro('zona', e.target.value)}>
              <option value="">Isla y continente</option>
              {Object.entries(ZONAS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          <div className="cz-field">
            <label className="cz-label" htmlFor="filtro-comuna">Comuna</label>
            <select id="filtro-comuna" className="cz-select" value={comunaId} onChange={(e) => cambiarFiltro('comuna', e.target.value)}>
              <option value="">Todas las comunas</option>
              {comunasVisibles.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </div>
        </form>

        <p className="cz-small" aria-live="polite">
          {!cargando && !error && `${totales.total} ${totales.total === 1 ? 'barrio encontrado' : 'barrios encontrados'}`}
        </p>

        {error && <Aviso tipo="error" titulo="No pudimos cargar los barrios.">{error}</Aviso>}

        {!error && !cargando && barrios.length === 0 && (
          <div className="cz-empty">
            <strong>No encontramos barrios con esa búsqueda.</strong>
            Revisa cómo está escrito el nombre (prueba sin tildes o con menos letras) o quita los filtros de zona y comuna.
          </div>
        )}

        <div className="cz-barrios">
          {barrios.map((b) => (
            <article key={b.id} className="cz-barrio-card">
              <h3><Link to={`/rutas-horarios/${b.id}`}>{b.nombre}</Link></h3>
              <span className="cz-barrio-card__meta">
                {b.comuna?.nombre || 'Sin comuna'} · {ZONAS[b.zona] || 'Zona sin definir'}
              </span>
              <div className="cz-barrio-card__fila">
                {b.totalRutas > 0 ? (
                  <>
                    <span>{b.totalRutas} {b.totalRutas === 1 ? 'ruta' : 'rutas'}</span>
                    <b>{diasCortos(b.dias)}</b>
                  </>
                ) : (
                  <span className="cz-barrio-card__sin">Aún sin ruta asignada</span>
                )}
              </div>
            </article>
          ))}
        </div>

        {cargando && <p className="cz-loading">Cargando barrios…</p>}

        {!cargando && pagina < totales.totalPaginas && (
          <div className="cz-cargar-mas">
            <span className="cz-small">Mostrando {barrios.length} de {totales.total}</span>
            <button type="button" className="cz-btn cz-btn--out" onClick={() => setPagina((p) => p + 1)}>
              Cargar más barrios
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
