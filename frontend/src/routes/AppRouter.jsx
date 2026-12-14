import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../auth/AuthContext.jsx';
import ProtectedRoute from '../auth/ProtectedRoute.jsx';
import Layout from '../components/Layout.jsx';
import { SECCIONES } from '../components/nav.js';
import LoginPage from '../pages/publico/LoginPage';
import LayoutCiudadano from '../components/ciudadano/LayoutCiudadano.jsx';
import InicioPage from '../pages/ciudadano/InicioPage.jsx';
import RutasHorariosPage from '../pages/ciudadano/RutasHorariosPage.jsx';
import BarrioDetallePage from '../pages/ciudadano/BarrioDetallePage.jsx';
import IngresarPage from '../pages/ciudadano/IngresarPage.jsx';
import RegistroPage from '../pages/ciudadano/RegistroPage.jsx';
import PrivacidadPage from '../pages/ciudadano/PrivacidadPage.jsx';
import RutaCiudadano from '../auth/RutaCiudadano.jsx';
import DenunciasPage from '../pages/ciudadano/DenunciasPage.jsx';
import DenunciaDetallePage from '../pages/ciudadano/DenunciaDetallePage.jsx';
import NuevaDenunciaPage from '../pages/ciudadano/NuevaDenunciaPage.jsx';
import ComunidadPage from '../pages/ciudadano/ComunidadPage.jsx';
import PublicacionDetallePage from '../pages/ciudadano/PublicacionDetallePage.jsx';
import NuevaPublicacionPage from '../pages/ciudadano/NuevaPublicacionPage.jsx';
import MiCuentaPage from '../pages/ciudadano/MiCuentaPage.jsx';
import VerificarCorreoPage from '../pages/ciudadano/VerificarCorreoPage.jsx';
import OlvideContrasenaPage from '../pages/ciudadano/OlvideContrasenaPage.jsx';
import RestablecerContrasenaPage from '../pages/ciudadano/RestablecerContrasenaPage.jsx';
import DashboardPage from '../pages/admin/DashboardPage';
import BarriosYRutasPage from '../pages/admin/barrios/BarriosYRutasPage';
import BarrioFormPage from '../pages/admin/barrios/BarrioFormPage';
import MapaRutasPage from '../pages/admin/rutas/MapaRutasPage';
import PuntosRecoleccionPage from '../pages/admin/puntos/PuntosRecoleccionPage';
import RutasPage from '../pages/admin/rutas/RutasPage';
import RutaFormPage from '../pages/admin/rutas/RutaFormPage';
import DetalleRutaPage from '../pages/admin/rutas/DetalleRutaPage';
import VehiculosPage from '../pages/admin/vehiculos/VehiculosPage';
import RegistrarVehiculoPage from '../pages/admin/vehiculos/RegistrarVehiculoPage';
import DetalleVehiculoPage from '../pages/admin/vehiculos/DetalleVehiculoPage';
import SeccionPage from '../pages/admin/SeccionPage';
import ConductoresPage from '../pages/admin/conductores/ConductoresPage';
import ConductorPerfilPage from '../pages/admin/conductores/ConductorPerfilPage';
import ParticipacionPage from '../pages/admin/participacion/ParticipacionPage.jsx';
import ProgramacionPage from '../pages/admin/programaciones/ProgramacionPage.jsx';
import SimulacionPage from '../pages/admin/simulacion/SimulacionPage.jsx';
import MiCuentaAdminPage from '../pages/admin/cuenta/MiCuentaAdminPage.jsx';

// El mapa carga Leaflet: se descarga solo cuando se abre /mapa
const MapaPage = lazy(() => import('../pages/ciudadano/MapaPage.jsx'));

// Secciones del menú que ya tienen su propia pantalla; las demás muestran SeccionPage.
const CON_PANTALLA = [
  '/dashboard',
  '/barrios',
  '/rutas',
  '/mapa-rutas',
  '/puntos-recoleccion',
  '/vehiculos',
  '/conductores',
  '/programacion',
  '/simulacion',
  '/admin/participacion',
];

export default function AppRouter() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Panel ciudadano: consultas públicas y cuentas de ciudadano */}
          <Route element={<LayoutCiudadano />}>
            <Route path="/" element={<InicioPage />} />
            <Route path="/rutas-horarios" element={<RutasHorariosPage />} />
            <Route path="/rutas-horarios/:barrioId" element={<BarrioDetallePage />} />
            <Route
              path="/mapa"
              element={
                <Suspense fallback={<p className="cz-loading cz-wrap">Cargando el mapa…</p>}>
                  <MapaPage />
                </Suspense>
              }
            />
            <Route path="/denuncias" element={<DenunciasPage />} />
            <Route path="/denuncias/:id" element={<DenunciaDetallePage />} />
            <Route path="/comunidad" element={<ComunidadPage />} />
            <Route path="/comunidad/:id" element={<PublicacionDetallePage />} />
            <Route path="/ingresar" element={<IngresarPage />} />
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/privacidad" element={<PrivacidadPage />} />
            <Route path="/verificar-correo" element={<VerificarCorreoPage />} />
            <Route path="/olvide-contrasena" element={<OlvideContrasenaPage />} />
            <Route path="/restablecer-contrasena" element={<RestablecerContrasenaPage />} />

            {/* Solo con cuenta de ciudadano (sin sesión: /ingresar?volver=...) */}
            <Route element={<RutaCiudadano />}>
              <Route path="/denuncias/nueva" element={<NuevaDenunciaPage />} />
              <Route path="/comunidad/nueva" element={<NuevaPublicacionPage />} />
              <Route path="/mi-cuenta" element={<MiCuentaPage />} />
            </Route>
          </Route>

          {/* Login del administrador: no se modifica (requisito del profesor) */}
          <Route path="/login" element={<LoginPage />} />

          {/* Bloqueo de rutas (RF-04): sin token redirige a /login; si la sesión no es de admin, a / */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/barrios" element={<BarriosYRutasPage />} />
              <Route path="/barrios/nuevo" element={<BarrioFormPage />} />
              <Route path="/barrios/:id/editar" element={<BarrioFormPage />} />
              <Route path="/rutas" element={<RutasPage />} />
              <Route path="/rutas/nueva" element={<RutaFormPage />} />
              <Route path="/rutas/:id" element={<DetalleRutaPage />} />
              <Route path="/rutas/:id/editar" element={<RutaFormPage />} />
              <Route path="/mapa-rutas" element={<MapaRutasPage />} />
              <Route path="/puntos-recoleccion" element={<PuntosRecoleccionPage />} />
              <Route path="/vehiculos" element={<VehiculosPage />} />
              <Route path="/vehiculos/nuevo" element={<RegistrarVehiculoPage />} />
              <Route path="/vehiculos/:id" element={<DetalleVehiculoPage />} />
              <Route path="/vehiculos/:id/editar" element={<RegistrarVehiculoPage />} />
              <Route path="/conductores" element={<ConductoresPage />} />
              <Route path="/conductores/nuevo" element={<ConductorPerfilPage />} />
              <Route path="/conductores/:id" element={<ConductorPerfilPage />} />
              <Route path="/programacion" element={<ProgramacionPage />} />
              <Route path="/simulacion" element={<SimulacionPage />} />
              <Route path="/admin/participacion" element={<ParticipacionPage />} />
              <Route path="/admin/cuenta" element={<MiCuentaAdminPage />} />
              {SECCIONES.filter((s) => !CON_PANTALLA.includes(s.to)).map((s) => (
                <Route key={s.to} path={s.to} element={<SeccionPage />} />
              ))}
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}