import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { soloAdmin } from '../../middlewares/soloAdmin.js';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import {
  listar,
  obtenerPorId,
  crear,
  actualizar,
  cambiarEstado,
  guardarTrazadoRuta,
} from './rutas.controller.js';
import {
  idRutaParamSchema,
  listarRutasQuerySchema,
  crearRutaSchema,
  actualizarRutaSchema,
  cambiarEstadoRutaSchema,
  guardarTrazadoSchema,
} from './rutas.schema.js';

const router = Router();

// Todas las rutas requieren sesión de administrador (RF-04).
router.use(autenticar, soloAdmin);

const conId = validarParametros(idRutaParamSchema);

router.get('/', validarConsulta(listarRutasQuerySchema), listar);
router.get('/:id', conId, obtenerPorId);
router.post('/', validar(crearRutaSchema), crear);
router.put('/:id', conId, validar(actualizarRutaSchema), actualizar);
router.patch('/:id', conId, validar(actualizarRutaSchema), actualizar);
router.patch('/:id/estado', conId, validar(cambiarEstadoRutaSchema), cambiarEstado);
router.put('/:id/trazado', conId, validar(guardarTrazadoSchema), guardarTrazadoRuta);

export default router;
