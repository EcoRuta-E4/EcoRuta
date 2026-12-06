import { useEffect, useState } from 'react';

// Constantes y hooks compartidos por las pestañas de Participación ciudadana.

export const ESTADOS = { pendiente: 'Pendiente', en_revision: 'En revisión', atendida: 'Atendida', rechazada: 'Rechazada' };
export const CATEGORIAS = {
  basura_acumulada: 'Basura acumulada',
  punto_critico: 'Punto crítico',
  quema_basura: 'Quema de basura',
  camion_no_paso: 'El camión no pasó',
  otro: 'Otro',
};
// Igual que el backend: pendiente → en revisión → atendida / rechazada (una cerrada se puede reabrir)
export const TRANSICIONES = {
  pendiente: ['en_revision', 'rechazada'],
  en_revision: ['atendida', 'rechazada'],
  atendida: ['en_revision'],
  rechazada: ['en_revision'],
};

export const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-CO', {
        timeZone: 'America/Bogota',
        day: '2-digit',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '—';

/** Mensaje de éxito que desaparece solo a los 4 segundos. */
export function useAvisoTemporal() {
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(''), 4000);
    return () => clearTimeout(t);
  }, [aviso]);
  return [aviso, setAviso];
}

/** Pide una lista al backend cada vez que cambian sus dependencias; maneja el 401 con useSesionVencida. */
export function useLista(cargar, dependencias, sesionVencida) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let vivo = true;
    cargar()
      .then((r) => {
        if (!vivo) return;
        setDatos(r.datos);
        setError('');
      })
      .catch((err) => {
        if (vivo && !sesionVencida(err)) setError(err.message);
      });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias);
  return { datos, error, setError };
}

/** Texto de búsqueda con espera de 350 ms antes de aplicarse. */
export function useBusqueda(alCambiar) {
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => alCambiar(q.trim()), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  return [q, setQ];
}
