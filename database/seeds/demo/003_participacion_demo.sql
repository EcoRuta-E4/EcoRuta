-- Datos de demostracion del panel ciudadano (denuncias, foro y jornadas). SOLO PARA DESARROLLO.
-- Personas, textos y reportes son ficticios. No cargar en la base de produccion.
--
-- Cuentas de prueba (contrasena de ambas: Ciudadano123, guardada con bcrypt costo 12):
--   carlos.demo@ecoruta.co  (Carlos Mosquera, Bella Vista)
--   maria.demo@ecoruta.co   (Maria Angulo, Kennedy)
--
-- Es idempotente: borra lo que creo antes (de estas dos cuentas) y lo vuelve a crear.
-- Solo se carga con `npm run seed -- --demo` (despues de 000, 001 y 002). Las cuentas quedan con el correo confirmado
-- (necesita la migracion 019).

-- 1. Ciudadanos de prueba (rol explicito: el valor por defecto de la tabla es 'admin')
INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, activo, barrio_id, acepto_datos_en, correo_verificado_en)
SELECT x.nombre, x.correo, '$2b$12$hRKgqyKIl4OYVoEcWv7ETOT/835gRorCnJUTg1oGHdIjaR6DQkxJ2', 'ciudadano', TRUE, b.id, NOW(), NOW()
FROM (VALUES
  ('Carlos Mosquera', 'carlos.demo@ecoruta.co', 'Bella Vista'),
  ('María Angulo',    'maria.demo@ecoruta.co',  'Kennedy')
) AS x(nombre, correo, barrio)
LEFT JOIN barrios b ON b.nombre = x.barrio
ON CONFLICT DO NOTHING;

-- 2. Limpia lo creado antes por estas cuentas (denuncias, publicaciones, comentarios y apoyos caen en cascada)
DELETE FROM denuncias     WHERE usuario_id IN (SELECT id FROM usuarios WHERE correo IN ('carlos.demo@ecoruta.co', 'maria.demo@ecoruta.co'));
DELETE FROM publicaciones WHERE usuario_id IN (SELECT id FROM usuarios WHERE correo IN ('carlos.demo@ecoruta.co', 'maria.demo@ecoruta.co'));
DELETE FROM jornadas      WHERE titulo IN ('Jornada de limpieza en el sendero de Miraflores', 'Minga de reciclaje en el Parque Néstor Urbano Tenorio');

-- 3. Seis denuncias en barrios reales con distintos estados
INSERT INTO denuncias (usuario_id, barrio_id, categoria, titulo, descripcion, latitud, longitud, estado, respuesta_admin, creado_en, actualizado_en)
SELECT u.id, b.id, x.categoria, x.titulo, x.descripcion, x.lat, x.lng, x.estado, x.respuesta,
       NOW() - (x.dias || ' days')::INTERVAL, NOW() - (x.dias_act || ' days')::INTERVAL
FROM (VALUES
  ('carlos.demo@ecoruta.co', 'Bella Vista', 'basura_acumulada', 'Basura acumulada en la Calle 4',
   'Bolsas abiertas junto al punto de recolección desde el fin de semana. Los perros las rompen y la basura llega a la calle.',
   3.881063::NUMERIC, -77.023963::NUMERIC, 'pendiente', NULL, 1, 1),
  ('maria.demo@ecoruta.co', 'Kennedy', 'camion_no_paso', 'El camión no pasó el miércoles',
   'La ruta de la mañana no recogió en el sector norte del barrio. Varias familias sacaron la basura a la hora de siempre.',
   NULL, NULL, 'en_revision', NULL, 3, 2),
  ('maria.demo@ecoruta.co', 'Miraflores', 'punto_critico', 'Punto crítico en el sendero peatonal',
   'En la entrada del sendero se volvió costumbre dejar escombros y bolsas. Ya se ven ratas en la noche.',
   NULL, NULL, 'atendida', 'Se programó una limpieza con BMA y se instaló un aviso. Gracias por reportar.', 9, 5),
  ('carlos.demo@ecoruta.co', 'El Cristal', 'quema_basura', 'Quema de basura detrás de la cancha',
   'Todas las tardes queman plásticos detrás de la cancha y el humo entra a las casas. Hay niños con tos.',
   NULL, NULL, 'pendiente', NULL, 2, 2),
  ('carlos.demo@ecoruta.co', 'Santa Cruz', 'otro', 'Contenedor dañado en la esquina',
   'El contenedor de la esquina está roto por un lado y la basura se sale cuando llueve. Sería bueno cambiarlo.',
   NULL, NULL, 'rechazada', 'El contenedor no pertenece al servicio público de aseo; se informó al propietario.', 12, 10),
  ('maria.demo@ecoruta.co', 'Rockefeller', 'basura_acumulada', 'Bolsas en el andén de la calle principal',
   'Desde hace tres días hay bolsas en el andén frente a la tienda. El camión pasa pero no se detiene en esta cuadra.',
   NULL, NULL, 'en_revision', NULL, 4, 3)
) AS x(correo, barrio, categoria, titulo, descripcion, lat, lng, estado, respuesta, dias, dias_act)
JOIN usuarios u ON u.correo = x.correo
JOIN barrios  b ON b.nombre = x.barrio;

-- Historial de las denuncias que el administrador ya revisó (sin administrador asociado: dato de demostracion)
INSERT INTO denuncia_historial (denuncia_id, estado, comentario, creado_en)
SELECT d.id, x.estado, x.comentario, NOW() - (x.dias || ' days')::INTERVAL
FROM (VALUES
  ('El camión no pasó el miércoles',          'en_revision', NULL, 2),
  ('Punto crítico en el sendero peatonal',    'en_revision', NULL, 7),
  ('Punto crítico en el sendero peatonal',    'atendida',    'Se programó una limpieza con BMA y se instaló un aviso. Gracias por reportar.', 5),
  ('Contenedor dañado en la esquina',         'rechazada',   'El contenedor no pertenece al servicio público de aseo; se informó al propietario.', 10),
  ('Bolsas en el andén de la calle principal','en_revision', NULL, 3)
) AS x(titulo, estado, comentario, dias)
JOIN denuncias d ON d.titulo = x.titulo;

-- Apoyos cruzados
INSERT INTO denuncia_apoyos (denuncia_id, usuario_id)
SELECT d.id, u.id FROM denuncias d
JOIN usuarios u ON u.correo = 'maria.demo@ecoruta.co'
WHERE d.titulo IN ('Basura acumulada en la Calle 4', 'Quema de basura detrás de la cancha')
UNION ALL
SELECT d.id, u.id FROM denuncias d
JOIN usuarios u ON u.correo = 'carlos.demo@ecoruta.co'
WHERE d.titulo IN ('El camión no pasó el miércoles', 'Punto crítico en el sendero peatonal')
ON CONFLICT DO NOTHING;

-- 4. Cuatro publicaciones del foro con comentarios
INSERT INTO publicaciones (usuario_id, barrio_id, categoria, titulo, contenido, creado_en)
SELECT u.id, b.id, x.categoria, x.titulo, x.contenido, NOW() - (x.horas || ' hours')::INTERVAL
FROM (VALUES
  ('carlos.demo@ecoruta.co', 'Bella Vista', 'consejo', 'Separar en la fuente sí funciona',
   E'En la casa empezamos a separar orgánicos, reciclables y no aprovechables.\nLa bolsa de basura dura el doble y el reciclaje lo recoge un vecino reciclador.', 30),
  ('maria.demo@ecoruta.co', 'Kennedy', 'pregunta', '¿A qué hora pasa el camión los sábados?',
   'En Kennedy nunca sé si el sábado pasa en la mañana o en la tarde. ¿Alguien sabe el horario?', 20),
  ('maria.demo@ecoruta.co', NULL, 'iniciativa', 'Huerta comunitaria con compost',
   E'Queremos armar una huerta con el compost de los residuos orgánicos del barrio.\nSi te interesa, comenta y nos organizamos.', 12),
  ('carlos.demo@ecoruta.co', NULL, 'otro', 'Gracias a los recolectores',
   'Un saludo para los compañeros de la ruta de la mañana: aunque llueva, pasan puntuales.', 5)
) AS x(correo, barrio, categoria, titulo, contenido, horas)
JOIN usuarios u ON u.correo = x.correo
LEFT JOIN barrios b ON b.nombre = x.barrio;

INSERT INTO comentarios (publicacion_id, usuario_id, contenido, creado_en)
SELECT p.id, u.id, x.contenido, NOW() - (x.horas || ' hours')::INTERVAL
FROM (VALUES
  ('Separar en la fuente sí funciona',         'maria.demo@ecoruta.co',  'Muy buen consejo, vamos a intentarlo en la casa.', 28),
  ('Separar en la fuente sí funciona',         'carlos.demo@ecoruta.co', 'Los tarros de colores ayudan mucho con los niños.', 26),
  ('¿A qué hora pasa el camión los sábados?',  'carlos.demo@ecoruta.co', 'Revisa la sección Rutas y horarios: ahí aparece el turno de cada día.', 18),
  ('Huerta comunitaria con compost',           'carlos.demo@ecoruta.co', '¡Me apunto! Tengo semillas de cilantro y cebolla.', 10),
  ('Gracias a los recolectores',               'maria.demo@ecoruta.co',  'Totalmente de acuerdo.', 4)
) AS x(titulo, correo, contenido, horas)
JOIN publicaciones p ON p.titulo = x.titulo
JOIN usuarios u      ON u.correo = x.correo;

-- 5. Dos jornadas comunitarias (las crea el administrador; aqui sin creador)
INSERT INTO jornadas (titulo, descripcion, fecha, hora_inicio, lugar, barrio_id)
SELECT x.titulo, x.descripcion, (NOW() AT TIME ZONE 'America/Bogota')::DATE + x.dias, x.hora::TIME, x.lugar, b.id
FROM (VALUES
  ('Jornada de limpieza en el sendero de Miraflores',
   E'Limpieza del paso peatonal del sector oriental con apoyo de BMA.\nLleva guantes, gorra y agua. Habrá bolsas para todos.', 6, '08:00', 'Entrada del sendero, Miraflores', 'Miraflores'),
  ('Minga de reciclaje en el Parque Néstor Urbano Tenorio',
   E'Trae tu material reciclable limpio y seco (papel, cartón, plástico y vidrio).\nHabrá charla sobre separación en la fuente.', 13, '09:00', 'Parque Néstor Urbano Tenorio', NULL)
) AS x(titulo, descripcion, dias, hora, lugar, barrio)
LEFT JOIN barrios b ON b.nombre = x.barrio;

INSERT INTO jornada_asistentes (jornada_id, usuario_id)
SELECT j.id, u.id FROM jornadas j
JOIN usuarios u ON u.correo IN ('carlos.demo@ecoruta.co', 'maria.demo@ecoruta.co')
WHERE j.titulo = 'Jornada de limpieza en el sendero de Miraflores'
ON CONFLICT DO NOTHING;
