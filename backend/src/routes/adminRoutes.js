import { Router } from 'express';
import { autenticar } from '../middlewares/autenticar.js';
import { soloAdmin } from '../middlewares/soloAdmin.js';
import conductoresRoutes from '../modules/conductores/conductores.routes.js';
import turnosRoutes from '../modules/turnos/turnos.routes.js';
import programacionesRoutes from '../modules/programaciones/programaciones.routes.js';
import { validarConsulta } from '../middlewares/validar.js';
import { obtenerResumen, listarServiciosHoy } from '../controllers/dashboardController.js';
import { serviciosHoySchema } from '../schemas/dashboardSchemas.js';
import vehiculosRoutes from '../modules/vehiculos/vehiculos.routes.js';
import barriosRoutes from '../modules/barrios/barrios.routes.js';
import rutasRoutes from '../modules/rutas/rutas.routes.js';
import puntosRoutes from '../modules/puntos/puntos.routes.js';

const router = Router();

// Todas las rutas de este router requieren autenticación y rol de administrador (RF-04):
// 401 si no hay token o es inválido, 403 si el usuario no es administrador.
router.use(autenticar, soloAdmin);

// Gestión de conductores con documento y licencia únicos (RF-10 a RF-12)
router.use('/conductores', conductoresRoutes);

// Turnos (RF-18) y programación del servicio con validaciones y conflictos (RF-19 a RF-21)
router.use('/turnos', turnosRoutes);
router.use('/programaciones', programacionesRoutes);

/**
 * Verificar estado y permisos del administrador
 */
router.get('/verificar', (req, res) => {
  return res.status(200).json({
    autorizado: true,
    mensaje: 'Acceso autorizado al panel de administración.',
    admin: req.usuario,
  });
});

// Indicadores del dashboard con datos reales (RF-22 a RF-24)
router.get('/dashboard-resumen', obtenerResumen);

// Servicios programados de hoy, con filtros por zona, comuna y estado (RF-23, RF-24)
router.get('/servicios-hoy', validarConsulta(serviciosHoySchema), listarServiciosHoy);

// Gestión de vehículos con placa única y estados (RF-07 a RF-09)
router.use('/vehiculos', vehiculosRoutes);

// Barrios o sectores (RF-13) y rutas con su trazado (RF-14 a RF-16)
// Puntos de recolección de cada barrio (RF-17, ECO-19)
router.use('/barrios/:id/puntos', puntosRoutes);
router.use('/barrios', barriosRoutes);
router.use('/rutas', rutasRoutes);

export default router;
