import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getEstadoSimulacion, getResumen } from '../../api/endpoints.js';
import { ApiError } from '../../api/client.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import Icon from '../../components/Icon.jsx';
import mapa from '../../assets/mapa-simulacion.png';
import ServiciosDelDia from './dashboard/ServiciosDelDia.jsx';
import './dashboard/dashboard.css';

// Lectura tolerante: el backend puede nombrar distinto los campos de v_resumen_dashboard (ver README).
// Postgres devuelve los conteos como texto ("5"): se convierten a número.
const pick = (o, ...keys) => {
  for (const k of keys) {
    if (o && o[k] !== undefined && o[k] !== null) {
      const n = Number(o[k]);
      return Number.isNaN(n) ? o[k] : n;
    }
  }
  return undefined;
};
const dash = (v) => (v === undefined ? '—' : v);

// Texto del chip de la simulación: undefined mientras carga o si la consulta falla.
const textoSimulados = (n) => {
  if (n === undefined) return 'Simulación';
  if (n === 0) return 'Sin camiones en ruta';
  return `${n} camión${n === 1 ? '' : 'es'} en ruta`;
};

export default function DashboardPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [r, setR] = useState(null);
  const [error, setError] = useState(null);
  const [simulados, setSimulados] = useState(undefined);

  useEffect(() => {
    let vivo = true;
    getResumen()
      .then((d) => vivo && setR(d?.datos ?? d?.data ?? {}))
      .catch((err) => {
        if (!vivo) return;
        if (err instanceof ApiError && err.status === 401) {
          logout();
          navigate('/login', { replace: true, state: { motivo: 'expirada' } });
          return;
        }
        setError(err.message || 'No pudimos cargar el resumen.');
      });
    return () => {
      vivo = false;
    };
  }, [logout, navigate]);

  // Camiones simulados en este momento (GET /api/admin/simulacion/estado). Si falla, el chip queda neutro.
  useEffect(() => {
    let vivo = true;
    getEstadoSimulacion()
      .then((d) => vivo && setSimulados(Number(d?.datos?.total_activas ?? 0)))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  const veh = pick(r, 'vehiculos_operativos', 'total_vehiculos');
  const dispo = pick(r, 'vehiculos_disponibles');
  const enRuta = pick(r, 'vehiculos_en_ruta');
  const cond = pick(r, 'conductores_habilitados', 'total_conductores');
  const activos = pick(r, 'conductores_activos');
  const porVencer = pick(r, 'conductores_por_vencer');
  const rutas = pick(r, 'rutas_activas');
  const susp = pick(r, 'rutas_suspendidas');
  const totalRutas = pick(r, 'total_rutas') ?? (rutas !== undefined && susp !== undefined ? rutas + susp : undefined);
  // rutas_programadas cuenta las programaciones en estado "programada" (fn_dashboard_resumen).
  const programadas = pick(r, 'rutas_programadas');
  const serv = pick(r, 'servicios_hoy', 'servicios_programados');
  const conflicto = pick(r, 'servicios_conflicto', 'conflictos');
  const pct = (a, b) => (a !== undefined && b ? Math.min(100, Math.round((a / b) * 100)) : 0);

  return (
    <div className="dash">
      <header className="dash__head">
        <div>
          <h1>Panel Operativo · Buenaventura</h1>
          <p>
            {pick(r, 'total_localidades') !== undefined
              ? `${pick(r, 'total_localidades')} Localidades · ${pick(r, 'total_comunas')} Comunas · ${pick(r, 'total_barrios')} Barrios`
              : 'Buenaventura'}
          </p>
        </div>
        <div className="dash__actions">
          <div className="dash__row">
            <Link to="/programacion" className="btn-new"><Icon name="plus" size={22} /> Nueva Programación</Link>
            <button type="button" className="btn-bell" aria-label="Notificaciones"><Icon name="bell" size={24} /></button>
          </div>
          <button type="button" className="turno">Hoy · Turno Activo <Icon name="down" size={18} /></button>
        </div>
      </header>

      {error && <div className="notice notice--error dash__error" role="alert"><span className="notice__icon"><Icon name="alert" size={24} /></span><div className="notice__text"><strong>{error}</strong></div></div>}

      <div className="kpis kpis--5">
        <Link to="/vehiculos" className="kpi">
          <h3>Vehículos Operativos</h3>
          <b className="kpi__n">{dash(veh)}</b>
          <svg className="spark" viewBox="0 0 250 40" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0b8450" stopOpacity=".28" /><stop offset="1" stopColor="#0b8450" stopOpacity="0" /></linearGradient></defs>
            <path d="M0 30C25 20 45 14 70 22S110 36 135 26 175 6 200 12 235 20 250 14V40H0Z" fill="url(#sg)" />
            <path d="M0 30C25 20 45 14 70 22S110 36 135 26 175 6 200 12 235 20 250 14" fill="none" stroke="#0b8450" strokeWidth="2" />
          </svg>
          <span className="kpi__d">{dispo !== undefined ? `${dispo} disp.` : ''}{enRuta !== undefined ? ` · ${enRuta} en ruta` : ''}</span>
        </Link>

        <Link to="/conductores" className="kpi">
          <h3>Conductores Habilitados</h3>
          <b className="kpi__n">{dash(cond)}</b>
          <div className="bar"><i style={{ width: `${pct(activos, cond)}%`, background: '#0b8450' }} /></div>
          <span className="kpi__d">{activos !== undefined ? `${activos} activos` : ''}{porVencer !== undefined ? ` · ${porVencer} por vencer` : ''}</span>
        </Link>

        <Link to="/rutas" className="kpi">
          <h3>Rutas Activas</h3>
          <b className="kpi__n">{dash(rutas)}</b>
          <div className="bar"><i style={{ width: `${totalRutas !== undefined ? pct(rutas, totalRutas) : 55}%`, background: '#1177c4' }} /></div>
          <span className="kpi__d">
            {totalRutas !== undefined ? `${totalRutas} total${totalRutas === 1 ? '' : 'es'}` : ''}
            {susp !== undefined && (<>{totalRutas !== undefined ? ' · ' : ''}<u className="dot dot--idle" />{susp} suspendida{susp === 1 ? '' : 's'}</>)}
          </span>
        </Link>

        <Link to="/programacion" className="kpi">
          <h3>Rutas Programadas</h3>
          <b className="kpi__n">{dash(programadas)}</b>
          <span className="kpi__d">programaciones vigentes</span>
        </Link>

        <Link to="/programacion" className="kpi">
          <h3>Servicios Hoy</h3>
          <b className="kpi__n">{dash(serv)}</b>
          <div className="seg"><i style={{ background: '#0b3b3c' }} /><i style={{ background: '#2fa36b' }} /><i style={{ background: '#a8dcc0' }} /><i style={{ background: '#f5a623' }} /><i style={{ background: '#e8761f' }} /><i style={{ background: '#e3e8ea' }} /></div>
          <span className="kpi__d kpi__d--right">{conflicto !== undefined && (<><u className="dot dot--warn" />{conflicto} conflicto{conflicto === 1 ? '' : 's'}</>)}</span>
        </Link>
      </div>

      <div className="dash__grid">
        <ServiciosDelDia />

        <section className="panel">
          <h2>
            <Icon name="play" size={30} /> Simulación de Flota en Vivo
            <span className="chip"><u className={`dot ${simulados ? 'dot--ok' : 'dot--warn'}`} />{textoSimulados(simulados)}</span>
          </h2>
          <Link to="/simulacion" aria-label="Abrir la simulación de los camiones">
            <img className="mapa" src={mapa} alt="Vista previa del mapa de Buenaventura con la simulación de camiones" />
          </Link>
          <div className="sim">
            <div className="sim__row">
              <Link to="/simulacion" className="sim__btn"><Icon name="play" size={16} stroke={3} /> Abrir simulación</Link>
              <span className="sim__cada">Actualiza cada 5 s</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
