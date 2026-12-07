import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { soloAdmin } from '../../middlewares/soloAdmin.js';
import { validar } from '../../middlewares/validar.js';
import { detener, estado, iniciar } from './simulacion.controller.js';
import {
  detenerSimulacionSchema,
  iniciarSimulacionSchema,
} from './simulacion.schema.js';

const router = Router();

// El administrador inicia, consulta y detiene la simulación (RF-04, RF-26).
router.use(autenticar, soloAdmin);

router.get('/estado', estado);
router.post('/iniciar', validar(iniciarSimulacionSchema), iniciar);
router.post('/detener', validar(detenerSimulacionSchema), detener);

export default router;
