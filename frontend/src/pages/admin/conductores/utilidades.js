import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../api/client.js';
import { useAuth } from '../../../auth/AuthContext.jsx';

export const DIAS_AVISO = 30;

export function hoyTexto() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const soloFecha = (valor) => (typeof valor === 'string' ? valor.slice(0, 10) : '');

export function fechaCorta(valor) {
  const f = soloFecha(valor);
  if (!f) return '—';
  const [a, m, d] = f.split('-');
  return `${d}/${m}/${a}`;
}

// creado_en es una fecha con hora en UTC (TIMESTAMPTZ). Se muestra en hora de Colombia:
// si no, un registro hecho después de las 7:00 p. m. aparecería con el día siguiente.
export function fechaRegistro(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '—';
  return fecha.toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function diasHasta(fecha) {
  const f = soloFecha(fecha);
  if (!f) return null;
  const [a, m, d] = f.split('-').map(Number);
  const [ha, hm, hd] = hoyTexto().split('-').map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86400000);
}

export function estadoLicencia(fecha) {
  const dias = diasHasta(fecha);
  if (dias === null) return { clave: 'sin_dato', etiqueta: 'Sin fecha', detalle: '' };
  if (dias < 0) return { clave: 'vencida', etiqueta: 'Vencida', detalle: `venció hace ${-dias} ${dias === -1 ? 'día' : 'días'}` };
  if (dias <= DIAS_AVISO) {
    return { clave: 'por_vencer', etiqueta: 'Por vencer', detalle: dias === 0 ? 'vence hoy' : `vence en ${dias} ${dias === 1 ? 'día' : 'días'}` };
  }
  return { clave: 'vigente', etiqueta: 'Vigente', detalle: '' };
}

export const nombreCompleto = (c) => [c?.nombres, c?.apellidos].filter(Boolean).join(' ');

export function iniciales(c) {
  const primera = (texto) => (texto || '').trim().charAt(0).toUpperCase();
  return `${primera(c?.nombres)}${primera(c?.apellidos)}` || '?';
}

export function servicioDeHoy(conductor, servicios = []) {
  const nombre = nombreCompleto(conductor).toLowerCase();
  const suyos = servicios.filter((s) => (s.conductor || '').toLowerCase() === nombre);
  return suyos.find((s) => s.estado === 'en_curso') || suyos[0] || null;
}

export function estadoOperativo(conductor, servicio) {
  if (conductor?.estado !== 'activo') return { clave: 'inactivo', etiqueta: 'Inactivo' };
  if (servicio?.estado === 'en_curso') return { clave: 'en_servicio', etiqueta: 'En servicio' };
  return { clave: 'disponible', etiqueta: 'Disponible' };
}

export function errorParaFormulario(err) {
  const mensaje = err?.message || 'No pudimos guardar los cambios. Intenta de nuevo.';
  const campos = {};
  const datos = err instanceof ApiError ? err.data : null;
  (datos?.detalles || []).forEach((d) => {
    if (d?.campo && !campos[d.campo]) campos[d.campo] = d.mensaje;
  });
  if (err instanceof ApiError && err.status === 409) {
    const campo = datos?.campo || (/licencia/i.test(mensaje) ? 'numero_licencia' : /documento/i.test(mensaje) ? 'documento' : null);
    if (campo) campos[campo] = mensaje;
  }
  return { mensaje, campos };
}

export function useSesionVencida() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return useCallback(
    (err) => {
      if (err instanceof ApiError && err.status === 401) {
        logout();
        navigate('/login', { replace: true, state: { motivo: 'expirada' } });
        return true;
      }
      return false;
    },
    [logout, navigate],
  );
}