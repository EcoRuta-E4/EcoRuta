import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { apoyarDenuncia, quitarApoyo } from '../../api/denuncias.js';
import { mensajeDeError } from './utilidades.js';

/**
 * "👍 Apoyar (N)": uno por ciudadano y se puede quitar.
 * Sin sesión lleva a /ingresar y vuelve a esta página; el administrador solo ve el conteo.
 */
export default function BotonApoyo({ denunciaId, apoyos: inicial = 0, yoApoyo: inicialYo = false, onCambio }) {
  const { esCiudadano, esAdmin } = useAuth();
  const location = useLocation();
  const [apoyos, setApoyos] = useState(inicial);
  const [yoApoyo, setYoApoyo] = useState(inicialYo);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  const texto = (
    <>
      <span aria-hidden="true">👍</span> {yoApoyo ? 'Apoyada' : 'Apoyar'} ({apoyos})
    </>
  );

  if (esAdmin) {
    return <span className="cz-small"><span aria-hidden="true">👍</span> {apoyos} {apoyos === 1 ? 'apoyo' : 'apoyos'}</span>;
  }

  if (!esCiudadano) {
    const volver = encodeURIComponent(location.pathname + location.search);
    return (
      <Link className="cz-btn cz-btn--out cz-btn--sm cz-apoyo" to={`/ingresar?volver=${volver}`} title="Ingresa para apoyar">
        {texto}
      </Link>
    );
  }

  async function alternar() {
    if (enviando) return;
    setEnviando(true);
    setError('');
    try {
      const { datos } = yoApoyo ? await quitarApoyo(denunciaId) : await apoyarDenuncia(denunciaId);
      setApoyos(datos.apoyos);
      setYoApoyo(datos.yoApoyo);
      onCambio?.(datos);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <span className="cz-apoyo-caja">
      <button
        type="button"
        className={`cz-btn cz-btn--sm cz-apoyo ${yoApoyo ? '' : 'cz-btn--out'}`}
        aria-pressed={yoApoyo}
        disabled={enviando}
        onClick={alternar}
      >
        {texto}
      </button>
      {error && <span className="cz-field-error" role="alert">{error}</span>}
    </span>
  );
}
