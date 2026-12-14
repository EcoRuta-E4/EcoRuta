# Registro de pruebas — EcoRuta

**Entrega 1** (2026-11-23) · Responsable: **Integrante 7 — Calidad y evidencia**
Rama: `Dev` · commit base `37f1a35` + cambios de pruebas (Vitest/Supertest) sin publicar.
Entorno: Windows, Node 26.13.1, npm 11.20.0, PostgreSQL 17.12 local (puerto 5433).

**Entrega 2** (2026-11-30) · Registro hecho por el líder (Victor Manuel Vera Angulo), que cubrió ECO-13.
Rama: `Dev` · commit `8451c26` (con los PR #15, #16, #18, #19 y #20 integrados).
Entorno: Linux, Node 22, PostgreSQL 16 local en una base limpia (`migrate up` + `seed` + `crear-admin`).
Lo nuevo de la entrega 2 está en las secciones 1 (resultados), 2 (casos M-10 a M-21), 3 y 4.3.

## 1. Pruebas automáticas

Comando:

```bash
cd backend
npm install
npm test
```

Herramientas: **Vitest** (runner) y **Supertest** (peticiones HTTP), más `node:assert` en las
pruebas heredadas. La capa `pg` se simula, así que **no se necesita base de datos** para la suite
principal.

### Resultado de la ejecución

| Entrega | Escenario | Archivos | Pruebas | Fallos |
|---|---|---|---|---|
| 1 | Sin base (solo simulación de `pg`) | 6 (5 ejecutados, 1 omitido) | 56 (54 aprobadas, 2 omitidas) | 0 |
| 1 | Con base real (`TEST_DATABASE_URL`) | 6 ejecutados | **56 aprobadas** | 0 |
| 2 | Sin base (solo simulación de `pg`) | 9 (7 ejecutados, 2 omitidos) | 185 (172 aprobadas, 13 omitidas) | 0 |
| 2 | Con base real (`TEST_DATABASE_URL`) | 9 ejecutados | **185 aprobadas** | 0 |
| 4 | Sin base (solo simulación de `pg`), con los PR #33, #36 y #40 integrados | 26 (20 ejecutados, 6 omitidos) | 545 (504 aprobadas, 41 omitidas) | 0 |
| 4 | Con base real (`TEST_DATABASE_URL`) | — | Pendiente de ejecutar | — |

El detalle de la entrega 4 (flujos de punta a punta) está en la sección 8.

Las 13 pruebas de integración (2 de la entrega 1 y 11 de la entrega 2) solo corren con
`TEST_DATABASE_URL`. Crean sus propios datos (usuario, vehículo y conductor con valores únicos) y los
borran al terminar. Se corrió tres veces seguidas sobre la misma base y una vez sobre una base solo con
migraciones (sin seed): **185/185** en todas, y la base quedó con los mismos datos que tenía antes.

### Casos cubiertos

| Archivo | Casos |
|---|---|
| `tests/api-auth.test.js` | Login 200 con JWT válido, alias `email`/`password`, 401 por contraseña incorrecta, 401 por correo inexistente con el mismo mensaje, 400 por formato y por campo faltante, 403 cuenta inactiva, 500 sin `JWT_SECRET`; panel 401 sin token, 401 token inválido, 403 rol no admin; sin consultar la base en los rechazos |
| `tests/auth-controller.test.js` | Login/logout/perfil a nivel de controlador (401, 403, 200, payload del token) |
| `tests/auth-unit.test.js` | Esquema Zod, bcrypt (RNF-01), `autenticar` (RNF-02) y `soloAdmin` (RF-04) |
| `tests/dashboard.test.js` | 401/403/400/503, 18 indicadores numéricos, filtros de `servicios-hoy` con parámetros, CORS y JSON mal formado |
| `tests/app.test.js` | CORS en producción y desarrollo, error de JSON mal formado |
| `tests/integracion-neon.test.js` | Integración real con PostgreSQL (se omite si no hay `TEST_DATABASE_URL`) |
| `tests/vehiculos.test.js` (entrega 2) | 62 pruebas: 401/403 en todas las rutas, listado y filtros con parámetros, 404, registro con placa normalizada (`tur-101` → `TUR101`), 409 por placa repetida, 400 por formato de placa, capacidad y estado, los 4 estados, editar, desactivar y reactivar sin borrar |
| `tests/conductores.test.js` (entrega 2) | 56 pruebas: 401/403, filtros, 404, registro con cédula y licencia normalizadas, las 8 categorías, 409 por documento, por licencia y por `23505` simultáneo, 15 casos de 400 (fecha imposible, categoría, teléfono…), editar solo lo enviado, desactivar sin borrar |
| `tests/integracion-entrega2.test.js` (entrega 2) | 11 pruebas **contra PostgreSQL real**: login correcto e incorrecto, 401 sin token, crear vehículo, placa repetida escrita distinto (409, sin duplicar en la base), placa inválida, desactivar vehículo sin borrar, crear conductor, documento repetido con puntos (409), licencia repetida con guion (409), fecha imposible (400), desactivar conductor sin borrar |

## 2. Pruebas manuales

Servidor: `cd backend && npm run dev` con `backend/.env` apuntando a la base local (sección 4).

| ID | Caso | Pasos | Resultado esperado | Resultado obtenido | Fecha | Estado |
|---|---|---|---|---|---|---|
| M-01 | Salud de la API | `GET /api/health` | 200 con `estado: "ok"` | 200 `{ estado: "ok", servicio: "EcoRuta API Backend", fecha }` | 2026-11-23 | Aprobado |
| M-02 | Panel sin token | `GET /api/admin/dashboard-resumen` sin `Authorization` | 401 con mensaje en español | 401 `{ error: "No autorizado", mensaje: "...token Bearer..." }` | 2026-11-23 | Aprobado |
| M-03 | Token inválido | `GET /api/admin/servicios-hoy` con `Bearer token.falso.123` | 401 `Token inválido` | 401 `{ error: "Token inválido", mensaje: "...inválido o ha sido alterado." }` | 2026-11-23 | Aprobado |
| M-04 | JSON mal formado | `POST /api/auth/login` con `{malo` | 400 `JSON inválido` | 400 `{ error: "JSON inválido", mensaje: "...comillas, comas y llaves..." }` | 2026-11-23 | Aprobado |
| M-05 | Login correcto | `POST /api/auth/login` con `admin@ecoruta.co` | 200 con token JWT | **200** `{ mensaje, token, usuario }`; JWT de 237 caracteres | 2026-11-23 | Aprobado |
| M-06 | Login incorrecto | `POST /api/auth/login` con contraseña errada | 401 `Credenciales incorrectas` | **401** `{ error: "Credenciales incorrectas", mensaje: "Correo o contraseña incorrectos..." }` | 2026-11-23 | Aprobado |
| M-07 | Dashboard con sesión | Login, luego `GET /api/admin/dashboard-resumen` con el token | 200 con los 18 indicadores | **200** `{ mensaje, datos }` con los **18** campos: 5 vehículos, 4 conductores, 4 rutas, 2 localidades, 12 comunas, 104 barrios | 2026-11-23 | Aprobado |
| M-08 | Servicios de hoy con filtros | `GET /api/admin/servicios-hoy?zona=Isla&estado=en_curso` | 200 con la lista filtrada | **200** con 1 servicio (`Ruta 1 · Centro`, `TUR101`, `en_curso`); `estado=conflicto` devuelve 0 | 2026-11-23 | Aprobado |

**Nota sobre M-08:** el seed carga programaciones del 1 al 31 de diciembre, así que el día de la
prueba no había servicios. Para validar la consulta se creó una programación temporal para hoy
(turno Mañana, día lunes), se verificó la respuesta y se eliminó; los datos del seed quedaron
intactos. Las respuestas completas están en `docs/evidencia/`.

### Entrega 2: vehículos y conductores

API en `http://localhost:3000` sobre una base limpia con `npm run migrate up`, `npm run seed` y
`npm run crear-admin` (datos de prueba: 5 vehículos `TUR101`…`TUR105` y 4 conductores). Salvo M-10,
todas las peticiones llevan el token del administrador. La respuesta completa de cada caso está en
`docs/evidencia/<ID>-….json` (sin el token).

| ID | Caso | Pasos | Resultado esperado | Resultado obtenido | Fecha | Estado |
|---|---|---|---|---|---|---|
| M-10 | Vehículos sin token | `GET /api/admin/vehiculos` sin `Authorization` | 401 | **401** «Acceso no autorizado: debes incluir un token Bearer…» | 2026-11-30 | Aprobado |
| M-11 | Listar vehículos | `GET /api/admin/vehiculos` | 200 con los vehículos activos | **200** con los 5 vehículos del seed | 2026-11-30 | Aprobado |
| M-12 | Crear vehículo | `POST /api/admin/vehiculos` con `placa: "lfl-420"`, marca, modelo y capacidad | 201 y la placa guardada como `LFL420` | **201** «Vehículo registrado correctamente.», `placa: "LFL420"` | 2026-11-30 | Aprobado |
| M-13 | Placa repetida | `POST /api/admin/vehiculos` con `placa: "TUR 101"` (ya existe `TUR101`) | 409 con mensaje que mencione la placa | **409** «Ya existe un vehículo registrado con la placa TUR101. La placa no puede repetirse.» | 2026-11-30 | Aprobado |
| M-14 | Placa con formato inválido | `POST /api/admin/vehiculos` con `placa: "AB-12"` | 400 explicando el formato | **400** «La placa debe tener 3 letras y 3 números, por ejemplo ABC123…» | 2026-11-30 | Aprobado |
| M-15 | Desactivar vehículo | `PATCH /api/admin/vehiculos/6/desactivar` | 200, `activo: false`, sin borrar | **200** «Vehículo desactivado correctamente. El registro se conserva en el historial.» | 2026-11-30 | Aprobado |
| M-16 | Listar conductores | `GET /api/admin/conductores` | 200 con activos e inactivos | **200** con los 4 conductores del seed | 2026-11-30 | Aprobado |
| M-17 | Crear conductor | `POST /api/admin/conductores` con cédula `1.111.111.150`, licencia `lic-5000`, categoría `c2` | 201 con los datos normalizados | **201** «Conductor registrado correctamente.», `documento: "1111111150"`, `numero_licencia: "LIC5000"`, `categoria_licencia: "C2"` | 2026-11-30 | Aprobado |
| M-18 | Documento repetido | `POST /api/admin/conductores` con cédula `1.111.111.101` (ya existe) | 409 con mensaje que mencione el documento | **409** «Ya existe un conductor registrado con el documento 1111111101. El documento no puede repetirse.», `campo: "documento"` | 2026-11-30 | Aprobado |
| M-19 | Licencia repetida | `POST /api/admin/conductores` con licencia `lic-0002` (ya existe `LIC-0002`) | 409 con mensaje que mencione la licencia | **409** «Ya existe un conductor registrado con la licencia LIC0002. El número de licencia no puede repetirse.», `campo: "numero_licencia"` | 2026-11-30 | Aprobado |
| M-20 | Fecha imposible | `POST /api/admin/conductores` con vencimiento `2027-02-30` | 400 | **400** «La fecha de vencimiento no es una fecha válida.» | 2026-11-30 | Aprobado |
| M-21 | Desactivar conductor | `PATCH /api/admin/conductores/5/estado` con `{ "estado": "inactivo" }` | 200, sin borrar | **200** «Conductor desactivado correctamente. Su registro se conserva en el historial.» | 2026-11-30 | Aprobado |

## 3. Vehículos y conductores (RNF-16)

### Entrega 2: API y base verificadas

Desde la entrega 2 la API existe (`/api/admin/vehiculos`, PR #16, y `/api/admin/conductores`, PR #20),
así que RNF-16 se verifica completo, del lado de la API y del lado de la base:

| Caso | API (código y mensaje) | Base de datos |
|---|---|---|
| Placa repetida | **409** con la placa en el mensaje (M-13). También si se escribe distinto: `TUR 101`, `tur-101` | No queda duplicada: la prueba de integración cuenta 1 sola fila |
| Documento repetido | **409** con `campo: "documento"` (M-18), aunque se escriba con puntos | 1 sola fila |
| Licencia repetida | **409** con `campo: "numero_licencia"` (M-19), aunque se escriba en minúsculas o con guion | 1 sola fila |

Las pruebas que lo comprueban: `tests/vehiculos.test.js`, `tests/conductores.test.js` (base simulada)
y `tests/integracion-entrega2.test.js` (base real).

### Entrega 1: API pendiente, base verificada

En la entrega 1 los casos de **crear vehículo, placa repetida, documento repetido y licencia repetida**
no se podían ejecutar porque **la API de vehículos y conductores no existía todavía**.

Verificación hecha el 2026-11-23 sobre todas las ramas del remoto:

| Rama | Rutas/controladores de vehículos o conductores |
|---|---|
| `Dev` | No |
| `main` | No |
| `feature/ECO-4-login-dashboard` | No |
| `feature/ECO-12-endpoints-dashboard` | No |
| `feature/ECO-18-perimetro-urbano` | No |
| `feature/ECO-2-migraciones-base-de-datos` | No |
| `feat/frontend-base` | No |

Solo existen las tablas y sus restricciones (`database/migrations/…002` y `…003`):
`vehiculos.placa UNIQUE`, `conductores.documento UNIQUE`, `conductores.numero_licencia UNIQUE`.

Cuando el equipo publique los endpoints, las pruebas deben cubrir:

1. `POST /api/admin/vehiculos` con datos válidos → **201** y vehículo creado.
2. Repetir la misma `placa` → **409** (o 400) con mensaje que mencione la placa, sin duplicar.
3. `POST /api/admin/conductores` con datos válidos → **201**.
4. Repetir `documento` → **409/400** con mensaje que mencione el documento.
5. Repetir `numero_licencia` → **409/400** con mensaje que mencione la licencia.

### Lo que sí se verificó (directo en la base)

Como la API no existe, se probaron las restricciones `UNIQUE` con `INSERT` reales contra la base y
luego se revirtió todo (nada quedó duplicado). Evidencia en
`docs/evidencia/m-09-rnf16-restricciones.json`.

| Caso | Resultado |
|---|---|
| Insertar un vehículo con la misma `placa` | Rechazado: `23505`, restricción `vehiculos_placa_key` |
| Insertar un conductor con el mismo `documento` | Rechazado: `23505`, restricción `conductores_documento_key` |
| Insertar un conductor con el mismo `numero_licencia` | Rechazado: `23505`, restricción `conductores_numero_licencia_key` |

Esto demuestra el lado de la base de **RNF-16** (no admite duplicados). Falta el lado de la API
(código HTTP y mensaje para el usuario), que depende de los endpoints.

## 4. Base de pruebas

### 4.1 Neon: rama `test` creada (no alcanzable desde esta red)

Sí se creó la rama **`test`** en el proyecto `ecoruta` de Neon (pg 18, región `aws-sa-east-1`), a
partir de `production`, con endpoint propio. Pero **este PC no puede conectarse a PostgreSQL por
internet**: la red bloquea el puerto **5432**. Se comprobó así:

| Destino | Puerto 443 | Puerto 5432 |
|---|---|---|
| Host de Neon (rama `test`) | Abierto | **Timeout** |
| `portquiz.net` (prueba genérica) | Abierto | **Timeout** |
| `speedtest.cl` | Abierto | **Timeout** |

Al ser un bloqueo de red y no de credenciales, no se pudo usar Neon para las pruebas de hoy. La rama
queda disponible para el equipo (y para ejecutar la suite desde otra red).

### 4.2 PostgreSQL 17.12 local (lo usado en esta entrega)

Sin permisos de administrador se usaron los binarios portables del paquete npm
`@embedded-postgres/windows-x64`, en una carpeta temporal:

```powershell
$base = "$env:TEMP\opencode\pglocal"
$bin  = "$base\node_modules\@embedded-postgres\windows-x64\native\bin"

# 1) crear el cluster (una sola vez)
& "$bin\initdb.exe" -D "$base\data" -U postgres --auth=trust -E UTF8 --no-locale

# 2) arrancar en el puerto 5433
& "$bin\pg_ctl.exe" -D "$base\data" -l "$base\servidor.log" -o "-p 5433 -c listen_addresses=127.0.0.1" start

# 3) detener
& "$bin\pg_ctl.exe" -D "$base\data" stop
```

La base `ecoruta` se creó vacía y luego se aplicó, en `backend/`:

```bash
npm run migrate up    # 15 migraciones: tablas, vistas, funciones y triggers
npm run seed          # geografía real de Buenaventura + datos de prueba
npm run crear-admin   # admin@ecoruta.co con la clave de .env
```

`backend/.env` (ignorado por git) quedó con:

```env
DATABASE_URL=postgresql://postgres@127.0.0.1:5433/ecoruta?sslmode=disable
JWT_SECRET=<aleatorio generado en este PC>
```

### 4.3 Suite de integración

```powershell
$env:TEST_DATABASE_URL="postgresql://postgres@127.0.0.1:5433/ecoruta?sslmode=disable"
npm test
```

Con esa variable, `tests/integracion-neon.test.js` deja de omitirse: crea un usuario temporal,
valida login y perfil, y lo elimina. Resultado: **56/56 pruebas aprobadas**. El nombre del archivo
se mantiene por compatibilidad, pero funciona con cualquier PostgreSQL alcanzable (local o Neon).

**Entrega 2:** con la misma variable también corre `tests/integracion-entrega2.test.js` (11 pruebas
de vehículos y conductores contra la base real). La base necesita las migraciones; el seed no hace
falta. Resultado: **185/185 pruebas aprobadas**.

```bash
# Linux o macOS
TEST_DATABASE_URL="postgresql://usuario:clave@host:puerto/ecoruta_test" npm test
```

Para no ensuciar los datos de `dev`, usar la rama `test` de Neon o una base local: las pruebas crean
y borran sus propios registros, pero si se interrumpen a la mitad pueden dejar alguno.

## 5. Evidencia

| Archivo | Contenido |
|---|---|
| `docs/evidencia/m-05-login-200.json` | Respuesta del login correcto (incluye el JWT de la sesión de prueba) |
| `docs/evidencia/m-06-login-401.json` | Respuesta del login con contraseña errada |
| `docs/evidencia/m-07-dashboard-200.json` | Los 18 indicadores del panel con datos reales |
| `docs/evidencia/m-08-servicios-hoy-200.json` | Servicios de hoy (1 registro `en_curso`) |
| `docs/evidencia/m-08b-servicios-hoy-filtrado-200.json` | Mismo endpoint con `zona=Isla&estado=en_curso` |
| `docs/evidencia/m-08c-servicios-hoy-vacio-200.json` | Filtro `estado=conflicto` → lista vacía |
| `docs/evidencia/m-09-rnf16-restricciones.json` | Rechazos `23505` de placa, documento y licencia repetidos |
| `docs/evidencia/entrega-1/equipo/*.jpg` | 12 capturas de apoyo enviadas por el integrante de ECO-12: demo de los endpoints contra Neon `dev` y consultas de verificación en el SQL Editor |
| `docs/evidencia/m-10-vehiculos-sin-token-401.json` … `m-21-conductor-desactivado-200.json` | Entrega 2: petición, cuerpo, código esperado, código obtenido y respuesta completa de cada caso M-10 a M-21 (sin el token) |

### Evidencia de apoyo del equipo

Las capturas de `docs/evidencia/entrega-1/equipo/` las tomó el integrante de **ECO-12** en su equipo,
contra la rama `dev` de Neon, el 2026-11-23. Confirman login, los 18 indicadores, los 400/401 y que
las 15 migraciones y el seed están aplicados. El detalle de cada archivo está en el `README.md` de
esa carpeta.

No sustituyen la evidencia de la URL pública: no muestran interfaz, mapa, vehículos, conductores,
rutas, programación ni simulación.

> El JWT de `m-05` expira en 8 horas y se emitió con el `JWT_SECRET` local de este PC; no sirve
> fuera de él.

## 6. Cómo reproducir

```bash
cd backend
npm install
npm test            # suite principal, sin base de datos
npm test -- --watch # modo interactivo (o npm run test:watch)
```

Para la API en vivo: `npm run dev` y luego `npm run test:live` en otra terminal (requiere `.env`
con `DATABASE_URL` y un administrador creado con `npm run crear-admin`).

Con la base local arrancada (sección 4.2), todos los comandos de esta página funcionan tal cual.

## 7. Prueba desde cero del README (ECO-35)

Prueba de «Cómo ejecutar el proyecto» hecha el 2026-11-23 por Rubén Alberto Camacho Benitez (@RCamaB22): rama `Dev` clonada en una carpeta nueva, base PostgreSQL vacía (rama nueva en Neon, conexión directa sin `-pooler`) y Node.js 22.

| Paso | Comando | Resultado esperado | Estado |
|---|---|---|---|
| Migraciones | `npm run migrate up` | 15 migraciones y `Migrations complete!` | Aprobado |
| Datos de prueba | `npm run seed` | `Datos de prueba listos.` | Aprobado |
| Administrador | `npm run crear-admin` | `Administrador listo: <correo>` | Aprobado |
| Suite | `npm test` | Vitest sin fallos (sin `TEST_DATABASE_URL`, las 2 de integración se omiten) | Aprobado |
| API en vivo | `npm run test:live` | 8 pasos con `OK` | Aprobado |
| Interfaz | Login, clave incorrecta, ruta protegida y cierre de sesión en `http://localhost:5173` | Coincide con «Verificación del acceso administrativo» | Aprobado |

Problemas que aparecieron al seguir el README y su solución:

| Problema | Causa | Solución |
|---|---|---|
| `The DATABASE_URL environment variable is not set` al correr `npm run migrate up` | El `.env` estaba en la raíz y los scripts solo lo leen desde `backend/` | Moverlo a `backend/.env`; el README del backend quedó corregido |
| `Los datos de prueba ya existen` al repetir `npm run seed` | La base ya tenía los datos | `npm run seed -- --reset` (no borra el administrador) |
| Aviso `SECURITY WARNING` de `pg` al conectar con Neon | La cadena usa `sslmode=require` | No impide nada; se quita con `sslmode=verify-full` |

## ECO-38 · Verificación de la entrega 3

| Paso | Resultado esperado | Resultado obtenido | Fecha (Colombia) |
|---|---|---|---|
| Abrir `GET /api/health` de Render y el login de Netlify | API activa y página de login accesible | Ambos HTTP 200. Render devolvió `estado: ok` | 2026-12-06 |
| Iniciar sesión en la API desde el origen del frontend | HTTP 200, rol de administrador y origen permitido | HTTP 200 con rol `admin` y CORS para el dominio de Netlify. Login y dashboard en las capturas [01](evidencia/entrega-3/01-login-censurado.jpg) y [02](evidencia/entrega-3/02-dashboard.jpg), esta última del 7 de diciembre | 2026-12-06 |
| Consultar barrios y rutas con la sesión | Listados accesibles | HTTP 200 con 104 barrios y 4 rutas. Listados visibles en la [captura 03](evidencia/entrega-3/03-barrios-rutas.jpg) del 7 de diciembre | 2026-12-06 |
| Cargar la página del mapa y el perímetro | HTML y GeoJSON disponibles, mapa visible | Ambos HTTP 200. Teselas, perímetro y trazado visibles en la [captura 04](evidencia/entrega-3/04-mapa-ruta-1.jpg) del 7 de diciembre | 2026-12-06 |
| Consultar dos veces la misma ruta | Mismos puntos en el trazado guardado | HTTP 200 en ambas consultas, con los mismos 5 puntos | 2026-12-06 |
| Recargar el detalle de Ruta 1 · Centro en Chrome para Android | El trazado guardado se dibuja igual | El trazado volvió a aparecer después de la recarga, según la verificación de Jhon. Ver [captura 05](evidencia/entrega-3/05-mapa-ruta-1-recargado.jpg) | 2026-12-07 |
| Revisar archivos rastreados de `Dev` y `semana-3` | Sin claves privadas, credenciales de conexión a Neon o Render ni archivos `.env` reales | Solo se vieron plantillas `.env.example` entre los nombres revisados. La búsqueda por patrones de claves de GitHub, Brevo, claves privadas y cadenas de conexión a Neon/Render no arrojó coincidencias. Revisión limitada a esos patrones y versiones | 2026-12-06 |
| Ejecutar Vitest y Supertest contra PostgreSQL dedicado | Crear 201, listar y editar 200, nombre repetido 409 y una sola fila | 4 casos RF-13 aprobados. Suite completa: 290 aprobadas con PostgreSQL 18.7 local y migraciones aplicadas. La ejecución en la rama de Neon queda pendiente de su conexión de prueba | 2026-12-06 |
| Ejecutar `npm test` sin `TEST_DATABASE_URL` | Sin fallos; los casos de integración se omiten | 261 aprobadas y 29 omitidas, de 290 | 2026-12-07 |

[Capturas y pasos de reproducción](evidencia/entrega-3/README.md).

## 8. Entrega 4 (ECO-29) · Flujos principales

Responsable: **DANCE NOT (Integrante 7 — Calidad y evidencia)**. Cubre RNF-16: pruebas de los flujos
principales (login, vehículos, conductores, rutas y programación con sus validaciones) y datos de prueba
para la demostración.

### 8.1 Pruebas automáticas de punta a punta

Archivo nuevo: `backend/tests/flujos-principales.test.js` (36 pruebas, 5 flujos). Las demás pruebas
revisan cada endpoint por separado; aquí cada flujo es una secuencia de pasos como los haría el
administrador, y lo que se crea en un paso se usa en el siguiente. El token sale de un login real
(`POST /api/auth/login`), no de un token fabricado.

La base es simulada en memoria (`backend/tests/apoyo/baseSimulada.js`): guarda los datos en listas de
JavaScript y responde a las mismas consultas SQL que envían los servicios. `BEGIN` guarda una copia y
`ROLLBACK` la restaura, así se comprueba que un rechazo no deja nada a medias. La regla de conflictos de
`fn_conflictos_programacion` (migración 13) está copiada en JavaScript; la función SQL real se prueba en
`tests/integracion-programaciones.test.js`, que necesita `TEST_DATABASE_URL`.

| Flujo | Pasos que comprueba |
|---|---|
| 1. Iniciar sesión | Sin token → 401; contraseña equivocada → 401 con el mensaje de siempre y sin token; login correcto → el token abre `/api/admin/verificar`; token alterado → 401; cerrar sesión → 200 |
| 2. Vehículos | Registrar (`TUR-201` se guarda `TUR201`, estado `disponible`); `tur 201` repetida → 409 sin duplicar; consultar; pasar a mantenimiento; estado inexistente → 400; desactivar sin borrar (no sale en el listado por defecto, sí con `activo=todos`) |
| 3. Conductores | Registrar con cédula y licencia normalizadas; documento repetido → 409 `documento`; licencia repetida con otro formato → 409 `numero_licencia`; categoría `Z9` → 400; desactivar sin borrar |
| 4. Rutas | Crear con barrios y sin trazado; barrio inexistente → 400; guardar el trazado y recibirlo igual al consultar; trazado con latitud y longitud invertidas → 400; suspender y activar |
| 5. Programación | Turno `6:00` se guarda `06:00`; **422** por ruta sin trazado, vehículo en mantenimiento, conductor inactivo y ruta suspendida (sin guardar nada); 400 por fechas al revés y por días que no caen en el rango; 201 con los días ordenados; **409** por el mismo camión y por el mismo conductor a la misma hora; `verificar` avisa sin guardar; el mismo camión en el turno de la tarde sí se puede; filtro por fecha; 409 al cambiar el horario de un turno en uso; cancelar libera el camión; volver a programar revisa los conflictos otra vez (409); desactivar sin borrar |

**Comprobación de que las pruebas detectan errores.** Se quitó a propósito, una por una, cada regla
del servicio de programaciones y se volvió a correr el archivo; después se restauró el código:

| Regla quitada | Pruebas que fallaron |
|---|---|
| Vehículo en mantenimiento | 7 (la primera: «rechaza (422) un vehículo en mantenimiento») |
| Conductor inactivo | 7 (la primera: «rechaza (422) un conductor inactivo») |
| Ruta suspendida | 7 (la primera: «rechaza (422) una ruta suspendida») |
| Revisión de conflictos | 6 (empezando por los dos 409) |
| Revisar conflictos al volver a programar | 1 («volver a programar la cancelada…») |

Fallan más de una porque los pasos del flujo dependen unos de otros: si un rechazo no ocurre, queda
guardada una programación que cambia los pasos siguientes.

### 8.2 Datos de prueba

`database/seeds/004_programaciones_ejemplo.sql` agrega 6 programaciones ficticias a las 2 de
`001_datos_prueba.sql`, con los mismos vehículos, conductores, rutas y turnos:

| Ruta | Vehículo | Conductor | Turno | Fechas | Días | Estado |
|---|---|---|---|---|---|---|
| Ruta 1 · Centro | TUR103 | 1111111103 | Tarde | 1 al 31 dic 2026 | mar, jue, sáb | programada |
| Ruta 2 · Sur | TUR103 | 1111111103 | Mañana | 1 al 31 dic 2026 | dom | programada |
| Ruta 1 · Centro | TUR101 | 1111111101 | Mañana | 1 al 31 ene 2027 | lun, mié, vie | programada |
| Ruta 2 · Sur | TUR102 | 1111111102 | Mañana | 1 al 31 ene 2027 | mar, jue, sáb | programada |
| Ruta 2 · Sur | TUR101 | 1111111102 | Noche | 1 al 31 dic 2026 | vie | cancelada |
| Ruta 1 · Centro | TUR102 | 1111111101 | Tarde | 2 al 30 nov 2026 | lun a vie | inactiva |

Con esto el dashboard tiene servicios **todos los días** de diciembre (antes los domingos quedaban
vacíos), hay dos turnos en uso, la demostración sigue funcionando en enero y las tablas muestran los tres
estados. Todas cumplen RF-20 y RF-21: ningún vehículo en mantenimiento o fuera de servicio, ningún
conductor inactivo, solo rutas activas con trazado y ningún cruce entre programaciones vigentes. El
simulador sigue tomando las 2 programaciones de `001` (las de id más bajo).

Va en el seed normal y no en `demo/`: son datos ficticios de operación (sin personas reales ni
contraseñas) y la demostración en la URL pública los necesita. `demo/` queda para las cuentas de
ciudadanos con contraseña conocida, que nunca deben ir a Neon de producción.

Cómo cargarlo:

```bash
cd backend
npm run seed -- --reset    # base de desarrollo: vacía las tablas de datos y carga todo (no borra el administrador)
npm run seed -- --solo=004 # base que ya tiene los datos: agrega solo este archivo, sin borrar nada
```

El archivo se puede ejecutar varias veces sin duplicar (`WHERE NOT EXISTS` y `ON CONFLICT DO NOTHING`).
`--solo` es nuevo en `backend/scripts/seed.js` y no se puede combinar con `--reset`.

> **No probado contra PostgreSQL.** La sintaxis del archivo se revisó con el analizador oficial de
> PostgreSQL (`libpg-query`) y las columnas se compararon a mano con las migraciones 008 a 010, pero
> no se ejecutó en una base. Antes de cargarlo en Neon de producción, ejecutarlo en la rama `dev` o en una
> base local y revisar `SELECT * FROM fn_servicios_del_dia('2026-12-13');` (un domingo: debe aparecer la
> Ruta 2 con TUR103).

### 8.3 Pruebas manuales desde la URL pública

Frontend: https://ecoruta-buenaventura.netlify.app · Backend: https://ecoruta-api-1aju.onrender.com.
Antes de empezar, abrir https://ecoruta-api-1aju.onrender.com/api/health y esperar a que responda
`{"estado":"ok"}` (Render se apaga tras 15 minutos sin uso). Las credenciales del administrador se
envían por Teams; no se escriben aquí.

Ningún caso de esta tabla se ha ejecutado todavía: quien lo pruebe llena «Resultado obtenido», «Fecha» y
«Quién» y cambia el estado a «Aprobado» o «Fallido». Si una pantalla todavía no está publicada (por
ejemplo Programación, ECO-25), el caso se prueba con la colección
`backend/thunder-collection_ecoruta_programaciones.json` y se anota así en «Resultado obtenido».

| ID | Flujo | Pasos | Resultado esperado | Resultado obtenido | Fecha | Quién | Estado |
|---|---|---|---|---|---|---|---|
| F-01 | Login | Abrir `/dashboard` sin sesión | Redirige a `/login` con «Inicia sesión para continuar» | | | | Pendiente |
| F-02 | Login | Entrar con una contraseña equivocada | «Correo o contraseña incorrectos», sin sesión | | | | Pendiente |
| F-03 | Login | Entrar con las credenciales de Teams | Abre `/dashboard` con el menú y los indicadores reales | | | | Pendiente |
| F-04 | Login | Pulsar «Cerrar sesión» y volver a `/dashboard` | Vuelve a `/login` | | | | Pendiente |
| F-05 | Vehículos | Registrar la placa `tst-901` | Se guarda como `TST901`, estado disponible | | | | Pendiente |
| F-06 | Vehículos | Registrar otra vez `TST 901` | Mensaje de placa repetida, no se duplica | | | | Pendiente |
| F-07 | Vehículos | Cambiar `TST901` a mantenimiento y luego desactivarlo | Cambia el estado; desactivado no se borra (se ve con el filtro de inactivos) | | | | Pendiente |
| F-08 | Conductores | Registrar uno con cédula `9.999.999.901` y licencia `tst-901` | Se guardan como `9999999901` y `TST901` | | | | Pendiente |
| F-09 | Conductores | Registrar otro con la misma cédula sin puntos | Mensaje de documento repetido en el campo documento | | | | Pendiente |
| F-10 | Conductores | Registrar otro con la licencia `TST 901` | Mensaje de licencia repetida en el campo licencia | | | | Pendiente |
| F-11 | Conductores | Desactivar el conductor de F-08 | Queda inactivo, no se borra | | | | Pendiente |
| F-12 | Rutas | Crear una ruta con dos barrios y dibujar su trazado en el mapa | Se guarda; al recargar (F5) el trazado se dibuja igual | | | | Pendiente |
| F-13 | Rutas | Suspender la ruta y volver a activarla | Cambia el estado en la tabla | | | | Pendiente |
| F-14 | Programación | Crear un turno `Prueba` de 15:00 a 18:00 | Se guarda con sus horas | | | | Pendiente |
| F-15 | Programación | Programar `TUR104` (en mantenimiento) | Rechazo: «El vehículo TUR104 está en mantenimiento…» | | | | Pendiente |
| F-16 | Programación | Programar con el conductor `1111111104` (inactivo) | Rechazo: el conductor está inactivo | | | | Pendiente |
| F-17 | Programación | Programar «Ruta 3 · Barrido Avenida» (suspendida) | Rechazo: la ruta está suspendida | | | | Pendiente |
| F-18 | Programación | Programar «Ruta 4 · Norte (sin trazado)» | Rechazo: la ruta no tiene trazado | | | | Pendiente |
| F-19 | Programación | Programar `TUR101`, turno Mañana, lunes, en diciembre (ya lo usa la Ruta 1) | Advertencia de conflicto con la ruta y los días que se cruzan | | | | Pendiente |
| F-20 | Programación | Programar `TUR103` con el conductor `1111111103` en el turno `Prueba`, un lunes de enero | Se guarda | | | | Pendiente |
| F-21 | Programación | Cancelar la programación de F-20 y luego desactivarla | Cambia el estado; no se borra | | | | Pendiente |
| F-22 | Dashboard | Abrir el dashboard | Totales reales y la tabla de servicios de hoy (con el seed 004 hay servicio todos los días de diciembre) | | | | Pendiente |
| F-23 | Dashboard | Filtrar los servicios por zona y por estado | La tabla cambia según el filtro | | | | Pendiente |
| F-24 | Simulación | Iniciar la simulación de los dos camiones y abrir el mapa | Los camiones se mueven cada 5 segundos; al detener, se quedan quietos | | | | Pendiente |
| F-25 | Panel ciudadano | Abrir `/` y `/rutas-horarios` sin sesión | Se ven barrios, rutas y horarios sin datos personales ni placas | | | | Pendiente |

Al terminar, borrar o desactivar lo creado en F-05 a F-21 para no dejar datos de prueba en producción
(los vehículos y conductores se desactivan; las programaciones se dejan inactivas).
