import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { SECCIONES } from './nav.js';
import Icon from './Icon.jsx';
import logoBlanco from '../assets/logo-ecoruta-blanco.png';
import escudo from '../assets/escudo-buenaventura.png';
import faro from '../assets/faro.png';
import avatar from '../assets/avatar.png';
import { RUTA_FOTO_PERFIL } from '../api/cuenta.js';
import useFotoProtegida from './fotos/useFotoProtegida.js';

export default function Layout() {
  const { user, logout, versionFoto } = useAuth();
  // Foto de perfil de la cuenta (si no tiene, queda la imagen por defecto). Se vuelve a pedir al cambiarla.
  const fotoUrl = useFotoProtegida(user ? RUTA_FOTO_PERFIL : null, user ? `${user.id}-${versionFoto}` : null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const nombre = user?.nombre || 'Administrador';

  function salir() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="shell">
      <aside className={`sidebar ${abierto ? 'is-open' : ''}`}>
        <div className="sidebar__brand">
          <img src={logoBlanco} alt="EcoRuta" />
          <span className="sidebar__sep" />
          <img src={escudo} alt="Escudo de Buenaventura" />
        </div>
        <nav className="sidebar__nav" onClick={() => setAbierto(false)}>
          {SECCIONES.map((s) => (
            <NavLink
              key={s.to}
              to={s.to}
              className={({ isActive }) => {
                const coincide =
                  isActive ||
                  (s.match?.some((pref) => pathname === pref || pathname.startsWith(`${pref}/`)) ?? false);
                return `navlink${coincide ? ' active' : ''}`;
              }}
            >
              <Icon name={s.icon} size={24} />
              <span>{s.label}</span>
            </NavLink>
          ))}
        </nav>
        <img className="sidebar__faro" src={faro} alt="" />
        {/* Tarjeta del usuario: abre "Mi cuenta" (nombre y contraseña). title muestra el nombre completo. */}
        <NavLink
          to="/admin/cuenta"
          className={({ isActive }) => `sidebar__user${isActive ? ' active' : ''}`}
          title={`${nombre} · Mi cuenta`}
          aria-label={`Mi cuenta (${nombre})`}
          onClick={() => setAbierto(false)}
        >
          <img src={fotoUrl || avatar} alt="" />
          <div>
            <b>{nombre}</b>
            <span>{user?.rol === 'admin' || !user?.rol ? 'Administrador' : user.rol}</span>
          </div>
          <Icon name="gear" size={22} />
        </NavLink>
        <button type="button" className="sidebar__logout" onClick={salir}>
          <Icon name="logout" size={24} />
          Cerrar sesión
        </button>
      </aside>
      {abierto && <div className="scrim" onClick={() => setAbierto(false)} />}
      <div className="main">
        <button type="button" className="burger" aria-label="Abrir menú" onClick={() => setAbierto(true)}>
          <Icon name="menu" />
        </button>
        <Outlet />
      </div>
    </div>
  );
}
