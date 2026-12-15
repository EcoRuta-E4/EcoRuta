# ECO-30 · Guion del video de demostración (entrega 4)

Video corto (de 3 a 5 minutos) que muestra el flujo completo de EcoRuta **desde la URL pública**:
https://ecoruta-buenaventura.netlify.app

- Archivo final: `docs/evidencia/entrega-4/video-demostracion.mp4`, de menos de 50 MB.
- Responsable: Integrante 7 (calidad y evidencia).
- Se graba cuando ya estén en `main` y publicadas las pantallas de programación, simulación y dashboard final.
  Si alguna no está publicada al grabar, se omite su escena y se dice en voz alta que no alcanzó a entrar.

## 1. Antes de grabar (10 minutos)

1. Abrir https://ecoruta-api-1aju.onrender.com/api/health y esperar a que responda `{"estado":"ok"}`.
   El plan gratuito de Render tarda unos 50 segundos en despertar. Si se graba sin esto, el login falla.
2. Pedir al líder las credenciales de demostración (llegan por Teams; **nunca** se muestran en el video).
3. Comprobar que hay datos de prueba: vehículos, conductores, rutas con trazado, al menos un turno y una
   programación activa para hoy. Si faltan, avisar al líder antes de grabar.
4. Cerrar las pestañas y notificaciones que no tengan que ver (WhatsApp, correo). Pantalla al 100 % de zoom.
5. Tener a mano una placa nueva (por ejemplo `ECO777`) y una placa que ya existe (por ejemplo `TUR101`).

## 2. Cómo grabar

- **Opción simple:** Xbox Game Bar en Windows (`Win + G`, botón de grabar o `Win + Alt + R`).
  Graba solo la ventana del navegador. El video queda en `Videos\Capturas`.
- **Opción con más control:** OBS Studio (gratis), fuente «Captura de ventana», salida MP4.
- Se puede grabar sin voz y agregar textos, o narrar con micrófono. Frases cortas.
- **La contraseña no puede verse:** escribirla con la cámara apuntando a otra parte, o pausar la grabación
  mientras se escribe, o recortar ese pedazo después.

## 3. Escenas (unos 4 minutos)

| # | Tiempo | Pantalla | Qué se hace y qué se dice |
|---|---|---|---|
| 1 | 0:00–0:15 | Inicio del panel ciudadano (`/`) | «EcoRuta: gestión y consulta de la recolección de basura en Buenaventura. Está publicada en Netlify, con la API en Render y la base en Neon.» |
| 2 | 0:15–0:35 | `/dashboard` sin sesión → `/login` | Abrir `/dashboard` sin sesión: redirige al login (rutas protegidas). Iniciar sesión sin mostrar la contraseña. |
| 3 | 0:35–0:55 | Dashboard | Indicadores reales: vehículos, conductores, rutas y rutas programadas. Tabla de servicios del día y sus filtros. |
| 4 | 0:55–1:25 | Vehículos | Registrar un vehículo con la placa repetida `TUR101`: se ve el mensaje de placa repetida. Cambiar a `ECO777` y guardar. Mostrar los 4 estados. |
| 5 | 1:25–1:45 | Conductores | Directorio, perfil con categoría y vencimiento de la licencia. Mencionar que documento y licencia no se pueden repetir. |
| 6 | 1:45–2:15 | Barrios y Rutas → detalle de una ruta | Abrir una ruta, recargar con F5: el trazado guardado se vuelve a dibujar en el mapa centrado en Buenaventura. |
| 7 | 2:15–2:55 | Programación | Mostrar un turno con hora de inicio y fin. Crear una programación (ruta, vehículo, conductor, turno, fechas y días). Intentar otra con el mismo vehículo el mismo día y turno: se ve el aviso de conflicto. Mostrar que un vehículo en mantenimiento no se puede programar. |
| 8 | 2:55–3:10 | Dashboard → «Ver recorrido» | Desde una fila de servicios, abrir el mapa del recorrido. |
| 9 | 3:10–3:40 | Simulación | Iniciar la simulación: los camiones se mueven en el mapa cada 5 segundos. Detenerla. |
| 10 | 3:40–4:05 | Panel ciudadano (`/rutas-horarios`) | Elegir un barrio: rutas, horarios, puntos de recolección y, si hay servicio en curso, el camión y la hora estimada. |
| 11 | 4:05–4:15 | Cerrar sesión | Pulsar «Cerrar sesión»: vuelve al login. Fin. |

Si el video pasa de 5 minutos, se acortan las escenas 5 y 10, no las de programación (es lo que se califica en
la entrega 4).

## 4. Comprimir y guardar

1. Si el archivo pesa más de 50 MB, abrirlo en **HandBrake** (gratis): preset «Fast 1080p30» o «Fast 720p30»,
   formato MP4, y bajar la calidad (RF 24 a 28) hasta que quede por debajo de 50 MB.
   GitHub rechaza archivos de más de 100 MB.
2. Nombrarlo `video-demostracion.mp4` y guardarlo en `docs/evidencia/entrega-4/` del repositorio.
3. Verlo completo una vez antes de subirlo: que no aparezca la contraseña ni datos personales reales.

## 5. Lista de chequeo antes de subir

- [ ] Grabado desde la URL pública (se ve `ecoruta-buenaventura.netlify.app` en la barra de direcciones).
- [ ] Dura entre 3 y 5 minutos.
- [ ] Pesa menos de 50 MB.
- [ ] No se ve la contraseña ni ningún dato personal real.
- [ ] Se ven: login, vehículos, conductores, rutas con mapa, programación con conflicto, dashboard y simulación.
- [ ] El README principal enlaza el video (lo agrega el líder en la tarea ECO-32).
