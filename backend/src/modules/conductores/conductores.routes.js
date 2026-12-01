import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { soloAdmin } from '../../middlewares/soloAdmin.js';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import {
  listarConductoresQuerySchema,
  idConductorParamSchema,
  crearConductorSchema,
  actualizarConductorSchema,
  cambiarEstadoConductorSchema,
} from './conductores.schema.js';
import { listar, obtenerPorId, crear, actualizar, cambiarEstado, desactivar } from './conductores.controller.js';

/**
 * Rutas de conductores, montadas en /api/admin/conductores (RF-10 a RF-12).
 *
 *   GET    /                ?estado=activo|inactivo|todos  &categoria=C2  &buscar=texto
 *   GET    /:id
 *   POST   /                registrar
 *   PUT    /:id             editar (también PATCH /:id)
 *   PATCH  /:id/estado      { estado: 'activo' | 'inactivo' }
 *   DELETE /:id             desactivar (no borra)
 */
const router = Router();

// Todas las rutas de conductores requieren sesión de administrador (RF-04).
router.use(autenticar, soloAdmin);

router.get('/', validarConsulta(listarConductoresQuerySchema), listar);
router.get('/:id', validarParametros(idConductorParamSchema), obtenerPorId);
router.post('/', validar(crearConductorSchema), crear);
router.put('/:id', validarParametros(idConductorParamSchema), validar(actualizarConductorSchema), actualizar);
router.patch('/:id', validarParametros(idConductorParamSchema), validar(actualizarConductorSchema), actualizar);
router.patch(
  '/:id/estado',
  validarParametros(idConductorParamSchema),
  validar(cambiarEstadoConductorSchema),
  cambiarEstado
);
router.delete('/:id', validarParametros(idConductorParamSchema), desactivar);

export default router;
