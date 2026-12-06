import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { actualizarBarrio, crearBarrio, listarComunas, obtenerBarrio } from '../../../api/barrios.js';
import Icon from '../../../components/Icon.jsx';
import { useSesionVencida } from '../vehiculos/utilidades.js';
import { errorParaFormulario } from './utilidades.js';
import './barrios.css';

/** /barrios/nuevo y /barrios/:id/editar (ECO-17 / RF-13) */
export default function BarrioFormPage() {
  const { id } = useParams();
  return <FormularioBarrio key={id ?? 'nuevo'} id={id} />;
}

function FormularioBarrio({ id }) {
  const navigate = useNavigate();
  const sesionVencida = useSesionVencida();
  const esEdicion = id !== undefined;

  const [comunas, setComunas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [noEncontrado, setNoEncontrado] = useState('');

  const [nombre, setNombre] = useState('');
  const [comunaId, setComunaId] = useState('');
  const [activo, setActivo] = useState(true);

  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [errores, setErrores] = useState({});

  useEffect(() => {
    let vivo = true;
    const promesas = [listarComunas()];
    if (esEdicion) promesas.push(obtenerBarrio(id));

    Promise.all(promesas)
      .then(([listaComunas, barrio]) => {
        if (!vivo) return;
        setComunas(listaComunas);
        if (esEdicion && barrio) {
          setNombre(barrio.nombre || '');
          setComunaId(barrio.comuna_id ? String(barrio.comuna_id) : '');
          setActivo(barrio.activo !== false);
        }
      })
      .catch((err) => {
        if (!vivo || sesionVencida(err)) return;
        if (esEdicion) setNoEncontrado(err.message || 'No pudimos cargar el barrio.');
        else setError(err.message || 'No pudimos cargar las comunas.');
      })
      .finally(() => vivo && setCargando(false));

    return () => {
      vivo = false;
    };
  }, [id, esEdicion, sesionVencida]);

  async function handleSubmit(e) {
    e.preventDefault();
    const limpio = nombre.trim().replace(/\s+/g, ' ');
    const nuevos = {};
    if (limpio.length < 2) nuevos.nombre = 'El nombre del barrio debe tener al menos 2 caracteres.';
    else if (limpio.length > 100) nuevos.nombre = 'El nombre del barrio no puede superar 100 caracteres.';

    setErrores(nuevos);
    if (Object.keys(nuevos).length) {
      setError('Revisa los campos marcados.');
      return;
    }

    const payload = {
      nombre: limpio,
      comuna_id: comunaId ? Number(comunaId) : null,
    };
    if (esEdicion) payload.activo = activo;

    setGuardando(true);
    setError('');
    try {
      const r = esEdicion ? await actualizarBarrio(id, payload) : await crearBarrio(payload);
      navigate('/barrios', { state: { mensaje: r?.mensaje || 'Barrio guardado correctamente.' } });
    } catch (err) {
      if (sesionVencida(err)) return;
      const { mensaje, campos } = errorParaFormulario(err, 'No pudimos guardar el barrio.');
      setError(mensaje);
      setErrores(campos);
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <section className="byr-page">
        <div className="byr-card byr-form-card">
          <p className="byr-vacio">Cargando formulario de barrio…</p>
        </div>
      </section>
    );
  }

  if (noEncontrado) {
    return (
      <section className="byr-page">
        <div className="byr-card byr-form-card">
          <h1 className="byr-title">Barrio no encontrado</h1>
          <p className="byr-subtitle">{noEncontrado}</p>
          <div className="byr-form-pie">
            <Link to="/barrios" className="byr-btn byr-btn--sec">
              <Icon name="back" size={16} /> Volver a Barrios y Rutas
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="byr-page">
      <nav className="byr-migas" aria-label="Ruta de navegación">
        <Link to="/barrios">Barrios y Rutas</Link>
        <span aria-hidden="true">/</span>
        <span>{esEdicion ? 'Editar barrio' : 'Registrar barrio'}</span>
      </nav>

      <header className="byr-head">
        <div>
          <h1 className="byr-title">{esEdicion ? 'Editar Barrio o Sector' : 'Registrar Barrio o Sector'}</h1>
          <p className="byr-subtitle">
            Asigna el nombre oficial y la comuna de Buenaventura a la que pertenece el sector.
          </p>
        </div>
      </header>

      {error && (
        <div className="notice notice--error" role="alert">
          <span className="notice__icon"><Icon name="alert" size={24} /></span>
          <div className="notice__text">
            <strong>{error}</strong>
          </div>
        </div>
      )}

      <form className="byr-card byr-form-card" onSubmit={handleSubmit} noValidate>
        <div className="byr-form-grid">
          <div className={`byr-campo ${errores.nombre ? 'is-error' : ''}`}>
            <label htmlFor="barrio-nombre">
              Nombre del barrio o sector <em>*</em>
            </label>
            <input
              id="barrio-nombre"
              type="text"
              maxLength={100}
              placeholder="Ej: La Playita"
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value);
                setErrores((prev) => ({ ...prev, nombre: undefined }));
              }}
              required
            />
            {errores.nombre && <small>{errores.nombre}</small>}
          </div>

          <div className={`byr-campo ${errores.comuna_id ? 'is-error' : ''}`}>
            <label htmlFor="barrio-comuna">Comuna</label>
            <select
              id="barrio-comuna"
              value={comunaId}
              onChange={(e) => {
                setComunaId(e.target.value);
                setErrores((prev) => ({ ...prev, comuna_id: undefined }));
              }}
            >
              <option value="">Sin comuna asignada</option>
              {comunas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} · {c.localidad_nombre}
                </option>
              ))}
            </select>
            {errores.comuna_id && <small>{errores.comuna_id}</small>}
          </div>

          {esEdicion && (
            <div className="byr-campo byr-campo--full">
              <label htmlFor="barrio-activo">Estado del barrio</label>
              <select
                id="barrio-activo"
                value={activo ? 'true' : 'false'}
                onChange={(e) => setActivo(e.target.value === 'true')}
              >
                <option value="true">Activo (disponible para asignar a rutas)</option>
                <option value="false">Inactivo (oculto para nuevas asignaciones)</option>
              </select>
            </div>
          )}
        </div>

        <div className="byr-form-pie">
          <Link to="/barrios" className="byr-btn byr-btn--sec">
            Cancelar
          </Link>
          <button type="submit" className="byr-btn" disabled={guardando}>
            <Icon name="check" size={17} />
            {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Registrar barrio'}
          </button>
        </div>
      </form>
    </section>
  );
}
