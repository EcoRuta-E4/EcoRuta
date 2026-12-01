import { useState } from 'react';
import { CATEGORIAS_LICENCIA } from '../../../api/conductores.js';
import { estadoLicencia, soloFecha } from './utilidades.js';

// Mismos campos y límites que la tabla conductores (migración 1795219200003_crear-conductores.sql).
const OBLIGATORIOS = {
  nombres: 'Escribe los nombres.',
  apellidos: 'Escribe los apellidos.',
  documento: 'Escribe el número de cédula.',
  numero_licencia: 'Escribe el número de la licencia de conducción.',
  vencimiento_licencia: 'Elige la fecha de vencimiento de la licencia.',
};

function valoresIniciales(c) {
  return {
    nombres: c?.nombres ?? '',
    apellidos: c?.apellidos ?? '',
    documento: c?.documento ?? '',
    telefono: c?.telefono ?? '',
    numero_licencia: c?.numero_licencia ?? '',
    categoria_licencia: c?.categoria_licencia ?? 'C2',
    vencimiento_licencia: soloFecha(c?.vencimiento_licencia),
    estado: c?.estado ?? 'activo',
  };
}

/**
 * Formulario de registro y edición (RF-10, RF-12), dentro del perfil del conductor.
 * Los botones "Guardar cambios" del encabezado y del pie lo envían con form={id}.
 * errorServidor = { mensaje, campos } con lo que respondió el backend (400 o 409).
 */
export default function ConductorForm({ id, conductor = null, onSubmit, guardando = false, errorServidor = null }) {
  const [form, setForm] = useState(() => valoresIniciales(conductor));
  const [errores, setErrores] = useState({});

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrores((prev) => ({ ...prev, [name]: undefined }));
  };

  const enviar = (e) => {
    e.preventDefault();
    const nuevos = {};
    Object.entries(OBLIGATORIOS).forEach(([campo, mensaje]) => {
      if (!String(form[campo]).trim()) nuevos[campo] = mensaje;
    });
    setErrores(nuevos);
    if (Object.keys(nuevos).length) return; // no se llama a la API si faltan obligatorios

    onSubmit({
      nombres: form.nombres.trim(),
      apellidos: form.apellidos.trim(),
      documento: form.documento.trim(),
      telefono: form.telefono.trim() || null,
      numero_licencia: form.numero_licencia.trim(),
      categoria_licencia: form.categoria_licencia,
      vencimiento_licencia: form.vencimiento_licencia,
      estado: form.estado,
    });
  };

  const errorDe = (campo) => errores[campo] || errorServidor?.campos?.[campo];
  const aviso = form.vencimiento_licencia ? estadoLicencia(form.vencimiento_licencia) : null;

  const fila = (name, etiqueta, control) => (
    <label className={`cond-fila cond-fila--campo ${errorDe(name) ? 'is-error' : ''}`}>
      <span>
        {etiqueta}
        {OBLIGATORIOS[name] && <em aria-hidden="true"> *</em>}
      </span>
      {control}
      {errorDe(name) && <small role="alert">{errorDe(name)}</small>}
    </label>
  );

  const entrada = (name, props = {}) => (
    <input name={name} value={form[name]} onChange={cambiar} aria-invalid={Boolean(errorDe(name))} disabled={guardando} {...props} />
  );

  return (
    <form id={id} className="cond-form" onSubmit={enviar} noValidate>
      <h3 className="cond-form__titulo">Información del conductor</h3>
      <div className="cond-form__grid">
        {fila('nombres', 'Nombres', entrada('nombres', { maxLength: 100, autoComplete: 'given-name', autoFocus: true }))}
        {fila('apellidos', 'Apellidos', entrada('apellidos', { maxLength: 100, autoComplete: 'family-name' }))}
        {fila('documento', 'Número de cédula', entrada('documento', { maxLength: 20, inputMode: 'numeric' }))}
        {fila('telefono', 'Teléfono', entrada('telefono', { maxLength: 20, type: 'tel', inputMode: 'tel', autoComplete: 'tel' }))}
      </div>

      <h3 className="cond-form__titulo">Licencia de conducción</h3>
      <div className="cond-form__grid">
        {fila('numero_licencia', 'Número de licencia', entrada('numero_licencia', { maxLength: 30 }))}
        {fila(
          'categoria_licencia',
          'Categoría',
          <select name="categoria_licencia" value={form.categoria_licencia} onChange={cambiar} disabled={guardando}>
            {CATEGORIAS_LICENCIA.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>,
        )}
        {fila('vencimiento_licencia', 'Vigente hasta', entrada('vencimiento_licencia', { type: 'date' }))}
        {fila(
          'estado',
          'Estado',
          <select name="estado" value={form.estado} onChange={cambiar} disabled={guardando}>
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </select>,
        )}
      </div>
      {aviso && (aviso.clave === 'vencida' || aviso.clave === 'por_vencer') && (
        <p className={`cond-aviso cond-aviso--${aviso.clave}`}>
          {aviso.clave === 'vencida' ? 'Esta licencia ya está vencida.' : `La licencia ${aviso.detalle}.`}
        </p>
      )}
    </form>
  );
}