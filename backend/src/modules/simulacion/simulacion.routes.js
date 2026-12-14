import { Router } from 'express';
import { validar } from '../../middlewares/validar.js';
import { detener, estado, iniciar } from './simulacion.controller.js';
import {
  detenerSimulacionSchema,
  iniciarSimulacionSchema,
} from './simulacion.schema.js';

const router = Router();

// El administrador inicia, consulta y detiene la simulación (RF-26).
// Se monta en routes/adminRoutes.js como /api/admin/simulacion, que ya exige autenticar + soloAdmin (RF-04).

router.get('/estado', estado);
router.post('/iniciar', validar(iniciarSimulacionSchema), iniciar);
router.post('/detener', validar(detenerSimulacionSchema), detener);

export default router;
