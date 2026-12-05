import { useState } from 'react';
import MapaTrazadoRuta from '../../components/MapaTrazadoRuta';

export default function RutasPage() {
  const [rutaIdInput, setRutaIdInput] = useState('1');
  const [rutaActiva, setRutaActiva] = useState('1');

  const handleCargarRuta = (e) => {
    e.preventDefault();
    setRutaActiva(rutaIdInput.trim());
  };

  return (
    <section className="rutas-page">
      <h2>Trazado de rutas - Buenaventura</h2>
      <form onSubmit={handleCargarRuta} style={{ marginBottom: '12px', display: 'flex', gap: '8px' }}>
        <label htmlFor="ruta-id-input">ID de ruta:</label>
        <input
          id="ruta-id-input"
          type="text"
          value={rutaIdInput}
          onChange={(e) => setRutaIdInput(e.target.value)}
          placeholder="Ej. 1"
        />
        <button type="submit">Cargar ruta</button>
      </form>
      <MapaTrazadoRuta rutaId={rutaActiva} />
    </section>
  );
}