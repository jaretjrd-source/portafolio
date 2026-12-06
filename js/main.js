// ===================================================
// JavaScript del portafolio
// 1. Año del pie   2. Idioma EN / DE   3. Menú en teléfono
// 4. Línea del encabezado al bajar   5. Sección activa en el menú
// 6. Revelado suave al hacer scroll
// ===================================================

const raiz = document.documentElement;

// ---- 1. Año dinámico en el pie ----
const yearEl = document.getElementById("year");
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// ---- 2. Idioma (inglés / alemán) ----
// El CSS muestra solo el idioma de <html lang>. Aquí cambiamos ese atributo,
// marcamos el botón activo y lo recordamos en el navegador.
const botonesIdioma = document.querySelectorAll(".idioma button");

function aplicarIdioma(lang) {
  raiz.lang = lang;
  botonesIdioma.forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.lang === lang ? "true" : "false");
  });
  try {
    localStorage.setItem("lang", lang);
  } catch (e) {
    // localStorage puede fallar (modo privado); no pasa nada
  }
}

aplicarIdioma(raiz.lang === "de" ? "de" : "en");
botonesIdioma.forEach((b) => {
  b.addEventListener("click", () => aplicarIdioma(b.dataset.lang));
});

// ---- 3. Menú desplegable en pantallas chicas ----
const cabecera = document.getElementById("cabecera");
const botonMenu = document.querySelector(".menu-boton");

function cerrarMenu() {
  cabecera.classList.remove("abierta");
  botonMenu.setAttribute("aria-expanded", "false");
}

if (botonMenu) {
  botonMenu.addEventListener("click", () => {
    const abrir = botonMenu.getAttribute("aria-expanded") !== "true";
    cabecera.classList.toggle("abierta", abrir);
    botonMenu.setAttribute("aria-expanded", String(abrir));
  });
  // Al elegir una sección o presionar Escape, el menú se cierra
  document.querySelectorAll(".menu a").forEach((a) => a.addEventListener("click", cerrarMenu));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && cabecera.classList.contains("abierta")) {
      cerrarMenu();
      botonMenu.focus();
    }
  });
}

// ---- 4. Línea fina bajo el encabezado cuando ya bajaste ----
function revisarScroll() {
  cabecera.classList.toggle("con-linea", window.scrollY > 8);
}
revisarScroll();
window.addEventListener("scroll", revisarScroll, { passive: true });

// ---- 5 y 6. Observadores (si el navegador los soporta) ----
const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revelables = document.querySelectorAll(".revela");

if ("IntersectionObserver" in window) {
  // 5. Sección activa: subraya en el menú la sección que está a media pantalla
  const enlaces = new Map();
  document.querySelectorAll('.menu a[href^="#"]').forEach((a) => {
    enlaces.set(a.getAttribute("href").slice(1), a);
  });

  const observadorSeccion = new IntersectionObserver(
    (entradas) => {
      entradas.forEach((entrada) => {
        const enlace = enlaces.get(entrada.target.id);
        if (enlace) enlace.classList.toggle("activo", entrada.isIntersecting);
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  document.querySelectorAll("main section[id]").forEach((s) => observadorSeccion.observe(s));

  // 6. Revelado: cada bloque aparece una sola vez al entrar en pantalla
  if (sinMovimiento) {
    revelables.forEach((el) => el.classList.add("visible"));
  } else {
    const observadorRevela = new IntersectionObserver(
      (entradas, obs) => {
        entradas.forEach((entrada) => {
          if (entrada.isIntersecting) {
            entrada.target.classList.add("visible");
            obs.unobserve(entrada.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0 }
    );
    revelables.forEach((el) => observadorRevela.observe(el));
  }
} else {
  revelables.forEach((el) => el.classList.add("visible"));
}
