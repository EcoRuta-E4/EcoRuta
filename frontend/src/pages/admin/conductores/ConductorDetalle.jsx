import { Link } from 'react-router-dom';
import { Avatar, MapaReferencia } from './piezas.jsx';
import { estadoLicencia, fechaCorta, nombreCompleto } from './utilidades.js';

/**
 * Columna derecha del directorio (propuesta de diseño 1):
 *   - "Detalle del Conductor" con los datos de la tabla y el servicio de hoy (servicios-hoy).
 *   - "Ubicación en tiempo real y recorrido (simulada)": por ahora una vista de referencia;
 *     el recorrido en vivo llega con la simulación GPS.
 */
export default function ConductorDetalle({ conductor, servicio, onCambiarEstado, ocupado }) {
  if (!conductor) {
    return (
      <section className="cond-card cond-detalle cond-detalle--vacio">
        <p>Elige un conductor del directorio para ver su detalle.</p>
      </section>
    );
  }

  const lic = estadoLicencia(conductor.vencimiento_licencia);
  const activo = conductor.estado === 'activo';
  const enCurso = servicio?.estado === 'en_curso';

  return (
    <div className="cond-columna">
      <section className="cond-card cond-detalle" aria-labelledby="cond-detalle-titulo">
        <header className="cond-card__head">
          <h2 id="cond-detalle-titulo">Detalle del Conductor · {nombreCompleto(conductor)}</h2>
          <div className="cond-card__acciones">
            <Link to={`/conductores/${conductor.id}?editar=1`} className="cond-btn cond-btn--sm">Editar perfil</Link>
            <button
              type="button"
              className={`cond-btn cond-btn--sm ${activo ? 'cond-btn--peligro' : 'cond-btn--borde'}`}
              onClick={() => onCambiarEstado(conductor)}
              disabled={ocupado}
            >
              {activo ? 'Desactivar conductor' : 'Activar conductor'}
            </button>
          </div>
        </header>

        <div className="cond-detalle__cuerpo">
          <Avatar conductor={conductor} tamano="lg" />
          <ul className="cond-detalle__datos">
            <li>Cédula: {conductor.documento}</li>
            <li>
              Licencia: {conductor.categoria_licencia} ·{' '}
              <span className={`cond-lic cond-lic--${lic.clave}`}>{lic.etiqueta}</span> (Vence {fechaCorta(conductor.vencimiento_licencia)})
            </li>
            <li>Teléfono: {conductor.telefono || 'No registrado'}</li>
            <li>Vehículo asignado hoy: {servicio?.vehiculo || 'Sin servicio programado hoy'}</li>
            <li>
              Ruta y turno: {servicio ? `${servicio.ruta} · ${servicio.hora_inicio} – ${servicio.hora_fin}` : '—'}
            </li>
          </ul>
        </div>
        <footer className="cond-card__pie">
          <Link to={`/conductores/${conductor.id}`} className="cond-enlace">Ver perfil completo →</Link>
        </footer>
      </section>

      <section className="cond-card cond-mapa" aria-labelledby="cond-mapa-titulo">
        <h2 id="cond-mapa-titulo">Ubicación en Tiempo Real y Recorrido (Simulada)</h2>
        <div className="cond-mapa__marco">
          <MapaReferencia enRuta={enCurso} />
          <span className={`cond-mapa__globo ${enCurso ? 'is-en-ruta' : ''}`}>
            {enCurso
              ? `${servicio.vehiculo} en ruta · ${servicio.ruta}`
              : servicio
                ? `${servicio.vehiculo} · sale a las ${servicio.hora_inicio}`
                : 'Sin recorrido en curso'}
          </span>
        </div>
        <p className="cond-mapa__nota">
          Mapa de referencia: todavía no muestra posiciones reales. La ubicación en vivo se conecta con la simulación GPS (entrega 4).
        </p>
      </section>
    </div>
  );
}