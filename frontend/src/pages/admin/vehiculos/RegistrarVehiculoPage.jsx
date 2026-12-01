import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../../../components/Icon.jsx';
import { actualizarVehiculo, crearVehiculo, obtenerVehiculo } from '../../../api/vehiculos.js';
import { errorParaFormulario, imagenDe, useSesionVencida } from './utilidades.js';
import './vehiculos.css';

const COLOR_ESTADO = { disponible: '#1E9F67', en_servicio: '#12654B', mantenimiento: '#F0A727', fuera_de_servicio: '#A2A2A0' };

/** /vehiculos/nuevo y /vehiculos/:id/editar */
export default function RegistrarVehiculoPage() {
  const { id } = useParams();
  // La key hace que, al pasar de una ruta a otra, el formulario empiece con estado limpio.
  return <FormularioVehiculo key={id ?? 'nuevo'} id={id} />;
}

function FormularioVehiculo({ id }) {
  const navigate = useNavigate();
  const sesionVencida = useSesionVencida();
  const esEdicion = id !== undefined;

  const [cargando, setCargando] = useState(esEdicion);
  const [noEncontrado, setNoEncontrado] = useState('');
  const [vehiculo, setVehiculo] = useState(null);

  // Campos del formulario (mismas columnas de la tabla vehiculos)
  const [placa, setPlaca] = useState('');
  const [numeroInterno, setNumeroInterno] = useState('');
  const [marca, setMarca] = useState('');
  const [modelo, setModelo] = useState('');
  const [capacidad, setCapacidad] = useState('');
  const [estado, setEstado] = useState('disponible');

  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [errores, setErrores] = useState({});

  // En edición se cargan los datos reales del vehículo.
  useEffect(() => {
    if (!esEdicion) return undefined;
    let vivo = true;
    obtenerVehiculo(id)
      .then((v) => {
        if (!vivo || !v) return;
        setVehiculo(v);
        setPlaca(v.placa || '');
        setNumeroInterno(v.numero_interno || '');
        setMarca(v.marca || '');
        setModelo(v.modelo || '');
        setCapacidad(v.capacidad_toneladas === null || v.capacidad_toneladas === undefined ? '' : String(v.capacidad_toneladas));
        setEstado(v.estado || 'disponible');
      })
      .catch((err) => {
        if (vivo && !sesionVencida(err)) setNoEncontrado(err.message || 'No pudimos cargar el vehículo.');
      })
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [id, esEdicion, sesionVencida]);

  const cambio = (setter, campo) => (e) => {
    setter(e.target.value);
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();

    // Validación rápida en pantalla; la regla final (placa única, formato ABC123) la aplica el backend.
    const nuevos = {};
    if (!placa.trim()) nuevos.placa = 'Ingresa la placa del vehículo.';
    if (!marca.trim()) nuevos.marca = 'Ingresa la marca.';
    if (!modelo.trim()) nuevos.modelo = 'Ingresa el modelo.';
    const capNum = Number(capacidad);
    if (!capacidad.trim() || Number.isNaN(capNum) || capNum <= 0) nuevos.capacidad_toneladas = 'Ingresa una capacidad válida, mayor que 0.';
    else if (capNum > 999.99) nuevos.capacidad_toneladas = 'La capacidad no puede superar 999.99 toneladas.';
    setErrores(nuevos);
    if (Object.keys(nuevos).length) {
      setError('Revisa los campos marcados.');
      return;
    }

    // No se envía "activo": editar no debe reactivar un vehículo desactivado.
    const datos = {
      placa: placa.trim(),
      numero_interno: numeroInterno.trim() || null,
      marca: marca.trim(),
      modelo: modelo.trim(),
      capacidad_toneladas: capNum,
      estado,
    };

    setGuardando(true);
    setError('');
    try {
      const r = esEdicion ? await actualizarVehiculo(id, datos) : await crearVehiculo(datos);
      navigate(`/vehiculos/${r?.datos?.id ?? id}`, { state: { mensaje: r?.mensaje } });
    } catch (err) {
      if (sesionVencida(err)) return;
      const { mensaje, campos } = errorParaFormulario(err);
      setError(mensaje);
      setErrores(campos);
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return <div className="vehiculos-form-page"><div className="vehiculos-empty"><p>Cargando vehículo…</p></div></div>;
  }

  if (esEdicion && !vehiculo) {
    return (
      <div className="vehiculos-form-page">
        <div className="detalle-not-found">
          <Icon name="vehiculos" size={52} stroke={1.4} />
          <h2>Vehículo no encontrado</h2>
          <p>{noEncontrado || 'No existe un vehículo con ese identificador.'}</p>
          <Link to="/vehiculos" className="btn-volver-listado">
            <Icon name="back" size={16} />
            <span>Volver al listado de vehículos</span>
          </Link>
        </div>
      </div>
    );
  }

  const campoError = (campo) => errores[campo] && <span className="field-error" role="alert">{errores[campo]}</span>;

  return (
    <div className="vehiculos-form-page">
      {/* Barra superior con navegación y acciones */}
      <div className="form-page__topbar">
        <div className="form-page__title-area">
          <button type="button" className="btn-circle-back" onClick={() => navigate('/vehiculos')} aria-label="Volver al listado">
            <Icon name="arrow" size={20} stroke={2.2} />
          </button>

          <div>
            <h1 className="form-page__title">{esEdicion ? 'Editar Vehículo' : 'Registrar Vehículo'}</h1>
            <p className="form-page__subtitle">
              {esEdicion ? `Editando ${vehiculo.placa} · Buenaventura` : 'Nueva unidad de recolección · Buenaventura'}
            </p>

            <nav className="form-breadcrumb" aria-label="Migas de pan">
              <Link to="/dashboard" className="breadcrumb-link" aria-label="Dashboard">
                <Icon name="home" size={15} />
              </Link>
              <span className="breadcrumb-sep">&gt;</span>
              <Link to="/vehiculos" className="breadcrumb-link">Vehículos</Link>
              <span className="breadcrumb-sep">&gt;</span>
              <span className="breadcrumb-current">{esEdicion ? 'Editar vehículo' : 'Registrar vehículo'}</span>
            </nav>
          </div>
        </div>

        <div className="form-page__top-actions">
          <Link to="/vehiculos" className="btn-volver-listado">
            <Icon name="back" size={17} stroke={2} />
            <span>Volver al listado</span>
          </Link>

          {/* Clase propia: .btn-bell es la campana del dashboard y no se debe redefinir */}
          <button type="button" className="vehiculos-bell" aria-label="Notificaciones">
            <Icon name="bell" size={20} stroke={1.8} />
          </button>
        </div>
      </div>

      {/* Mensaje del backend (400, 409 placa repetida) o de la validación en pantalla */}
      {error && (
        <div className="form-page__alert" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="form-page__layout">
        {/* Columna izquierda: Datos del vehículo */}
        <section className="form-card form-card--main">
          <div className="form-card__head">
            <h2 className="form-card__title">Datos del vehículo</h2>
            <p className="form-card__note">Los campos con * son obligatorios</p>
          </div>

          <form onSubmit={handleSubmit} id="form-vehiculo" className="form-grid-fields" noValidate>
            <div className={`form-field ${errores.placa ? 'is-error' : ''}`}>
              <label htmlFor="input-placa" className="field-lbl">Placa *</label>
              <input
                id="input-placa"
                type="text"
                placeholder="Ej. LFL420"
                value={placa}
                onChange={cambio(setPlaca, 'placa')}
                maxLength={10}
                autoComplete="off"
                className="input-custom input-placa"
                aria-invalid={Boolean(errores.placa)}
                disabled={guardando}
              />
              {campoError('placa') || (
                <span className="field-caption">3 letras y 3 números. Si escribes LFL-420 se guarda como LFL420.</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="input-interno" className="field-lbl">Número interno</label>
              <input
                id="input-interno"
                type="text"
                placeholder="Ej. ECO-015"
                value={numeroInterno}
                onChange={cambio(setNumeroInterno, 'numero_interno')}
                maxLength={20}
                className="input-custom"
                disabled={guardando}
              />
              {campoError('numero_interno')}
            </div>

            <div className={`form-field ${errores.marca ? 'is-error' : ''}`}>
              <label htmlFor="input-marca" className="field-lbl">Marca *</label>
              <input
                id="input-marca"
                type="text"
                placeholder="Ej. Hino, Isuzu"
                value={marca}
                onChange={cambio(setMarca, 'marca')}
                maxLength={50}
                className="input-custom"
                disabled={guardando}
              />
              {campoError('marca')}
            </div>

            <div className={`form-field ${errores.modelo ? 'is-error' : ''}`}>
              <label htmlFor="input-modelo" className="field-lbl">Modelo *</label>
              <input
                id="input-modelo"
                type="text"
                placeholder="Ej. 500 Compactador"
                value={modelo}
                onChange={cambio(setModelo, 'modelo')}
                maxLength={50}
                className="input-custom"
                disabled={guardando}
              />
              {campoError('modelo')}
            </div>

            <div className={`form-field ${errores.capacidad_toneladas ? 'is-error' : ''}`}>
              <label htmlFor="input-capacidad" className="field-lbl">Capacidad en toneladas *</label>
              <div className="input-with-suffix">
                <input
                  id="input-capacidad"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="999.99"
                  placeholder="Ej. 12"
                  value={capacidad}
                  onChange={cambio(setCapacidad, 'capacidad_toneladas')}
                  className="input-custom input-has-suffix"
                  disabled={guardando}
                />
                <span className="input-suffix">ton</span>
              </div>
              {campoError('capacidad_toneladas')}
            </div>

            <div className="form-field">
              <label htmlFor="select-estado-op" className="field-lbl">Estado operativo *</label>
              <div className="select-with-dot-wrap">
                <span className="select-status-dot" style={{ backgroundColor: COLOR_ESTADO[estado] }} />
                <select id="select-estado-op" value={estado} onChange={cambio(setEstado, 'estado')} className="select-custom" disabled={guardando}>
                  <option value="disponible">Disponible</option>
                  <option value="en_servicio">En servicio</option>
                  <option value="mantenimiento">Mantenimiento</option>
                  <option value="fuera_de_servicio">Fuera de servicio</option>
                </select>
                <Icon name="down" size={15} stroke={2} />
              </div>
            </div>

            <div className="form-card__actions">
              <button type="button" className="btn-cancelar" onClick={() => navigate(esEdicion ? `/vehiculos/${id}` : '/vehiculos')} disabled={guardando}>
                Cancelar
              </button>
              <button type="submit" className="btn-guardar-vehiculo" disabled={guardando}>
                <Icon name={esEdicion ? 'check' : 'plus'} size={18} stroke={2.4} />
                <span>{guardando ? 'Guardando…' : esEdicion ? 'Guardar Cambios' : 'Registrar vehículo'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Columna derecha: imagen de referencia y guía */}
        <div className="form-page__sidebar-col">
          <section className="form-card form-card--photo">
            <div className="photo-card__head">
              <div className="photo-card__icon-wrap">
                <Icon name="camera" size={18} stroke={2} />
              </div>
              <h3 className="photo-card__title">Imagen de referencia</h3>
            </div>
            <div className="photo-preview-box">
              <img src={imagenDe(vehiculo || { id: 0 })} alt="" className="photo-preview-img" />
            </div>
            <div className="photo-file-info">
              <p className="file-hint-text">
                La base de datos todavía no guarda fotos de los vehículos, por eso se muestra una imagen de referencia.
                Subir la foto real queda como mejora futura.
              </p>
            </div>
          </section>

          <section className="form-card form-card--guide">
            <div className="guide-card__head">
              <div className="guide-card__icon-wrap">
                <Icon name="clipboard" size={18} stroke={2} />
              </div>
              <h3 className="guide-card__title">Guía de registro</h3>
            </div>
            <ul className="guide-list">
              <li className="guide-item"><span className="guide-check">✓</span><span>La placa es única: si ya existe, el sistema lo avisa</span></li>
              <li className="guide-item"><span className="guide-check">✓</span><span>La placa se guarda sin guiones ni espacios (LFL-420 → LFL420)</span></li>
              <li className="guide-item"><span className="guide-check">✓</span><span>El vehículo se registra como Activo</span></li>
              <li className="guide-item"><span className="guide-check">✓</span><span>Podrás editar o desactivar la unidad desde su ficha de detalle</span></li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
