import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { EVENTO_CORREO_VERIFICADO, obtenerPerfil, reenviarVerificacion } from '../../api/cuenta.js';
import { mensajeDeError } from './utilidades.js';

/**
 * Franja bajo el encabezado para el ciudadano que aún no confirma su correo:
 * le recuerda por qué no puede publicar y le deja pedir el enlace otra vez.
 */
export default function AvisoCorreo() {
  const { esCiudadano, user } = useAuth();
  const { pathname } = useLocation();
  const [pendiente, setPendiente] = useState(null); // { correo } cuando falta confirmar
  const [mensaje, setMensaje] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!esCiudadano) return undefined;
    let vivo = true;
    const revisar = () =>
      obtenerPerfil()
        .then((r) => vivo && setPendiente(r.datos.correoVerificado ? null : { correo: r.datos.correo }))
        .catch(() => vivo && setPendiente(null));
    revisar();
    const alConfirmar = () => vivo && setPendiente(null);
    window.addEventListener(EVENTO_CORREO_VERIFICADO, alConfirmar);
    return () => {
      vivo = false;
      window.removeEventListener(EVENTO_CORREO_VERIFICADO, alConfirmar);
    };
  }, [esCiudadano, user?.id]);

  if (!esCiudadano || !pendiente || pathname === '/verificar-correo') return null;

  async function reenviar() {
    setEnviando(true);
    try {
      const r = await reenviarVerificacion();
      setMensaje(r.mensaje);
      if (r.datos?.correoVerificado) setPendiente(null);
    } catch (err) {
      setMensaje(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="cz-aviso-correo" role="status">
      <div className="cz-wrap cz-aviso-correo__fila">
        <p>
          <span aria-hidden="true">✉️</span> {mensaje || (
            <>
              Confirma tu correo <b>{pendiente.correo}</b> para poder publicar denuncias y participar en el foro.
            </>
          )}
        </p>
        <button type="button" className="cz-btn cz-btn--sm cz-btn--out" onClick={reenviar} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Reenviar correo'}
        </button>
      </div>
    </div>
  );
}
