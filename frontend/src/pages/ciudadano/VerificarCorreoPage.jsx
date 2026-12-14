import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { EVENTO_CORREO_VERIFICADO, verificarCorreo } from '../../api/cuenta.js';
import useTitulo from '../../components/ciudadano/useTitulo.js';
import { mensajeDeError } from '../../components/ciudadano/utilidades.js';
import PanelAcceso from './PanelAcceso.jsx';
import './acceso.css';

/** /verificar-correo?token=... — se abre desde el enlace del correo de confirmación. */
export default function VerificarCorreoPage() {
  useTitulo('Confirmar correo');
  const [params, setParams] = useSearchParams();
  // Se guarda el token y se quita de la barra de direcciones: así no queda en el historial de un
  // computador compartido, donde otra persona podría volver a abrir el enlace.
  const [token] = useState(() => params.get('token') || '');
  useEffect(() => {
    if (params.has('token')) setParams({}, { replace: true });
  }, [params, setParams]);
  const { esCiudadano } = useAuth();
  const [estado, setEstado] = useState(token ? { tipo: 'cargando' } : { tipo: 'error', mensaje: 'El enlace está incompleto. Ábrelo de nuevo desde el correo.' });
  // El enlace es de un solo uso: se envía una sola vez aunque React monte el efecto dos veces en desarrollo
  const enviado = useRef('');

  useEffect(() => {
    if (!token || enviado.current === token) return;
    enviado.current = token;
    verificarCorreo(token)
      .then((r) => {
        setEstado({ tipo: 'ok', mensaje: r.mensaje });
        window.dispatchEvent(new Event(EVENTO_CORREO_VERIFICADO));
      })
      .catch((err) => setEstado({ tipo: 'error', mensaje: mensajeDeError(err) }));
  }, [token]);

  return (
    <div className="cz-acceso-pagina">
      <div className="cz-acceso-grid">
        <PanelAcceso />
        <div className="cz-acceso-lado">
          <div className="cz-acceso-card cz-acceso-estado" aria-live="polite">
            {estado.tipo === 'cargando' && (
              <>
                <p className="cz-acceso-icono" aria-hidden="true">✉️</p>
                <h1>Confirmando tu correo…</h1>
              </>
            )}
            {estado.tipo === 'ok' && (
              <>
                <p className="cz-acceso-icono" aria-hidden="true">✅</p>
                <h1>Correo confirmado</h1>
                <p>{estado.mensaje}</p>
                <Link className="cz-btn" to={esCiudadano ? '/denuncias' : '/ingresar'}>
                  {esCiudadano ? 'Ir a las denuncias' : 'Ingresar'}
                </Link>
              </>
            )}
            {estado.tipo === 'error' && (
              <>
                <p className="cz-acceso-icono" aria-hidden="true">⚠️</p>
                <h1>No pudimos confirmar el correo</h1>
                <p role="alert">{estado.mensaje}</p>
                <p className="cz-small">
                  {esCiudadano
                    ? 'Puedes pedir un enlace nuevo desde Mi cuenta.'
                    : 'Ingresa con tu cuenta y pide un enlace nuevo desde Mi cuenta.'}
                </p>
                <Link className="cz-btn" to={esCiudadano ? '/mi-cuenta' : '/ingresar?volver=/mi-cuenta'}>
                  {esCiudadano ? 'Ir a Mi cuenta' : 'Ingresar'}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
