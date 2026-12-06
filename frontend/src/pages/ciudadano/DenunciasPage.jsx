import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import Paginacion from '../../components/ciudadano/Paginacion.jsx';
import BuscadorBarrio from '../../components/ciudadano/BuscadorBarrio.jsx';
import TarjetaDenuncia from '../../components/ciudadano/TarjetaDenuncia.jsx';
import BotonApoyo from '../../components/ciudadano/BotonApoyo.jsx';
import { CATEGORIAS_DENUNCIA, ESTADOS_DENUNCIA } from '../../components/ciudadano/etiquetas.js';
import { mensajeDeError } from '../../components/ciudadano/utilidades.js';
import { listarDenuncias } from '../../api/denuncias.js';
import './denuncias.css';

export default function DenunciasPage() {
  useTitulo('Denuncias');
  const { esCiudadano, esAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const filtros = {
    barrioId: params.get('barrio') || '',
    categoria: params.get('categoria') || '',
    estado: params.get('estado') || '',
    orden: params.get('orden') || 'recientes',
    pagina: Number(params.get('pagina')) || 1,
  };
  const [barrio, setBarrio] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const clave = params.toString();

  useEffect(() => {
    let vigente = true;
    setError('');
    const consulta = Object.fromEntries(new URLSearchParams(clave));
    listarDenuncias({
      barrioId: consulta.barrio,
      categoria: consulta.categoria,
      estado: consulta.estado,
      orden: consulta.orden,
      pagina: consulta.pagina,
    })
      .then((r) => vigente && setResultado(r.datos))
      .catch((err) => vigente && setError(mensajeDeError(err)));
    return () => {
      vigente = false;
    };
  }, [clave]);

  function cambiar(campo, valor) {
    const nuevos = new URLSearchParams(params);
    if (valor) nuevos.set(campo, valor);
    else nuevos.delete(campo);
    if (campo !== 'pagina') nuevos.delete('pagina');
    setParams(nuevos);
  }

  const nueva = esCiudadano ? '/denuncias/nueva' : `/ingresar?volver=${encodeURIComponent('/denuncias/nueva')}`;
  const hayFiltros = filtros.barrioId || filtros.categoria || filtros.estado;

  return (
    <section className="cz-section cz-section--alt">
      <div className="cz-wrap">
        <div className="cz-head">
          <div>
            <p className="cz-eyebrow">Participación ciudadana</p>
            <h1 className="cz-h1">Denuncias de la comunidad</h1>
            <p className="cz-lead">Reporta basura acumulada, puntos críticos o cuando el camión no pasó. Apoya los reportes de tus vecinos.</p>
          </div>
          {!esAdmin && (
            <Link to={nueva} className="cz-btn">
              + Nueva denuncia
            </Link>
          )}
        </div>

        <div className="cz-emergencia" role="note">
          <span aria-hidden="true">⚠️</span>
          <p>
            Estos reportes los hace la comunidad y son públicos; no reemplazan una denuncia formal. Si hay una emergencia
            (incendio, persona herida o riesgo inmediato), llama a la <b>línea de emergencias 123</b>.
          </p>
        </div>

        <form className="cz-filtros" onSubmit={(e) => e.preventDefault()} aria-label="Filtrar denuncias">
          <BuscadorBarrio
            label="Barrio"
            valor={barrio}
            placeholder="Todos los barrios"
            onElegir={(b) => {
              setBarrio(b);
              cambiar('barrio', b ? String(b.id) : '');
            }}
          />
          <div className="cz-field">
            <label className="cz-label" htmlFor="f-categoria">Categoría</label>
            <select id="f-categoria" className="cz-select" value={filtros.categoria} onChange={(e) => cambiar('categoria', e.target.value)}>
              <option value="">Todas</option>
              {Object.entries(CATEGORIAS_DENUNCIA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          <div className="cz-field">
            <label className="cz-label" htmlFor="f-estado">Estado</label>
            <select id="f-estado" className="cz-select" value={filtros.estado} onChange={(e) => cambiar('estado', e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(ESTADOS_DENUNCIA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
          <div className="cz-field">
            <label className="cz-label" htmlFor="f-orden">Ordenar por</label>
            <select id="f-orden" className="cz-select" value={filtros.orden} onChange={(e) => cambiar('orden', e.target.value === 'recientes' ? '' : e.target.value)}>
              <option value="recientes">Más recientes</option>
              <option value="apoyadas">Más apoyadas</option>
            </select>
          </div>
        </form>

        {error && <Aviso tipo="error" titulo="No pudimos cargar las denuncias.">{error}</Aviso>}

        {!error && !resultado && <p className="cz-loading">Cargando denuncias…</p>}

        {resultado && resultado.elementos.length === 0 && (
          <div className="cz-empty">
            <strong>{hayFiltros ? 'No hay denuncias con esos filtros.' : 'Todavía no hay denuncias.'}</strong>
            {hayFiltros ? 'Prueba quitando algún filtro.' : 'Sé el primero en reportar un problema de tu barrio.'}
          </div>
        )}

        {resultado && resultado.elementos.length > 0 && (
          <>
            <p className="cz-small" aria-live="polite">
              {resultado.total} {resultado.total === 1 ? 'denuncia' : 'denuncias'}
            </p>
            <div className="cz-grid cz-grid--3">
              {resultado.elementos.map((d) => (
                <TarjetaDenuncia
                  key={d.id}
                  denuncia={d}
                  accion={<BotonApoyo denunciaId={d.id} apoyos={d.apoyos} yoApoyo={d.yoApoyo} />}
                />
              ))}
            </div>
            <Paginacion
              pagina={resultado.pagina}
              totalPaginas={resultado.totalPaginas}
              onCambiar={(p) => {
                cambiar('pagina', p > 1 ? String(p) : '');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )}
      </div>
    </section>
  );
}
