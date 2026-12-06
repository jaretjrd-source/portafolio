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
- **Inicio:** a la izquierda nombre, resumen, áreas y botones; a la derecha la foto real del robot
  delta con **llamadas de plano** (líneas doradas que señalan robot, gripper y banda). Las
  posiciones de las llamadas están calculadas para el encuadre 4:5 de esa foto.
- **Secciones:** título a la izquierda, subtítulo a la derecha y una **línea de cota** debajo.
  Datos en tablas de líneas finas (habilidades, "At a glance", ficha de cada proyecto).
  Proyectos: foto grande (fija al bajar) alternando izquierda/derecha.
- **Movimiento:** una entrada al cargar (las llamadas se dibujan) y revelados suaves al hacer
  scroll (`.revela` + IntersectionObserver en `js/main.js`). Todo se apaga con
  `prefers-reduced-motion`; sin JavaScript todo se ve normal.
- **Imágenes:** cada foto de proyecto tiene versión **WebP** (≈ la mitad de peso) con la JPG
  como respaldo (`<picture>`). Fotos reales sin metadatos/GPS.
- **Video del delta:** `assets/video/delta-ciclo.mp4` es un recorte de ~25 s (sin audio ni
  metadatos, 2.2 MB) con su imagen fija `delta-ciclo.jpg`. Se reproduce solo cuando está en
  pantalla, se pausa al salir y tiene botón de pausa; con `prefers-reduced-motion` no arranca
  solo. El video original (`assets/Video_Delta.mp4`) está en `.gitignore` y no se sube.
- **Teléfono:** menú desplegable con botón "Menu", hero apilado, tablas en una columna.
- **Diseño anterior** ("Minimal técnico" con franjas negras e íconos por sección): queda en el
  historial de git (commit `75b19fc`).
- **Juego Breakout:** repo propio en https://github.com/jaretjrd-source/breakout
  (código Python/Pygame). Compilado a WebAssembly con `pygbag`; la build web vive
  en `juego/` y la tarjeta del proyecto enlaza a "▶ Jugar en el navegador".
- **Práctica en Neoterra Lumina:** solo versión genérica (puesto, fechas, área).
  Sin métricas, arquitectura ni detalles internos, por confidencialidad del contrato.
- **Datos personales:** contratos, constancias e identificaciones NO se suben al repo
  (bloqueados en `.gitignore`). Contacto público: solo correo, LinkedIn y GitHub.
- **CV público:** `assets/CV_Jaret_Rubio.pdf` (versión en inglés, solo correo y LinkedIn;
  sin teléfono ni dirección). Es la única excepción a `*.pdf` en `.gitignore`. Botón
  "Download CV" en el inicio y enlace en Contacto. Para actualizarlo, reemplazar ese archivo.
- **Logo del Tec de Monterrey:** se usa el logotipo en la sección de Educación
  solo para identificar dónde estudio (uso nominativo, como en un CV). Si el Tec
  lo pidiera, se quita sin problema.

## Notas del proyecto

- **URL del portafolio:** https://jaretjrd-source.github.io/portafolio/
- **Repo de GitHub:** https://github.com/jaretjrd-source/portafolio
- **Repo del juego:** https://github.com/jaretjrd-source/breakout
- **Fecha de inicio:** 2026-08-28
