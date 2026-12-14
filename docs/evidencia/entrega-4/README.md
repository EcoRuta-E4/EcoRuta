# Evidencia de la entrega 4 · Programación y cierre

Cierre: lunes 14 de diciembre de 2026, 11:59 p. m. Release: [`semana-4`](https://github.com/EcoRuta-E4/EcoRuta/releases/tag/semana-4).

Todo se verifica en la **URL pública**, no en local:

- Aplicación: https://ecoruta-buenaventura.netlify.app
- API: https://ecoruta-api-1aju.onrender.com (estado: [`/api/health`](https://ecoruta-api-1aju.onrender.com/api/health))

> El backend usa el plan gratuito de Render: antes de empezar, abrir `/api/health` y esperar unos 50 segundos
> a que responda `{"estado":"ok"}`. Las credenciales de demostración se envían por Teams.

## 1. Correcciones de las entregas anteriores (ECO-31)

| Entrega | Observaciones del profesor | Estado |
|---|---|---|
| 1 · Acceso administrativo | Ninguna: se aprobó sin correcciones (revisión del 24 nov). | No aplica |
| 2 · Vehículos, conductores y dashboard | Ninguna (revisión del 1 dic). | No aplica |
| 3 · Rutas, mapa y URL pública | Ninguna recibida por escrito (revisados GitHub, Linear y correo el 14 dic). | No aplica |

Además, en la revisión interna de los pull requests de la entrega 4 se encontraron y corrigieron estos problemas
antes de integrarlos a `Dev`:

| PR | Tarea | Problema encontrado | Corrección |
|---|---|---|---|
| [#33](https://github.com/EcoRuta-E4/EcoRuta/pull/33) | ECO-28 Panel ciudadano | Conflicto con `Dev`; `npm run seed -- --reset` borraba también al administrador; cuentas demo con contraseña publicada en el seed normal | Conflicto resuelto; el reinicio ya no borra usuarios; los datos demo solo con `--demo` |
| [#36](https://github.com/EcoRuta-E4/EcoRuta/pull/36) | ECO-27 Simulador | Un doble clic en «iniciar» dejaba camiones sin poder detenerse; la última posición con placa era pública | Inicio en cola y con reversión; rutas movidas a `/api/admin/...` |
| [#40](https://github.com/EcoRuta-E4/EcoRuta/pull/40) | ECO-24 Turnos y programaciones | Conflictos falsos (409) cuando los días en común caían fuera de las fechas que se cruzan; al editar fechas no se revalidaba el vehículo | Conflicto solo si un día en común cae dentro del cruce; edición revalidada |

Limitación conocida que queda documentada (no se corrigió en esta entrega): los turnos que cruzan la
medianoche (por ejemplo 22:00–02:00) no se comparan como conflicto con los del día siguiente. Los turnos de
los datos de prueba no cruzan la medianoche.

## 2. Lista de chequeo de la entrega 4

Marcar cada fila **después de comprobarla en la URL pública**, con la fecha y quién lo verificó.

| # | Requisito | Dónde se ve | Verificado (fecha · quién) |
|---|---|---|---|
| 1 | Correcciones de las entregas 1 a 3 atendidas | Sección 1 | |
| 2 | Turnos con hora de inicio y fin (RF-18) | Programación → Turnos | |
| 3 | Programar ruta, vehículo, conductor, turno, fechas y días; editar, cancelar y desactivar (RF-19) | Programación | |
| 4 | Rechazo de vehículo en mantenimiento o fuera de servicio, conductor inactivo y ruta suspendida, con mensaje comprensible (RF-20) | Programación → nueva programación | |
| 5 | Conflictos: mismo vehículo o mismo conductor en un turno que se cruza, el mismo día (RF-21) | Programación → aviso de conflicto | |
| 6 | Dashboard con indicadores reales, incluidas las rutas programadas (RF-22) | Dashboard | |
| 7 | Tabla de servicios del día con ruta, conductor, vehículo, horario y estado (RF-23) | Dashboard | |
| 8 | Filtros por fecha, ruta, conductor y vehículo (RF-24) | Dashboard | |
| 9 | Desde una programación se abre el mapa del recorrido (RF-25) | Dashboard → «Ver recorrido» | |
| 10 | Simulación de dos camiones que se mueven en el mapa cada 5 segundos (RF-26 a RF-29) | Simulación | |
| 11 | Login, rutas protegidas, vehículos, conductores, barrios y rutas siguen funcionando | Menú del panel | |
| 12 | Pruebas de los flujos principales y cómo correrlas (RNF-16) | `backend/README.md` y [`docs/pruebas.md`](../../pruebas.md) | |
| 13 | README final con URL, instrucciones, arquitectura, endpoints, variables, limitaciones y trabajo pendiente (RNF-17) | [README principal](../../../README.md) | |
| 14 | Video de demostración desde la URL pública | [`video-demostracion.mp4`](video-demostracion.mp4) · [guion](guion-video.md) | |
| 15 | Release `semana-4` sobre `main` que coincide con lo publicado en Netlify y Render | Encabezado de este documento | |
| 16 | Aportes individuales visibles en GitHub | Sección 4 | |

## 3. Cómo verificar (URL pública)

1. Abrir `/api/health` y esperar `{"estado":"ok"}`.
2. Sin sesión, abrir https://ecoruta-buenaventura.netlify.app/dashboard: redirige a `/login`.
3. Iniciar sesión con las credenciales de demostración. El dashboard muestra los indicadores y la tabla de
   servicios del día. Cambiar la fecha y los filtros: la tabla cambia. Pulsar «Ver recorrido» en una fila:
   abre el mapa de esa ruta.
4. **Programación:** crear un turno (por ejemplo 06:00–10:00). Crear una programación con una ruta activa,
   un vehículo disponible, un conductor activo, ese turno, fechas y días. Crear otra con el **mismo vehículo**,
   el mismo turno y un día en común: aparece el aviso de conflicto y no se guarda.
5. Poner un vehículo en mantenimiento (Vehículos) e intentar programarlo: aparece el mensaje de rechazo.
   Volverlo a «disponible» al terminar.
6. **Simulación:** iniciar la simulación de una programación: el camión se mueve en el mapa cada 5 segundos.
   Detenerla.
7. **Panel ciudadano:** en https://ecoruta-buenaventura.netlify.app/rutas-horarios elegir un barrio con
   servicio: se ven las rutas, los horarios y los puntos de recolección.
8. Cerrar sesión: vuelve al login.

Las pruebas manuales detalladas (paso, resultado esperado y obtenido) están en [`docs/pruebas.md`](../../pruebas.md).

## 4. Aportes individuales

| PR | Qué aporta | Autor | Rama |
|---|---|---|---|
| [#33](https://github.com/EcoRuta-E4/EcoRuta/pull/33) | Panel ciudadano con cuentas, denuncias, comunidad y correos (ECO-28) | Luis Arias (@PapiBufff) | `feature/ECO-28-panel-ciudadano` |
| [#36](https://github.com/EcoRuta-E4/EcoRuta/pull/36) | Simulador de camiones y script GPS (ECO-27) | Andrés Fernández (@AFdez11) | `feature/ECO-27-simulacion-camiones` |
| [#40](https://github.com/EcoRuta-E4/EcoRuta/pull/40) | API de turnos y programaciones con conflictos (ECO-24) | Rubén Camacho (@RCamaB22) | `feature/ECO-24-api-turnos-programaciones` |
| [#41](https://github.com/EcoRuta-E4/EcoRuta/pull/41) | Pantallas de turnos y programación (ECO-25) | Johan Murillo (@johanmurillo067-prog) | `feature/ECO-25-turnos-programaciones` |
| [#45](https://github.com/EcoRuta-E4/EcoRuta/pull/45) | Mapa de los camiones simulados (ECO-27) | Johan Murillo (commit `ad17c14` a su nombre) | `feature/ECO-27-mapa-camiones` |
| [#42](https://github.com/EcoRuta-E4/EcoRuta/pull/42) | Dashboard final (ECO-26) | Walter Estupiñán (@LicWalter) | `feature/ECO-26-dashboard-final` |
| [#43](https://github.com/EcoRuta-E4/EcoRuta/pull/43) | Pruebas de los flujos y datos de prueba (ECO-29) | Jhon Orobio (@Dancenot0) | `feature/ECO-29-pruebas-flujos-datos` |
| [#44](https://github.com/EcoRuta-E4/EcoRuta/pull/44) | Guion y video de demostración (ECO-30) | Jhon Orobio (@Dancenot0) | `docs/ECO-30-video-demostracion` |
| [PR de ECO-31](https://github.com/EcoRuta-E4/EcoRuta/pulls?q=is%3Apr+head%3Adocs%2FECO-31-correcciones-entregas) | Correcciones, evidencia y lista de chequeo (ECO-31) · migraciones 016–019 en Neon | Victor Vera (@VictorManuelVera) | `docs/ECO-31-correcciones-entregas` |
| [PR de ECO-32](https://github.com/EcoRuta-E4/EcoRuta/pulls?q=is%3Apr+head%3Adocs%2FECO-32-readme-final) | README final y release `semana-4` (ECO-32) | Victor Vera (@VictorManuelVera) | `docs/ECO-32-readme-final` |

El detalle de quién escribió cada cambio está en la pestaña *Contributors* del repositorio y en el historial de
cada pull request.
