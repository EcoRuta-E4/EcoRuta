import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext.jsx';
import { asistirJornada, cancelarAsistencia } from '../../api/comunidad.js';
import { fechaLarga, hora12, mensajeDeError } from './utilidades.js';

/** Jornada comunitaria con foto, datos y el botón "Asistiré" (uno por ciudadano). */
export default function TarjetaJornada({ jornada: j, pasada = false }) {
  const { esCiudadano, esAdmin } = useAuth();
  const location = useLocation();
  const [asistentes, setAsistentes] = useState(j.asistentes);
  const [yoAsisto, setYoAsisto] = useState(j.yoAsisto);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function alternar() {
    setEnviando(true);
    setError('');
    try {
      const { datos } = yoAsisto ? await cancelarAsistencia(j.id) : await asistirJornada(j.id);
      setAsistentes(datos.asistentes);
      setYoAsisto(datos.yoAsisto);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  }

  const volver = encodeURIComponent(location.pathname + location.search);

  return (
    <article className="cz-jornada">
      <img src="/img/trabajadores.jpg" alt="" loading="lazy" />
      <div className="cz-jornada__cuerpo">
        <p className="cz-jornada__fecha">
          <span aria-hidden="true">🗓️</span> {fechaLarga(j.fecha, { conDia: true })} · {hora12(j.horaInicio)}
        </p>
        <h3>{j.titulo}</h3>
        <p className="cz-small cz-m0">
          <span aria-hidden="true">📍</span> {j.lugar}
          {j.barrio && ` · ${j.barrio.nombre}`}
        </p>
        <p className="cz-jornada__texto">{j.descripcion}</p>
        <div className="cz-jornada__pie">
          <span className="cz-small">
            {asistentes} {asistentes === 1 ? 'persona asistirá' : 'personas asistirán'}
          </span>
          {!pasada && esCiudadano && (
            <button type="button" className={`cz-btn cz-btn--sm ${yoAsisto ? '' : 'cz-btn--out'}`} aria-pressed={yoAsisto} disabled={enviando} onClick={alternar}>
              {yoAsisto ? '✓ Asistiré' : 'Asistiré'}
            </button>
          )}
          {!pasada && !esCiudadano && !esAdmin && (
            <Link className="cz-btn cz-btn--out cz-btn--sm" to={`/ingresar?volver=${volver}`}>Asistiré</Link>
          )}
        </div>
        {error && <span className="cz-field-error" role="alert">{error}</span>}
      </div>
    </article>
  );
}
