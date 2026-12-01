import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../../api/client.js';
import { useAuth } from '../../../auth/AuthContext.jsx';
import camion1 from '../../../assets/camiones/lfl-420.png';
import camion2 from '../../../assets/camiones/eko-208.png';
import camion3 from '../../../assets/camiones/bvn-315.png';
import camion4 from '../../../assets/camiones/eko-104.png';
import camion5 from '../../../assets/camiones/bma-092.png';
import camion6 from '../../../assets/camiones/lfl-535.png';

/** Texto, colores y descripción de cada estado operativo (RF-09). */
export const ESTADO_INFO = {
  disponible: { label: 'Disponible', clase: 'pill-disponible', bg: '#D1FAE5', color: '#065F46', dot: '#1E9F67', desc: 'Lista para asignación de ruta' },
  en_servicio: { label: 'En servicio', clase: 'pill-en-servicio', bg: '#B1E6CC', color: '#0d4d38', dot: '#12654B', desc: 'Operando en ruta asignada' },
  mantenimiento: { label: 'Mantenimiento', clase: 'pill-mantenimiento', bg: '#FDE09C', color: '#7a4d00', dot: '#F0A727', desc: 'En revisión técnica o taller' },
  fuera_de_servicio: { label: 'Fuera de servicio', clase: 'pill-fuera-servicio', bg: '#DDDDDD', color: '#494949', dot: '#A2A2A0', desc: 'No disponible para operación' },
};
export const infoEstado = (estado) => ESTADO_INFO[estado] || ESTADO_INFO.disponible;

/** Puede programarse: activo y en un estado operativo que lo permite. */
export const habilitadoParaProgramar = (v) => v?.activo !== false && (v?.estado === 'disponible' || v?.estado === 'en_servicio');

/**
 * Imagen de referencia del camión. La tabla vehiculos no tiene columna de foto,
 * así que se usa una de las ilustraciones del equipo, siempre la misma para cada id.
 */
const IMAGENES = [camion1, camion2, camion3, camion4, camion5, camion6];
export const imagenDe = (v) => IMAGENES[(Number(v?.id) || 0) % IMAGENES.length];

/** '2026-11-28T17:28:37.896Z' (creado_en) -> '28/11/2026' en hora de Colombia. */
export function fechaCorta(valor) {
  if (!valor) return 'No registrada';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'No registrada';
  return fecha.toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** 12 -> '12 ton'; null -> 'Sin capacidad registrada'. */
export const capacidadTexto = (v) =>
  v?.capacidad_toneladas === null || v?.capacidad_toneladas === undefined ? 'Sin capacidad registrada' : `${v.capacidad_toneladas} ton`;

/**
 * Convierte el error del backend en { mensaje, campos } para el formulario.
 *   400 -> detalles: [{ campo, mensaje }]  (validación de Zod)
 *   409 -> placa repetida (RF-08)
 */
export function errorParaFormulario(err) {
  const mensaje = err?.message || 'No pudimos guardar el vehículo. Intenta de nuevo.';
  const campos = {};
  const datos = err instanceof ApiError ? err.data : null;
  (datos?.detalles || []).forEach((d) => {
    if (d?.campo && !campos[d.campo]) campos[d.campo] = d.mensaje;
  });
  if (err instanceof ApiError && err.status === 409) campos.placa = mensaje;
  return { mensaje, campos };
}

/** Si el backend responde 401 (sesión vencida), cierra la sesión y vuelve al login, como el dashboard. */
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
