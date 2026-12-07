# EcoRuta (antes Tura Limpia)

Aplicación web para gestionar y consultar la recolección de basura en Buenaventura. El administrador registra vehículos, conductores, barrios y rutas con su trazado en el mapa, y programa los servicios. El ciudadano consulta cuándo pasa el camión por su barrio.

**Equipo:** Empresa 4 · Seminario de Actualización I · Ingeniería de Sistemas · Universidad del Pacífico

> El proyecto se llamaba **Tura Limpia** y el equipo lo renombró **EcoRuta**. La lista de chequeo del profesor sigue usando el nombre original.

## Alcance

1. **Panel administrativo (entregas del profesor):** acceso de administrador, vehículos, conductores, barrios, rutas con mapa, turnos y programación, dashboard.
2. **Simulación de camiones (propia):** dos camiones virtuales recorren el trazado guardado y envían su posición a un endpoint, como lo haría un GPS real.
3. **Panel ciudadano (propio):** página pública y de solo lectura donde se elige el barrio y se ven rutas, horarios, puntos de recolección y, si hay un servicio en curso, el camión y una hora estimada de paso.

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
| Estilos | Tailwind CSS o CSS propio (por elegir) |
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

El `.env` nunca se sube a GitHub (ya está en `.gitignore`).

### 5. Instalar, migrar, cargar datos y crear el administrador

Todo desde `backend/`:

```bash
npm install
npm run migrate up      # crea las tablas, vistas y funciones (15 migraciones)
npm run seed            # carga la geografía y los datos de prueba
npm run crear-admin     # crea o actualiza el administrador del .env
```

Cada comando termina con `Migrations complete!`, `Datos de prueba listos.` y `Administrador listo: <correo>`.

Para volver a cargar los datos de prueba sobre una base que ya los tiene: `npm run seed -- --reset` (no borra el administrador).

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

## Cómo correr las pruebas

El backend usa **Vitest** y **Supertest**. La suite principal simula PostgreSQL, así que no necesita base de datos.

```bash
cd backend
npm install
npm test            # ejecuta toda la suite
npm run test:watch  # modo interactivo
```

Resultado al 07/12/2026, sin base: **261 pruebas aprobadas y 29 omitidas (290 en total), 0 fallos**. Las omitidas son las de integración, que solo corren con `TEST_DATABASE_URL` (ver abajo).

Cubre:

- login correcto e incorrecto, cuenta inactiva, validación de datos y falta de `JWT_SECRET`;
- rutas del panel sin token (401), token inválido (401) y rol distinto de administrador (403);
- dashboard: indicadores, servicios de hoy, filtros y 503 cuando faltan migraciones;
- vehículos: crear, listar, editar, desactivar sin borrar, los 4 estados, placa repetida (409) y formato de placa (400);
- conductores: crear, listar, editar, desactivar sin borrar, categorías, fecha de vencimiento, documento y licencia repetidos (409);
- barrios: crear, listar y filtrar por comuna o texto, editar, desactivar sin borrar y nombre repetido (409);
- rutas: validación del trazado, estados y datos de entrada; puntos de recolección por barrio; posiciones de los camiones con token del dispositivo;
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
3. Entrar con las credenciales de demostración (se envían por Teams): se abre `/dashboard` con el menú (Vehículos, Conductores, Barrios y Rutas, Mapa de Rutas, Programación y Simulación) y los indicadores reales.
4. **Barrios y Rutas:** tabla de barrios con su comuna y filtros. Al intentar crear un barrio con un nombre que ya existe aparece «Ya existe un barrio llamado …».
5. **Rutas:** abrir una ruta y recargar con F5: el trazado guardado se vuelve a dibujar en el mapa.
6. **Mapa de Rutas** y **Puntos de recolección:** mapa de Buenaventura sin cuadros grises ni imágenes rotas.
7. Pulsar «Cerrar sesión»: se borra el token y la aplicación vuelve a `/login`.

Evidencia por entrega:
- [`docs/evidencia/entrega-1/`](docs/evidencia/entrega-1/README.md): acceso administrativo.
- [`docs/evidencia/entrega-2/`](docs/evidencia/entrega-2/README.md): vehículos, conductores y dashboard.
- [`docs/evidencia/entrega-3/`](docs/evidencia/entrega-3/README.md): barrios, rutas, mapa y URL pública.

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
| GET | `/api/admin/servicios-hoy` | Servicios programados para hoy |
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

## Entregas y releases

| Entrega | Contenido | Cierre | Release | Estado |
|---------|-----------|--------|---------|--------|
| 1 | Acceso administrativo | lun 23 nov 2026 | [`semana-1`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-1) | Entregada |
| 2 | Vehículos, conductores y dashboard | lun 30 nov 2026 | [`semana-2`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-2) | Entregada |
| 3 | Rutas, mapa y primera URL pública | lun 7 dic 2026 | [`semana-3`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-3) | Entregada |
| 4 | Programación y cierre | lun 14 dic 2026 | `semana-4` | Pendiente |

Los cierres son a las 11:59 p. m. y no se aceptan cambios posteriores.

### Correcciones de entregas anteriores

Las entregas 1 y 2 **no tuvieron correcciones** del profesor, así que no hay cambios pendientes de ellas.

Lo de las entregas 1 y 2 se volvió a verificar en la URL pública el 06/12/2026: login, rutas protegidas,
vehículos, conductores y dashboard responden con datos reales
([evidencia](docs/evidencia/entrega-3/README.md)).

## Cómo trabajamos

Ramas por tarea y pull requests, cada integrante desde su propia cuenta de GitHub. Ver [CONTRIBUTING.md](CONTRIBUTING.md).

## Limitaciones y trabajo pendiente

_Se completa en la entrega 4._ Funciones previstas para el próximo semestre: GPS físico (rastreadores comerciales o Arduino con ESP32) con servidor Traccar, cuentas de ciudadanos con notificaciones, aplicación móvil nativa y hora estimada de paso que considere el tráfico.
