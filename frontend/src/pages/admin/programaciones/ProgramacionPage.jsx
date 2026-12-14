import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listarConductores } from '../../../api/conductores.js';
import { cambiarEstadoProgramacion, listarProgramaciones } from '../../../api/programaciones.js';
import { listarRutas } from '../../../api/rutas.js';
import { listarTurnos } from '../../../api/turnos.js';
import { listarVehiculos } from '../../../api/vehiculos.js';
import Icon from '../../../components/Icon.jsx';
import TurnosPanel from '../turnos/TurnosPanel.jsx';
import { habilitadoParaProgramar, useSesionVencida } from '../vehiculos/utilidades.js';
import ProgramacionForm from './ProgramacionForm.jsx';
import { ESTADO_PROGRAMACION, diasTexto, fechaCorta } from './utilidades.js';
import './programaciones.css';

const FILTROS_ESTADO = [
  { clave: 'programada', etiqueta: 'Programadas' },
  { clave: 'cancelada', etiqueta: 'Canceladas' },
  { clave: 'inactiva', etiqueta: 'Inactivas' },
  { clave: 'todas', etiqueta: 'Todas' },
];

const SIN_OPCIONES = { rutas: [], vehiculos: [], conductores: [], turnos: [] };

/**
 * Carga lo que se puede elegir en el formulario: solo lo disponible para programar (RF-20).
 * Si una lista falla, las demás se cargan igual.
 */
async function cargarOpciones() {
  const [rutas, vehiculos, conductores, turnos] = await Promise.allSettled([
    listarRutas({ estado: 'activa' }),
    listarVehiculos(),
    listarConductores({ estado: 'activo' }),
    listarTurnos('true'),
  ]);
  const de = (r) => (r.status === 'fulfilled' ? r.value : []);
  return {
    opciones: {
      rutas: de(rutas)
        .filter((r) => r.estado === 'activa' && r.tiene_trazado !== false)
        .map((r) => ({ valor: r.id, texto: r.nombre })),
      vehiculos: de(vehiculos)
        .filter(habilitadoParaProgramar)
        .map((v) => ({ valor: v.id, texto: `${v.placa}${v.numero_interno ? ` · ${v.numero_interno}` : ''}` })),
      conductores: de(conductores)
        .filter((c) => c.estado === 'activo')
        .map((c) => ({ valor: c.id, texto: `${c.nombres} ${c.apellidos}` })),
      turnos: de(turnos)
        .filter((t) => t.activo)
        .map((t) => ({ valor: t.id, texto: `${t.nombre} (${t.hora_inicio} a ${t.hora_fin})` })),
    },
    error: [rutas, vehiculos, conductores, turnos].find((r) => r.status === 'rejected')?.reason ?? null,
  };
}

/**
 * Programación del servicio (ECO-25): turnos (RF-18) y programaciones (RF-19 a RF-21).
 * Pantalla del menú "Programación" (/programacion). ?tab=turnos abre la pestaña de turnos.
 */
export default function ProgramacionPage() {
  const sesionVencida = useSesionVencida();
  const [parametros, setParametros] = useSearchParams();
  const pestana = parametros.get('tab') === 'turnos' ? 'turnos' : 'programaciones';

  // La lista se guarda con la consulta que la produjo: si cambian los filtros, se muestra "Cargando…".
  const [resultado, setResultado] = useState({ clave: '', lista: [] });
  const [opciones, setOpciones] = useState(SIN_OPCIONES);
  const [estado, setEstado] = useState('programada');
  const [fecha, setFecha] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState(null); // null = cerrado; { programacion } = abierto
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [ocupadoId, setOcupadoId] = useState(null);
  const [recarga, setRecarga] = useState(0);
  const [recargaOpciones, setRecargaOpciones] = useState(0);

  const claveConsulta = `${estado}|${fecha}|${recarga}`;
  const programaciones = resultado.clave === claveConsulta ? resultado.lista : null;

  useEffect(() => {
    let vivo = true;
    listarProgramaciones({ estado, fecha })
      .then((lista) => vivo && setResultado({ clave: claveConsulta, lista }))
      .catch((err) => {
        if (!vivo || sesionVencida(err)) return;
        setResultado({ clave: claveConsulta, lista: [] });
        setError(err.message || 'No pudimos cargar las programaciones.');
      });
    return () => {
      vivo = false;
    };
  }, [claveConsulta, estado, fecha, sesionVencida]);

  useEffect(() => {
    let vivo = true;
    cargarOpciones().then(({ opciones: nuevas, error: fallo }) => {
      if (!vivo) return;
      setOpciones(nuevas);
      if (fallo && !sesionVencida(fallo)) setError(fallo.message || 'No pudimos cargar las listas del formulario.');
    });
    return () => {
      vivo = false;
    };
  }, [recargaOpciones, sesionVencida]);

  useEffect(() => {
    if (!exito) return undefined;
    const t = setTimeout(() => setExito(''), 4500);
    return () => clearTimeout(t);
  }, [exito]);

  const mostrarMensaje = useCallback((mensaje) => {
    setError('');
    setExito(mensaje);
  }, []);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return programaciones || [];
    return (programaciones || []).filter((p) =>
      [p.ruta, p.placa, p.conductor, p.turno].some((v) => String(v || '').toLowerCase().includes(texto)),
    );
  }, [programaciones, busqueda]);

  const cambiarPestana = (nueva) => setParametros(nueva === 'turnos' ? { tab: 'turnos' } : {}, { replace: true });

  const abrirFormulario = (programacion = null) => {
    setRecargaOpciones((n) => n + 1);
    setFormulario({ programacion });
  };

  const guardada = (mensaje) => {
    setFormulario(null);
    mostrarMensaje(mensaje);
    setRecarga((n) => n + 1);
  };

  const cambiarEstado = async (p, nuevo) => {
    const preguntas = {
      cancelada: `¿Cancelar la programación de la ruta "${p.ruta}" con ${p.placa}? Se conserva en el historial.`,
      inactiva: `¿Desactivar la programación de la ruta "${p.ruta}" con ${p.placa}? No se borra.`,
      programada: `¿Volver a programar la ruta "${p.ruta}" con ${p.placa}? Se revisarán de nuevo la disponibilidad y los conflictos.`,
    };
    if (!window.confirm(preguntas[nuevo])) return;
    setOcupadoId(p.id);
    setError('');
    try {
      const r = await cambiarEstadoProgramacion(p.id, nuevo);
      mostrarMensaje(r?.mensaje || 'Estado actualizado.');
      setRecarga((n) => n + 1);
    } catch (err) {
      // 409 (conflicto) o 422 (vehículo, conductor, ruta o turno no disponible): se muestra el mensaje del backend.
      if (!sesionVencida(err)) setError(err.message || 'No pudimos cambiar el estado de la programación.');
    } finally {
      setOcupadoId(null);
    }
  };

  return (
    <div className="prog">
      <header className="prog-cabecera">
        <div>
          <h1>Programación del servicio</h1>
          <p>Turnos de trabajo y asignación de ruta, vehículo, conductor, fechas y días.</p>
        </div>
        {pestana === 'programaciones' && !formulario && (
          <button type="button" className="prog-btn" onClick={() => abrirFormulario()}>
            <Icon name="plus" size={18} /> Nueva programación
          </button>
        )}
      </header>

      <div className="prog-pestanas" role="tablist" aria-label="Secciones de programación">
        {[
          ['programaciones', 'Programaciones'],
          ['turnos', 'Turnos'],
        ].map(([clave, etiqueta]) => (
          <button
            key={clave}
            type="button"
            role="tab"
            aria-selected={pestana === clave}
            className={`prog-pestana ${pestana === clave ? 'is-activa' : ''}`}
            onClick={() => cambiarPestana(clave)}
          >
            {etiqueta}
          </button>
        ))}
      </div>

      {error && (
        <div className="notice notice--error prog-aviso-global" role="alert">
          <span className="notice__icon"><Icon name="alert" size={24} /></span>
          <div className="notice__text">
            <strong>{error}</strong>
            <p>
              <button type="button" className="link" onClick={() => { setError(''); setRecarga((n) => n + 1); }}>
                Cerrar y recargar
              </button>
            </p>
          </div>
        </div>
      )}
      {exito && <div className="prog-toast" role="status">{exito}</div>}

      {pestana === 'turnos' ? (
        <TurnosPanel sesionVencida={sesionVencida} onMensaje={mostrarMensaje} onCambio={() => setRecargaOpciones((n) => n + 1)} />
      ) : (
        <div className={formulario ? 'prog-dos-columnas' : ''}>
          <section className="prog-card" aria-labelledby="prog-lista-titulo">
            <header className="prog-card__head">
              <h2 id="prog-lista-titulo">Programaciones</h2>
              <div className="prog-filtros">
                <label className="prog-filtro-fecha">
                  <span>Se ejecutan el</span>
                  <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
                  {fecha && (
                    <button type="button" className="prog-icono" onClick={() => setFecha('')} aria-label="Quitar filtro de fecha">
                      <Icon name="x" size={16} />
                    </button>
                  )}
                </label>
                <input
                  type="search"
                  className="prog-buscar"
                  placeholder="Buscar ruta, placa, conductor…"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  aria-label="Buscar programación"
                />
              </div>
            </header>

            <div className="prog-chips" role="group" aria-label="Filtrar por estado">
              {FILTROS_ESTADO.map((f) => (
                <button
                  key={f.clave}
                  type="button"
                  className={`prog-chip ${estado === f.clave ? 'is-activo' : ''}`}
                  aria-pressed={estado === f.clave}
                  onClick={() => setEstado(f.clave)}
                >
                  {f.etiqueta}
                </button>
              ))}
            </div>

            <div className="prog-tabla__marco">
              <table className="prog-tabla">
                <thead>
                  <tr>
                    <th>Ruta</th>
                    <th>Vehículo</th>
                    <th>Conductor</th>
                    <th>Turno</th>
                    <th>Vigencia</th>
                    <th>Días</th>
                    <th>Estado</th>
                    <th><span className="prog-oculto">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {programaciones === null && (
                    <tr><td colSpan={8} className="prog-vacio">Cargando programaciones…</td></tr>
                  )}
                  {programaciones !== null && !visibles.length && (
                    <tr>
                      <td colSpan={8} className="prog-vacio">
                        {busqueda || fecha ? 'Ninguna programación coincide con los filtros.' : 'No hay programaciones en este estado.'}
                      </td>
                    </tr>
                  )}
                  {visibles.map((p) => {
                    const info = ESTADO_PROGRAMACION[p.estado] || ESTADO_PROGRAMACION.inactiva;
                    const ocupado = ocupadoId === p.id;
                    return (
                      <tr key={p.id} className={formulario?.programacion?.id === p.id ? 'is-sel' : ''}>
                        <td data-titulo="Ruta"><b>{p.ruta}</b></td>
                        <td data-titulo="Vehículo">{p.placa}</td>
                        <td data-titulo="Conductor">{p.conductor}</td>
                        <td data-titulo="Turno">
                          {p.turno}
                          <small>{p.hora_inicio} a {p.hora_fin}</small>
                        </td>
                        <td data-titulo="Vigencia">
                          {fechaCorta(p.fecha_inicio)}
                          <small>al {fechaCorta(p.fecha_fin)}</small>
                        </td>
                        <td data-titulo="Días">{diasTexto(p.dias_semana)}</td>
                        <td data-titulo="Estado"><span className={`prog-pill prog-pill--${info.clase}`}>{info.etiqueta}</span></td>
                        <td className="prog-acciones">
                          {p.estado === 'programada' ? (
                            <>
                              <button type="button" className="prog-enlace" onClick={() => abrirFormulario(p)} disabled={ocupado}>
                                <Icon name="pencil" size={16} /> Editar
                              </button>
                              <button type="button" className="prog-enlace prog-enlace--tenue" onClick={() => cambiarEstado(p, 'cancelada')} disabled={ocupado}>
                                Cancelar
                              </button>
                              <button type="button" className="prog-enlace prog-enlace--tenue" onClick={() => cambiarEstado(p, 'inactiva')} disabled={ocupado}>
                                Desactivar
                              </button>
                            </>
                          ) : (
                            <button type="button" className="prog-enlace" onClick={() => cambiarEstado(p, 'programada')} disabled={ocupado}>
                              Volver a programar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {formulario && (
            <ProgramacionForm
              key={formulario.programacion?.id ?? 'nueva'}
              programacion={formulario.programacion}
              opciones={opciones}
              sesionVencida={sesionVencida}
              onGuardada={guardada}
              onCancelar={() => setFormulario(null)}
            />
          )}
        </div>
      )}
    </div>
  );
}
