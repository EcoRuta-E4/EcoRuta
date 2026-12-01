-- Puntos de recoleccion reales de Buenaventura (ECO-37, RF-17).
-- Fuente de coordenadas y referencias: OpenStreetMap (ver tabla de fuentes en docs/base-de-datos.md).
-- Todos los puntos fueron validados dentro del perimetro urbano (frontend/public/geo/zona-urbana.geojson).
-- Los nombres de barrio coinciden exactamente con database/seeds/000_geografia.sql.
-- Se carga despues de 001_datos_prueba.sql y es idempotente: se puede ejecutar mas de una vez.

-- 1. Reemplaza los 5 puntos ficticios de ejemplo insertados por 001_datos_prueba.sql
DELETE FROM puntos_recoleccion
WHERE (nombre, latitud, longitud) IN (
  ('Esquina del parque',     3.880500, -77.030800),
  ('Calle 2 con carrera 5',  3.882000, -77.028500),
  ('Cancha del barrio',      3.884000, -77.025500),
  ('Entrada principal',      3.875200, -77.031200),
  ('Punto del colegio',      3.873500, -77.028500)
);

-- 2. Inserta 42 puntos reales en 15 barrios (incluyendo los 8 barrios de las rutas de ejemplo)
INSERT INTO puntos_recoleccion (barrio_id, nombre, referencia, latitud, longitud, activo)
SELECT b.id, x.nombre, x.referencia, x.latitud, x.longitud, TRUE
FROM (VALUES
  -- === Barrios de Ruta 1 · Centro ===
  -- Bella Vista (Comuna 8)
  ('Bella Vista', 'Galería de Bellavista', 'Calle 1, sector comercial Bellavista (OSM node/8723079230)', 3.877904, -77.024978),
  ('Bella Vista', 'Iglesia de Bellavista', 'Calle 4 con Carrera 42, frente al templo del sector (OSM node/8680287296)', 3.881063, -77.023963),
  ('Bella Vista', 'Granero Bellavista', 'Calle 4 con Carrera 43, esquina comercial Bellavista (OSM node/8681062611)', 3.880970, -77.022907),

  -- Alberto Lleras (Comuna 3)
  ('Alberto Lleras', 'CAI Alberto Lleras Camargo', 'Calle 1 Sur, frente al CAI de la Policía Nacional (OSM way/1424653779)', 3.875618, -77.063032),
  ('Alberto Lleras', 'Esquina Calle 1 con Calle 2', 'Cruce Calle 1 y Calle 2, barrio Alberto Lleras Camargo (OSM node/913529508)', 3.875804, -77.060620),
  ('Alberto Lleras', 'Calle 2 sector Alberto Lleras', 'Tramo central de Calle 2, barrio Alberto Lleras Camargo (OSM way/85332217)', 3.875913, -77.061641),

  -- Kennedy (Comuna 7)
  ('Kennedy', 'Sector Norte Kennedy', 'Vía residencial norte de John Fitzgerald Kennedy (OSM node/1182658565)', 3.881091, -77.037471),
  ('Kennedy', 'Sector Oriental Kennedy', 'Vía residencial oriental de John Fitzgerald Kennedy (OSM node/9369452996)', 3.880303, -77.037413),
  ('Kennedy', 'Sector Occidental Kennedy', 'Vía residencial occidental de John Fitzgerald Kennedy (OSM node/1182658560)', 3.879525, -77.039625),

  -- === Barrios de Ruta 2 · Sur ===
  -- Miraflores (Comuna 6)
  ('Miraflores', 'Acceso Sur Miraflores', 'Vía residencial al sur de Miraflores dentro del perímetro urbano (OSM node/7489695504)', 3.884869, -77.022837),
  ('Miraflores', 'Callejón Occidental Miraflores', 'Vía de servicio en el sector suroccidental de Miraflores (OSM node/9263522113)', 3.884757, -77.023501),
  ('Miraflores', 'Sendero Oriental Miraflores', 'Paso peatonal en el sector oriental de Miraflores (OSM node/13073331371)', 3.885757, -77.020866),

  -- El Cristal (Comuna 8)
  ('El Cristal', 'Gimnasio Lalaito (Calle 1)', 'Sobre Calle 1, sector occidental del barrio Cristal (OSM node/8723079228)', 3.876545, -77.020274),
  ('El Cristal', 'Carrera 48 con Calle 2 Sur', 'Intersección Carrera 48 y Calle 2 Sur, barrio Cristal (OSM node/7489587576)', 3.876082, -77.018973),
  ('El Cristal', 'Diagonal 1 Sur con Carrera 48', 'Intersección Diagonal 1 Sur y Carrera 48, barrio Cristal (OSM node/1369532363)', 3.876956, -77.018940),

  -- Rockefeller (Comuna 7)
  ('Rockefeller', 'Vía Secundaria Norte Rockefeller', 'Acceso norte por vía secundaria, barrio Rockefeller (OSM node/1368920465)', 3.880743, -77.028223),
  ('Rockefeller', 'Vía Residencial Central Rockefeller', 'Zona residencial central, barrio Rockefeller (OSM node/1368920459)', 3.879051, -77.028631),
  ('Rockefeller', 'Esquina Occidental Rockefeller', 'Cruce de vías residenciales al occidente de Rockefeller (OSM node/1368920457)', 3.878936, -77.029400),

  -- === Barrios de Ruta 3 · Barrido Avenida ===
  -- Santa Cruz (Comuna 5)
  ('Santa Cruz', 'Estación EPA / Colegio Vnb', 'Carrera 24, estación meteorológica EPA junto al Colegio Vnb (OSM node/9446180020)', 3.884194, -77.049381),
  ('Santa Cruz', 'Calle 7 con Carrera 23', 'Intersección Calle 7 y Carrera 23, barrio Santa Cruz (OSM node/1200698134)', 3.884511, -77.049586),
  ('Santa Cruz', 'Carrera 22C con Calle 7', 'Intersección Carrera 22C y Calle 7, barrio Santa Cruz (OSM node/889245271)', 3.884506, -77.050260),

  -- Alfonso López Pumarejo (Comuna 3)
  ('Alfonso López Pumarejo', 'Calle 3 con Carrera 19', 'Intersección Calle 3 y Carrera 19, Alfonso López Pumarejo (OSM node/989141084)', 3.875096, -77.063800),
  ('Alfonso López Pumarejo', 'Carrera 19 con Calle 1 Sur', 'Intersección Carrera 19 y Calle 1 Sur (OSM node/1064900582)', 3.875647, -77.063726),
  ('Alfonso López Pumarejo', 'Calle 3 con Carrera 20', 'Intersección Calle 3 y Carrera 20, Alfonso López Pumarejo (OSM node/913529457)', 3.874886, -77.063077),

  -- === Barrios adicionales de Isla de Cascajal y El Pailón ===
  -- Centenario (Comuna 1)
  ('Centenario', 'Calle 3 con Carrera 9', 'Intersección Calle 3 y Carrera 9, barrio Centenario (OSM node/912656197)', 3.884142, -77.072488),
  ('Centenario', 'Carrera 10 con Calle 4', 'Intersección Carrera 10 y Calle 4, barrio Centenario (OSM node/888917251)', 3.883831, -77.071774),
  ('Centenario', 'Calle 3 con Carrera 10', 'Intersección Calle 3 y Carrera 10, barrio Centenario (OSM node/912656201)', 3.883652, -77.072076),

  -- El Firme (Comuna 2)
  ('El Firme', 'Carrera 14 con Calle 3B', 'Intersección Carrera 14 y Calle 3B, barrio El Firme (OSM node/989295932)', 3.882336, -77.069285),
  ('El Firme', 'Calle 4 con Carrera 16', 'Intersección Calle 4 y Carrera 16, barrio El Firme (OSM node/1064900660)', 3.882597, -77.068300),
  ('El Firme', 'Carrera 14 con Calle 4', 'Intersección Carrera 14 y Calle 4, barrio El Firme (OSM node/888917095)', 3.883016, -77.069298),

  -- La Playita (Comuna 4)
  ('La Playita', 'Espacio Humanitario Puente de los Nayeros', 'Calle 1 Sur, frente al Puente de los Nayeros (OSM node/14359722551)', 3.876468, -77.068547),
  ('La Playita', 'Calle 1 con Calle 1 Sur', 'Intersección Calle 1 y Calle 1 Sur, barrio La Playita (OSM node/5407826984)', 3.877537, -77.066873),

  -- Pascual de Andagoya (Comuna 5)
  ('Pascual de Andagoya', 'Calle 4A con Carrera 21A', 'Intersección Calle 4A y Carrera 21A, Pascual de Andagoya (OSM node/888924177)', 3.881696, -77.060404),
  ('Pascual de Andagoya', 'Carrera 21 con Calle 4A', 'Intersección Carrera 21 y Calle 4A, Pascual de Andagoya (OSM node/989248806)', 3.881745, -77.061231),

  -- Ciudadela Colpuertos (Comuna 8)
  ('Ciudadela Colpuertos', 'Calle 3 con Carrera 56A', 'Intersección Calle 3 y Carrera 56A, Ciudadela Colpuertos (OSM node/1369533385)', 3.873957, -77.007604),
  ('Ciudadela Colpuertos', 'Carrera 56A con Calle 2', 'Intersección Carrera 56A y Calle 2, Ciudadela Colpuertos (OSM node/5408301516)', 3.873156, -77.007849),
  ('Ciudadela Colpuertos', 'Calle 3 con Carrera 56C', 'Intersección Calle 3 y Carrera 56C, Ciudadela Colpuertos (OSM node/5408302039)', 3.873600, -77.006978),

  -- Los Laureles (Comuna 8)
  ('Los Laureles', 'Cancha de Microfútbol Laureles', 'Carrera 55E, frente a la cancha de microfútbol (OSM way/1424639528)', 3.876160, -77.008112),
  ('Los Laureles', 'Calle 6 con Carrera 55C', 'Intersección Calle 6 y Carrera 55C, Los Laureles (OSM node/5408301448)', 3.877680, -77.007723),
  ('Los Laureles', 'Universidad del Pacífico (Sede Colpuertos)', 'Carrera 55 / Diagonal 3B, acceso principal (OSM node/8060585129)', 3.875185, -77.009912),

  -- Unión de Vivienda (Comuna 12)
  ('Unión de Vivienda', 'Calle 3Bis con Carrera 80', 'Intersección Calle 3Bis y Carrera 80, Unión de Vivienda (OSM node/1373715894)', 3.869773, -76.987918),
  ('Unión de Vivienda', 'Calle 4 con Carrera 80', 'Intersección Calle 4 y Carrera 80, Unión de Vivienda (OSM node/1371773123)', 3.870571, -76.988147)
) AS x(barrio, nombre, referencia, latitud, longitud)
JOIN barrios b ON LOWER(b.nombre) = LOWER(x.barrio)
WHERE NOT EXISTS (
  SELECT 1
    FROM puntos_recoleccion p
   WHERE p.barrio_id = b.id
     AND p.nombre = x.nombre
);
