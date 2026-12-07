# ECO-38 · Evidencia de la entrega 3

Verificación de la URL pública (hora de Colombia). La captura del login conserva la dirección pública y oculta la contraseña. Las capturas del teléfono muestran las pantallas verificadas; Chrome abrevia u oculta la dirección según el desplazamiento. Los resultados de las consultas independientes están en el [registro de pruebas](../../pruebas.md#eco-38--verificación-de-la-entrega-3).

## Pasos y capturas

1. Abre el [estado de la API](https://ecoruta-api-1aju.onrender.com/api/health) y espera la respuesta con `estado: "ok"` antes de iniciar sesión. El plan gratuito de Render tarda unos 50 segundos en despertar.
2. Abre el [login público](https://ecoruta-buenaventura.netlify.app/login) y entra con el acceso de demostración facilitado por el equipo.
   - [01 · Login en la URL pública con la contraseña oculta](01-login-censurado.jpg)
   - [02 · Dashboard después de iniciar sesión](02-dashboard.jpg)
3. Abre [Barrios y Rutas](https://ecoruta-buenaventura.netlify.app/barrios) y comprueba que aparecen los barrios y las rutas.
   - [03 · Barrios y Rutas con datos de la base](03-barrios-rutas.jpg)
4. En Barrios y Rutas, selecciona Ruta 1 · Centro para ver su trazado. Abre el detalle de esa ruta, recarga la página y comprueba que se vuelve a dibujar el trazado guardado de cinco puntos.
   - [04 · Mapa con la Ruta 1 y su trazado](04-mapa-ruta-1.jpg)
   - [05 · Detalle de la misma ruta después de recargar en Chrome](05-mapa-ruta-1-recargado.jpg)

## Pruebas automáticas de barrios (RF-13)

En `backend/`, ejecuta `npm ci`. Define `TEST_DATABASE_URL` con la conexión de la rama `test` de Neon con las migraciones aplicadas y ejecuta `npm test -- tests/barrios.test.js` o `npm test` para la suite completa. Se puede usar también una base PostgreSQL local dedicada con las migraciones. Los casos generan nombres únicos y limpian sus propios registros. Sin `TEST_DATABASE_URL`, Vitest omite estos cuatro casos.

Resultado sin base de datos (7 dic 2026): 261 pruebas aprobadas y 29 omitidas, de 290. Las 29 omitidas son las de integración, entre ellas los 4 casos de barrios.
