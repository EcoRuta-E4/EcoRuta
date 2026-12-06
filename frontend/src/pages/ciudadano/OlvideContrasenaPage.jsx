import { useState } from 'react';
import { Link } from 'react-router-dom';
import { olvideContrasena } from '../../api/cuenta.js';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import { erroresPorCampo, mensajeDeError } from '../../components/ciudadano/utilidades.js';
import PanelAcceso from './PanelAcceso.jsx';
import './acceso.css';

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** /olvide-contrasena — pide el enlace para elegir una contraseña nueva. */
export default function OlvideContrasenaPage() {
  useTitulo('Recuperar contraseña');
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState('');
  const [errorCampo, setErrorCampo] = useState('');
  const [listo, setListo] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    if (!CORREO.test(correo.trim())) {
      setErrorCampo('Escribe un correo válido, por ejemplo nombre@correo.com.');
      document.getElementById('olv-correo')?.focus();
      return;
    }
    setEnviando(true);
    setError('');
    setErrorCampo('');
    try {
      const r = await olvideContrasena(correo.trim());
      setListo(r.mensaje);
    } catch (err) {
      setErrorCampo(erroresPorCampo(err).correo || '');
      setError(mensajeDeError(err));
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
            <h1>Recuperar contraseña</h1>
            {listo ? (
              <>
                <Aviso tipo="ok">{listo}</Aviso>
                <p className="cz-small">El enlace vence en 1 hora. Si no llega en unos minutos, revisa la carpeta de spam o vuelve a pedirlo.</p>
                <button type="button" className="cz-btn cz-btn--out cz-btn--block" onClick={() => setListo('')}>
                  Enviar de nuevo
                </button>
              </>
            ) : (
              <>
                <p>Escribe el correo de tu cuenta y te enviaremos un enlace para elegir una contraseña nueva.</p>
                <form className="cz-form" onSubmit={enviar} noValidate>
                  {error && <Aviso tipo="error">{error}</Aviso>}
                  <div className="cz-field">
                    <label className="cz-label" htmlFor="olv-correo">Correo electrónico</label>
                    <input
                      id="olv-correo"
                      className="cz-input"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={correo}
                      maxLength={150}
                      onChange={(e) => setCorreo(e.target.value)}
                      aria-invalid={!!errorCampo}
                      aria-describedby={errorCampo ? 'olv-correo-error' : undefined}
                    />
                    {errorCampo && <span id="olv-correo-error" className="cz-field-error">{errorCampo}</span>}
                  </div>
                  <button type="submit" className="cz-btn cz-btn--block" disabled={enviando}>
                    {enviando ? 'Enviando…' : 'Enviarme el enlace'}
                  </button>
                </form>
              </>
            )}
            <p className="cz-acceso-alt">
              ¿La recordaste? <Link className="cz-link" to="/ingresar">Ingresa</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
