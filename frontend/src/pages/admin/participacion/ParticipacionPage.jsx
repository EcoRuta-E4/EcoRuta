import { useSearchParams } from 'react-router-dom';
import TabDenuncias from './TabDenuncias.jsx';
import TabForo from './TabForo.jsx';
import TabJornadas from './TabJornadas.jsx';
import TabCiudadanos from './TabCiudadanos.jsx';
import '../conductores/conductores.css';
import './participacion.css';

const PESTANAS = [
  { clave: 'denuncias', etiqueta: 'Denuncias', Componente: TabDenuncias },
  { clave: 'foro', etiqueta: 'Foro', Componente: TabForo },
  { clave: 'jornadas', etiqueta: 'Jornadas', Componente: TabJornadas },
  { clave: 'ciudadanos', etiqueta: 'Ciudadanos', Componente: TabCiudadanos },
];

/** Participación ciudadana (/admin/participacion): moderación con el estilo del panel admin. */
export default function ParticipacionPage() {
  const [params, setParams] = useSearchParams();
  const activa = PESTANAS.find((p) => p.clave === params.get('tab')) || PESTANAS[0];
  const { Componente } = activa;

  // Flechas izquierda/derecha para moverse entre pestañas (patrón accesible de tabs)
  function alTeclear(e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = PESTANAS.indexOf(activa);
    const siguiente = PESTANAS[(i + (e.key === 'ArrowRight' ? 1 : PESTANAS.length - 1)) % PESTANAS.length];
    setParams({ tab: siguiente.clave });
    document.getElementById(`par-tab-${siguiente.clave}`)?.focus();
  }

  return (
    <div className="cond par">
      <header className="par-head">
        <h1>Participación ciudadana</h1>
        <p>Modera las denuncias y el foro, organiza jornadas y gestiona las cuentas de ciudadano.</p>
      </header>
      <div className="cond-card">
        <div className="cond-tabs" role="tablist" aria-label="Secciones de participación" onKeyDown={alTeclear}>
          {PESTANAS.map((p) => (
            <button
              key={p.clave}
              id={`par-tab-${p.clave}`}
              type="button"
              role="tab"
              aria-selected={p === activa}
              aria-controls="par-panel"
              tabIndex={p === activa ? 0 : -1}
              className={`cond-tab ${p === activa ? 'is-activa' : ''}`}
              onClick={() => setParams({ tab: p.clave })}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>
        <div id="par-panel" role="tabpanel" aria-labelledby={`par-tab-${activa.clave}`} className="par-panel">
          <Componente key={activa.clave} />
        </div>
      </div>
    </div>
  );
}
