-- Programaciones de ejemplo para la demostración (ECO-29). TODO es ficticio.
-- Completa las 2 programaciones de 001_datos_prueba.sql para que:
--   * el dashboard tenga servicios TODOS los días de diciembre (también domingos) y en dos turnos;
--   * la demostración siga funcionando en enero de 2027 (las de 001 terminan el 31 de diciembre);
--   * las tablas muestren los tres estados: programada, cancelada e inactiva.
-- Usa los vehículos, conductores, rutas y turnos de 001_datos_prueba.sql (por placa, documento y nombre).
-- Cumple las reglas de la API (RF-20 y RF-21), igual que si se hubieran creado desde la pantalla:
--   * solo TUR101, TUR102 y TUR103 (TUR104 está en mantenimiento y TUR105 fuera de servicio);
--   * solo conductores activos (1111111104 está inactivo);
--   * solo Ruta 1 y Ruta 2 (Ruta 3 está suspendida y Ruta 4 no tiene trazado);
--   * ninguna programación vigente cruza a otra del mismo vehículo o conductor en fecha, día y horario.
--
-- Se puede ejecutar varias veces: no duplica (WHERE NOT EXISTS y ON CONFLICT DO NOTHING).
-- No cambia las 2 programaciones de 001: el simulador sigue usando esas dos (son las de id más bajo).

DROP TABLE IF EXISTS tmp_programaciones_ejemplo;
CREATE TEMP TABLE tmp_programaciones_ejemplo (
  ruta         TEXT,
  placa        TEXT,
  documento    TEXT,
  turno        TEXT,
  fecha_inicio DATE,
  fecha_fin    DATE,
  estado       TEXT,
  dias         SMALLINT[]   -- 1 = lunes ... 7 = domingo
);

INSERT INTO tmp_programaciones_ejemplo VALUES
  -- Turno de la tarde en diciembre: martes, jueves y sábado (camión 3, conductor 3)
  ('Ruta 1 · Centro', 'TUR103', '1111111103', 'Tarde',  '2026-12-01', '2026-12-31', 'programada', '{2,4,6}'),
  -- Domingos de diciembre por la mañana: así ningún día queda sin servicio
  ('Ruta 2 · Sur',    'TUR103', '1111111103', 'Mañana', '2026-12-01', '2026-12-31', 'programada', '{7}'),
  -- Enero de 2027: continúan las dos programaciones de diciembre de 001
  ('Ruta 1 · Centro', 'TUR101', '1111111101', 'Mañana', '2027-01-01', '2027-01-31', 'programada', '{1,3,5}'),
  ('Ruta 2 · Sur',    'TUR102', '1111111102', 'Mañana', '2027-01-01', '2027-01-31', 'programada', '{2,4,6}'),
  -- Ejemplo de programación cancelada (no cuenta para los conflictos ni para el dashboard)
  ('Ruta 2 · Sur',    'TUR101', '1111111102', 'Noche',  '2026-12-01', '2026-12-31', 'cancelada',  '{5}'),
  -- Ejemplo de programación inactiva de noviembre (historial)
  ('Ruta 1 · Centro', 'TUR102', '1111111101', 'Tarde',  '2026-11-02', '2026-11-30', 'inactiva',   '{1,2,3,4,5}');

INSERT INTO programaciones (ruta_id, vehiculo_id, conductor_id, turno_id, fecha_inicio, fecha_fin, estado)
SELECT r.id, v.id, c.id, t.id, x.fecha_inicio, x.fecha_fin, x.estado
  FROM tmp_programaciones_ejemplo x
  JOIN rutas       r ON r.nombre = x.ruta
  JOIN vehiculos   v ON v.placa = x.placa
  JOIN conductores c ON c.documento = x.documento
  JOIN turnos      t ON t.nombre = x.turno
 WHERE NOT EXISTS (
   SELECT 1 FROM programaciones p
    WHERE p.ruta_id = r.id AND p.vehiculo_id = v.id AND p.conductor_id = c.id AND p.turno_id = t.id
      AND p.fecha_inicio = x.fecha_inicio AND p.fecha_fin = x.fecha_fin
 );

INSERT INTO programacion_dias (programacion_id, dia_semana)
SELECT p.id, d.dia
  FROM tmp_programaciones_ejemplo x
  JOIN rutas       r ON r.nombre = x.ruta
  JOIN vehiculos   v ON v.placa = x.placa
  JOIN conductores c ON c.documento = x.documento
  JOIN turnos      t ON t.nombre = x.turno
  JOIN programaciones p
    ON p.ruta_id = r.id AND p.vehiculo_id = v.id AND p.conductor_id = c.id AND p.turno_id = t.id
   AND p.fecha_inicio = x.fecha_inicio AND p.fecha_fin = x.fecha_fin
 CROSS JOIN LATERAL UNNEST(x.dias) AS d(dia)
ON CONFLICT (programacion_id, dia_semana) DO NOTHING;

DROP TABLE tmp_programaciones_ejemplo;
