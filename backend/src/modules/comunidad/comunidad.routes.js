import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { autenticarOpcional } from '../../middlewares/autenticarOpcional.js';
import { soloCiudadano, soloCiudadanoVerificado } from '../../middlewares/soloCiudadano.js';
import { validar, validarConsulta, validarParametros } from '../../middlewares/validar.js';
import {
  listar,
  detalle,
  mias,
  crear,
  borrarPublicacion,
  comentar,
  borrarComentario,
  jornadas,
  asistir,
  cancelarAsistencia,
} from './comunidad.controller.js';
import {
  idParamSchema,
  listarPublicacionesSchema,
  crearPublicacionSchema,
  comentarioSchema,
  listarJornadasSchema,
} from './comunidad.schema.js';

const router = Router();
const ciudadano = [autenticar, soloCiudadano];
// Publicar contenido exige además el correo confirmado
const ciudadanoVerificado = [autenticar, soloCiudadanoVerificado];
const conId = validarParametros(idParamSchema);

// Foro: leer es público; publicar, comentar y borrar lo propio requieren cuenta de ciudadano
router.get('/publicaciones', autenticarOpcional, validarConsulta(listarPublicacionesSchema), listar);
router.get('/publicaciones/mias', ...ciudadano, mias); // antes de /:id
router.get('/publicaciones/:id', autenticarOpcional, conId, detalle);
router.post('/publicaciones', ...ciudadanoVerificado, validar(crearPublicacionSchema), crear);
router.delete('/publicaciones/:id', ...ciudadano, conId, borrarPublicacion);
router.post('/publicaciones/:id/comentarios', ...ciudadanoVerificado, conId, validar(comentarioSchema), comentar);
router.delete('/comentarios/:id', ...ciudadano, conId, borrarComentario);

// Jornadas comunitarias (las crea el administrador en /api/admin/participacion/jornadas)
router.get('/jornadas', autenticarOpcional, validarConsulta(listarJornadasSchema), jornadas);
router.post('/jornadas/:id/asistencia', ...ciudadano, conId, asistir);
router.delete('/jornadas/:id/asistencia', ...ciudadano, conId, cancelarAsistencia);

export default router;
