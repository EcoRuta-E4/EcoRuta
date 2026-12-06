import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BuscadorBarrio from '../../components/ciudadano/BuscadorBarrio.jsx';
import TarjetaDenuncia from '../../components/ciudadano/TarjetaDenuncia.jsx';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import { fechaRelativa, hora12 } from '../../components/ciudadano/utilidades.js';
import { obtenerResumenPublico } from '../../api/publico.js';
import { listarDenuncias } from '../../api/denuncias.js';
import { listarJornadas } from '../../api/comunidad.js';
import './inicio.css';

const ACCESOS = [
  { to: '/rutas-horarios', icono: '🗓️', titulo: '¿Cuándo pasa el camión?', texto: 'Días y horarios de tu barrio' },
  { to: '/mapa', icono: '🚛', titulo: 'Ver camiones en vivo', texto: 'Ruta y hora estimada de llegada' },
  { to: '/denuncias', icono: '📣', titulo: 'Reportar un problema', texto: 'Basura acumulada o puntos críticos' },
];

const CONSEJOS = [
  { foto: '/img/recoleccion.jpg', titulo: 'Respeta los horarios', texto: 'Saca la basura poco antes de que pase el camión, en los días de tu barrio.' },
  { foto: '/img/faro.jpg', titulo: 'Separa en la fuente', texto: 'Orgánicos, reciclables y no aprovechables en bolsas distintas.' },
  { foto: '/img/comunidad.jpg', titulo: 'Nada fuera de hora', texto: 'La basura en la calle fuera de hora atrae animales y tapa los desagües.' },
];

// Carga una sección sin bloquear el resto: si falla, la sección simplemente no se muestra.
function useSeccion(cargar) {
  const [estado, setEstado] = useState({ cargando: true, datos: null });
  useEffect(() => {
    let vigente = true;
    cargar()
      .then((res) => vigente && setEstado({ cargando: false, datos: res.datos }))
      .catch(() => vigente && setEstado({ cargando: false, datos: null }));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return estado;
}

export default function InicioPage() {
  useTitulo('Inicio');
  const navigate = useNavigate();
  const [barrio, setBarrio] = useState(null);
  const [aviso, setAviso] = useState('');
  const resumen = useSeccion(obtenerResumenPublico);
  const denuncias = useSeccion(() => listarDenuncias({ porPagina: 3 }));
  const jornadas = useSeccion(() => listarJornadas());

  function consultar(e) {
    e.preventDefault();
    if (!barrio) {
      setAviso('Escribe tu barrio y elígelo de la lista.');
      return;
    }
    navigate(`/rutas-horarios/${barrio.id}`);
  }

  const proximaJornada = jornadas.datos?.[0];

  return (
    <>
      <section className="cz-hero">
        <div className="cz-wrap">
          <h1>Sigue la ruta, cuida Buenaventura</h1>
          <p>Elige tu barrio y mira qué días pasa el camión, la ruta y los puntos de recolección más cercanos.</p>
          <form className="cz-finder" onSubmit={consultar} role="search">
            <BuscadorBarrio
              label="Busca tu barrio"
              ocultarLabel
              valor={barrio}
              onElegir={(b) => {
                setBarrio(b);
                setAviso('');
              }}
              placeholder="Escribe tu barrio, por ejemplo Bella Vista"
            />
            <button type="submit" className="cz-btn">Consultar</button>
          </form>
          {aviso && <p className="cz-hero__error" role="alert">{aviso}</p>}
          <div className="cz-zonas" aria-label="Buscar por zona">
            <Link className="cz-zona" to="/rutas-horarios?zona=isla">Isla de Cascajal</Link>
            <Link className="cz-zona" to="/rutas-horarios?zona=continente">Continente</Link>
            <Link className="cz-zona" to="/rutas-horarios">Todos los barrios</Link>
          </div>
          <p className="cz-hero__nota"><span aria-hidden="true">📍</span> Los camiones que ves en el mapa son simulados; no es seguimiento GPS.</p>
        </div>
      </section>

      <div className="cz-wrap">
        <nav className="cz-accesos" aria-label="Accesos rápidos">
          {ACCESOS.map((a) => (
            <Link key={a.to} to={a.to} className="cz-acceso">
              <span className="cz-acceso__icono" aria-hidden="true">{a.icono}</span>
              <span>
                <b>{a.titulo}</b>
                <span>{a.texto}</span>
              </span>
            </Link>
          ))}
        </nav>
      </div>

      <section className="cz-section">
        <div className="cz-wrap">
          <div className="cz-center" style={{ marginBottom: 28 }}>
            <p className="cz-eyebrow">Buenaventura limpia</p>
            <h2 className="cz-h2">Compromiso de todos</h2>
            <p className="cz-lead">Tres hábitos sencillos que mantienen limpio tu barrio.</p>
          </div>
          <div className="cz-grid cz-grid--3">
            {CONSEJOS.map((c) => (
              <article key={c.titulo} className="cz-pcard">
                <img src={c.foto} alt="" loading="lazy" />
                <h3>{c.titulo}</h3>
                <p>{c.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {resumen.datos && (
        <section className="cz-section cz-section--alt" aria-labelledby="cifras-titulo">
          <div className="cz-wrap">
            <div className="cz-head">
              <div>
                <p className="cz-eyebrow">El servicio en cifras</p>
                <h2 className="cz-h2" id="cifras-titulo">Recolección en Buenaventura</h2>
                <p className="cz-lead">Datos actualizados desde la programación del servicio.</p>
              </div>
            </div>
            <div className="cz-cifras">
              <div className="cz-cifra"><b>{resumen.datos.barriosConServicio}</b><span>barrios con servicio</span></div>
              <div className="cz-cifra"><b>{resumen.datos.rutasActivas}</b><span>rutas activas</span></div>
              <div className="cz-cifra"><b>{resumen.datos.puntosRecoleccion}</b><span>puntos de recolección</span></div>
            </div>
          </div>
        </section>
      )}

      <section className="cz-section">
        <div className="cz-wrap cz-inicio-participa">
          <div>
            <div className="cz-head">
              <div>
                <p className="cz-eyebrow">Participación ciudadana</p>
                <h2 className="cz-h2">Últimas denuncias</h2>
                <p className="cz-lead">Reportes públicos de la comunidad.</p>
              </div>
              <Link to="/denuncias" className="cz-btn cz-btn--out cz-btn--sm">Ver todas</Link>
            </div>
            {denuncias.cargando && <div className="cz-skeleton" aria-hidden="true" />}
            {!denuncias.cargando && denuncias.datos?.elementos?.length > 0 && (
              <div className="cz-grid cz-grid--2">
                {denuncias.datos.elementos.slice(0, 3).map((d) => <TarjetaDenuncia key={d.id} denuncia={d} />)}
              </div>
            )}
            {!denuncias.cargando && !denuncias.datos?.elementos?.length && (
              <p className="cz-empty">Todavía no hay denuncias publicadas.</p>
            )}
          </div>
          <aside aria-labelledby="jornada-titulo">
            <div className="cz-head">
              <div>
                <p className="cz-eyebrow">Comunidad</p>
                <h2 className="cz-h2" id="jornada-titulo">Próxima jornada</h2>
              </div>
              <Link to="/comunidad?tab=jornadas" className="cz-btn cz-btn--out cz-btn--sm">Ver todas</Link>
            </div>
            {proximaJornada ? (
              <article className="cz-card cz-jornada-mini">
                <img src="/img/trabajadores.jpg" alt="" loading="lazy" />
                <h3>{proximaJornada.titulo}</h3>
                <p>
                  <span aria-hidden="true">🗓️</span> {fechaRelativa(proximaJornada.fecha)} · {hora12(proximaJornada.horaInicio)}
                </p>
                <p><span aria-hidden="true">📍</span> {proximaJornada.lugar}</p>
                <Link to="/comunidad?tab=jornadas" className="cz-link">Quiero participar</Link>
              </article>
            ) : (
              !jornadas.cargando && <p className="cz-empty">No hay jornadas programadas por ahora.</p>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
