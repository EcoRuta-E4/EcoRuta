import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { soloAdmin } from '../../middlewares/soloAdmin.js';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import { listar, obtenerPorId, crear, actualizar, cambiarEstado, desactivar } from './turnos.controller.js';
import {
  idTurnoParamSchema,
  listarTurnosQuerySchema,
  crearTurnoSchema,
  actualizarTurnoSchema,
  cambiarEstadoTurnoSchema,
} from './turnos.schema.js';

/**
 * Turnos de trabajo, montados en /api/admin/turnos (RF-18).
 *
 *   GET    /                ?activo=true|false|todos
 *   GET    /:id
 *   POST   /                { nombre, hora_inicio, hora_fin }
 *   PUT    /:id             editar (también PATCH /:id)
 *   PATCH  /:id/estado      { activo: true | false }
 *   DELETE /:id             desactivar (no borra)
 */
const router = Router();

// Todas las rutas requieren sesión de administrador (RF-04).
router.use(autenticar, soloAdmin);

const conId = validarParametros(idTurnoParamSchema);

router.get('/', validarConsulta(listarTurnosQuerySchema), listar);
router.get('/:id', conId, obtenerPorId);
router.post('/', validar(crearTurnoSchema), crear);
router.put('/:id', conId, validar(actualizarTurnoSchema), actualizar);
router.patch('/:id', conId, validar(actualizarTurnoSchema), actualizar);
router.patch('/:id/estado', conId, validar(cambiarEstadoTurnoSchema), cambiarEstado);
router.delete('/:id', conId, desactivar);

export default router;
