# EcoRuta — Backend API

Módulo de servidor y API REST para EcoRuta (Seminario de Actualización I · Universidad del Pacífico).

## 1. Alcance implementado (ECO-3)

- **RF-01 & RF-03:** Login y logout con token JWT generado y validado en el backend.
- **RF-02:** Mensaje comprensible con credenciales incorrectas.
- **RF-04:** Rutas del panel protegidas y validación de permisos de administrador (`autenticar`, `soloAdmin`).
- **RF-05:** Script `npm run crear-admin` para crear o actualizar el administrador inicial.
- **RNF-01:** Contraseñas hasheadas con `bcrypt`.
- **RNF-02:** Sesión/token JWT con vencimiento (configurable, por defecto `8h`).

## 1.1 Dashboard con datos reales (ECO-12)

- **RF-22 a RF-24:** `GET /api/admin/dashboard-resumen` y `GET /api/admin/servicios-hoy` leen los indicadores y los servicios del día desde PostgreSQL (Neon). Nada se escribe a mano.
- La lógica vive en la migración `1795219200015_dashboard-servicios-hoy.sql` (vista `v_rutas_sector` y funciones `fn_programaciones_en_curso`, `fn_servicios_hoy` y `fn_dashboard_resumen`). Antes de probar, ejecuta `npm run migrate up`.
- **Zona horaria:** "hoy" y "ahora" se calculan en `America/Bogota`. Neon trabaja en UTC y, sin este ajuste, después de las 7:00 p. m. el servidor ya vería el día siguiente.

## 1.2 API de vehículos (ECO-8)

- **RF-07 a RF-09, RNF-04:** CRUD en `backend/src/modules/vehiculos/` sobre la tabla `vehiculos` (`database/migrations/1795219200002_crear-vehiculos.sql`).
- **Placa única:** antes de validar, la placa se pasa a mayúsculas y se le quitan espacios y guiones (`tur-101`, `TUR 101` y `TUR101` se guardan como `TUR101`). Debe tener el formato `ABC123` (3 letras y 3 números). Si ya existe, la restricción `UNIQUE` de PostgreSQL (`23505`) responde **409 Conflict** en español. Buscar `?buscar=TUR-101` también encuentra `TUR101`.
- **Estados operativos:** `disponible`, `en_servicio`, `mantenimiento`, `fuera_de_servicio` validados con Zod y `CHECK`.
- **Desactivación lógica:** desactivar cambia `activo = FALSE` sin eliminar el historial.

---

## 2. Puesta en marcha

### Variables de entorno
Copia `.env.example` a `.env` dentro de `backend/` (los scripts no leen un `.env` en la raíz):

```bash
cp .env.example .env
```

Configura tus valores:
```env
PORT=3000
DATABASE_URL=postgresql://usuario:contrasena@localhost:5432/ecoruta
JWT_SECRET=tu-clave-secreta-segura
JWT_EXPIRES_IN=8h
FRONTEND_URL=http://localhost:5173
ADMIN_NOMBRE=Administrador EcoRuta
ADMIN_EMAIL=admin@ecoruta.co
ADMIN_PASSWORD=Admin123456*
```

### Comandos disponibles

```bash
# Iniciar en modo desarrollo con recarga automática
npm run dev

# Iniciar en producción
npm start

# Ejecutar pruebas automatizadas (sin base de datos; ver la sección 4)
npm test

# Crear o actualizar el administrador inicial (RF-05)
npm run crear-admin

# Ejecutar migraciones de la base de datos (PostgreSQL)
npm run migrate up
```

---

## 3. Endpoints de la API

### Autenticación (`/api/auth`)

| Método | Endpoint | Acceso | Descripción |
|---|---|---|---|
| `POST` | `/api/auth/login` | Público | Inicia sesión con correo/email y contraseña/password (Zod). Devuelve token JWT. |
| `POST` | `/api/auth/logout` | Público | Cierra la sesión (el cliente descarta el token). |
| `GET` | `/api/auth/perfil` | Autenticado (`Bearer`) | Devuelve la información del usuario autenticado en el token. |

### Panel Administrativo (`/api/admin`)

| Método | Endpoint | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/admin/verificar` | Admin (`Bearer` + `admin`) | Valida que el token pertenezca a un usuario con rol `admin`. |
| `GET` | `/api/admin/dashboard-resumen` | Admin (`Bearer` + `admin`) | Indicadores del dashboard. Todos los valores son `number`. |
| `GET` | `/api/admin/servicios-hoy` | Admin (`Bearer` + `admin`) | Servicios programados hoy. Filtros opcionales: `zona`, `comuna_id`, `estado`. |
| `GET` | `/api/admin/vehiculos` | Admin (`Bearer` + `admin`) | Lista vehículos (por defecto activos). Filtros: `estado`, `activo` (`true`/`false`/`todos`), `buscar`. |
| `GET` | `/api/admin/vehiculos/:id` | Admin (`Bearer` + `admin`) | Consulta el detalle de un vehículo por su `id`. |
| `POST` | `/api/admin/vehiculos` | Admin (`Bearer` + `admin`) | Registra un vehículo (placa única → 409 si se repite). |
| `PUT` / `PATCH` | `/api/admin/vehiculos/:id` | Admin (`Bearer` + `admin`) | Edita los datos o el estado de un vehículo. |
| `PATCH` | `/api/admin/vehiculos/:id/estado` | Admin (`Bearer` + `admin`) | Cambia el estado operativo (`disponible`, `en_servicio`, `mantenimiento`, `fuera_de_servicio`). |
| `DELETE` / `PATCH` | `/api/admin/vehiculos/:id` o `/desactivar` | Admin (`Bearer` + `admin`) | Desactiva el vehículo (`activo = FALSE`) sin borrar historial. |
| `PATCH` | `/api/admin/vehiculos/:id/activar` | Admin (`Bearer` + `admin`) | Reactiva un vehículo desactivado (`activo = TRUE`). |

Sin token responden **401**; con un usuario que no es administrador, **403**. Los errores tienen la forma `{ error, mensaje }` y `mensaje` está en español.

### `GET /api/admin/dashboard-resumen`

```json
{
  "mensaje": "Datos del resumen del panel obtenidos correctamente.",
  "datos": {
    "total_vehiculos": 5,
    "vehiculos_operativos": 4,
    "vehiculos_disponibles": 2,
    "vehiculos_en_ruta": 1,
    "vehiculos_mantenimiento": 1,
    "total_conductores": 4,
    "conductores_activos": 3,
    "conductores_habilitados": 3,
    "conductores_por_vencer": 0,
    "total_rutas": 4,
    "rutas_activas": 3,
    "rutas_suspendidas": 1,
    "rutas_programadas": 6,
    "servicios_hoy": 4,
    "servicios_conflicto": 2,
    "total_localidades": 2,
    "total_comunas": 12,
    "total_barrios": 104
  }
}
```

| Campo | Cómo se calcula |
|---|---|
| `total_vehiculos` | Vehículos activos. |
| `vehiculos_operativos` | Activos y que no están `fuera_de_servicio` (incluye los que están en mantenimiento). |
| `vehiculos_disponibles` / `vehiculos_mantenimiento` | Activos con ese estado. |
| `vehiculos_en_ruta` | Vehículos con una programación en curso ahora (según turno y hora de Bogotá). |
| `total_conductores` / `conductores_activos` | Todos los conductores / los de estado `activo`. |
| `conductores_habilitados` | Activos con licencia vigente (vence hoy o después). |
| `conductores_por_vencer` | Activos cuya licencia vence en los próximos 30 días (incluye hoy). |
| `total_rutas`, `rutas_activas`, `rutas_suspendidas` | Conteo de rutas por estado. |
| `rutas_programadas` | Programaciones en estado `programada` (nombre heredado de la vista original). |
| `servicios_hoy` | Servicios programados para hoy (`fn_servicios_del_dia`). |
| `servicios_conflicto` | Servicios de hoy con estado `conflicto`. |
| `total_localidades`, `total_comunas`, `total_barrios` | Para el subtítulo "2 Localidades · 12 Comunas · 104 Barrios" (barrios activos). |

Ningún campo es `null` ni texto: si algo no se puede calcular, vale `0`. Si faltan las migraciones, responde **503** con `{ error: "Base de datos desactualizada", mensaje }`.

### `GET /api/admin/servicios-hoy`

Filtros opcionales por query (un valor vacío se ignora):

| Parámetro | Valores | Ejemplo |
|---|---|---|
| `zona` | `Isla` o `Continente` (sin distinguir mayúsculas) | `?zona=Isla` |
| `comuna_id` | Entero positivo: `id` de la comuna principal del servicio | `?comuna_id=3` |
| `estado` | `en_curso`, `programada` o `conflicto` | `?estado=conflicto` |

```json
{
  "datos": [
    {
      "id": 5,
      "ruta_id": 1,
      "ruta": "Ruta 1 · Centro",
      "sector": "Comuna 3 · Isla",
      "zona": "Isla",
      "comuna": "Comuna 3",
      "vehiculo": "TUR101",
      "conductor": "Carlos Andrés Mosquera Rivas",
      "hora_inicio": "06:00",
      "hora_fin": "14:00",
      "estado": "en_curso"
    }
  ]
}
```

- Ordenado por `hora_inicio` y luego por nombre de ruta. Sin servicios devuelve `{ "datos": [] }`.
- `hora_inicio` y `hora_fin` son texto `HH:MM`.
- **Sector de la ruta:** una ruta puede pasar por varias comunas. Se toma como principal la comuna con más barrios de la ruta (si empatan, la de menor número). `zona` es la de esa comuna. Una ruta sin barrios aparece con `sector: "Sin sector asignado"` y `zona`, `comuna` en `null`; no sale al filtrar por zona o comuna.
- **Estado:** `conflicto` si otro servicio de hoy usa el mismo vehículo o conductor en el mismo horario; `en_curso` si la hora actual (Bogotá) está dentro del turno; `programada` en los demás casos. Si un servicio está en curso y además tiene conflicto, se muestra como `conflicto`.
- **Turnos nocturnos:** un servicio nocturno aparece en la lista del día en que empieza. A las 3:00 a. m. de ese turno cuenta en `vehiculos_en_ruta`, pero no sale en la tabla del día siguiente.
- Un filtro inválido responde **400** con `{ error: "Datos inválidos", mensaje, detalles }`.

### Conductores (`/api/admin/conductores`) — ECO-9

CRUD en `backend/src/modules/conductores/` sobre la tabla `conductores`
(`database/migrations/1795219200003_crear-conductores.sql`). Cumple RF-10 a RF-12 y RNF-04.
Todas las rutas piden `Bearer` + rol `admin` (401 sin token, 403 si no es admin).

| Método | Endpoint | Descripción |
|---|---|---|
| `GET` | `/api/admin/conductores` | Lista activos **e** inactivos, ordenados por nombre. Filtros opcionales: `estado` (`activo`, `inactivo`, `todos`), `categoria` (`A1`…`C3`), `buscar` (nombre, documento, licencia o teléfono). |
| `GET` | `/api/admin/conductores/:id` | Detalle de un conductor. 404 si no existe. |
| `POST` | `/api/admin/conductores` | Registra un conductor. 201 con `{ mensaje, datos }`. |
| `PUT` / `PATCH` | `/api/admin/conductores/:id` | Edita solo los campos enviados (al menos uno). |
| `PATCH` | `/api/admin/conductores/:id/estado` | `{ "estado": "activo" \| "inactivo" }`: activa o desactiva. |
| `DELETE` | `/api/admin/conductores/:id` | Desactiva (`estado = 'inactivo'`). **No borra** el registro. |

Cuerpo de `POST` (en `PUT`/`PATCH` todos son opcionales):

```json
{
  "nombres": "María",
  "apellidos": "Riascos Hurtado",
  "documento": "1111111199",
  "telefono": "3001234567",
  "numero_licencia": "LIC0099",
  "categoria_licencia": "C3",
  "vencimiento_licencia": "2029-03-15",
  "estado": "activo"
}
```

- **Obligatorios:** `nombres`, `apellidos`, `documento`, `numero_licencia`, `categoria_licencia` y
  `vencimiento_licencia`. `telefono` es opcional y `estado` vale `activo` por defecto.
- **Documento y licencia únicos (RF-11):** antes de validar, el documento queda solo con dígitos
  (`1.111.111.101` → `1111111101`) y la licencia en mayúsculas, solo con letras y números
  (`lic-0099` → `LIC0099`). Antes de guardar se revisa si otro conductor ya tiene ese documento o
  esa licencia, comparando sin puntos ni guiones (así también detecta datos antiguos, como
  `LIC-0001` del seed). Si se repite responde **409**:
  `{ "error": "Documento duplicado", "mensaje": "Ya existe un conductor registrado con el documento 1111111101. El documento no puede repetirse.", "campo": "documento" }`.
  `campo` es `documento` o `numero_licencia`, para que la pantalla muestre el error junto al
  campo. La restricción `UNIQUE` de la base sigue siendo la última garantía: si dos personas
  guardan al mismo tiempo, el error `23505` también responde 409.
- **Licencia (RF-12):** `categoria_licencia` es una de `A1, A2, B1, B2, B3, C1, C2, C3`.
  `vencimiento_licencia` es una fecha real `AAAA-MM-DD` entre 2000 y 2100 (por ejemplo,
  `2027-02-30` se rechaza). Se devuelve siempre como texto `AAAA-MM-DD`, sin hora, para que la zona
  horaria no la corra un día.
- **Teléfono:** se quitan espacios, guiones y paréntesis; quedan de 7 a 15 dígitos (puede empezar con `+`).
- **Errores de validación:** **400** con `{ error: "Datos inválidos", mensaje, detalles: [{ campo, mensaje }] }`.
- Colección de Thunder Client: `thunder-collection_ecoruta_conductores.json`.

### Puntos de recolección por barrio (`/api/admin/barrios/:id/puntos`) — ECO-19

Módulo `backend/src/modules/puntos/` sobre la tabla `puntos_recoleccion`
(migración `007`, datos reales en el seed `002_puntos_recoleccion_reales.sql`). Cumple RF-17.
Todas las rutas piden `Bearer` + rol `admin` (401 sin token, 403 si no es admin).

| Método | Endpoint | Descripción |
|---|---|---|
| `GET` | `/api/admin/barrios/:id/puntos` | Puntos del barrio, primero los activos y por nombre. Filtro opcional `activo` (`true` por defecto, `false` o `todos`). 404 si el barrio no existe. |
| `POST` | `/api/admin/barrios/:id/puntos` | Registra un punto en el barrio. 201 con `{ mensaje, datos }`. |
| `PATCH` | `/api/admin/barrios/:id/puntos/:puntoId` | Edita nombre, referencia o ubicación, o lo activa o desactiva con `{ "activo": false }`. **No borra** el registro. |

Cuerpo de `POST` (en `PATCH` todos son opcionales, pero al menos uno):

```json
{
  "nombre": "Esquina del parque",
  "referencia": "Calle 4 con carrera 42, frente a la iglesia",
  "latitud": 3.882239,
  "longitud": -77.070935
}
```

- **Obligatorios:** `nombre` (3 a 100 caracteres), `latitud` y `longitud`. `referencia` es opcional
  (hasta 200 caracteres; vacía se guarda como `null`).
- **Ubicación:** las coordenadas deben quedar dentro del Distrito de Buenaventura (los mismos límites
  que usa el trazado de rutas). Si no: **400** "El punto debe quedar dentro del Distrito de Buenaventura.".
  Para mover un punto con `PATCH` se envían `latitud` y `longitud` juntas.
- **Nombre único por barrio:** no puede haber dos puntos **activos** con el mismo nombre en el mismo
  barrio (sin importar mayúsculas). Si se repite responde **409**:
  `{ "error": "Punto duplicado", "mensaje": "Ya hay un punto activo llamado \"...\" en Centenario. Usa otro nombre.", "campo": "nombre" }`.
  El nombre de un punto desactivado sí se puede reutilizar.
- **Barrio desactivado:** no se le pueden agregar puntos (**409** "Barrio inactivo").
- **Punto de otro barrio:** `PATCH` con un `puntoId` que no pertenece al barrio responde **404**.
- **Pantalla:** menú "Puntos de recolección" (`/puntos-recoleccion`). Se elige el barrio, el mapa
  muestra un marcador por punto (con un popup de nombre y referencia) y un clic en el mapa abre el
  formulario para registrar uno nuevo en ese lugar.
- Colección de Thunder Client: `thunder-collection_ecoruta_puntos.json`.

### Turnos y programaciones (`/api/admin/turnos`, `/api/admin/programaciones`) — ECO-24

Módulos `backend/src/modules/turnos/` y `backend/src/modules/programaciones/` sobre las tablas
`turnos`, `programaciones` y `programacion_dias` (migraciones 8, 9 y 10) y la función
`fn_conflictos_programacion` (migración 13). No agregan migraciones. Cumplen RF-18 a RF-21, con la
limitación de los turnos que cruzan la medianoche que se explica al final.
Todas las rutas piden `Bearer` + rol `admin` (401 sin token, 403 si no es admin).

**Turnos (RF-18)**

| Método | Endpoint | Descripción |
|---|---|---|
| `GET` | `/api/admin/turnos` | Lista los turnos con `hora_inicio`, `hora_fin` (`HH:MM`), `cruza_medianoche`, `duracion_minutos` y `programaciones_vigentes`. Filtro `activo` (`true`, `false`, `todos`). |
| `GET` | `/api/admin/turnos/:id` | Detalle de un turno. |
| `POST` | `/api/admin/turnos` | `{ "nombre": "Refuerzo", "hora_inicio": "08:00", "hora_fin": "12:00" }`. |
| `PUT` / `PATCH` | `/api/admin/turnos/:id` | Edita los campos enviados. |
| `PATCH` | `/api/admin/turnos/:id/estado` | `{ "activo": true \| false }`. |
| `DELETE` | `/api/admin/turnos/:id` | Desactiva el turno. **No lo borra.** |

- Las horas aceptan `6:00`, `06:00` o `06:00:00` y se guardan como `HH:MM`. Inicio y fin no pueden
  ser iguales. Un turno puede cruzar la medianoche (`22:00` a `06:00`).
- El nombre no se repite sin importar mayúsculas: **409** con `campo: "nombre"`.
- Un turno con programaciones vigentes no puede cambiar de horario (**409** `Turno en uso`), porque
  movería servicios ya acordados sin revisar conflictos. Se crea un turno nuevo. El nombre sí se
  puede cambiar.
- Un turno desactivado no se puede usar en programaciones nuevas; las existentes se conservan.

**Programaciones (RF-19 a RF-21)**

| Método | Endpoint | Descripción |
|---|---|---|
| `GET` | `/api/admin/programaciones` | Lista con ruta, placa, conductor, turno, horario y días. Filtros: `estado` (`programada`, `cancelada`, `inactiva`, `todas`), `ruta_id`, `vehiculo_id`, `conductor_id`, `turno_id` y `fecha` (`AAAA-MM-DD`: las que se ejecutan ese día). |
| `GET` | `/api/admin/programaciones/:id` | Detalle de una programación. |
| `POST` | `/api/admin/programaciones` | Programa una ruta (cuerpo abajo). 201 con `{ mensaje, datos }`. |
| `POST` | `/api/admin/programaciones/verificar` | Mismos datos (más `ignorar_id` al editar). Revisa RF-20 y RF-21 **sin guardar** y responde 200 con `{ se_puede_programar, problemas, conflictos }`, para que la pantalla avise antes de guardar. |
| `PUT` / `PATCH` | `/api/admin/programaciones/:id` | Edita los campos enviados. Solo si está `programada`. |
| `PATCH` | `/api/admin/programaciones/:id/estado` | `{ "estado": "programada" \| "cancelada" \| "inactiva" }`: cancela, desactiva o vuelve a programar. |
| `DELETE` | `/api/admin/programaciones/:id` | Desactiva (`estado = 'inactiva'`). **No borra**: el historial de posiciones sigue apuntando a ella. |

```json
{
  "ruta_id": 1,
  "vehiculo_id": 3,
  "conductor_id": 3,
  "turno_id": 2,
  "fecha_inicio": "2026-12-14",
  "fecha_fin": "2026-12-31",
  "dias_semana": [1, 3, 5]
}
```

- **Datos (400):** fechas reales `AAAA-MM-DD` (rechaza `2026-02-30`), `fecha_fin` no anterior a
  `fecha_inicio`, rango de máximo 366 días, `dias_semana` del 1 (lunes) al 7 (domingo) sin
  repetidos, y al menos uno de esos días debe caer dentro del rango (si no, la programación nunca
  se ejecutaría). Las fechas van del año 2000 al 2100 y los identificadores hasta 2147483647
  (el máximo de un `INTEGER`). Un identificador que no existe responde 400 con el `campo`.
- **Transacción:** la programación y sus días se guardan en una sola transacción de `pg`
  (`BEGIN` … `COMMIT`, `ROLLBACK` si algo falla), así nunca queda una programación sin días.
  El vehículo y el conductor se bloquean con `FOR UPDATE` hasta el `COMMIT`: si dos personas
  programan el mismo camión a la vez, la segunda recibe el conflicto.
- **Qué no se puede programar (RF-20) → 422** `No se puede programar`, con `campo` y la lista
  `motivos`: vehículo desactivado, en mantenimiento o fuera de servicio (`en_servicio` sí se
  permite); conductor inactivo; ruta suspendida o sin trazado; turno desactivado.
- **Conflictos (RF-21) → 409** `Conflicto de programación`. Hay conflicto si otra programación
  `programada` del mismo vehículo o del mismo conductor se cruza en fechas
  (`fecha_inicio <= fin AND fecha_fin >= inicio`), en al menos un día de la semana **que caiga
  dentro de las fechas que comparten** y en el horario del turno. Por ejemplo, los lunes del 1 al 16
  y los lunes del 15 al 31 no chocan: solo comparten el martes 15 y el miércoles 16. La respuesta trae un mensaje claro y la lista `conflictos` con la programación que
  choca, `dias_en_comun`, `cruce_desde` y `cruce_hasta`:
  `"El vehículo TUR101 ya está programado en la ruta "Ruta 1 · Centro" (turno Mañana, 06:00 a 14:00) del 2026-12-01 al 2026-12-31. Se cruzan los lunes entre 2026-12-14 y 2026-12-20."`
- **Editar:** revisa RF-20 sobre lo que cambia; si cambian las fechas o los días revisa los cuatro
  recursos, porque se programan servicios nuevos (un camión que pasó a fuera de servicio no se puede
  alargar). Vuelve a buscar conflictos (ignorando la misma programación) si cambian el vehículo, el conductor, el turno, las fechas o los días. Una
  programación `cancelada` o `inactiva` no se edita (409); primero se vuelve a `programada`, y eso
  repite RF-20 y RF-21.
- **Limitación conocida (de `fn_conflictos_programacion`):** un turno que cruza la medianoche se
  compara solo contra el mismo día de la semana. Ejemplo: un camión en turno Noche (22:00 a 06:00)
  los lunes sigue trabajando el martes hasta las 06:00, pero la función no lo compara con un turno
  del martes de 04:00 a 10:00, así que lo deja programar. Con los turnos de ejemplo (Mañana, Tarde,
  Noche) no ocurre, porque ninguno empieza antes de las 06:00. Corregirlo necesita una migración
  nueva que reemplace la función (la 13 ya está en `main` y no se edita).
- Colección de Thunder Client: `thunder-collection_ecoruta_programaciones.json` (32 peticiones, con
  cada caso de rechazo). Los identificadores de las peticiones corresponden a una base recién
  cargada con `npm run seed`.

---

## 4. Pruebas

### Automáticas (Vitest + Supertest)

```bash
cd backend
npm install
npm test                                          # toda la suite, sin base de datos
npx vitest run tests/flujos-principales.test.js   # solo los flujos de punta a punta (ECO-29)
npm run test:watch                                # modo interactivo: vuelve a correr al guardar
```

Resultado esperado con los PR #33, #36 y #40 integrados: **504 aprobadas y 41 omitidas** (las omitidas son
las de integración, que necesitan base). Si alguna falla, Vitest muestra el nombre de la prueba, lo
esperado y lo recibido.

Para correr también las de integración contra PostgreSQL real (base local o la rama `test` de Neon, con
las migraciones aplicadas; nunca la de producción):

```powershell
$env:TEST_DATABASE_URL="postgresql://usuario:clave@host/ecoruta_test?sslmode=require"
npm test
Remove-Item Env:TEST_DATABASE_URL
```

La capa `pg` se simula con `vi.mock`. Si se define `TEST_DATABASE_URL` con un PostgreSQL alcanzable
(rama `test` de Neon o base local, con las migraciones aplicadas), se ejecutan además 13 pruebas de
integración reales: login con un usuario temporal (`tests/integracion-neon.test.js`) y vehículos y
conductores con placa, documento y licencia repetidos (`tests/integracion-entrega2.test.js`). Crean sus
propios datos y los borran al terminar: la suite completa queda en **185/185**. Registro de casos,
resultados y evidencia: [`../docs/pruebas.md`](../docs/pruebas.md).

| Archivo | Qué prueba |
|---|---|
| `tests/vehiculos.test.js` | API de vehículos (ECO-8), 62 pruebas |
| `tests/conductores.test.js` | API de conductores (ECO-9), 56 pruebas |
| `tests/integracion-entrega2.test.js` | Vehículos y conductores contra la base real (RNF-16), 11 pruebas |
| `tests/programaciones.test.js` | Turnos y programaciones (ECO-24): RF-20, conflictos y transacción, 71 pruebas |
| `tests/integracion-programaciones.test.js` | Turnos y programaciones contra la base real (ECO-24), 11 pruebas |
| `tests/flujos-principales.test.js` | Flujos de punta a punta (ECO-29): login, vehículos, conductores, rutas y programación con sus rechazos y conflictos, 36 pruebas. Usa la base simulada en memoria `tests/apoyo/baseSimulada.js` |

Datos de prueba para la demostración: `npm run seed -- --reset` en una base de desarrollo, o
`npm run seed -- --solo=004` para agregar solo `database/seeds/004_programaciones_ejemplo.sql` a una base
que ya tiene los datos (no borra nada). Detalle en [`../docs/pruebas.md`](../docs/pruebas.md#8-entrega-4-eco-29--flujos-principales).

### Manuales

Puedes importar la colección preconfigurada para Thunder Client en VS Code o Postman desde el archivo:
`backend/thunder-collection_ecoruta_auth.json`. Incluye el login, los endpoints del dashboard (ECO-12), el CRUD de vehículos (ECO-8) y los casos 401, 400 y 409. Pega el token del login en el encabezado `Authorization` de cada petición.
