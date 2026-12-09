// Portafolio: idioma, menú, revelado al hacer scroll y videos.
// Los dibujos animados (robot delta y carrito) están en animaciones.js.

const raiz = document.documentElement;

// Año dinámico en el pie
const yearEl = document.getElementById("year");
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// Idioma (inglés / alemán)
// El CSS muestra solo el idioma de <html lang>. Aquí cambiamos ese atributo,
// marcamos el botón activo y lo recordamos en el navegador.
const botonesIdioma = document.querySelectorAll(".idioma button");

function aplicarIdioma(lang) {
  raiz.lang = lang;
  botonesIdioma.forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.lang === lang ? "true" : "false");
  });
  // Descripciones que viven en atributos (videos y dibujos)
  document.querySelectorAll("[data-label-en]").forEach((el) => {
    el.setAttribute("aria-label", lang === "de" ? el.dataset.labelDe : el.dataset.labelEn);
  });
  // Los enlaces del menú cambian de ancho con el idioma
  requestAnimationFrame(moverIndicador);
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

// Menú desplegable en pantallas chicas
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

// Una pastilla de grafito que se desliza detrás del enlace de la sección visible.
// En pantallas chicas el CSS la oculta (el menú es un panel).
const menu = document.getElementById("menu");
const indicador = document.createElement("span");
indicador.className = "menu-indicador";
indicador.setAttribute("aria-hidden", "true");
menu.append(indicador);
menu.classList.add("con-indicador");

function moverIndicador() {
  const activo = menu.querySelector("a.activo");
  if (!activo) {
    indicador.style.opacity = "0";
    return;
  }
  // Si estaba escondida, aparece en su lugar en vez de llegar deslizándose
  const aparece = indicador.style.opacity !== "1";
  indicador.classList.toggle("sin-transicion", aparece);
  const caja = menu.getBoundingClientRect();
  const enlace = activo.getBoundingClientRect();
  indicador.style.width = `${enlace.width}px`;
  indicador.style.height = `${enlace.height}px`;
  indicador.style.transform = `translate(${enlace.left - caja.left}px, ${enlace.top - caja.top}px)`;
  indicador.style.opacity = "1";
  if (aparece) {
    indicador.getBoundingClientRect();
    indicador.classList.remove("sin-transicion");
  }
}

window.addEventListener("resize", moverIndicador);
document.fonts?.ready.then(moverIndicador);

// Línea fina bajo el encabezado cuando ya bajaste, y la línea dorada de avance
function revisarScroll() {
  cabecera.classList.toggle("con-linea", window.scrollY > 8);
  const recorrido = document.documentElement.scrollHeight - window.innerHeight;
  const avance = recorrido > 0 ? Math.min(1, window.scrollY / recorrido) : 0;
  cabecera.style.setProperty("--avance", avance.toFixed(4));
}
revisarScroll();
window.addEventListener("scroll", revisarScroll, { passive: true });
window.addEventListener("resize", revisarScroll);

// Numera las filas de tablas y listas para que sus líneas se tracen una tras otra.
// La versión en alemán de una fila lleva el mismo número que la inglesa.
document.querySelectorAll(".tabla, .lista, .certificados, .contacto, .datos").forEach((lista) => {
  let i = -1;
  [...lista.children].forEach((fila) => {
    if (fila.getAttribute("lang") !== "de") i++;
    fila.style.setProperty("--i", i);
  });
});

// Observadores (si el navegador los soporta)
const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revelables = document.querySelectorAll(".revela");

if ("IntersectionObserver" in window) {
  // Sección activa: subraya en el menú la sección que está a media pantalla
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
      moverIndicador();
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  document.querySelectorAll("main section[id]").forEach((s) => observadorSeccion.observe(s));

  // Revelado: cada bloque aparece una sola vez al entrar en pantalla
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

// Videos del robot delta
// Sin JavaScript cada video trae controles normales. Con JavaScript: se quitan los
// controles, se reproduce solo cuando está en pantalla (y se pausa al salir, así
// no gasta datos ni batería) y su botón redondo lo pausa o reanuda.
// Con "reducir movimiento" no arrancan solos: queda la imagen fija y el botón de play.
document.querySelectorAll(".video-marco").forEach((marco) => {
  const video = marco.querySelector(".video-ciclo");
  const boton = marco.querySelector(".boton-pausa");
  if (!video || !boton) return;

  let pausadoPorPersona = sinMovimiento;
  video.removeAttribute("controls");
  boton.hidden = false;

  const marcarEstado = () => {
    boton.dataset.estado = video.paused ? "pausado" : "reproduciendo";
  };
  video.addEventListener("play", marcarEstado);
  video.addEventListener("pause", marcarEstado);

  boton.addEventListener("click", () => {
    if (video.paused) {
      pausadoPorPersona = false;
      video.play().catch(() => {});
    } else {
      pausadoPorPersona = true;
      video.pause();
    }
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting && !pausadoPorPersona) {
          video.play().catch(() => {});
        } else if (!entrada.isIntersecting && !video.paused) {
          video.pause();
        }
      },
      { threshold: 0.3 }
    ).observe(video);
  }
});
