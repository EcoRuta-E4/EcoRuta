import { useEffect } from 'react';

/** Pone el título de la pestaña: "<titulo> · EcoRuta" */
export default function useTitulo(titulo) {
  useEffect(() => {
    document.title = titulo ? `${titulo} · EcoRuta` : 'EcoRuta';
  }, [titulo]);
}
