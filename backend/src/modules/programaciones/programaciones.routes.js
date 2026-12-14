import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { soloAdmin } from '../../middlewares/soloAdmin.js';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import { listar, obtenerPorId, crear, verificar, actualizar, cambiarEstado, desactivar } from './programaciones.controller.js';
import {
  idProgramacionParamSchema,
  listarProgramacionesQuerySchema,
  crearProgramacionSchema,
  verificarConflictosSchema,
  actualizarProgramacionSchema,
  cambiarEstadoProgramacionSchema,
} from './programaciones.schema.js';

/**
 * Programación del servicio, montada en /api/admin/programaciones (RF-19 a RF-21).
 *
 *   GET    /                ?estado=programada|cancelada|inactiva|todas &ruta_id &vehiculo_id
 *                           &conductor_id &turno_id &fecha=AAAA-MM-DD
 *   GET    /:id
 *   POST   /                { ruta_id, vehiculo_id, conductor_id, turno_id, fecha_inicio, fecha_fin, dias_semana }
 *   POST   /verificar       mismos datos (+ ignorar_id) para revisar sin guardar
 *   PUT    /:id             editar (también PATCH /:id)
 *   PATCH  /:id/estado      { estado: 'programada' | 'cancelada' | 'inactiva' }
 *   DELETE /:id             desactivar (no borra)
 */
const router = Router();

// Todas las rutas requieren sesión de administrador (RF-04).
router.use(autenticar, soloAdmin);

const conId = validarParametros(idProgramacionParamSchema);

router.get('/', validarConsulta(listarProgramacionesQuerySchema), listar);
// /verificar va antes de /:id para que "verificar" no se lea como un identificador.
router.post('/verificar', validar(verificarConflictosSchema), verificar);
router.get('/:id', conId, obtenerPorId);
router.post('/', validar(crearProgramacionSchema), crear);
router.put('/:id', conId, validar(actualizarProgramacionSchema), actualizar);
router.patch('/:id', conId, validar(actualizarProgramacionSchema), actualizar);
router.patch('/:id/estado', conId, validar(cambiarEstadoProgramacionSchema), cambiarEstado);
router.delete('/:id', conId, desactivar);

export default router;
