import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';

/**
 * Bloqueo de rutas del panel administrativo (RF-04).
 * - Sin token: redirige a /login con aviso.
 * - Con sesión que no es de administrador (por ejemplo, un ciudadano): redirige a /.
 *   El backend también lo impide (soloAdmin en /api/admin), esto evita mostrar el panel.
 */
export default function ProtectedRoute() {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname, motivo: 'sesion' }} />;
  }
  if (user?.rol !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
