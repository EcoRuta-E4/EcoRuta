# EcoRuta — Base de datos (PostgreSQL)

Versión 1.0 · 21 de noviembre de 2026 · Responsable: Victor Manuel Vera Angulo (integrante 4, datos y despliegue)
Basada en el documento técnico v1.1 (sección 7), ECO-2, ECO-19, ECO-20 y ECO-33.

## 1. Resumen

- **Motor:** PostgreSQL en Neon (proyecto `ecoruta`, ramas `main` y `dev`). Sin Supabase, como exige el profesor.
- **Cómo se crea:** solo con migraciones (`database/migrations`, node-pg-migrate). Nadie crea tablas a mano en Neon.
- **Contenido:** 12 tablas del modelo + 2 tablas de geografía (`localidades`, `comunas`) + 2 vistas + 2 funciones de apoyo para el dashboard y los conflictos.
- **Convenciones:** nombres en español, sin tildes, minúsculas con guion bajo. Fechas con zona horaria (`timestamptz`). "Desactivar" no borra: cambia `activo` o `estado`.

## 2. Diagrama entidad-relación

```mermaid
erDiagram
  usuarios {
    int id PK
    varchar correo UK
    varchar contrasena_hash
    varchar rol
    bool activo
  }
  vehiculos {
    int id PK
    varchar placa UK
    varchar estado
    bool activo
  }
  conductores {
    int id PK
    varchar documento UK
    varchar numero_licencia UK
    date vencimiento_licencia
    varchar estado
  }
  barrios {
    int id PK
    varchar nombre UK
    bool activo
  }
  rutas {
    int id PK
    varchar nombre UK
    varchar tipo_servicio
    varchar estado
    jsonb trazado
  }
  ruta_barrios {
    int ruta_id PK,FK
    int barrio_id PK,FK
  }
  puntos_recoleccion {
    int id PK
    int barrio_id FK
    numeric latitud
    numeric longitud
  }
  turnos {
    int id PK
    varchar nombre UK
    time hora_inicio
    time hora_fin
  }
  programaciones {
    int id PK
    int ruta_id FK
    int vehiculo_id FK
    int conductor_id FK
    int turno_id FK
    date fecha_inicio
    date fecha_fin
    varchar estado
  }
  programacion_dias {
    int programacion_id PK,FK
    smallint dia_semana PK
  }
  posiciones {
    bigint id PK
    int vehiculo_id FK
    int programacion_id FK
    numeric latitud
    numeric longitud
    timestamptz registrado_en
  }
  ultima_posicion {
    int vehiculo_id PK,FK
    int programacion_id FK
    numeric latitud
    numeric longitud
    timestamptz registrado_en
  }

  rutas ||--o{ ruta_barrios : "pasa por"
  barrios ||--o{ ruta_barrios : "es atendido por"
  barrios ||--o{ puntos_recoleccion : "tiene"
  rutas ||--o{ programaciones : "se programa en"
  vehiculos ||--o{ programaciones : "asignado a"
  conductores ||--o{ programaciones : "asignado a"
  turnos ||--o{ programaciones : "cubre"
  programaciones ||--o{ programacion_dias : "se repite en"
  vehiculos ||--o{ posiciones : "reporta"
  programaciones |o--o{ posiciones : "durante"
  vehiculos ||--o| ultima_posicion : "ultima"
```

`usuarios` es independiente: solo sirve para el login del administrador.

## 3. Migraciones (orden de ejecución)

| # | Archivo | Qué crea | Requerimientos |
|---|---|---|---|
| 1 | `…001_crear-usuarios` | `usuarios`, correo único sin distinguir mayúsculas | RF-01 a RF-05, RNF-01 |
| 2 | `…002_crear-vehiculos` | `vehiculos`, placa única, 4 estados | RF-07 a RF-09 |
| 3 | `…003_crear-conductores` | `conductores`, documento y licencia únicos | RF-10 a RF-12 |
| 4 | `…004_crear-barrios` | `barrios`, nombre único | RF-13 |
| 5 | `…005_crear-rutas` | `rutas` con `trazado` JSONB | RF-14, RF-16 |
| 6 | `…006_crear-ruta-barrios` | Barrios por los que pasa cada ruta | RF-31 |
| 7 | `…007_crear-puntos-recoleccion` | Puntos de recolección por barrio | RF-17 |
| 8 | `…008_crear-turnos` | `turnos` (pueden cruzar la medianoche) | RF-18 |
| 9 | `…009_crear-programaciones` | `programaciones` con FKs y rango de fechas | RF-19 |
| 10 | `…010_crear-programacion-dias` | Días de la semana (1 = lunes … 7 = domingo) | RF-19 |
| 11 | `…011_crear-posiciones` | Historial de posiciones, índice por vehículo y fecha | RF-28 |
| 12 | `…012_crear-ultima-posicion` | Una fila por camión | RF-28, RF-29 |
| 13 | `…013_vistas-y-funciones` | Vistas del dashboard y función de conflictos | RF-21 a RF-24 |
| 14 | `…014_crear-localidades-comunas` | `localidades` (2) y `comunas` (12); `barrios.comuna_id` reemplaza la columna de texto `comuna` | RF-13, RF-31 |
| 15 | `…015_dashboard-servicios-hoy` | Vista `v_rutas_sector` y funciones `fn_programaciones_en_curso`, `fn_servicios_hoy` y `fn_dashboard_resumen` (hora de `America/Bogota`) | RF-22 a RF-24 |
| 16 | `…016_usuarios-rol-ciudadano` | Rol `ciudadano`, barrio y aceptación de datos en `usuarios` | Panel ciudadano |
| 17 | `…017_crear-denuncias` | Denuncias, sus fotos (BYTEA), apoyos e historial | Panel ciudadano |
| 18 | `…018_crear-comunidad` | Publicaciones, comentarios, jornadas y asistentes | Panel ciudadano |
| 19 | `…019_verificacion-correo` | `usuarios.correo_verificado_en` y `tokens_cuenta` | Correos de la cuenta |
| 20 | `…020_fotos-usuarios-conductores` | `usuario_fotos` (foto de perfil de cada cuenta) y `conductor_fotos` (foto de cada conductor): una por dueño, BYTEA de máximo 500 KB, JPG, PNG o WebP | Mi cuenta y conductores |

Todas tienen sección `-- Down Migration`; se probó aplicar las 15 primeras, deshacerlas todas y volver a aplicarlas. La 020 se probó aplicar, deshacer y volver a aplicar en una rama de prueba de Neon (14 dic 2026).

## 4. Reglas que garantiza la base de datos

| Regla | Cómo |
|---|---|
| Placa, documento y licencia no se repiten (RF-08, RF-11) | `UNIQUE` |
| Barrio, ruta, turno y correo únicos sin importar mayúsculas | Índice único sobre `LOWER(columna)` |
| Estados válidos del vehículo, conductor, ruta y programación | `CHECK` |
| Categoría de licencia colombiana | `CHECK` A1, A2, B1, B2, B3, C1, C2, C3 |
| Trazado: lista de al menos 2 puntos, o `NULL` si aún no se dibuja | `CHECK` sobre JSONB |
| `fecha_fin >= fecha_inicio`; día de la semana entre 1 y 7 | `CHECK` |
| Latitud y longitud dentro de rango | `CHECK` |
| No se borra un vehículo, conductor, ruta, turno o barrio que ya se usa | `ON DELETE RESTRICT` |
| Al borrar una ruta, se van sus barrios; al borrar una programación, sus días | `ON DELETE CASCADE` |
| Al borrar una programación, las posiciones conservan el historial | `ON DELETE SET NULL` |

**Lo que valida el backend (no la base):** RF-20 — vehículo activo y no en mantenimiento o fuera de servicio, conductor activo, ruta activa y con trazado. Dependen del estado de otras tablas y mensajes en español, por eso van en el servicio de programaciones (ECO-24).

## 5. Vistas y funciones de apoyo

### `v_resumen_dashboard` → `GET /api/dashboard/resumen`
Una fila con total de vehículos, disponibles y en mantenimiento; total y activos de conductores; total, activas y suspendidas de rutas; y rutas programadas. Los vehículos cuentan solo los `activo = TRUE`.

```sql
SELECT * FROM v_resumen_dashboard;
```

### `v_programaciones_detalle` → tabla del dashboard
Programaciones con ruta, placa, conductor, turno, horario y arreglo de días. Sirve para los filtros por fecha, ruta, conductor y vehículo (`WHERE ruta_id = $1`, etc.).

### `fn_servicios_del_dia(fecha)` → "servicios del día" (RF-23)
```sql
SELECT * FROM fn_servicios_del_dia(CURRENT_DATE);
```
Devuelve las programaciones en estado `programada` cuyo rango incluye la fecha y que se repiten ese día de la semana.

### `fn_conflictos_programacion(...)` → advertencias (RF-21)
```sql
-- al crear
SELECT * FROM fn_conflictos_programacion(
  $vehiculo, $conductor, $turno, '2026-12-01', '2026-12-31', ARRAY[1,3,5]::smallint[]);
-- al editar: último parámetro = id de la programación que se edita
```
Devuelve `(programacion_id, tipo_conflicto)` con `'vehiculo'` o `'conductor'`. Hay conflicto si otra programación `programada` coincide en fechas, en al menos un día de la semana y en el horario del turno. Si devuelve filas, el backend responde con la advertencia. Los turnos nocturnos (22:00 a 06:00) se tratan como intervalo que termina al día siguiente.

**Limitación conocida:** un turno nocturno se compara contra el mismo día; no detecta que el tramo posterior a la medianoche invade el día siguiente (por ejemplo, una Noche del lunes contra una programación del martes antes de las 06:00). Con los 3 turnos de ejemplo no ocurre; si se agregan turnos que se solapen entre días, hay que ampliar la función.

### Posiciones (RF-28)
```sql
INSERT INTO posiciones (vehiculo_id, programacion_id, latitud, longitud, velocidad_kmh, registrado_en)
VALUES ($1, $2, $3, $4, $5, $6);

INSERT INTO ultima_posicion (vehiculo_id, programacion_id, latitud, longitud, registrado_en)
VALUES ($1, $2, $3, $4, $6)
ON CONFLICT (vehiculo_id) DO UPDATE
  SET programacion_id = EXCLUDED.programacion_id, latitud = EXCLUDED.latitud,
      longitud = EXCLUDED.longitud, registrado_en = EXCLUDED.registrado_en;
```
Las dos sentencias van en una transacción. El mapa lee solo `ultima_posicion`.

## 6. Datos de prueba

`database/seeds/000_geografia.sql` (real): los 104 barrios oficiales de Buenaventura, cada uno con su comuna. Se carga antes que el archivo de prueba y se puede repetir.

`database/seeds/001_datos_prueba.sql` (ficticio): 3 turnos, 5 vehículos (uno por cada estado), 4 conductores, 4 rutas (una suspendida y una sin trazado), puntos de recolección de ejemplo y 2 programaciones para el camión 1 y el camión 2 de la simulación.

- Es útil para probar las validaciones: TUR104 está en mantenimiento, TUR105 fuera de servicio, el conductor `1111111104` está inactivo, "Ruta 3" suspendida y "Ruta 4" sin trazado.
- Los trazados son de ejemplo y pueden caer fuera de las calles: se rehacen desde el mapa (ECO-18).
- Los barrios de las rutas de ejemplo salen del listado oficial (`000_geografia.sql`). Hay dos barrios "Alfonso López": se llaman *Alfonso López Pumarejo* (comuna 3) y *Alfonso López Michelsen* (comuna 12).
- La comuna 8 tiene 7 barrios según el listado oficial; el mapa agrega "Olímpico", pendiente de confirmar.
- **El administrador no está en el seed**: se crea con `npm run crear-admin`.

`database/seeds/002_puntos_recoleccion_reales.sql` (real, ECO-37): reemplaza los 5 puntos ficticios de `001_datos_prueba.sql` por **42 puntos de recolección reales** distribuidos en **15 barrios** (empezando por los 8 barrios de las rutas de ejemplo con 3 puntos por barrio). Todas las coordenadas fueron consultadas en OpenStreetMap y validadas dentro de [`frontend/public/geo/zona-urbana.geojson`](../frontend/public/geo/zona-urbana.geojson).

`database/seeds/004_programaciones_ejemplo.sql` (ficticio, ECO-29): 6 programaciones más con los mismos vehículos, conductores, rutas y turnos de `001`, para que el dashboard tenga servicios todos los días de diciembre, la demostración siga en enero de 2027 y se vean los estados programada, cancelada e inactiva. Cumplen RF-20 y RF-21 y se pueden cargar varias veces sin duplicar. En una base que ya tiene los datos: `npm run seed -- --solo=004`. Detalle en [`pruebas.md`](pruebas.md#82-datos-de-prueba).

### Fuentes de los puntos de recolección reales (`002_puntos_recoleccion_reales.sql`)

| Barrio (`000_geografia.sql`) | Punto | Coordenadas (`lat, lng`) | Fuente (OpenStreetMap) |
|---|---|---|---|
| Bella Vista | Galería de Bellavista | `3.877904, -77.024978` | [OSM node/8723079230](https://www.openstreetmap.org/node/8723079230) (`Galeria de Bellavista`, Calle 1) |
| Bella Vista | Iglesia de Bellavista | `3.881063, -77.023963` | [OSM node/8680287296](https://www.openstreetmap.org/node/8680287296) (`Iglesis de Bellavista`, Calle 4 x Cra 42) |
| Bella Vista | Granero Bellavista | `3.880970, -77.022907` | [OSM node/8681062611](https://www.openstreetmap.org/node/8681062611) (`Granero Bellavista`, Calle 4 x Cra 43) |
| Alberto Lleras | CAI Alberto Lleras Camargo | `3.875618, -77.063032` | [OSM way/1424653779](https://www.openstreetmap.org/way/1424653779) (Nominatim: Calle 1 Sur, Alberto Lleras Camargo) |
| Alberto Lleras | Esquina Calle 1 con Calle 2 | `3.875804, -77.060620` | [OSM node/913529508](https://www.openstreetmap.org/node/913529508) (Cruce Calle 1 x Calle 2) |
| Alberto Lleras | Calle 2 sector Alberto Lleras | `3.875913, -77.061641` | [OSM way/85332217](https://www.openstreetmap.org/way/85332217) (Calle 2, Alberto Lleras Camargo) |
| Kennedy | Sector Norte Kennedy | `3.881091, -77.037471` | [OSM node/1182658565](https://www.openstreetmap.org/node/1182658565) (Nominatim: John Fitzgerald Kennedy) |
| Kennedy | Sector Oriental Kennedy | `3.880303, -77.037413` | [OSM node/9369452996](https://www.openstreetmap.org/node/9369452996) (Nominatim: John Fitzgerald Kennedy) |
| Kennedy | Sector Occidental Kennedy | `3.879525, -77.039625` | [OSM node/1182658560](https://www.openstreetmap.org/node/1182658560) (Nominatim: John Fitzgerald Kennedy) |
| Miraflores | Acceso Sur Miraflores | `3.884869, -77.022837` | [OSM node/7489695504](https://www.openstreetmap.org/node/7489695504) (Nominatim: Miraflores, dentro de perímetro urbano) |
| Miraflores | Callejón Occidental Miraflores | `3.884757, -77.023501` | [OSM node/9263522113](https://www.openstreetmap.org/node/9263522113) (Nominatim: Miraflores, dentro de perímetro urbano) |
| Miraflores | Sendero Oriental Miraflores | `3.885757, -77.020866` | [OSM node/13073331371](https://www.openstreetmap.org/node/13073331371) (Nominatim: Miraflores, dentro de perímetro urbano) |
| El Cristal | Gimnasio Lalaito (Calle 1) | `3.876545, -77.020274` | [OSM node/8723079228](https://www.openstreetmap.org/node/8723079228) (Nominatim: Calle 1, Cristal) |
| El Cristal | Carrera 48 con Calle 2 Sur | `3.876082, -77.018973` | [OSM node/7489587576](https://www.openstreetmap.org/node/7489587576) (Nominatim: Calle 2 sur, Cristal) |
| El Cristal | Diagonal 1 Sur con Carrera 48 | `3.876956, -77.018940` | [OSM node/1369532363](https://www.openstreetmap.org/node/1369532363) (Nominatim: Carrera 48, Cristal) |
| Rockefeller | Vía Secundaria Norte Rockefeller | `3.880743, -77.028223` | [OSM node/1368920465](https://www.openstreetmap.org/node/1368920465) (Nominatim: Rockefeller) |
| Rockefeller | Vía Residencial Central Rockefeller | `3.879051, -77.028631` | [OSM node/1368920459](https://www.openstreetmap.org/node/1368920459) (Nominatim: Rockefeller) |
| Rockefeller | Esquina Occidental Rockefeller | `3.878936, -77.029400` | [OSM node/1368920457](https://www.openstreetmap.org/node/1368920457) (Nominatim: Rockefeller) |
| Santa Cruz | Estación EPA / Colegio Vnb | `3.884194, -77.049381` | [OSM node/9446180020](https://www.openstreetmap.org/node/9446180020) (`Colegio Vnb`, Carrera 24, Santa Cruz) |
| Santa Cruz | Calle 7 con Carrera 23 | `3.884511, -77.049586` | [OSM node/1200698134](https://www.openstreetmap.org/node/1200698134) (Calle 7 x Carrera 23, Santa Cruz) |
| Santa Cruz | Carrera 22C con Calle 7 | `3.884506, -77.050260` | [OSM node/889245271](https://www.openstreetmap.org/node/889245271) (Carrera 22c x Calle 7, Santa Cruz) |
| Alfonso López Pumarejo | Calle 3 con Carrera 19 | `3.875096, -77.063800` | [OSM node/989141084](https://www.openstreetmap.org/node/989141084) (Calle 3 x Carrera 19, Alfonso López Pumarejo) |
| Alfonso López Pumarejo | Carrera 19 con Calle 1 Sur | `3.875647, -77.063726` | [OSM node/1064900582](https://www.openstreetmap.org/node/1064900582) (Carrera 19 x Calle 1 Sur, Alfonso López Pumarejo) |
| Alfonso López Pumarejo | Calle 3 con Carrera 20 | `3.874886, -77.063077` | [OSM node/913529457](https://www.openstreetmap.org/node/913529457) (Calle 3 x Carrera 20, Alfonso López Pumarejo) |
| Centenario | Calle 3 con Carrera 9 | `3.884142, -77.072488` | [OSM node/912656197](https://www.openstreetmap.org/node/912656197) (Calle 3 x Carrera 9, Centenario) |
| Centenario | Carrera 10 con Calle 4 | `3.883831, -77.071774` | [OSM node/888917251](https://www.openstreetmap.org/node/888917251) (Carrera 10 x Calle 4, Centenario) |
| Centenario | Calle 3 con Carrera 10 | `3.883652, -77.072076` | [OSM node/912656201](https://www.openstreetmap.org/node/912656201) (Calle 3 x Carrera 10, Centenario) |
| El Firme | Carrera 14 con Calle 3B | `3.882336, -77.069285` | [OSM node/989295932](https://www.openstreetmap.org/node/989295932) (Carrera 14 x Calle 3B, El Firme) |
| El Firme | Calle 4 con Carrera 16 | `3.882597, -77.068300` | [OSM node/1064900660](https://www.openstreetmap.org/node/1064900660) (Calle 4 x Carrera 16, El Firme) |
| El Firme | Carrera 14 con Calle 4 | `3.883016, -77.069298` | [OSM node/888917095](https://www.openstreetmap.org/node/888917095) (Carrera 14 x Calle 4, El Firme) |
| La Playita | Espacio Humanitario Puente de los Nayeros | `3.876468, -77.068547` | [OSM node/14359722551](https://www.openstreetmap.org/node/14359722551) (Calle 1 Sur, La Playita) |
| La Playita | Calle 1 con Calle 1 Sur | `3.877537, -77.066873` | [OSM node/5407826984](https://www.openstreetmap.org/node/5407826984) (Calle 1 x Calle 1 Sur, La Playita) |
| Pascual de Andagoya | Calle 4A con Carrera 21A | `3.881696, -77.060404` | [OSM node/888924177](https://www.openstreetmap.org/node/888924177) (Calle 4A x Carrera 21a, Pascual de Andagoya) |
| Pascual de Andagoya | Carrera 21 con Calle 4A | `3.881745, -77.061231` | [OSM node/989248806](https://www.openstreetmap.org/node/989248806) (Carrera 21 x Calle 4A, Pascual de Andagoya) |
| Ciudadela Colpuertos | Calle 3 con Carrera 56A | `3.873957, -77.007604` | [OSM node/1369533385](https://www.openstreetmap.org/node/1369533385) (Calle 3 x Carrera 56A, Ciudadela Colpuertos) |
| Ciudadela Colpuertos | Carrera 56A con Calle 2 | `3.873156, -77.007849` | [OSM node/5408301516](https://www.openstreetmap.org/node/5408301516) (Carrera 56A x Calle 2, Ciudadela Colpuertos) |
| Ciudadela Colpuertos | Calle 3 con Carrera 56C | `3.873600, -77.006978` | [OSM node/5408302039](https://www.openstreetmap.org/node/5408302039) (Calle 3 x Carrera 56C, Ciudadela Colpuertos) |
| Los Laureles | Cancha de Microfútbol Laureles | `3.876160, -77.008112` | [OSM way/1424639528](https://www.openstreetmap.org/way/1424639528) (Carrera 55E, Los Laureles) |
| Los Laureles | Calle 6 con Carrera 55C | `3.877680, -77.007723` | [OSM node/5408301448](https://www.openstreetmap.org/node/5408301448) (Calle 6 x Carrera 55C, Los Laureles) |
| Los Laureles | Universidad del Pacífico (Sede Colpuertos) | `3.875185, -77.009912` | [OSM node/8060585129](https://www.openstreetmap.org/node/8060585129) (Carrera 55 / Diagonal 3B, Los Laureles) |
| Unión de Vivienda | Calle 3Bis con Carrera 80 | `3.869773, -76.987918` | [OSM node/1373715894](https://www.openstreetmap.org/node/1373715894) (Calle 3Bis x Carrera 80, Unión de Vivienda) |
| Unión de Vivienda | Calle 4 con Carrera 80 | `3.870571, -76.988147` | [OSM node/1371773123](https://www.openstreetmap.org/node/1371773123) (Calle 4 x Carrera 80, Unión de Vivienda) |

### Observaciones detectadas sobre `000_geografia.sql` (sin modificarlo)

Al cruzar `000_geografia.sql` con la nomenclatura registrada en OpenStreetMap se identificaron las siguientes diferencias (anotadas para revisión del equipo):

- `Bella Vista` (comuna 8): en Buenaventura y en los puntos comerciales de OpenStreetMap se escribe en una sola palabra (**Bellavista**).
- `Doña Cesi` (comuna 9): en OpenStreetMap aparece con **c** (**Doña Ceci**, `node/13094803115`).
- `Muro Yusty` (comuna 4): en OpenStreetMap figura como **Mario Yusti** (`node/13094802945`).
- `Matía Mulumba` (comuna 12): en OpenStreetMap figura como **Matia Malumba** (`node/13094851886`).
- `Puerta del Mar` (comuna 12): en OpenStreetMap aparece como **Puerto del Mar** (`node/13094851865`).
- `Vientos Libres Norte` / `Vientos Libres Sur` (comunas 2 y 4): en OpenStreetMap aparece unificado en singular como **Viento Libre** (`node/13094660089`).
- `F. Paula Santander`, `Borrero Olano`, `Alberto Lleras`, `Kennedy`, `Modelo`, `María Eugenia`, `El Cristal`, `Barrio Naval`, `Independencia`, `Las Américas`, `Urbanización Confamar`, `Jorge E. Gaitán`: nombres abreviados respecto a su forma completa en OpenStreetMap (*Francisco de Paula Santander*, *Jorge Borrero Olano*, *Alberto Lleras Camargo*, *John Fitzgerald Kennedy*, *La Modelo*, *María Eugenia Rojas*, *Cristal*, *La Naval*, *La Independencia*, *Américas*, *Confamar*, *Jorge Eliécer Gaitán*).

## 7. Puesta en marcha

1. En Neon, proyecto `ecoruta`: ramas `main` y `dev`; copiar la cadena **directa** (sin `-pooler`) de `dev`.
2. Copiar `.env.example` como `backend/.env` y poner `DATABASE_URL=postgresql://…?sslmode=require`. Nunca subirlo a GitHub.
3. En `backend/package.json` agregar:
   ```json
   "scripts": {
     "migrate": "node-pg-migrate -m ../database/migrations",
     "seed": "node scripts/seed.js",
     "crear-admin": "node scripts/crear-admin.js"
   }
   ```
   y las dependencias: `npm install pg dotenv bcrypt` y `npm install -D node-pg-migrate`.
4. Desde `backend`:
   ```bash
   npm run migrate up                      # crea las tablas, las vistas, las funciones, las 2 localidades y las 12 comunas
   npm run seed                            # datos de prueba (con -- --reset vacía y recarga)
   ADMIN_CORREO=admin@ecoruta.co ADMIN_CONTRASENA='clave-larga' npm run crear-admin
   ```
5. Verificar en Neon, en **Tables** o en el **SQL Editor**: `SELECT * FROM v_resumen_dashboard;`
6. Render ejecuta `npm run migrate up` en cada despliegue (Build Command), con la cadena de la rama `main`.

**Reglas de equipo:** una migración que ya está en `main` no se edita; los cambios van en una migración nueva. Antes de la entrega 1, probar siempre en una rama vacía de Neon.

## 8. Pendientes y decisiones abiertas

- **Cierre de sesión:** la tabla no guarda tokens. Con JWT, el logout es borrar el token en el cliente; si el profesor exige invalidarlo en el servidor, se agrega una migración con `tokens_revocados`.
- **Tipos de servicio:** `recoleccion` y `barrido` (el MER de la universidad habla de recolección y barrido). Si se necesita otro, cambiar el `CHECK` con una migración nueva.
- **PostGIS:** no se usa; el trazado es JSONB. Opcional para distancias y desvíos.
- **Neon gratuito:** confirmar los límites el día de crear la cuenta (la base se suspende tras 5 minutos sin uso).
