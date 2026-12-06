import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

/**
 * Pantallas que exigen cuenta de ciudadano (crear denuncia, nueva publicación, mi cuenta).
 * Sin sesión: /ingresar?volver=<ruta actual>. Con sesión de administrador: al inicio.
 */
export default function RutaCiudadano() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    const volver = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/ingresar?volver=${volver}`} replace />;
  }
  if (user?.rol !== 'ciudadano') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
