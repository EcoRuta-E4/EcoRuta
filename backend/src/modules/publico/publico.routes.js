import { Router } from 'express';
import { validarConsulta, validarParametros } from '../../middlewares/validar.js';
import { resumen, barrios, comunas, barrio, ruta, posiciones } from './publico.controller.js';
import { idParamSchema, listarBarriosPublicoSchema, posicionesSchema } from './publico.schema.js';

const router = Router();

// Panel ciudadano: consultas públicas, sin token (RF-31).
router.get('/resumen', resumen);
router.get('/comunas', comunas);
router.get('/barrios', validarConsulta(listarBarriosPublicoSchema), barrios);
router.get('/barrios/:id', validarParametros(idParamSchema), barrio);
router.get('/rutas/:id', validarParametros(idParamSchema), ruta);
router.get('/posiciones', validarConsulta(posicionesSchema), posiciones);

export default router;
