# Evidencia — Entrega 2: Vehículos, conductores y dashboard

Proyecto **EcoRuta** (antes Tura Limpia) · Empresa 4 · Seminario de Actualización I · Universidad del Pacífico
Cierre: lunes 30 de noviembre de 2026, 11:59 p. m. · Release: [`semana-2`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-2)

Este documento reúne la evidencia de la Entrega 2 y la relaciona con la lista de chequeo del profesor.
Capturas del **30/11/2026**, tomadas con el código de `Dev` (commit `ab71846`, el mismo que pasa a `main`)
ejecutado en local (`http://localhost:5173`), sobre una base PostgreSQL nueva cargada con
`npm run migrate up`, `npm run seed` y `npm run crear-admin`.

## 1. Correcciones de la entrega 1

En la revisión de la entrega 1 (24 de noviembre) el profesor **no hizo observaciones**: la entrega se
aprobó sin correcciones pendientes. Igual se verificó que lo de la entrega 1 sigue funcionando con el
código de esta entrega: las migraciones corren desde una base limpia ([`base-limpia.txt`](equipo/base-limpia.txt)),
y el login, las rutas protegidas y el cierre de sesión siguen igual (capturas 01 y 02 y sección 3).

## 2. Resumen contra la lista de chequeo

| # | Requisito de la entrega | Evidencia | Estado |
|---|---|---|---|
| 1 | Listado de correcciones de la entrega 1 | Sección 1: la entrega 1 no tuvo observaciones | Listo |
| 2 | Migraciones desde una base limpia | [Salida de los comandos y conteos](equipo/base-limpia.txt) en una base nueva: 15 migraciones, 104 barrios, 5 vehículos, 4 conductores, 42 puntos y 0 duplicados | Listo |
| 3 | Login y rutas protegidas siguen funcionando | [Ruta protegida](frontend/01-ruta-protegida.jpg) y [dashboard](frontend/02-dashboard-totales.jpg) tras iniciar sesión | Listo |
| 4 | Vehículos: registrar, listar, consultar, editar y desactivar | [Listado](frontend/03-vehiculos-listado.jpg), [detalle](frontend/05-vehiculo-detalle.jpg), [inactivos](frontend/06-vehiculos-inactivos.jpg) y [edición](frontend/11-vehiculo-editado.jpg) | Listo |
| 5 | Placa única con error comprensible | [Placa `tur-101` repetida → mensaje del backend](frontend/04-vehiculo-placa-repetida.jpg) (409). La placa se guarda sin guiones (`TUR101`) | Listo |
| 6 | Los 4 estados del vehículo | Filtro y píldoras en el [listado](frontend/03-vehiculos-listado.jpg): disponible, en servicio, mantenimiento y fuera de servicio | Listo |
| 7 | Conductores: registrar, listar, consultar, editar y desactivar | [Directorio](frontend/07-conductores-directorio.jpg), [perfil](frontend/09-conductor-perfil.jpg) y [edición](frontend/12-conductor-edicion.jpg); desactivar en [`docs/pruebas.md`](../../pruebas.md) (M-21) | Listo |
| 8 | Documento y licencia únicos con error comprensible | [Cédula `1.111.111.101` repetida → mensaje junto al campo](frontend/08-conductor-documento-repetido.jpg) (409); licencia repetida en [`docs/pruebas.md`](../../pruebas.md) (M-19) | Listo |
| 9 | Categoría, vencimiento y estado del conductor | [Perfil: pestaña Licencia](frontend/09-conductor-perfil.jpg) | Listo |
| 10 | Dashboard con totales reales | [Dashboard](frontend/02-dashboard-totales.jpg); al registrar un vehículo y un conductor, los totales suben ([después](frontend/10-dashboard-actualizado.jpg)) | Listo |
| 11 | Pruebas de los endpoints | 185 pruebas automáticas (sección 4), casos manuales M-10 a M-21 en [`docs/pruebas.md`](../../pruebas.md) y colecciones de Thunder Client | Listo |
| 12 | Evidencia con aportes individuales | Sección 5 | Listo |
| 13 | Release `semana-2` que coincide con el código | Enlace del encabezado | Listo |

## 3. Cómo verificar

Instalación y variables de entorno: «Cómo ejecutar el proyecto» en el [README principal](../../../README.md).
Con el backend en `http://localhost:3000` y el frontend en `http://localhost:5173`, y la base cargada con
`npm run migrate up`, `npm run seed` y `npm run crear-admin`:

1. Sin sesión, abrir `http://localhost:5173/vehiculos`: redirige a `/login`. → **`01-ruta-protegida.jpg`**
2. Iniciar sesión. El dashboard muestra los totales reales: 4 vehículos operativos y 3 conductores habilitados con los datos de prueba. → **`02-dashboard-totales.jpg`**
3. **Vehículos** en el menú: tarjetas con los 5 vehículos de prueba, sus estados y los filtros. → **`03-vehiculos-listado.jpg`**
4. **Registrar Vehículo** con la placa `tur-101`, marca `Hino`, modelo `500` y capacidad `12`: aparece «Ya existe un vehículo registrado con la placa TUR101. La placa no puede repetirse.». → **`04-vehiculo-placa-repetida.jpg`**
5. Cambiar la placa a `lfl-420` y registrar: abre la ficha de `LFL420` con «Vehículo registrado correctamente.». → **`05-vehiculo-detalle.jpg`**
6. **Desactivar** en la ficha. En el listado, filtro «Registro: Inactivos»: aparece `LFL420` atenuado y con el botón para reactivar. Reactivarlo. → **`06-vehiculos-inactivos.jpg`**
7. **Conductores** en el menú: directorio con los 4 conductores de prueba y el detalle del elegido. → **`07-conductores-directorio.jpg`**
8. **Nuevo Conductor** con la cédula `1.111.111.101`: aparece «Ya existe un conductor registrado con el documento 1111111101…» junto al campo. → **`08-conductor-documento-repetido.jpg`**
9. Cambiar la cédula a `1111111150`, licencia `LIC5000`, categoría y vencimiento, y registrar: abre el perfil. Pestaña **Licencia**. → **`09-conductor-perfil.jpg`**
10. Volver al **Dashboard**: ahora muestra 5 vehículos operativos y 4 conductores habilitados. → **`10-dashboard-actualizado.jpg`**
11. **Cerrar sesión**: vuelve a `/login` y se borra el token.
12. Volver a entrar. En **Vehículos**, abrir `TUR104` → **Editar vehículo**: cambiar el estado a «Disponible» y la capacidad a `5`, y guardar. La ficha muestra «Vehículo actualizado correctamente.». → **`11-vehiculo-editado.jpg`**
13. En **Conductores**, abrir el perfil de Luis Fernando Caicedo → **Editar perfil**: cambiar el teléfono y **Guardar cambios**. → **`12-conductor-edicion.jpg`** (formulario antes de guardar)

Base limpia (carpeta `equipo/`):
- [`base-limpia.txt`](equipo/base-limpia.txt): salida de `npm run migrate up` (15 migraciones), `npm run seed` (los 3 archivos de datos) y `npm run crear-admin` sobre una base nueva, con los conteos por tabla, las placas en formato `ABC123` y las consultas de documentos y licencias repetidos (0 filas).

## 4. Pruebas automáticas y manuales

- Suite con Vitest y Supertest: **185 pruebas** (172 sin base de datos y 13 de integración contra PostgreSQL real, que se activan con `TEST_DATABASE_URL`):
  - 62 de vehículos en [`backend/tests/vehiculos.test.js`](../../../backend/tests/vehiculos.test.js);
  - 56 de conductores en [`backend/tests/conductores.test.js`](../../../backend/tests/conductores.test.js);
  - 11 de integración de vehículos y conductores contra la base real en [`backend/tests/integracion-entrega2.test.js`](../../../backend/tests/integracion-entrega2.test.js) (ECO-13);
  - las de autenticación y dashboard de la entrega 1.
- Cubren: 401/403, filtros, 404, placa y documento/licencia repetidos (409, incluso escritos con guiones o puntos), formato de placa, categorías, fechas imposibles, estados y desactivar sin borrar.
- Pruebas manuales:
  - Thunder Client: [`backend/thunder-collection_ecoruta_auth.json`](../../../backend/thunder-collection_ecoruta_auth.json) (incluye vehículos) y [`backend/thunder-collection_ecoruta_conductores.json`](../../../backend/thunder-collection_ecoruta_conductores.json) (16 peticiones; el nombre de cada una dice el código esperado).
  - Comandos: `cd backend && npm install && npm test`.

## 5. Aportes verificables (Entrega 2)

| Pull request | Aporte | Integrante | Rama |
|---|---|---|---|
| [#16](https://github.com/EcoRuta-E4/EcoRuta/pull/16) | API de vehículos con placa única y 4 estados (ECO-8) | Andrés Fernández (@AFdez11) | `feature/ECO-8-api-vehiculos` |
| [#15](https://github.com/EcoRuta-E4/EcoRuta/pull/15) | Pantallas de vehículos: listado, registro, edición y ficha (ECO-10) | Walter Estupiñán (@LicWalter) | `feature/ECO-10-pantallas-vehiculos` |
| [#20](https://github.com/EcoRuta-E4/EcoRuta/pull/20) | API de conductores con documento y licencia únicos (ECO-9) | Rubén Camacho (@RCamaB22) | `feature/ECO-9-api-conductores` |
| [#18](https://github.com/EcoRuta-E4/EcoRuta/pull/18) | Directorio y perfil de conductores (ECO-11); reemplaza al [#17](https://github.com/EcoRuta-E4/EcoRuta/pull/17) | Johan Murillo (@johanmurillo067-prog) | `feature/ECO-11-pantallas-conductores` |
| [#19](https://github.com/EcoRuta-E4/EcoRuta/pull/19) | 42 puntos de recolección con fuente en OpenStreetMap (ECO-37) | Luis Arias (@PapiBufff) | `feature/ECO-37-datos-barrios` |
| [#21](https://github.com/EcoRuta-E4/EcoRuta/pull/21) | Pruebas de los endpoints contra la base real y registro de pruebas (ECO-13; tarea del Integrante 7, cubierta por el líder) | Victor Vera (@VictorManuelVera) | `feature/ECO-13-pruebas-endpoints` |
| [#22](https://github.com/EcoRuta-E4/EcoRuta/pull/22) | Evidencia de la entrega 2 y correcciones de la entrega 1 (ECO-14, ECO-7) | Victor Vera (@VictorManuelVera) | `docs/ECO-14-evidencia-entrega-2` |

El Integrante 7 (calidad y evidencia) no tiene aportes en esta entrega: su tarea (ECO-13) la cubrió el líder.

El detalle de quién escribió cada cambio está en la pestaña *Contributors* del repositorio y en el historial de cada pull request.

## 6. Alcance de esta entrega

- **Sin fotos de vehículos:** la tabla `vehiculos` no tiene columna de foto, así que las pantallas muestran una imagen de referencia. Subir la foto real queda como mejora futura.
- **Mapas de referencia:** los mapas de las fichas son dibujos de referencia. El mapa con rutas (Leaflet) es de la entrega 3 y la ubicación en vivo, de la entrega 4.
- **Placas, documentos y licencias:** se guardan en un formato único (`TUR101`, `1111111101`, `LIC0099`) para que no se puedan repetir escribiéndolos distinto.
- **Fuera de esta entrega:** barrios, rutas, el mapa y la URL pública son de la entrega 3; turnos y programación, de la entrega 4.
