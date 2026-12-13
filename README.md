# Portafolio Personal

Proyecto para construir mi portafolio web desde cero con **HTML, CSS y JavaScript puro** (sin frameworks).
Objetivo: tener una página publicada que muestre quién soy, mis proyectos (incluido mi juego) y cómo contactarme.

## Decisiones del proyecto

- **Idioma:** bilingüe **inglés / alemán**, **inglés por defecto** (el español se quitó en
  noviembre 2026: el sitio está pensado para buscar prácticas en Alemania). Cada texto visible
  está dos veces en `index.html` (`lang="en"` y `lang="de"`); el CSS muestra solo el idioma de
  `<html lang>` y los botones "EN | DE" del encabezado lo cambian (se guarda en el navegador).
  Los borradores de `contenido/` son históricos (español / inglés).
- **Diseño "Plano de precisión" (diciembre 2026):** fondo claro con mucho aire, secciones
  alternas en gris aluminio y cierre (Contacto + pie) en grafito. Paleta: blanco `#ffffff`,
  aluminio `#f2f3f4`, grafito `#202326` (texto), acero `#6b7177` (texto secundario) y
  **oro satinado** `#b08d3c` solo donde significa algo: líneas de cota, enlaces, botón principal y
  el estado "In progress" (`#86681f` para texto chico, `#e2c26b` sobre fotos y sobre grafito).
  Sin modo oscuro (diseño claro a propósito).
- **Tipografía:** Space Grotesk en todo (auto-alojada en `assets/fonts/`), títulos grandes y
  apretados; el nombre del inicio siempre en dos líneas.
- **Inicio (diciembre 2026):** a la izquierda nombre, resumen, áreas y botones; a la derecha ya
  no hay foto, sino un **dibujo animado de la celda del delta** (`js/animaciones.js`, en
  `<canvas>`). La cámara detecta botes en la banda y el robot los deja en el contenedor; con
  el mouse encima, la pinza sigue al cursor y un clic la cierra o la abre. Las posiciones de
  los carros salen de la **cinemática inversa** del delta lineal (ejes a 45° que bajan de las
  esquinas al centro, como el igus drylin), así que el movimiento es el de un delta real. Las
  medidas son aproximadas, solo para que el dibujo se vea proporcionado. Sin JavaScript se ve
  la foto `assets/img/delta-robot.jpg`.
- **Secciones como hojas de plano:** cada sección empieza con una línea de lado a lado y dos
  marcas de registro (+) en los bordes del contenido; las secciones grises llevan puntos de
  papel de dibujo. La cabeza de cada sección tiene una regla gruesa arriba, título a la
  izquierda, subtítulo a la derecha y una **línea de cota** debajo. Las subáreas (Skills,
  Certifications) empiezan con una regla de grafito y los proyectos se separan con una línea
  de corte con marcas (+). Datos en tablas de líneas finas.
- **Menú:** la sección visible se marca con una pastilla de grafito que se desliza de un
  enlace a otro (en teléfono, fondo gris con barra dorada) y una línea dorada bajo el
  encabezado muestra cuánto falta de la página.
- **Movimiento:** una entrada al cargar y revelados al hacer scroll (`.revela` +
  IntersectionObserver en `js/main.js`). Las cabezas de sección se dibujan como en un plóter
  (regla, título de izquierda a derecha y cota), las marcas (+) giran a su lugar y las líneas
  de tablas y listas se trazan una tras otra. Detalles chicos: la luz de "In progress"
  parpadea unas veces y al pasar el mouse por una foto o un video de proyecto aparecen líneas
  de cota. Los dibujos animados solo corren en pantalla y tienen botón de pausa. Con
  `prefers-reduced-motion` todo queda quieto (los dibujos se ven como imagen fija); sin
  JavaScript todo se ve normal.
- **Imágenes:** cada foto de proyecto tiene versión **WebP** (≈ la mitad de peso) con la JPG
  como respaldo (`<picture>`). Fotos reales sin metadatos/GPS.
- **Videos del delta:** dos videos en `assets/video/`, uno encima del otro, sin audio ni
  metadatos: `delta-arriba.mp4` (vista de arriba, 16:9, 31 s, 1.9 MB) y `delta-frente.mp4`
  (4:5, 34 s, 1.9 MB), que empieza con la pantalla de visión (el bote detectado en la zona de
  disparo) y luego muestra el robot de frente. Se revisó que en la pantalla no se lea nada
  privado (solo la ventana de visión y pedazos de la terminal). Cada uno tiene su imagen fija
  `.jpg`. Se reproducen solo cuando están en pantalla, se pausan al salir y tienen botón de
  pausa; con `prefers-reduced-motion` no arrancan solos. Los videos originales del teléfono
  (`assets/*.mp4`) están en `.gitignore`.
- **Carrito (Dahlin):** junto a la foto hay una animación de la vista de arriba con la gráfica
  de RPM de los dos motores. Cada motor es de primer orden con tiempo muerto y tiene su
  regulador de Dahlin (T = 50 ms); al pasar por arena, o con un clic, una rueda se frena y su
  regulador la regresa a la referencia. Las constantes son ilustrativas, no las medidas.
- **Teléfono:** menú desplegable con botón "Menu", hero apilado, tablas en una columna.
- **Diseño anterior** ("Minimal técnico" con franjas negras e íconos por sección): queda en el
  historial de git (commit `75b19fc`).
- **Juego Breakout:** repo propio en https://github.com/jaretjrd-source/breakout
  (código Python/Pygame). Compilado a WebAssembly con `pygbag`; la build web vive
  en `juego/` y la tarjeta del proyecto enlaza a "▶ Jugar en el navegador".
- **Práctica en Neoterra Lumina:** solo versión genérica (puesto, fechas, área).
  Sin métricas, arquitectura ni detalles internos, por confidencialidad del contrato.
  El dibujo animado de Experiencia (gabinete con PLC, PC industrial, gateway RS-232 →
  Ethernet y switch; nube con API y base de datos; página web con gráfica en vivo) es una
  **ilustración genérica** de esos temas, no el sistema de la empresa, y así lo dice su pie.
- **Certificados:** la lista se llama "Selected certificates" / "Ausgewählte Zertifikate"
  porque no están todos.
- **Datos personales:** contratos, constancias e identificaciones NO se suben al repo
  (bloqueados en `.gitignore`). Contacto público: solo correo, LinkedIn y GitHub.
- **CV público:** `assets/CV_Jaret_Rubio.pdf` (versión en inglés con ciudad, correo,
  LinkedIn y portafolio; **sin teléfono ni calle**: la versión con la dirección completa se
  manda solo por correo). Es la única excepción a `*.pdf` en `.gitignore`. Botón
  "Download CV" en el inicio y enlace en Contacto. Para actualizarlo, reemplazar ese archivo.
- **Logo del Tec de Monterrey:** se usa el logotipo en la sección de Educación
  solo para identificar dónde estudio (uso nominativo, como en un CV). Si el Tec
  lo pidiera, se quita sin problema.

## Notas del proyecto

- **URL del portafolio:** https://jaretjrd-source.github.io/portafolio/
- **Repo de GitHub:** https://github.com/jaretjrd-source/portafolio
- **Repo del juego:** https://github.com/jaretjrd-source/breakout
- **Fecha de inicio:** 2026-08-28
