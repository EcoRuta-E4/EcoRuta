import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { soloAdmin } from '../../middlewares/soloAdmin.js';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import { listar, comunas, obtenerPorId, crear, actualizar } from './barrios.controller.js';
import {
  idBarrioParamSchema,
  listarBarriosQuerySchema,
  crearBarrioSchema,
  actualizarBarrioSchema,
} from './barrios.schema.js';

const router = Router();

// Todas las rutas de barrios requieren sesión de administrador (RF-04).
router.use(autenticar, soloAdmin);

router.get('/', validarConsulta(listarBarriosQuerySchema), listar);
// Va antes de "/:id" para que "comunas" no se tome como identificador.
router.get('/comunas', comunas);
router.get('/:id', validarParametros(idBarrioParamSchema), obtenerPorId);
router.post('/', validar(crearBarrioSchema), crear);
router.put('/:id', validarParametros(idBarrioParamSchema), validar(actualizarBarrioSchema), actualizar);
router.patch('/:id', validarParametros(idBarrioParamSchema), validar(actualizarBarrioSchema), actualizar);

export default router;
