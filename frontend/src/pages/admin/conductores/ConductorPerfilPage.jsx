import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  actualizarConductor,
  cambiarEstadoConductor,
  crearConductor,
  obtenerConductor,
  quitarFotoConductor,
  subirFotoConductor,
} from '../../../api/conductores.js';
import ControlesFoto from '../../../components/fotos/ControlesFoto.jsx';
import { getServiciosHoy } from '../../../api/endpoints.js';
import Icon from '../../../components/Icon.jsx';
import ConductorForm from './ConductorForm.jsx';
import { Avatar, EstadoPill } from './piezas.jsx';
import {
  errorParaFormulario,
  estadoLicencia,
  estadoOperativo,
  fechaCorta,
  fechaRegistro,
  nombreCompleto,
  servicioDeHoy,
  useSesionVencida,
} from './utilidades.js';
import './conductores.css';

const FORM_ID = 'cond-form';
const PESTANAS = [
  { clave: 'info', etiqueta: 'Información del conductor' },
  { clave: 'licencia', etiqueta: 'Licencia' },
  { clave: 'asignacion', etiqueta: 'Asignación de hoy' },
];
const ETIQUETA_SERVICIO = { en_curso: 'En curso', programada: 'Programada', conflicto: 'Conflicto' };

/**
 * Perfil del conductor (propuesta de diseño 2).
 *   /conductores/nuevo         -> registrar
 *   /conductores/:id           -> ver (pestañas)
 *   /conductores/:id?editar=1  -> editar
 */
export default function ConductorPerfilPage() {
  const { id } = useParams();
  // La key hace que, al pasar de /conductores/nuevo a /conductores/5, el perfil empiece con estado limpio.
  return <ConductorPerfil key={id ?? 'nuevo'} id={id} />;
}

function ConductorPerfil({ id }) {
  const esNuevo = id === undefined;
  const navigate = useNavigate();
  const location = useLocation();
  const [parametros, setParametros] = useSearchParams();
  const editando = esNuevo || parametros.get('editar') === '1';
  const sesionVencida = useSesionVencida();

  const [conductor, setConductor] = useState(null);
  const [servicios, setServicios] = useState([]);
  const [cargando, setCargando] = useState(!esNuevo);
  const [errorCarga, setErrorCarga] = useState('');
  const [pestana, setPestana] = useState('info');
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState(null);
  const [exito, setExito] = useState(() => location.state?.mensaje || '');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (esNuevo) return undefined;
    let vivo = true;
    obtenerConductor(id)
      .then((c) => vivo && setConductor(c))
      .catch((err) => {
        if (vivo && !sesionVencida(err)) setErrorCarga(err.message || 'No pudimos cargar el conductor.');
      })
      .finally(() => vivo && setCargando(false));
    getServiciosHoy()
      .then((r) => vivo && setServicios(r?.datos ?? []))
      .catch(() => vivo && setServicios([]));
    return () => {
      vivo = false;
    };
  }, [id, esNuevo, sesionVencida]);

  useEffect(() => {
    if (!exito) return undefined;
    const t = setTimeout(() => setExito(''), 4000);
    return () => clearTimeout(t);
  }, [exito]);

  // Al editar (y al volver de editar) se muestra la pestaña de información, que es la que cambia.
  const entrarAEdicion = () => {
    setPestana('info');
    setParametros({ editar: '1' }, { replace: true });
  };

  const salirDeEdicion = () => {
    setErrorForm(null);
    if (esNuevo) navigate('/conductores');
    else setParametros({}, { replace: true });
  };

  const guardar = async (datos) => {
    setGuardando(true);
    setErrorForm(null);
    try {
      if (esNuevo) {
        const r = await crearConductor(datos);
        navigate(`/conductores/${r?.datos?.id}`, { replace: true, state: { mensaje: r?.mensaje || 'Conductor registrado.' } });
        return;
      }
      const r = await actualizarConductor(conductor.id, datos);
      setConductor(r?.datos ?? { ...conductor, ...datos });
      setExito(r?.mensaje || 'Conductor actualizado.');
      setParametros({}, { replace: true });
    } catch (err) {
      if (!sesionVencida(err)) setErrorForm(errorParaFormulario(err));
    } finally {
      setGuardando(false);
    }
  };

  // "Desactivar" no borra: cambia el estado a inactivo (RF-10).
  const cambiarEstado = async () => {
    const nuevo = conductor.estado === 'activo' ? 'inactivo' : 'activo';
    const pregunta =
      nuevo === 'inactivo'
        ? `¿Desactivar a ${nombreCompleto(conductor)}? No se borra: deja de estar disponible para la programación.`
        : `¿Activar de nuevo a ${nombreCompleto(conductor)}?`;
    if (!window.confirm(pregunta)) return;
    setOcupado(true);
    try {
      const r = await cambiarEstadoConductor(conductor.id, nuevo);
      setConductor(r?.datos ?? { ...conductor, estado: nuevo });
      setExito(r?.mensaje || (nuevo === 'inactivo' ? 'Conductor desactivado.' : 'Conductor activado.'));
    } catch (err) {
      if (!sesionVencida(err)) setErrorCarga(err.message || 'No pudimos cambiar el estado.');
    } finally {
      setOcupado(false);
    }
  };

  if (cargando) return <div className="cond cond-perfil"><p className="cond-vacio">Cargando conductor…</p></div>;

  if (!esNuevo && !conductor) {
    return (
      <div className="cond cond-perfil">
        <div className="notice notice--error" role="alert">
          <span className="notice__icon"><Icon name="alert" size={24} /></span>
          <div className="notice__text"><strong>{errorCarga || 'No encontramos este conductor.'}</strong></div>
        </div>
        <Link to="/conductores" className="cond-btn cond-btn--borde"><Icon name="back" size={18} /> Volver al directorio</Link>
      </div>
    );
  }

  const nombre = esNuevo ? 'Nuevo conductor' : nombreCompleto(conductor);
  const misServicios = esNuevo ? [] : servicios.filter((s) => (s.conductor || '').toLowerCase() === nombre.toLowerCase());
  const servicio = esNuevo ? null : servicioDeHoy(conductor, servicios);
  const estado = esNuevo ? { clave: 'nuevo', etiqueta: 'Nuevo' } : estadoOperativo(conductor, servicio);
  const lic = esNuevo ? null : estadoLicencia(conductor.vencimiento_licencia);
  const activo = conductor?.estado === 'activo';

  const botonEstado = (clase) =>
    !esNuevo && (
      <button type="button" className={clase} onClick={cambiarEstado} disabled={ocupado || guardando}>
        {activo ? 'Desactivar conductor' : 'Activar conductor'}
      </button>
    );

  const fila = (etiqueta, valor) => (
    <div className="cond-fila">
      <span>{etiqueta}</span>
      <div>{valor || '—'}</div>
    </div>
  );

  return (
    <div className="cond cond-perfil">
      <nav className="cond-migas" aria-label="Ruta de navegación">
        <Link to="/conductores">Conductores</Link>
        <span aria-hidden="true">›</span>
        {esNuevo ? <span>Nuevo conductor</span> : <><span>Detalle del conductor</span><span aria-hidden="true">›</span><span>{nombre}</span></>}
      </nav>

      <header className="cond-perfil__head">
        <div>
          <h1>{esNuevo ? nombre : `${nombre} · Cédula ${conductor.documento}`}</h1>
          <p>
            {esNuevo
              ? 'Completa los datos del conductor y de su licencia de conducción.'
              : `${activo ? 'Conductor habilitado' : 'Conductor inactivo'} · Licencia ${conductor.categoria_licencia} · Buenaventura`}
          </p>
        </div>
        <div className="cond-perfil__botones">
          <div className="cond-perfil__fila">
            <Link to={esNuevo ? '/conductores' : `/conductores?sel=${conductor.id}`} className="cond-btn cond-btn--borde">
              <Icon name="back" size={18} /> Volver al directorio
            </Link>
            {editando ? (
              <button type="submit" form={FORM_ID} className="cond-btn" disabled={guardando}>
                {guardando ? 'Guardando…' : esNuevo ? 'Registrar conductor' : 'Guardar cambios'}
              </button>
            ) : (
              <button type="button" className="cond-btn" onClick={entrarAEdicion}>Editar perfil</button>
            )}
          </div>
          {botonEstado(`cond-btn cond-btn--sm ${activo ? 'cond-btn--peligro' : 'cond-btn--borde'}`)}
        </div>
      </header>

      {exito && <div className="cond-toast" role="status">{exito}</div>}
      {errorCarga && conductor && <div className="notice notice--error" role="alert"><div className="notice__text"><strong>{errorCarga}</strong></div></div>}
      {editando && errorForm?.mensaje && (
        <div className="notice notice--error" role="alert">
          <span className="notice__icon"><Icon name="alert" size={22} /></span>
          <div className="notice__text"><strong>{errorForm.mensaje}</strong></div>
        </div>
      )}

      <section className="cond-card cond-perfil__card">
        {!editando && (
          <div className="cond-tabs" role="tablist">
            {PESTANAS.map((p) => (
              <button
                key={p.clave}
                type="button"
                role="tab"
                aria-selected={pestana === p.clave}
                className={`cond-tab ${pestana === p.clave ? 'is-activa' : ''}`}
                onClick={() => setPestana(p.clave)}
              >
                {p.etiqueta}
              </button>
            ))}
          </div>
        )}

        <div className="cond-perfil__cuerpo">
          <aside className="cond-perfil__lado">
            <Avatar conductor={conductor || { id: 0, nombres: '+' }} tamano="xl" />
            {!esNuevo && (
              <ControlesFoto
                centrado
                tieneFoto={!!conductor.foto_actualizada_en}
                onSubir={async (foto) => {
                  const r = await subirFotoConductor(conductor.id, foto);
                  setConductor(r.datos);
                  return r;
                }}
                onQuitar={async () => {
                  const r = await quitarFotoConductor(conductor.id);
                  setConductor(r.datos);
                  return r;
                }}
                onError={sesionVencida}
              />
            )}
            <EstadoPill estado={estado} />
            {esNuevo ? (
              <p className="cond-perfil__nota">El ID y la fecha de registro se asignan al guardar. La foto se agrega después de registrar.</p>
            ) : (
              <dl className="cond-perfil__resumen">
                <div><dt>ID Conductor</dt><dd>#{conductor.id}</dd></div>
                <div><dt>Fecha de registro</dt><dd>{fechaRegistro(conductor.creado_en)}</dd></div>
                <div><dt>Licencia</dt><dd className={`cond-lic cond-lic--${lic.clave}`}>{lic.etiqueta}</dd></div>
              </dl>
            )}
          </aside>

          <div className="cond-perfil__contenido">
            {editando ? (
              <ConductorForm
                key={conductor?.id ?? 'nuevo'}
                id={FORM_ID}
                conductor={conductor}
                onSubmit={guardar}
                guardando={guardando}
                errorServidor={errorForm}
              />
            ) : (
              <div role="tabpanel">
                {pestana === 'info' && (
                  <>
                    {fila('Nombres y apellidos', nombre)}
                    {fila('Número de cédula', conductor.documento)}
                    {fila('Teléfono', conductor.telefono || 'No registrado')}
                    {fila(
                      'Categoría y vigencia de licencia',
                      <span className="cond-con-punto">
                        <i className={`cond-punto cond-punto--${lic.clave}`} />
                        Categoría {conductor.categoria_licencia} · {lic.clave === 'vencida' ? 'Venció el' : 'Vigente hasta'} {fechaCorta(conductor.vencimiento_licencia)}
                      </span>,
                    )}
                    {fila(
                      'Vehículo y ruta asignados hoy',
                      servicio ? `${servicio.vehiculo} · ${servicio.ruta} (${servicio.hora_inicio} – ${servicio.hora_fin})` : 'Sin servicio programado hoy',
                    )}
                  </>
                )}
                {pestana === 'licencia' && (
                  <>
                    {fila('Número de licencia', conductor.numero_licencia)}
                    {fila('Categoría', conductor.categoria_licencia)}
                    {fila('Vigente hasta', fechaCorta(conductor.vencimiento_licencia))}
                    {fila(
                      'Estado de la licencia',
                      <span className={`cond-lic cond-lic--${lic.clave}`}>
                        {lic.etiqueta}{lic.detalle ? ` · ${lic.detalle}` : ''}
                      </span>,
                    )}
                  </>
                )}
                {pestana === 'asignacion' && (
                  <>
                    {misServicios.length === 0 && <p className="cond-vacio">No tiene servicios programados para hoy.</p>}
                    {misServicios.map((s) => (
                      <div className="cond-fila" key={s.id ?? `${s.ruta}-${s.hora_inicio}`}>
                        <span>{s.hora_inicio} – {s.hora_fin} · {ETIQUETA_SERVICIO[s.estado] || s.estado}</span>
                        <div>{s.ruta} · {s.vehiculo}{s.sector ? ` · ${s.sector}` : ''}</div>
                      </div>
                    ))}
                    <p className="cond-perfil__nota">La programación por fechas y el historial de rutas llegan con la entrega 4.</p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <footer className="cond-perfil__pie">
          {!editando ? botonEstado('cond-enlace cond-enlace--peligro') : <span />}
          <div className="cond-perfil__fila">
            {editando ? (
              <>
                <button type="button" className="cond-btn cond-btn--borde" onClick={salirDeEdicion} disabled={guardando}>Cancelar</button>
                <button type="submit" form={FORM_ID} className="cond-btn" disabled={guardando}>
                  {guardando ? 'Guardando…' : esNuevo ? 'Registrar conductor' : 'Guardar cambios'}
                </button>
              </>
            ) : (
              <button type="button" className="cond-btn cond-btn--borde" onClick={entrarAEdicion}>Editar perfil</button>
            )}
          </div>
        </footer>
      </section>
    </div>
  );
}