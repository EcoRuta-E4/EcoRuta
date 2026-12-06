import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import BuscadorBarrio from '../../components/ciudadano/BuscadorBarrio.jsx';
import IndicadorContrasena from '../../components/ciudadano/IndicadorContrasena.jsx';
import { contrasenaValida } from '../../components/ciudadano/contrasena.js';
import { erroresPorCampo, mensajeDeError } from '../../components/ciudadano/utilidades.js';
import PanelAcceso from './PanelAcceso.jsx';
import { rutaSegura } from './rutaSegura.js';
import './acceso.css';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validar(f) {
  const e = {};
  const nombre = f.nombre.trim().replace(/\s+/g, ' ');
  if (nombre.length < 3 || nombre.length > 100) e.nombre = 'Escribe tu nombre completo (entre 3 y 100 caracteres).';
  if (!CORREO.test(f.correo.trim())) e.correo = 'Escribe un correo válido, por ejemplo nombre@correo.com.';
  if (!contrasenaValida(f.contrasena)) e.contrasena = 'La contraseña debe tener mínimo 8 caracteres, con al menos una letra y un número.';
  if (f.confirmacion !== f.contrasena) e.confirmacion = 'Las contraseñas no coinciden.';
  if (!f.aceptaDatos) e.aceptaDatos = 'Debes aceptar los términos y la política de tratamiento de datos para crear la cuenta.';
  return e;
}

export default function RegistroPage() {
  useTitulo('Crear cuenta');
  const { isAuthenticated, user, registrar } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const volver = rutaSegura(params.get('volver'));
  const [f, setF] = useState({ nombre: '', correo: '', contrasena: '', confirmacion: '', aceptaDatos: false });
  const [barrio, setBarrio] = useState(null);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [ver, setVer] = useState(false);
  const [enviando, setEnviando] = useState(false);

  if (isAuthenticated) return <Navigate to={user?.rol === 'admin' ? '/dashboard' : volver} replace />;

  const cambiar = (campo) => (e) => {
    const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setF((prev) => ({ ...prev, [campo]: valor }));
    if (errores[campo]) setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    const encontrados = validar(f);
    setErrores(encontrados);
    if (Object.keys(encontrados).length) {
      setError('Revisa los campos marcados.');
      document.getElementById(`reg-${Object.keys(encontrados)[0]}`)?.focus();
      return;
    }
    setEnviando(true);
    setError('');
    try {
      await registrar({
        nombre: f.nombre.trim(),
        correo: f.correo.trim(),
        contrasena: f.contrasena,
        barrioId: barrio?.id ?? null,
        aceptaDatos: true,
      });
      navigate(volver, { replace: true });
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const ayuda = (campo) => (errores[campo] ? `reg-${campo}-error` : undefined);
  const mensajeCampo = (campo) =>
    errores[campo] ? <span id={`reg-${campo}-error`} className="cz-field-error">{errores[campo]}</span> : null;

  return (
    <div className="cz-acceso-pagina">
      <div className="cz-acceso-grid">
        <PanelAcceso />
        <div className="cz-acceso-lado">
          <div className="cz-acceso-card">
            <h1>Crear cuenta</h1>
            <p>Es gratis. Con tu cuenta puedes publicar denuncias y participar en la comunidad.</p>
            <form className="cz-form" onSubmit={enviar} noValidate>
              {error && <Aviso tipo="error">{error}</Aviso>}
              <div className="cz-field">
                <label className="cz-label" htmlFor="reg-nombre">Nombre completo</label>
                <input id="reg-nombre" className="cz-input" autoComplete="name" value={f.nombre} onChange={cambiar('nombre')}
                  aria-invalid={!!errores.nombre} aria-describedby={ayuda('nombre') || 'reg-nombre-ayuda'} maxLength={100} />
                <span id="reg-nombre-ayuda" className="cz-help">En público solo se mostrará tu nombre y la inicial de tu apellido.</span>
                {mensajeCampo('nombre')}
              </div>
              <div className="cz-field">
                <label className="cz-label" htmlFor="reg-correo">Correo electrónico</label>
                <input id="reg-correo" className="cz-input" type="email" inputMode="email" autoComplete="email" value={f.correo}
                  onChange={cambiar('correo')} aria-invalid={!!errores.correo} aria-describedby={ayuda('correo')} maxLength={150} />
                {mensajeCampo('correo')}
              </div>
              <div className="cz-field">
                <BuscadorBarrio label="Barrio (opcional)" valor={barrio} onElegir={setBarrio} invalido={!!errores.barrioId} describedBy={ayuda('barrioId')} />
                {mensajeCampo('barrioId')}
              </div>
              <div className="cz-field">
                <label className="cz-label" htmlFor="reg-contrasena">Contraseña</label>
                <div className="cz-pass">
                  <input id="reg-contrasena" className="cz-input" type={ver ? 'text' : 'password'} autoComplete="new-password"
                    value={f.contrasena} onChange={cambiar('contrasena')} aria-invalid={!!errores.contrasena}
                    aria-describedby={`reg-fuerza ${ayuda('contrasena') || ''}`.trim()} maxLength={72} />
                  <button type="button" onClick={() => setVer((v) => !v)} aria-pressed={ver} aria-controls="reg-contrasena">
                    {ver ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                <IndicadorContrasena valor={f.contrasena} id="reg-fuerza" />
                {mensajeCampo('contrasena')}
              </div>
              <div className="cz-field">
                <label className="cz-label" htmlFor="reg-confirmacion">Confirma la contraseña</label>
                <input id="reg-confirmacion" className="cz-input" type={ver ? 'text' : 'password'} autoComplete="new-password"
                  value={f.confirmacion} onChange={cambiar('confirmacion')} aria-invalid={!!errores.confirmacion}
                  aria-describedby={ayuda('confirmacion')} maxLength={72} />
                {mensajeCampo('confirmacion')}
              </div>
              <div className="cz-field">
                <label className="cz-check" htmlFor="reg-aceptaDatos">
                  <input id="reg-aceptaDatos" type="checkbox" checked={f.aceptaDatos} onChange={cambiar('aceptaDatos')}
                    aria-invalid={!!errores.aceptaDatos} aria-describedby={ayuda('aceptaDatos')} />
                  <span>
                    Acepto los términos y la{' '}
                    <Link to="/privacidad" target="_blank" rel="noopener" className="cz-link">
                      política de tratamiento de datos (Ley 1581 de 2012)
                    </Link>
                    .
                  </span>
                </label>
                {mensajeCampo('aceptaDatos')}
              </div>
              <button type="submit" className="cz-btn cz-btn--block" disabled={enviando}>
                {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
              </button>
            </form>
            <p className="cz-acceso-alt">
              ¿Ya tienes cuenta? <Link className="cz-link" to={`/ingresar?volver=${encodeURIComponent(volver)}`}>Ingresa</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
