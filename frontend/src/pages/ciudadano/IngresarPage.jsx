import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { ApiError } from '../../api/client.js';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import { mensajeDeError } from '../../components/ciudadano/utilidades.js';
import PanelAcceso from './PanelAcceso.jsx';
import { rutaSegura } from './rutaSegura.js';
import './acceso.css';

export default function IngresarPage() {
  useTitulo('Ingresar');
  const { isAuthenticated, user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const volver = rutaSegura(params.get('volver'));
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [ver, setVer] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (isAuthenticated) return <Navigate to={user?.rol === 'admin' ? '/dashboard' : volver} replace />;

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    if (!correo.trim() || !contrasena) {
      setError('Escribe tu correo y tu contraseña.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const usuario = await login(correo.trim(), contrasena, true);
      navigate(usuario?.rol === 'admin' ? '/dashboard' : volver, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('El correo o la contraseña no son correctos. Revisa tus datos e inténtalo de nuevo.');
      } else {
        setError(mensajeDeError(err));
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="cz-acceso-pagina">
      <div className="cz-acceso-grid">
        <PanelAcceso />
        <div className="cz-acceso-lado">
          <div className="cz-acceso-card">
            <h1>Ingresar</h1>
            <p>Entra con tu cuenta de ciudadano.</p>
            <form className="cz-form" onSubmit={enviar} noValidate>
              {error && <Aviso tipo="error">{error}</Aviso>}
              <div className="cz-field">
                <label className="cz-label" htmlFor="ing-correo">Correo electrónico</label>
                <input
                  id="ing-correo"
                  className="cz-input"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  required
                />
              </div>
              <div className="cz-field">
                <label className="cz-label" htmlFor="ing-contrasena">Contraseña</label>
                <div className="cz-pass">
                  <input
                    id="ing-contrasena"
                    className="cz-input"
                    type={ver ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={contrasena}
                    onChange={(e) => setContrasena(e.target.value)}
                    required
                  />
                  <button type="button" onClick={() => setVer((v) => !v)} aria-pressed={ver} aria-controls="ing-contrasena">
                    {ver ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
              </div>
              <p className="cz-olvido">
                <Link className="cz-link" to="/olvide-contrasena">¿Olvidaste tu contraseña?</Link>
              </p>
              <button type="submit" className="cz-btn cz-btn--block" disabled={enviando}>
                {enviando ? 'Ingresando…' : 'Ingresar'}
              </button>
            </form>
            <p className="cz-acceso-alt">
              ¿No tienes cuenta? <Link className="cz-link" to={`/registro?volver=${encodeURIComponent(volver)}`}>Regístrate</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
