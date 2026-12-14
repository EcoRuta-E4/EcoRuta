import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import Avatar from './Avatar.jsx';
import AvisoCorreo from './AvisoCorreo.jsx';
// Logos con fondo transparente (los mismos del login administrativo)
// Versiones pequeñas (88 px de alto) de los logos: se muestran a 32-44 px y las originales pesan 1,7 MB.
import logoEcoRuta from '../../assets/ciudadano/logo-ecoruta-88.png';
import escudo from '../../assets/ciudadano/escudo-buenaventura-88.png';
import logoBma from '../../assets/ciudadano/logo-bma-88.png';
import '../../pages/ciudadano/ciudadano.css';

const MENU = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/rutas-horarios', label: 'Rutas y horarios' },
  { to: '/mapa', label: 'Mapa' },
  { to: '/denuncias', label: 'Denuncias' },
  { to: '/comunidad', label: 'Comunidad' },
];

const claseLink = ({ isActive }) => (isActive ? 'is-active' : undefined);

function MenuCuenta({ nombre, onSalir }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const cerrarFuera = (e) => {
      if (caja.current && !caja.current.contains(e.target)) setAbierto(false);
    };
    const cerrarEsc = (e) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('mousedown', cerrarFuera);
    document.addEventListener('keydown', cerrarEsc);
    return () => {
      document.removeEventListener('mousedown', cerrarFuera);
      document.removeEventListener('keydown', cerrarEsc);
    };
  }, [abierto]);

  return (
    <div className="cz-cuenta" ref={caja}>
      <button
        type="button"
        className="cz-cuenta__btn"
        aria-haspopup="true"
        aria-expanded={abierto}
        onClick={() => setAbierto((v) => !v)}
      >
        <Avatar nombre={nombre} />
        <span>{nombre.split(' ')[0]}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {abierto && (
        <div className="cz-cuenta__menu" onClick={() => setAbierto(false)}>
          <Link to="/mi-cuenta">Mi cuenta</Link>
          <Link to="/mi-cuenta?tab=denuncias">Mis denuncias</Link>
          <Link to="/mi-cuenta?tab=publicaciones">Mis publicaciones</Link>
          <button type="button" onClick={onSalir}>Cerrar sesión</button>
        </div>
      )}
    </div>
  );
}

function Acciones({ enPanel = false }) {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const volver = encodeURIComponent(location.pathname + location.search);

  if (!isAuthenticated) {
    return (
      <div className="cz-acciones">
        <Link className="cz-btn cz-btn--out cz-btn--sm" to={`/ingresar?volver=${volver}`}>Ingresar</Link>
        <Link className="cz-btn cz-btn--sm" to={`/registro?volver=${volver}`}>Registrarse</Link>
      </div>
    );
  }

  if (user?.rol === 'admin') {
    return (
      <div className="cz-acciones">
        <Link className="cz-btn cz-btn--sm" to="/dashboard">Ir al panel</Link>
      </div>
    );
  }

  const salir = () => {
    logout();
    navigate('/', { replace: true });
  };

  if (enPanel) {
    return (
      <div className="cz-acciones">
        <Link className="cz-btn cz-btn--out cz-btn--sm" to="/mi-cuenta">Mi cuenta</Link>
        <Link className="cz-btn cz-btn--ghost cz-btn--sm" to="/mi-cuenta?tab=denuncias">Mis denuncias</Link>
        <Link className="cz-btn cz-btn--ghost cz-btn--sm" to="/mi-cuenta?tab=publicaciones">Mis publicaciones</Link>
        <button type="button" className="cz-btn cz-btn--danger cz-btn--sm" onClick={salir}>Cerrar sesión</button>
      </div>
    );
  }

  return (
    <div className="cz-acciones">
      <MenuCuenta nombre={user?.nombre || 'Mi cuenta'} onSalir={salir} />
    </div>
  );
}

/** Layout del panel ciudadano: encabezado fijo, contenido y pie de página. */
export default function LayoutCiudadano() {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { pathname } = useLocation();
  const botonMenu = useRef(null);

  // Al cambiar de pantalla: cerrar el panel lateral y volver arriba
  useEffect(() => {
    setMenuAbierto(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!menuAbierto) return undefined;
    const cerrarEsc = (e) => {
      if (e.key === 'Escape') {
        setMenuAbierto(false);
        botonMenu.current?.focus();
      }
    };
    document.addEventListener('keydown', cerrarEsc);
    return () => document.removeEventListener('keydown', cerrarEsc);
  }, [menuAbierto]);

  return (
    <div className="cz">
      <a className="cz-skip" href="#contenido">Saltar al contenido</a>
      <header className="cz-header">
        <div className="cz-wrap cz-nav">
          <Link to="/" className="cz-brand" aria-label="EcoRuta, ir al inicio">
            <img src={logoEcoRuta} alt="EcoRuta" />
            <img src={escudo} alt="Escudo de Buenaventura" />
          </Link>
          <div className="cz-links">
            <nav aria-label="Menú principal">
              {MENU.map((m) => (
                <NavLink key={m.to} to={m.to} end={m.end} className={claseLink}>{m.label}</NavLink>
              ))}
            </nav>
            <Acciones />
          </div>
          <button
            ref={botonMenu}
            type="button"
            className="cz-menu-btn"
            aria-label="Abrir menú"
            aria-expanded={menuAbierto}
            aria-controls="cz-menu-lateral"
            onClick={() => setMenuAbierto(true)}
          >
            ☰
          </button>
        </div>
      </header>
      <AvisoCorreo />

      {menuAbierto && (
        <>
          <div className="cz-scrim" onClick={() => setMenuAbierto(false)} />
          <aside id="cz-menu-lateral" className="cz-drawer" aria-label="Menú">
            <div className="cz-drawer__top">
              <img src={logoEcoRuta} alt="EcoRuta" style={{ height: 34 }} />
              <button type="button" className="cz-menu-btn" aria-label="Cerrar menú" onClick={() => setMenuAbierto(false)} autoFocus>
                ✕
              </button>
            </div>
            <nav aria-label="Menú principal">
              {MENU.map((m) => (
                <NavLink key={m.to} to={m.to} end={m.end} className={claseLink}>{m.label}</NavLink>
              ))}
            </nav>
            <Acciones enPanel />
          </aside>
        </>
      )}

      <main id="contenido" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="cz-footer">
        <div className="cz-wrap">
          <div className="cz-footer__cta">
            <h2>Una ciudad más limpia empieza contigo</h2>
            <p>
              EcoRuta reúne la información de recolección de tu barrio. Los reportes de la comunidad no
              reemplazan una denuncia formal ante las autoridades.
            </p>
          </div>
          <div className="cz-footer__pie">
            <div>
              <b>EcoRuta</b> · Cada ruta cuenta
              <div className="cz-footer__links">
                <span>© 2026 EcoRuta · Buenaventura, Colombia</span>
                <Link to="/privacidad">Tratamiento de datos</Link>
                <Link to="/login">Acceso administrativo</Link>
              </div>
            </div>
            <div className="cz-footer__logos">
              <img src={escudo} alt="Escudo de Buenaventura" />
              <img src={logoBma} alt="BMA, Buenaventura Medio Ambiente" />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
