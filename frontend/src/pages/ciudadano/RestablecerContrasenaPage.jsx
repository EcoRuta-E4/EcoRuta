import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { restablecerContrasena } from '../../api/cuenta.js';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import Aviso from '../../components/ciudadano/Aviso.jsx';
import IndicadorContrasena from '../../components/ciudadano/IndicadorContrasena.jsx';
import { contrasenaValida } from '../../components/ciudadano/contrasena.js';
import { erroresPorCampo, mensajeDeError } from '../../components/ciudadano/utilidades.js';
import PanelAcceso from './PanelAcceso.jsx';
import './acceso.css';

/** /restablecer-contrasena?token=... — se abre desde el enlace del correo "Restablece tu contraseña". */
export default function RestablecerContrasenaPage() {
  useTitulo('Nueva contraseña');
  const [params, setParams] = useSearchParams();
  // Se guarda el token y se quita de la barra de direcciones: así no queda en el historial de un
  // computador compartido, donde otra persona podría volver a abrir el enlace.
  const [token] = useState(() => params.get('token') || '');
  useEffect(() => {
    if (params.has('token')) setParams({}, { replace: true });
  }, [params, setParams]);
  const [f, setF] = useState({ nueva: '', confirmacion: '' });
  const [ver, setVer] = useState(false);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [listo, setListo] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cambiar = (campo) => (e) => setF((p) => ({ ...p, [campo]: e.target.value }));

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    const encontrados = {};
    if (!contrasenaValida(f.nueva)) encontrados.nueva = 'La contraseña debe tener mínimo 8 caracteres, con al menos una letra y un número.';
    if (f.confirmacion !== f.nueva) encontrados.confirmacion = 'Las contraseñas no coinciden.';
    setErrores(encontrados);
    if (Object.keys(encontrados).length) {
      setError('Revisa los campos marcados.');
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const r = await restablecerContrasena(token, f.nueva);
      setListo(r.mensaje);
    } catch (err) {
      setErrores(erroresPorCampo(err));
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const describe = (campo, extra) => [extra, errores[campo] ? `res-${campo}-error` : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="cz-acceso-pagina">
      <div className="cz-acceso-grid">
        <PanelAcceso />
        <div className="cz-acceso-lado">
          <div className="cz-acceso-card">
            <h1>Elige una contraseña nueva</h1>
            {!token ? (
              <>
                <Aviso tipo="error">El enlace está incompleto. Ábrelo de nuevo desde el correo o pide uno nuevo.</Aviso>
                <Link className="cz-btn cz-btn--block" to="/olvide-contrasena">Pedir un enlace nuevo</Link>
              </>
            ) : listo ? (
              <>
                <Aviso tipo="ok">{listo}</Aviso>
                <Link className="cz-btn cz-btn--block" to="/ingresar">Ingresar</Link>
              </>
            ) : (
              <>
                <p>La contraseña anterior dejará de funcionar.</p>
                <form className="cz-form" onSubmit={enviar} noValidate>
                  {error && (
                    <Aviso tipo="error">
                      {error}{' '}
                      {!Object.keys(errores).length && (
                        <Link className="cz-link" to="/olvide-contrasena">Pedir un enlace nuevo</Link>
                      )}
                    </Aviso>
                  )}
                  <div className="cz-field">
                    <label className="cz-label" htmlFor="res-nueva">Nueva contraseña</label>
                    <div className="cz-pass">
                      <input id="res-nueva" className="cz-input" type={ver ? 'text' : 'password'} autoComplete="new-password"
                        value={f.nueva} onChange={cambiar('nueva')} maxLength={72} aria-invalid={!!errores.nueva}
                        aria-describedby={describe('nueva', 'res-fuerza')} />
                      <button type="button" onClick={() => setVer((v) => !v)} aria-pressed={ver} aria-controls="res-nueva">
                        {ver ? 'Ocultar' : 'Mostrar'}
                      </button>
                    </div>
                    <IndicadorContrasena valor={f.nueva} id="res-fuerza" />
                    {errores.nueva && <span id="res-nueva-error" className="cz-field-error">{errores.nueva}</span>}
                  </div>
                  <div className="cz-field">
                    <label className="cz-label" htmlFor="res-confirmacion">Confirma la contraseña</label>
                    <input id="res-confirmacion" className="cz-input" type={ver ? 'text' : 'password'} autoComplete="new-password"
                      value={f.confirmacion} onChange={cambiar('confirmacion')} maxLength={72}
                      aria-invalid={!!errores.confirmacion} aria-describedby={describe('confirmacion')} />
                    {errores.confirmacion && <span id="res-confirmacion-error" className="cz-field-error">{errores.confirmacion}</span>}
                  </div>
                  <button type="submit" className="cz-btn cz-btn--block" disabled={enviando}>
                    {enviando ? 'Guardando…' : 'Guardar contraseña'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
