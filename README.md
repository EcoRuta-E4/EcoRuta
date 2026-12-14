# EcoRuta (antes Tura Limpia)

Aplicación web para gestionar y consultar la recolección de basura en Buenaventura. El administrador registra vehículos, conductores, barrios y rutas con su trazado en el mapa, y programa los servicios. El ciudadano consulta cuándo pasa el camión por su barrio.

**Equipo:** Empresa 4 · Seminario de Actualización I · Ingeniería de Sistemas · Universidad del Pacífico

> El proyecto se llamaba **Tura Limpia** y el equipo lo renombró **EcoRuta**. La lista de chequeo del profesor sigue usando el nombre original.

## Alcance

1. **Panel administrativo (entregas del profesor):** acceso de administrador, vehículos, conductores, barrios, rutas con mapa, turnos y programación, dashboard.
2. **Simulación de camiones (propia):** dos camiones virtuales recorren el trazado guardado y envían su posición a un endpoint, como lo haría un GPS real.
3. **Panel ciudadano (propio):** página pública donde se elige el barrio y se ven rutas, horarios, puntos de recolección y, si hay un servicio en curso, el camión y una hora estimada de paso. Desde esta versión el ciudadano también puede **crear una cuenta**, publicar denuncias (con foto y ubicación), apoyar las de otros y participar en el foro y las jornadas de limpieza. Las cuentas de ciudadano ya **no están fuera del alcance**: ver [Panel ciudadano y cuentas](#panel-ciudadano-y-cuentas).

## Integrantes y responsabilidades

| # | Rol | Responsable de | Integrante | GitHub |
|---|-----|----------------|------------|--------|
| 1 | Líder y coordinación | Repositorio, README, releases, revisión de pull requests y evidencia | Victor Manuel Vera Angulo | @VictorManuelVera |
| 2 | Backend 1 (líder de backend) | Autenticación, seguridad, vehículos, endpoint de posiciones y simulación | Andres Fernando Fernández Riascos | @AFdez11 |
| 3 | Backend 2 | Conductores, barrios, rutas, programación, validaciones e indicadores | Rubén Alberto Camacho Benitez | @RCamaB22 |
| 4 | Base de datos y despliegue | PostgreSQL en Neon, migraciones, datos de prueba y publicación | Victor Manuel Vera Angulo | @VictorManuelVera |
| 5 | Frontend 1 (líder de frontend) | Login, dashboard, vehículos, barrios y rutas | Walter David Estupiñán Castillo | @LicWalter |
| 6 | Frontend 2 | Proyecto base del frontend, conductores, mapa, programación y simulación en el mapa | Johan Alexander Murillo Sinisterra | @johanmurillo067-prog |
| 7 | Calidad y evidencia | Pruebas, capturas, instrucciones de verificación y video | Jhon Leyner Orobio Paredes | @Dancenot0 |
| 8 | Panel ciudadano | Diseño y construcción del panel ciudadano y puntos de recolección | Luis David Arias Isaza | @PapiBufff |

## Tecnologías

| Capa | Tecnología |
|------|------------|
| Frontend | React con HTML y CSS (componentes JSX), Vite y React Router |
| Estilos | CSS propio, un archivo por módulo (`global.css` solo para lo común) |
| Mapa | Leaflet y React Leaflet, con mapas de OpenStreetMap, centrado en Buenaventura |
| Backend | Node.js con Express (API REST) |
| Acceso a datos | pg (node-postgres) y node-pg-migrate para las migraciones |
| Seguridad | JWT para la sesión, bcrypt para las contraseñas y Zod para validar los datos |
| Base de datos | PostgreSQL alojado en Neon (migraciones que crean la base desde cero) |
| Pruebas | Vitest y Supertest para los endpoints; registro de pruebas manuales en `docs/pruebas.md` |
| Despliegue | Netlify (frontend) y Render (backend) |

**Sobre el frontend:** React no reemplaza a HTML ni a CSS, los organiza en componentes. Cada componente devuelve etiquetas HTML escritas en JSX, y los estilos siguen siendo CSS. Hay un solo `index.html` y React cambia lo que se muestra en cada pantalla.

## Estructura del repositorio

```
backend/              API y lógica de negocio
frontend/             Interfaz web (panel administrativo y panel ciudadano)
database/migrations/  Migraciones que crean la base de datos desde cero
database/seeds/       Datos de prueba o script de carga
docs/evidencia/       Capturas y videos de cada entrega
.github/              Plantilla de pull request
```

## Arquitectura

```
 Navegador (administrador o ciudadano)
        │  HTTPS
        ▼
 Frontend · React + Vite + Leaflet ── Netlify (https://ecoruta-buenaventura.netlify.app)
        │  fetch con Authorization: Bearer <token>  (apiFetch en frontend/src/api/client.js)
        ▼
 Backend · Node.js + Express 5 ────── Render (https://ecoruta-api-1aju.onrender.com)
   rutas        /api/auth, /api/admin (autenticar + soloAdmin), /api/publico, /api/posiciones,
                /api/denuncias, /api/comunidad
   módulos      backend/src/modules/<módulo>/  → routes · schema (Zod) · controller · service (SQL)
   simulación   temporizador cada 5 s en el servidor, o el script GPS backend/scripts/simulador.js
        │  pg (consultas con parámetros $1, $2…)
        ▼
 PostgreSQL ───────────────────────── Neon (privada; solo la usa el backend)
   tablas, vistas y funciones creadas por database/migrations (node-pg-migrate)
```

- **Capas del backend:** cada módulo valida la entrada con Zod (400 con `{ error, mensaje }`), el controlador
  responde y el servicio hace el SQL. Las reglas de negocio importantes (placa, documento y licencia únicos;
  conflictos de programación) están también en la base: índices únicos y la función `fn_conflictos_programacion`.
- **Seguridad:** JWT firmado con `JWT_SECRET`; contraseñas con bcrypt; los dispositivos GPS usan su propio
  `POSICIONES_TOKEN`; CORS solo para `FRONTEND_URL`; límite de intentos en login y registro.
- **Panel ciudadano:** usa solo `/api/publico` (sin placas ni datos de conductores) y sus propias cuentas de ciudadano.

## Cómo ejecutar el proyecto

Probado desde cero con una base de datos vacía, clonando la rama `Dev` en una carpeta nueva (ECO-35).

### 1. Requisitos

- Node.js LTS (probado con la versión 22) y npm.
- Git.
- Una base PostgreSQL vacía: una rama nueva en Neon o PostgreSQL instalado en el equipo.
- Visual Studio Code con la extensión Thunder Client (opcional, para probar a mano).

### 2. Clonar el repositorio

```bash
git clone -b Dev https://github.com/EcoRuta-E4/EcoRuta.git
cd EcoRuta
```

### 3. Crear la base de datos

**En Neon:** crear una rama nueva (por ejemplo `prueba-local`), entrar a **Connect** y copiar la cadena de conexión con la opción **Connection pooling desactivada**. La cadena directa no lleva `-pooler` en el host. Debe terminar en `?sslmode=require`.

**En PostgreSQL local:**

```sql
CREATE DATABASE ecoruta;
```

### 4. Variables de entorno del backend

El archivo `.env` va dentro de `backend/`. Los scripts se ejecutan desde esa carpeta y no leen un `.env` en la raíz.

```bash
cd backend
cp ../.env.example .env
```

En Windows (CMD) se usa `copy ..\.env.example .env`.

Abrir `backend/.env` y cambiar como mínimo:

- `DATABASE_URL`: la cadena directa de Neon o `postgresql://usuario:contrasena@localhost:5432/ecoruta` si es local.
- `JWT_SECRET`: cualquier texto largo.
- `ADMIN_EMAIL` y `ADMIN_PASSWORD`: correo y clave del administrador inicial (la clave con 8 caracteres o más).
- Opcional, para que lleguen los correos de confirmación y de recuperar contraseña: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `CORREO_REMITENTE` y `URL_PUBLICA_FRONTEND` (ver la sección *Correos de la cuenta*).

Todas las variables del backend (las de ejemplo están en `backend/.env.example`):

| Variable | Para qué | Obligatoria |
|---|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL (Neon o local) | Sí |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Firmar el token de sesión y su duración (por defecto `8h`) | Sí / no |
| `FRONTEND_URL` | Dirección del frontend permitida por CORS | Sí en producción |
| `PORT`, `NODE_ENV` | Puerto (3000) y entorno (`development` o `production`) | No |
| `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Administrador que crea `npm run crear-admin` | Para crearlo |
| `POSICIONES_TOKEN` | Clave de los dispositivos GPS para `POST /api/posiciones` | Para el GPS o el script |
| `API_URL`, `VELOCIDAD_SIMULADA_KMH` | Opciones del script `npm run simulador` | No |
| `BREVO_API_KEY` o `SMTP_*`, `CORREO_REMITENTE`, `URL_PUBLICA_FRONTEND` | Correos de confirmación y de recuperar contraseña | Para enviar correos |

En el frontend solo hay `VITE_API_URL` (dirección del backend), en `frontend/.env`.

El `.env` nunca se sube a GitHub (ya está en `.gitignore`).

### 5. Instalar, migrar, cargar datos y crear el administrador

Todo desde `backend/`:

```bash
npm install
npm run migrate up      # crea las tablas, vistas y funciones (20 migraciones)
npm run seed            # carga la geografía y los datos de prueba
npm run crear-admin     # crea o actualiza el administrador del .env
```

Cada comando termina con `Migrations complete!`, `Datos de prueba listos.` y `Administrador listo: <correo>`.

Los datos de prueba incluyen vehículos, conductores, los 104 barrios, rutas con trazado, puntos de recolección,
turnos y programaciones de ejemplo (`database/seeds/004_programaciones_ejemplo.sql`). En una base que ya tenía
los datos de antes de la entrega 4, `npm run seed -- --solo=004` agrega solo las programaciones.

Para volver a cargar los datos de prueba sobre una base que ya los tiene: `npm run seed -- --reset` (no borra el administrador
ni las cuentas de ciudadanos; sí borra denuncias, publicaciones y jornadas).

### 6. Iniciar el backend y probarlo

```bash
npm run dev             # http://localhost:3000
```

En otra terminal, también desde `backend/`:

```bash
npm test                # suite de Vitest (ver «Cómo correr las pruebas»)
npm run test:live       # login, perfil, rutas protegidas, dashboard y logout contra la base del .env
```

`npm run test:live` debe mostrar los 8 pasos con `OK`. Para probar a mano, importar `backend/thunder-collection_ecoruta_auth.json` en Thunder Client, ejecutar el login con el correo y la clave del `.env` y pegar el token en el encabezado `Authorization: Bearer <token>` de las demás peticiones. `GET http://localhost:3000/api/health` responde `{"estado":"ok", ...}`.

### 7. Iniciar el frontend

Con el backend corriendo, en otra terminal:

```bash
cd frontend
npm install
cp .env.example .env    # VITE_API_URL=http://localhost:3000
npm run dev             # http://localhost:5173
```

Entrar a `http://localhost:5173/login` con el administrador creado en el paso 5.

### Problemas encontrados al probar

| Problema | Causa | Solución |
|---|---|---|
| `The DATABASE_URL environment variable is not set` al correr `npm run migrate up` | El `.env` estaba en la raíz del repositorio | Moverlo a `backend/.env` |
| `Los datos de prueba ya existen` al repetir `npm run seed` | La base ya tenía los datos | `npm run seed -- --reset` |
| Aviso `SECURITY WARNING: The SSL modes 'prefer', 'require', and 'verify-ca' are treated as aliases for 'verify-full'` al conectar con Neon | Mensaje de la librería `pg` por usar `sslmode=require` en la cadena | No impide nada; se puede quitar cambiando el final de la cadena a `?sslmode=verify-full` |

## Panel ciudadano y cuentas

El panel ciudadano (`/`) es público: cualquiera consulta rutas, horarios, el mapa en vivo, las denuncias y el foro sin cuenta. Para **publicar** (denuncias, apoyos, publicaciones, comentarios y asistencia a jornadas) hace falta una cuenta de ciudadano, que se crea en `/registro` y se usa en `/ingresar`. El login del administrador (`/login`) no cambia y una cuenta de ciudadano no puede entrar al panel administrativo.

| Ruta | Qué hay |
|---|---|
| `/`, `/rutas-horarios`, `/mapa` | Consulta por barrio, horarios, calendario `.ics` y mapa con los camiones simulados |
| `/denuncias`, `/denuncias/nueva` | Denuncias públicas con filtros; nueva denuncia con foto (máx. 500 KB) y ubicación dentro de Buenaventura (máx. 5 por día) |
| `/comunidad` | Foro (consejos, preguntas, iniciativas) y jornadas de limpieza |
| `/mi-cuenta` | Datos del ciudadano, cambio de contraseña, mis denuncias y mis publicaciones |
| `/verificar-correo`, `/olvide-contrasena`, `/restablecer-contrasena` | Confirmar el correo y recuperar la contraseña con el enlace que llega por correo |
| `/privacidad` | Política de tratamiento de datos (Ley 1581 de 2012) |
| `/admin/participacion` | Solo administrador: moderar denuncias (estado, respuesta pública, ocultar), foro, jornadas y cuentas de ciudadano |

En público solo se muestra el nombre corto del autor (nombre e inicial del apellido); nunca su correo, su id ni datos del conductor o del vehículo.

Estados de una denuncia: `pendiente` → `en_revision` o `rechazada`; `en_revision` → `atendida` o `rechazada`; una `atendida` o `rechazada` se puede reabrir a `en_revision`. Cada cambio queda en el historial con el administrador que lo hizo.

Base de datos: migraciones `016_usuarios-rol-ciudadano` (rol, barrio y aceptación de datos en `usuarios`), `017_crear-denuncias` (denuncias, fotos, apoyos e historial) y `018_crear-comunidad` (publicaciones, comentarios, jornadas y asistentes). Todas tienen `-- Down Migration`.

Fotos de perfil y de conductores: la migración `020_fotos-usuarios-conductores` crea `usuario_fotos` y `conductor_fotos`. El administrador sube su foto en **Mi cuenta** (clic en su tarjeta del menú lateral) y la de cada conductor en su perfil. Como las de denuncias, las fotos se guardan en PostgreSQL porque el disco gratuito de Render se borra en cada despliegue. El navegador las recorta cuadradas a 480 px (quedan de unos 10 a 40 KB) y el backend revisa el tipo real del archivo y el máximo de 500 KB. Endpoints: `GET/PUT/DELETE /api/auth/perfil/foto` (cada cuenta, la suya) y `GET/PUT/DELETE /api/admin/conductores/:id/foto` (solo administrador).

### Correos de la cuenta

Al registrarse, el ciudadano recibe un correo con un enlace para **confirmar su correo**. Hasta confirmarlo puede consultar todo, apoyar denuncias y anotarse en jornadas, pero **no puede publicar** denuncias, publicaciones ni comentarios (la API responde 403 `Correo sin confirmar`); el panel muestra una franja amarilla con el botón *Reenviar correo*. En `/ingresar` está el enlace *¿Olvidaste tu contraseña?*, que envía un enlace para elegir una contraseña nueva.

- **Neon solo guarda los datos**: la migración `019_verificacion-correo` agrega `usuarios.correo_verificado_en` (las cuentas que ya existían quedan confirmadas) y la tabla `tokens_cuenta`. En la tabla se guarda solo el hash SHA-256 de cada enlace; los enlaces son de un solo uso, el de confirmación vence en 24 horas y el de contraseña en 1 hora, y pedir uno nuevo anula el anterior.
- **Proveedor de correo (desplegado): Brevo por su API HTTP.** El plan gratis permite 300 correos al día. Se pone `BREVO_API_KEY` y `CORREO_REMITENTE` (un remitente validado en Brevo) en las variables de entorno del **backend**, no en Vercel ni en Netlify, que solo sirven el frontend. Se usa la API y no SMTP porque los servicios gratis de Render bloquean los puertos SMTP 465 y 587.
- **En local también sirve SMTP** (con `nodemailer`), por ejemplo Gmail con una *contraseña de aplicación*: variables `SMTP_*` en `backend/.env`. Si están las dos opciones, se usa la API de Brevo.
- `URL_PUBLICA_FRONTEND` es la dirección del frontend (la de Vercel o Netlify) que va dentro de los enlaces, y esa misma dirección va en `FRONTEND_URL` para el CORS. Los enlaces abren rutas como `/verificar-correo` directamente; para que no den 404, el frontend trae `public/_redirects` y el `netlify.toml` de la raíz (Netlify).
- **Sin `BREVO_API_KEY` ni `SMTP_HOST`** (desarrollo) no se envía nada: el texto del correo, con el enlace, se imprime en la consola del backend para poder probar el flujo.
- Las claves van solo en `backend/.env` y en el panel del proveedor; nunca en el repositorio.
- Rutas: `POST /api/auth/verificar-correo`, `POST /api/auth/reenviar-verificacion` (con sesión), `POST /api/auth/olvide-contrasena` y `POST /api/auth/restablecer-contrasena`. Las dos que envían correo tienen un límite de 5 por hora; `olvide-contrasena` responde lo mismo exista o no el correo.

### Cuentas de prueba (solo desarrollo)

El seed `database/seeds/demo/003_participacion_demo.sql` crea dos ciudadanos de prueba, 6 denuncias en barrios reales, 4 publicaciones con comentarios y 2 jornadas.
**No se carga con `npm run seed`**: hay que pedirlo con `npm run seed -- --demo`, para que nunca quede por accidente en la base de producción:

| Correo | Contraseña |
|---|---|
| `carlos.demo@ecoruta.co` | `Ciudadano123` |
| `maria.demo@ecoruta.co` | `Ciudadano123` |

**No usar `--demo` en producción**: la contraseña está publicada aquí. Si se cargó por error, desactivar esas dos cuentas desde `/admin/participacion` → Ciudadanos.

## Cómo correr las pruebas

El backend usa **Vitest** y **Supertest**. La suite principal simula PostgreSQL, así que no necesita base de datos.

```bash
cd backend
npm install
npm test            # ejecuta toda la suite
npm run test:watch  # modo interactivo
```

Resultado al 14/12/2026, sin base: **504 pruebas aprobadas y 41 omitidas (545 en total), 0 fallos**. Las omitidas son las de integración, que solo corren con `TEST_DATABASE_URL` (ver abajo).
Con `TEST_DATABASE_URL` apuntando a una rama de prueba de Neon (copia de producción con las migraciones 001 a 019): **545 de 545 aprobadas, 0 omitidas**.
El detalle por archivo y cómo correr una sola prueba está en [`backend/README.md`](backend/README.md).

Cubre:

- login correcto e incorrecto, cuenta inactiva, validación de datos y falta de `JWT_SECRET`;
- rutas del panel sin token (401), token inválido (401) y rol distinto de administrador (403);
- dashboard: indicadores, servicios de hoy, filtros y 503 cuando faltan migraciones;
- vehículos: crear, listar, editar, desactivar sin borrar, los 4 estados, placa repetida (409) y formato de placa (400);
- conductores: crear, listar, editar, desactivar sin borrar, categorías, fecha de vencimiento, documento y licencia repetidos (409);
- barrios: crear, listar y filtrar por comuna o texto, editar, desactivar sin borrar y nombre repetido (409);
- rutas: validación del trazado, estados y datos de entrada; puntos de recolección por barrio; posiciones de los camiones con token del dispositivo;
- turnos y programaciones: horas, fechas y días; rechazo de vehículo en mantenimiento o fuera de servicio, conductor inactivo y ruta suspendida; conflictos de vehículo y de conductor;
- simulación: iniciar, detener, límite de 2 camiones, doble clic y reversión si falla a medias;
- flujos de punta a punta (`tests/flujos-principales.test.js`): login → vehículos → conductores → rutas → programación;
- panel ciudadano: consultas públicas sin datos personales, cuentas, correos, denuncias y comunidad;
- CORS y JSON mal formado.

Con PostgreSQL real (rama `test` de Neon o una base local) para no tocar los datos de `dev`:

```powershell
$env:TEST_DATABASE_URL="postgresql://usuario:clave@host:puerto/ecoruta?sslmode=require"
npm test
```

Con esa variable corren además las pruebas de integración: el login, y los vehículos y conductores
con placa, documento y licencia repetidos (RNF-16), contra la base real. Crean sus propios datos y los
borran al terminar; la base solo necesita las migraciones.

El registro detallado (paso, resultado esperado, resultado obtenido y fecha) está en
[`docs/pruebas.md`](docs/pruebas.md), con las respuestas guardadas en `docs/evidencia/`.

## Verificación del acceso administrativo

Se puede hacer en la **URL pública** (recomendado para la revisión) o en local, cambiando
`https://ecoruta-buenaventura.netlify.app` por `http://localhost:5173`.

> El backend usa el plan gratuito de Render, que se apaga tras 15 minutos sin uso. Antes de empezar, abrir
> https://ecoruta-api-1aju.onrender.com/api/health y esperar unos 50 segundos a que responda `{"estado":"ok"}`.

1. Sin sesión, abrir https://ecoruta-buenaventura.netlify.app/dashboard: redirige a `/login` con el aviso «Inicia sesión para continuar».
2. Probar una contraseña incorrecta: aparece «Correo o contraseña incorrectos» y no se crea sesión.
3. Entrar con las credenciales de demostración (se envían por Teams): se abre `/dashboard` con el menú (Vehículos, Conductores, Barrios y Rutas, Mapa de Rutas, Puntos de recolección, Programación, Simulación y Participación ciudadana) y los indicadores reales.
4. **Barrios y Rutas:** tabla de barrios con su comuna y filtros. Al intentar crear un barrio con un nombre que ya existe aparece «Ya existe un barrio llamado …».
5. **Rutas:** abrir una ruta y recargar con F5: el trazado guardado se vuelve a dibujar en el mapa.
6. **Mapa de Rutas** y **Puntos de recolección:** mapa de Buenaventura sin cuadros grises ni imágenes rotas.
7. **Programación:** crear un turno con hora de inicio y fin y una programación (ruta, vehículo, conductor, turno, fechas y días). Repetir con el mismo vehículo, el mismo turno y un día en común: aparece el aviso de conflicto y no se guarda. Un vehículo en mantenimiento no aparece para programar.
8. **Dashboard:** la tabla de servicios del día cambia con los filtros de fecha, ruta, conductor y vehículo; «Ver recorrido» abre el mapa de esa ruta.
9. **Simulación:** iniciar uno o dos camiones; el mapa los mueve cada 5 segundos. Detenerlos.
10. Pulsar «Cerrar sesión»: se borra el token y la aplicación vuelve a `/login`.

Evidencia por entrega:
- [`docs/evidencia/entrega-1/`](docs/evidencia/entrega-1/README.md): acceso administrativo.
- [`docs/evidencia/entrega-2/`](docs/evidencia/entrega-2/README.md): vehículos, conductores y dashboard.
- [`docs/evidencia/entrega-3/`](docs/evidencia/entrega-3/README.md): barrios, rutas, mapa y URL pública.
- [`docs/evidencia/entrega-4/`](docs/evidencia/entrega-4/README.md): programación, dashboard final, simulación, lista de chequeo y aportes.

**Video de demostración (entrega 4):** [`docs/evidencia/entrega-4/video-demostracion.mp4`](docs/evidencia/entrega-4/video-demostracion.mp4), grabado desde la URL pública ([guion](docs/evidencia/entrega-4/guion-video.md)).

## URLs públicas

| Parte | Proveedor | URL |
|---|---|---|
| Aplicación (frontend) | Netlify | https://ecoruta-buenaventura.netlify.app |
| API (backend) | Render | https://ecoruta-api-1aju.onrender.com (estado: [`/api/health`](https://ecoruta-api-1aju.onrender.com/api/health)) |
| Base de datos | Neon (PostgreSQL) | Privada: solo la usa el backend |

- Las dos URLs salen de la rama `main` y se actualizan solas con cada merge.
- Los secretos (cadena de conexión de Neon, `JWT_SECRET`, `POSICIONES_TOKEN`) están en las variables de entorno de Render, no en GitHub. En el repositorio solo están los `.env.example`.
- En producción, el backend solo acepta peticiones del navegador que vengan de la URL de Netlify (CORS con `FRONTEND_URL`).
- La primera petición después de 15 minutos sin uso tarda unos 50 segundos, mientras Render despierta el servicio.
- El detalle del despliegue está en [`docs/despliegue.md`](docs/despliegue.md).

Las credenciales de demostración se envían por Teams el día de cada cierre, nunca en GitHub.

### Endpoints principales

Todas las rutas `/api/admin/...` exigen `Authorization: Bearer <token>` de un usuario administrador
(401 sin token, 403 si no es administrador). Los errores responden `{ error, mensaje }` en español.

| Método | Ruta | Para qué |
|---|---|---|
| GET | `/api/health` | Saber si el backend está vivo (público) |
| POST | `/api/auth/login` | Iniciar sesión y recibir el token |
| POST | `/api/auth/logout` | Cerrar sesión |
| GET | `/api/auth/perfil` | Datos del usuario del token |
| GET | `/api/admin/dashboard-resumen` | Totales del dashboard |
| GET | `/api/admin/servicios-hoy` | Servicios programados para hoy (filtros `zona`, `comuna_id`, `estado`) |
| GET, POST | `/api/admin/turnos` | Listar (`?activo=todos`) y crear turnos con hora de inicio y fin |
| GET, PUT, PATCH, DELETE | `/api/admin/turnos/:id` | Consultar, editar y desactivar un turno (DELETE no borra) |
| PATCH | `/api/admin/turnos/:id/estado` | Activar o desactivar un turno |
| GET, POST | `/api/admin/programaciones` | Listar (filtros `fecha`, `ruta_id`, `vehiculo_id`, `conductor_id`, `turno_id`, `estado`) y crear programaciones |
| POST | `/api/admin/programaciones/verificar` | Revisar validaciones y conflictos sin guardar |
| GET, PUT, PATCH, DELETE | `/api/admin/programaciones/:id` | Consultar, editar y desactivar una programación (DELETE no borra) |
| PATCH | `/api/admin/programaciones/:id/estado` | Programada, cancelada o inactiva |
| GET, POST | `/api/admin/vehiculos` | Listar (`?activo=todos` incluye inactivos) y registrar vehículos |
| GET, PUT, PATCH | `/api/admin/vehiculos/:id` | Consultar y editar un vehículo |
| PATCH | `/api/admin/vehiculos/:id/estado` | Cambiar el estado (disponible, en servicio, mantenimiento, fuera de servicio) |
| PATCH | `/api/admin/vehiculos/:id/desactivar` · `/activar` | Desactivar sin borrar y reactivar |
| GET, POST | `/api/admin/conductores` | Listar y registrar conductores |
| GET, PUT, PATCH, DELETE | `/api/admin/conductores/:id` | Consultar, editar y desactivar (DELETE no borra) |
| PATCH | `/api/admin/conductores/:id/estado` | Activar o inactivar |
| GET, POST | `/api/admin/barrios` | Listar (filtros `comuna`, `buscar`) y registrar barrios |
| GET | `/api/admin/barrios/comunas` | Las 12 comunas |
| GET, PUT, PATCH | `/api/admin/barrios/:id` | Consultar y editar un barrio (`activo: false` lo desactiva) |
| GET, POST | `/api/admin/barrios/:id/puntos` | Puntos de recolección del barrio |
| PATCH | `/api/admin/barrios/:id/puntos/:puntoId` | Editar un punto de recolección |
| GET, POST | `/api/admin/rutas` | Listar y registrar rutas |
| GET, PUT, PATCH | `/api/admin/rutas/:id` | Consultar y editar una ruta |
| PATCH | `/api/admin/rutas/:id/estado` | Activar o suspender una ruta |
| PUT | `/api/admin/rutas/:id/trazado` | Guardar el trazado dibujado en el mapa |
| POST | `/api/posiciones` | Posición de un camión (token del dispositivo, no de usuario) |
| GET | `/api/admin/posiciones/ultimas` | Última posición de cada camión con su placa (filtros `vehiculo_id` y `minutos`) |
| GET | `/api/admin/simulacion/estado` | Camiones que se están simulando y su avance |
| POST | `/api/admin/simulacion/iniciar` | Simular hasta 2 camiones sobre el trazado de su ruta (velocidad de 1 a 120 km/h) |
| POST | `/api/admin/simulacion/detener` | Detener un camión (`programacion_id` o `vehiculo_id`) o todos |
| GET | `/api/publico/...` | Panel ciudadano sin sesión: resumen, comunas, barrios, rutas y posiciones (sin placas ni conductores) |
| POST | `/api/auth/registro` y rutas de cuenta | Cuentas de ciudadano (ver [Correos de la cuenta](#correos-de-la-cuenta)) |
| GET, POST | `/api/denuncias`, `/api/comunidad` | Denuncias y foro del panel ciudadano (publicar exige cuenta con correo confirmado) |

Respuestas: 400 datos inválidos, 401 sin sesión, 403 sin permiso, 404 no existe, 409 repetido o en conflicto
(por ejemplo, placa repetida o programación que se cruza), 422 regla de negocio (por ejemplo, vehículo en
mantenimiento). Las colecciones de Thunder Client están en `backend/thunder-collection_*.json`.

### Simular los camiones

Hay dos formas, y se usa **una u otra**, no las dos a la vez, porque las dos eligen las mismas programaciones
y las posiciones se mezclarían:

1. **Desde la API (Thunder o el panel):** `POST /api/admin/simulacion/iniciar` con el token del administrador.
   Cada 5 segundos guarda una nueva posición. Colección: `backend/thunder-collection_ecoruta_simulacion.json`.
2. **Con el script GPS**, que envía las posiciones a `POST /api/posiciones` como lo haría un GPS real.
   Necesita `POSICIONES_TOKEN` en `backend/.env`. Las opciones van después de `--`:

   ```bash
   cd backend
   npm run simulador -- --velocidad=30 --pasos=5
   npm run simulador -- --velocidad1=25 --velocidad2=40 --bucle --url=https://ecoruta-api-1aju.onrender.com
   ```

La simulación de la API vive en la memoria del servidor: en Render (plan gratuito) se pierde si el servicio
se duerme, se reinicia o se vuelve a desplegar, y hay que iniciarla otra vez. Los temporizadores no cuentan
como visitas, así que no evitan que Render se duerma.

## Entregas y releases

| Entrega | Contenido | Cierre | Release | Estado |
|---------|-----------|--------|---------|--------|
| 1 | Acceso administrativo | lun 23 nov 2026 | [`semana-1`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-1) | Entregada |
| 2 | Vehículos, conductores y dashboard | lun 30 nov 2026 | [`semana-2`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-2) | Entregada |
| 3 | Rutas, mapa y primera URL pública | lun 7 dic 2026 | [`semana-3`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-3) | Entregada |
| 4 | Programación y cierre | lun 14 dic 2026 | [`semana-4`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-4) | Entregada |

Los cierres son a las 11:59 p. m. y no se aceptan cambios posteriores.

### Correcciones de entregas anteriores

Las entregas 1 y 2 **no tuvieron correcciones** del profesor, así que no hay cambios pendientes de ellas.
Las observaciones de la entrega 3, lo corregido en la revisión de los pull requests de la entrega 4 y la lista de
chequeo verificada en la URL pública están en [`docs/evidencia/entrega-4/`](docs/evidencia/entrega-4/README.md).

Lo de las entregas 1 y 2 se volvió a verificar en la URL pública el 06/12/2026: login, rutas protegidas,
vehículos, conductores y dashboard responden con datos reales
([evidencia](docs/evidencia/entrega-3/README.md)).

## Cómo trabajamos

Ramas por tarea y pull requests, cada integrante desde su propia cuenta de GitHub. Ver [CONTRIBUTING.md](CONTRIBUTING.md).

## Limitaciones y trabajo pendiente

### Funcionalidades terminadas

- Acceso de administrador con JWT, rutas protegidas y cierre de sesión.
- Vehículos (placa única, 4 estados) y conductores (documento y licencia únicos, categoría, vencimiento, estado), sin borrar: se desactivan.
- 104 barrios en 12 comunas, rutas con trazado guardado en el mapa y puntos de recolección.
- Turnos y programación del servicio con validaciones (vehículo, conductor, ruta y fechas) y detección de conflictos.
- Dashboard con indicadores reales, servicios del día con filtros y acceso al mapa del recorrido.
- Simulación de hasta dos camiones sobre el trazado guardado, visible en el mapa del administrador y en el panel ciudadano.
- Panel ciudadano público, con cuentas, denuncias, foro y jornadas de limpieza.
- Despliegue público: Netlify, Render y Neon, con los secretos en el proveedor.

### Limitaciones conocidas

- **Render gratuito:** el backend se duerme tras 15 minutos sin uso y tarda unos 50 segundos en despertar; la
  simulación vive en la memoria del servidor y se pierde si se duerme, se reinicia o se vuelve a desplegar.
- **Simulación, no GPS real:** las posiciones las genera el servidor o el script `simulador.js`.
- **Turnos que cruzan la medianoche** (por ejemplo 22:00–02:00): no se comparan como conflicto con los del día
  siguiente. Los turnos de los datos de prueba no cruzan la medianoche.
- **Hora estimada de paso:** se calcula con la velocidad y la distancia sobre el trazado, sin tráfico.
- **Correos:** el plan gratis de Brevo permite 300 al día; sin `BREVO_API_KEY` en Render no llegan los correos de
  confirmación.
- **Sin foto de los vehículos:** la tabla no tiene dónde guardarla; las pantallas muestran una imagen de referencia.
- La suite normal simula la base; las 41 pruebas de integración contra PostgreSQL solo corren con `TEST_DATABASE_URL`
  (el 14/12/2026 pasaron todas contra una rama de prueba de Neon).

### Trabajo pendiente para el próximo semestre

- GPS físico (rastreadores comerciales o Arduino con ESP32) con servidor **Traccar** enviando a `POST /api/posiciones`.
- Notificaciones para los ciudadanos (las cuentas ya existen): aviso cuando el camión se acerca a su barrio.
- Aplicación móvil nativa para ciudadanos y conductores.
- Hora estimada de paso que considere el tráfico.
- Conflictos de turnos que cruzan la medianoche (nueva migración de `fn_conflictos_programacion`).
- Plan pagado o servicio siempre encendido para que la simulación no se pierda.
