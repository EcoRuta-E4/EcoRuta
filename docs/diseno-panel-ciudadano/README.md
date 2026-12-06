# Diseño de las pantallas del panel ciudadano (ECO-22)

Responsable: Luis David Arias Isaza (integrante 8, panel ciudadano).
Requisitos: RF-30 a RF-33 (consulta por barrio, rutas y horarios, mapa, camión y hora estimada),
RNF-05 (panel de solo lectura, sin datos de conductores) y RNF-11 (pensado para celular).

> **Cómo se hizo este diseño.** Las imágenes son capturas de las pantallas construidas en ECO-28,
> tomadas el 5 de diciembre de 2026 con datos de prueba (seed del repositorio). Primero se diseñó
> para celular (375 px de ancho) y después se adaptó a computador (1280 px). Los camiones son
> simulados: la posición se envió a mano a `POST /api/posiciones` para mostrar el estado
> "camión en camino".

## Recorrido del ciudadano

```
Inicio: escribe su barrio ──► Rutas y horarios del barrio ──► Mapa en vivo
            (pantalla 1)              (pantalla 2)            (pantallas 3 y 4)
```

Cada pantalla se puede abrir sola con su enlace (`/rutas-horarios/84`, `/mapa?barrio=84&ruta=1`),
para compartirla por WhatsApp.

## Pantallas mínimas en celular (375 px)

| # | Pantalla | Qué resuelve | Imagen |
|---|---|---|---|
| 1 | **Elegir barrio** (`/`) | Buscador con sugerencias (barrio y comuna). Botones para filtrar por zona: Isla de Cascajal o Continente. Aviso de que los camiones son simulados. | [01-elegir-barrio-movil.jpg](01-elegir-barrio-movil.jpg) |
| 2 | **Rutas del barrio con días y horarios** (`/rutas-horarios/:id`) | Estado del día (en la imagen, "Sin servicio hoy") y tarjeta del próximo servicio. Por cada ruta: días de la semana marcados, turno y horario, cantidad de puntos y botón "Ver en el mapa". Opción de agregar los horarios al calendario. | [02-rutas-horarios-movil.jpg](02-rutas-horarios-movil.jpg) |
| 3 | **Mapa con la ruta y los puntos de recolección** (`/mapa`) | Trazado de la ruta (inicio verde, fin rojo, tramo ya recorrido punteado) y puntos de recolección en naranja. El mapa ocupa la parte de arriba; los detalles van en un panel que se puede ocultar. | [03-mapa-ruta-puntos-movil.jpg](03-mapa-ruta-puntos-movil.jpg) |
| 4 | **Camión en curso y hora estimada** (`/mapa`, panel) | Tarjeta "Camión 2 · En vivo": próximo punto, minutos que faltan, hora estimada de llegada y barra con el porcentaje del recorrido. Leyenda de colores. | [04-camion-hora-estimada-movil.jpg](04-camion-hora-estimada-movil.jpg) |

<p>
  <img src="01-elegir-barrio-movil.jpg" alt="Elegir barrio en celular" width="180">
  <img src="02-rutas-horarios-movil.jpg" alt="Rutas y horarios en celular" width="180">
  <img src="03-mapa-ruta-puntos-movil.jpg" alt="Mapa con ruta y puntos en celular" width="180">
  <img src="04-camion-hora-estimada-movil.jpg" alt="Camión en curso y hora estimada en celular" width="180">
</p>

## Las mismas pantallas en computador (1280 px)

| # | Pantalla | Cambios frente al celular | Imagen |
|---|---|---|---|
| 5 | Inicio | El menú se muestra completo arriba; los accesos rápidos quedan en una fila de tres. | [05-inicio-computador.jpg](05-inicio-computador.jpg) |
| 6 | Rutas y horarios | Dos columnas: rutas y horarios a la izquierda; puntos del barrio y mapa pequeño a la derecha. Aviso "Camión en camino · llega ~2 min" junto al título. | [06-rutas-horarios-computador.jpg](06-rutas-horarios-computador.jpg) |
| 7 | Mapa en vivo | El mapa ocupa casi todo el ancho y el panel de detalles queda fijo a la derecha. | [07-mapa-en-vivo-computador.jpg](07-mapa-en-vivo-computador.jpg) |

## Decisiones de diseño

- **Celular primero (RNF-11):** botones y campos de al menos 44 px de alto (fáciles de tocar con
  un dedo), contenido en una sola columna y el mapa arriba con los detalles en un panel que se
  puede ocultar.
- **Solo lectura y sin datos personales (RNF-05):** el camión se muestra como "Camión 2" (número
  anónimo). No aparecen la placa, el conductor ni su teléfono.
- **Lo importante primero:** lo que el vecino quiere saber ("¿pasa hoy?, ¿a qué hora?") va arriba
  en una tarjeta verde, antes del detalle de rutas.
- **Colores con significado, iguales en todas las pantallas:** verde para la ruta y el inicio,
  rojo para el fin, naranja para los puntos de recolección y gris punteado para el tramo recorrido.
  Siempre hay leyenda.
- **Identidad del proyecto:** logo de EcoRuta, escudo de Buenaventura y la misma paleta verde
  del panel administrativo y del login.
- **Honestidad:** se avisa en el inicio y en el mapa que los camiones son simulados.

## Estados que se tuvieron en cuenta

| Estado | Cómo se ve |
|---|---|
| Sin servicio hoy | Punto gris "Sin servicio hoy" y la tarjeta del próximo servicio (pantalla 2). |
| Hoy hay recolección | Tarjeta "Servicio en curso · Hoy 2:00 p. m." (pantalla 6). |
| Camión en camino | Aviso con los minutos que faltan y tarjeta del camión en el mapa (pantallas 4, 6 y 7). |
| Barrio sin rutas o sin puntos | Mensaje explicando que el barrio todavía no tiene rutas asignadas. |
