import { Router } from 'express';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import { actualizar, crear, listar } from './puntos.controller.js';
import {
  actualizarPuntoSchema,
  barrioParamSchema,
  crearPuntoSchema,
  listarPuntosQuerySchema,
  puntoParamSchema,
} from './puntos.schema.js';

/*
 * Puntos de recolección de un barrio (ECO-19 / RF-17).
 * Se monta en adminRoutes como /api/admin/barrios/:id/puntos, así que ya exige
 * sesión de administrador (autenticar + soloAdmin). mergeParams deja leer el :id del barrio.
 */
const router = Router({ mergeParams: true });

router.get('/', validarParametros(barrioParamSchema), validarConsulta(listarPuntosQuerySchema), listar);
router.post('/', validarParametros(barrioParamSchema), validar(crearPuntoSchema), crear);
router.patch('/:puntoId', validarParametros(puntoParamSchema), validar(actualizarPuntoSchema), actualizar);

export default router;
