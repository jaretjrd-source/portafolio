// Dibujos animados en <canvas>:
// - Inicio: la celda del robot delta. La cámara detecta botes en la banda y el
//   robot los deja en el contenedor. Con el mouse encima, el robot sigue al cursor.
// - Proyecto del carrito: vista desde arriba y gráfica de RPM de los dos motores.
// Solo corren cuando están en pantalla, se pueden pausar con su botón, y con
// "reducir movimiento" se dibujan una sola vez, quietos.

(() => {
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Colores del CSS, para que el dibujo use la misma paleta que la página
  const estilos = getComputedStyle(document.documentElement);
  const tono = (nombre) => estilos.getPropertyValue(nombre).trim();
  const COLOR = {
    grafito: tono("--grafito"),
    acero: tono("--acero"),
    linea: tono("--linea"),
    lineaFuerte: tono("--linea-fuerte"),
    oro: tono("--oro"),
    oroTinta: tono("--oro-tinta"),
    blanco: tono("--blanco"),
    perfil: "#e3e6e9",           // perfiles de aluminio
  };
  const FUENTE = '"Space Grotesk", system-ui, sans-serif';

  const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
  const suave = (u) => u * u * u * (u * (u * 6 - 15) + 10);   // arranca y frena sin tirones
  const sumar = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const restar = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const escalar = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const producto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mezclar = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // Lienzo nítido: el tamaño interno sigue al tamaño en pantalla por la densidad de píxeles
  function prepararLienzo(canvas, alCambiar) {
    const ctx = canvas.getContext("2d");
    new ResizeObserver(([entrada]) => {
      const { width, height } = entrada.contentRect;
      if (!width || !height) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      alCambiar(width, height);
    }).observe(canvas);
    return ctx;
  }

  // Bucle que corre solo si el dibujo está en pantalla, la pestaña está visible
  // y nadie lo pausó con su botón
  function crearBucle(elemento, boton, paso) {
    let enPantalla = false;
    let pausado = false;
    let id = 0;
    let anterior = 0;

    const cuadro = (ahora) => {
      const dt = limitar((ahora - anterior) / 1000, 0, 0.05);
      anterior = ahora;
      paso(dt);
      id = requestAnimationFrame(cuadro);
    };
    const revisar = () => {
      const correr = enPantalla && !pausado && !document.hidden;
      if (correr && !id) {
        anterior = performance.now();
        id = requestAnimationFrame(cuadro);
      } else if (!correr && id) {
        cancelAnimationFrame(id);
        id = 0;
      }
      boton.dataset.estado = pausado ? "pausado" : "reproduciendo";
    };

    new IntersectionObserver(([e]) => {
      enPantalla = e.isIntersecting;
      revisar();
    }).observe(elemento);
    document.addEventListener("visibilitychange", revisar);
    boton.hidden = false;
    boton.addEventListener("click", () => {
      pausado = !pausado;
      revisar();
    });
  }

  // Dibujo plano: polígono con relleno y borde, en píxeles
  function poligono(ctx, puntos, relleno, borde, grosor = 1) {
    ctx.beginPath();
    puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    if (relleno) {
      ctx.fillStyle = relleno;
      ctx.fill();
    }
    if (borde) {
      ctx.strokeStyle = borde;
      ctx.lineWidth = grosor;
      ctx.stroke();
    }
  }

  // ------------------------------------------------------------------
  // Celda del robot delta
  // ------------------------------------------------------------------
  function iniciarDelta() {
    const marco = document.querySelector(".delta");
    const canvas = marco?.querySelector(".delta-lienzo");
    if (!canvas) return;
    const boton = marco.querySelector(".boton-pausa");
    const lectura = marco.querySelector(".delta-xyz");
    const etiquetas = {};
    marco.querySelectorAll(".llamada[data-ancla]").forEach((el) => (etiquetas[el.dataset.ancla] = el));

    // Medidas en mm, con z hacia arriba y el origen en el centro del marco superior.
    // Como el igus drylin: tres ejes lineales bajan inclinados desde los motores
    // (arriba, en las esquinas) hasta un soporte central. Cada carro sostiene un
    // par de varillas paralelas que llegan a la placa de la pinza.
    const R_MOTOR = 440;
    const INCLINACION = Math.PI / 4;
    const LARGO_EJE = 523;
    const VARILLA = 440;
    const R_PLACA = 45;
    const MEDIO_PAR = 22;
    const LARGO_DEDO = 82;
    const EJES = [90, 210, 330].map((grados) => {
      const a = (grados * Math.PI) / 180;
      const u = [Math.cos(a), Math.sin(a), 0];
      const motor = escalar(u, R_MOTOR);
      const dir = [-Math.cos(INCLINACION) * u[0], -Math.cos(INCLINACION) * u[1], -Math.sin(INCLINACION)];
      return { u, t: [-u[1], u[0], 0], motor, dir, fin: sumar(motor, escalar(dir, LARGO_EJE)) };
    });

    const PISO = -905;
    const BANDA = { z: -725, y: 100, x: 900, grosor: 60 };   // sale del cuadro por los dos lados
    const ZONA = { x0: -395, x1: -235 };                 // zona de disparo de la cámara
    const CAMARA = [-315, 0, -455];
    const CONTENEDOR = { x0: 95, x1: 265, y0: -350, y1: -190, arriba: -770, fondo: -890 };
    const BOTE = { ancho: 46, largo: 120, alto: 46 };     // acostado a lo ancho de la banda
    const Z_PASO = -525;                                   // altura de la placa al trasladar
    const Z_TOMA = BANDA.z + BOTE.alto + LARGO_DEDO - 30;  // los dedos abrazan el bote
    const CASA = [0, 0, Z_PASO];
    const SOLTAR = [(CONTENEDOR.x0 + CONTENEDOR.x1) / 2, -262, -600];
    const VEL_BANDA = 110;    // mm/s, más rápido que la banda real para que se vea
    const CADA = 3.2;         // s entre botes

    // Vista: girada y desde un poco arriba, sin perspectiva (como un dibujo técnico)
    const GIRO = (-9 * Math.PI) / 180;
    const ELEVACION = (20 * Math.PI) / 180;
    const cg = Math.cos(GIRO);
    const sg = Math.sin(GIRO);
    const ce = Math.cos(ELEVACION);
    const se = Math.sin(ELEVACION);
    let ancho = 0;
    let alto = 0;
    let escala = 1;
    let cx = 0;
    let cy = 0;
    let zonaContenedor = null;   // rectángulo del contenedor en pantalla
    let guias = [];              // líneas de las llamadas, en píxeles

    const proyectar = (p) => {
      const x = p[0] * cg - p[1] * sg;
      const fondo = p[0] * sg + p[1] * cg;
      return [cx + escala * x, cy - escala * (p[2] * ce + fondo * se)];
    };

    const ctx = prepararLienzo(canvas, (w, h) => {
      encuadrar(w, h);
      dibujar();
    });

    // Cinemática inversa: dónde va cada carro para que la placa quede en p.
    // Devuelve null si algún carro se saldría de su eje.
    function cinematica(p) {
      const carros = [];
      for (const eje of EJES) {
        const junta = sumar(p, escalar(eje.u, R_PLACA));
        const w = restar(eje.motor, junta);
        const b = producto(eje.dir, w);
        const disc = b * b - (producto(w, w) - VARILLA * VARILLA);
        if (disc < 0) return null;
        const s = -b - Math.sqrt(disc);
        if (s < 25 || s > LARGO_EJE - 25) return null;
        const carro = sumar(eje.motor, escalar(eje.dir, s));
        if (carro[2] < junta[2] + 60) return null;
        carros.push(carro);
      }
      return carros;
    }

    // Si un punto queda fuera de alcance, se usa el más cercano en la línea desde CASA
    function alcanzable(p) {
      if (cinematica(p)) return p;
      let dentro = 0;
      let fuera = 1;
      for (let i = 0; i < 12; i++) {
        const m = (dentro + fuera) / 2;
        if (cinematica(mezclar(CASA, p, m))) dentro = m;
        else fuera = m;
      }
      return mezclar(CASA, p, dentro);
    }

    // Estado
    let tcp = [...CASA];         // centro de la placa de la pinza
    let pinza = 0;               // 0 abierta, 1 cerrada
    let pinzaManual = 0;
    let botes = [];
    let sujetado = null;
    let reloj = 0;
    let proximoBote = CADA;
    let avanceBanda = 0;
    let modo = "auto";
    let objetivoManual = null;
    let salioEn = 0;
    let pasos = [];
    let paso = null;
    let entrada = sinMovimiento ? 1 : 0;   // barrido inicial que descubre el dibujo
    let ultimaLectura = -1;

    const nuevoBote = (x) => ({ x, y: -12 + Math.random() * 32, z: BANDA.z, estado: "banda", visto: false, reservado: false });

    if (sinMovimiento) {
      // Escena fija: un bote en la zona de la cámara, otro en la pinza y uno en el contenedor
      botes = [nuevoBote(-315), { ...nuevoBote(-40), visto: true }];
      botes.push({ x: SOLTAR[0] - 8, y: SOLTAR[1], z: CONTENEDOR.fondo + 2, estado: "contenedor" });
      tcp = [botes[1].x, botes[1].y, Z_TOMA];
      pinza = 1;
    } else {
      botes = [nuevoBote(-470)];
    }

    function sujetar(b) {
      b.estado = "pinza";
      b.dx = b.x - tcp[0];
      b.dy = b.y - tcp[1];
      b.dz = b.z - tcp[2];
      sujetado = b;
    }

    // Al soltar, el bote cae al contenedor, a la banda o al piso según dónde esté
    function soltar() {
      const b = sujetado;
      if (!b) return;
      sujetado = null;
      b.estado = "cae";
      b.vz = 0;
      if (b.x > CONTENEDOR.x0 && b.x < CONTENEDOR.x1 && b.y > CONTENEDOR.y0 && b.y < CONTENEDOR.y1) {
        b.destino = "contenedor";
        b.suelo = CONTENEDOR.fondo + 2;
      } else if (Math.abs(b.x) < BANDA.x && Math.abs(b.y) < BANDA.y) {
        b.destino = "banda";
        b.suelo = BANDA.z;
        b.visto = true;
        b.reservado = false;
      } else {
        b.destino = "piso";
        b.suelo = PISO;
      }
    }

    // Plan automático: una lista de movimientos con arranque y frenado suaves.
    // Cada paso va de donde está la pinza a un destino (que puede ir moviéndose,
    // como un bote en la banda) y puede abrir o cerrar la pinza.
    const ir = (destino, duracion, extra = {}) => ({ destino, duracion, ...extra });

    function planearToma(b) {
      b.reservado = true;
      const sobre = (z) => () => [b.x, b.y, z];
      pasos = [
        ir(sobre(Z_PASO), 0.6, { pinza: 0 }),
        ir(sobre(Z_TOMA), 0.35),
        ir(sobre(Z_TOMA), 0.22, { pinza: 1, alTerminar: () => sujetar(b) }),
        ir(() => [tcp[0], tcp[1], Z_PASO], 0.35, { fijo: true }),
        ir(() => SOLTAR, 0.75),
        ir(() => SOLTAR, 0.18, { pinza: 0, alTerminar: soltar }),
        ir(() => CASA, 0.6),
      ];
    }

    function elegirTrabajo() {
      if (sujetado) {
        pasos = [ir(() => SOLTAR, 0.8), ir(() => SOLTAR, 0.18, { pinza: 0, alTerminar: soltar }), ir(() => CASA, 0.6)];
        return;
      }
      const b = botes.find((o) => o.estado === "banda" && o.visto && !o.reservado && o.x > -290 && o.x < 90);
      if (b) planearToma(b);
      else if (Math.hypot(...restar(tcp, CASA)) > 3 || pinza > 0.01) pasos = [ir(() => CASA, 0.6, { pinza: 0 })];
    }

    function avanzarAuto(dt) {
      if (!paso && !pasos.length) elegirTrabajo();
      if (!paso) {
        paso = pasos.shift();
        if (!paso) return;
        paso.t = 0;
        paso.desde = [...tcp];
        paso.pinzaDesde = pinza;
        if (paso.fijo) {
          const fijo = paso.destino();
          paso.destino = () => fijo;
        }
      }
      paso.t += dt;
      const u = Math.min(1, paso.t / paso.duracion);
      const e = suave(u);
      tcp = mezclar(paso.desde, alcanzable(paso.destino()), e);
      if (paso.pinza !== undefined) pinza = paso.pinzaDesde + (paso.pinza - paso.pinzaDesde) * e;
      if (u >= 1) {
        const alTerminar = paso.alTerminar;
        paso = null;
        alTerminar?.();
      }
    }

    // Control manual: la pinza sigue al cursor y un clic la cierra o la abre
    function avanzarManual(dt) {
      if (objetivoManual) tcp = mezclar(tcp, alcanzable(objetivoManual), 1 - Math.exp(-dt / 0.09));
      else if (reloj - salioEn > 1) volverAuto();
      pinza += (pinzaManual - pinza) * (1 - Math.exp(-dt / 0.07));
      if (pinzaManual === 1 && !sujetado && pinza > 0.85) {
        const punta = tcp[2] - LARGO_DEDO;
        const b = botes.find(
          (o) => o.estado === "banda" && Math.abs(o.x - tcp[0]) < 40 && Math.abs(o.y - tcp[1]) < 50 &&
            punta < o.z + BOTE.alto + 20 && punta > o.z - 20
        );
        if (b) sujetar(b);
      }
    }

    function entrarManual() {
      modo = "manual";
      marco.dataset.modo = "manual";
      paso = null;
      pasos = [];
      pinzaManual = sujetado ? 1 : 0;
    }

    function volverAuto() {
      modo = "auto";
      marco.dataset.modo = "auto";
      paso = null;
      pasos = [];
      botes.forEach((b) => {
        if (b.estado === "banda") b.reservado = false;
      });
    }

    // Del cursor al mundo: se mueve en el plano vertical que pasa por el centro de
    // la banda. Si apunta al contenedor, la pinza va a soltar ahí.
    function desdePantalla(px, py) {
      const z = zonaContenedor;
      if (px > z.x0 && px < z.x1 && py > z.y0 && py < z.y1) return [...SOLTAR];
      const x = (px - cx) / (escala * cg);
      const altura = ((cy - py) / escala - x * sg * se) / ce;
      return [limitar(x, -270, 270), 0, limitar(altura, Z_TOMA - 5, -470)];
    }

    if (!sinMovimiento) {
      const conPuntero = (e) => e.pointerType !== "touch";
      canvas.addEventListener("pointermove", (e) => {
        if (!conPuntero(e)) return;
        if (modo !== "manual") entrarManual();
        objetivoManual = desdePantalla(e.offsetX, e.offsetY);
      });
      canvas.addEventListener("pointerleave", (e) => {
        if (!conPuntero(e)) return;
        objetivoManual = null;
        salioEn = reloj;
      });
      canvas.addEventListener("pointerdown", (e) => {
        if (!conPuntero(e) || e.button !== 0 || modo !== "manual") return;
        pinzaManual = pinzaManual ? 0 : 1;
        if (!pinzaManual) soltar();
      });
    }

    function actualizar(dt) {
      reloj += dt;
      if (entrada < 1) entrada = Math.min(1, entrada + dt / 1.3);

      // La banda se detiene mientras alguien controla el robot a mano
      const bandaCorre = modo === "auto";
      if (bandaCorre) {
        avanceBanda = (avanceBanda + VEL_BANDA * dt) % 70;
        if (reloj >= proximoBote) {
          botes.push(nuevoBote(-760));
          proximoBote = reloj + CADA;
        }
      }

      for (const b of botes) {
        if (b.estado === "banda") {
          if (bandaCorre) b.x += VEL_BANDA * dt;
          if (!b.visto && b.x > (ZONA.x0 + ZONA.x1) / 2) b.visto = true;
        } else if (b.estado === "pinza") {
          b.x = tcp[0] + b.dx;
          b.y = tcp[1] + b.dy;
          b.z = tcp[2] + b.dz;
        } else if (b.estado === "cae") {
          b.vz -= 3000 * dt;
          b.z += b.vz * dt;
          if (b.z <= b.suelo) {
            b.z = b.suelo;
            b.estado = b.destino;
            b.quieto = reloj;
          }
        }
      }

      // Se van los que salieron de la banda, los del piso y los más viejos del contenedor
      botes = botes.filter(
        (b) => !(b.estado === "banda" && b.x > 760) &&!(b.estado === "piso" && reloj - b.quieto > 1.2)
      );
      const enContenedor = botes.filter((b) => b.estado === "contenedor");
      if (enContenedor.length > 3) botes.splice(botes.indexOf(enContenedor[0]), 1);

      if (modo === "auto") avanzarAuto(dt);
      else avanzarManual(dt);

      if (reloj - ultimaLectura > 0.1) {
        ultimaLectura = reloj;
        escribirLectura();
      }
    }

    const numero = (v) => String(Math.round(v)).replace("-", "−");
    function escribirLectura() {
      if (lectura) lectura.textContent = `X ${numero(tcp[0])} · Y ${numero(tcp[1])} · Z ${numero(tcp[2])} mm`;
    }

    // Encuadre: escala y centro para que el marco, la banda y el contenedor quepan
    function encuadrar(w, h) {
      ancho = w;
      alto = h;
      escala = 1;
      cx = 0;
      cy = 0;
      const puntos = [
        ...EJES.map((e) => e.motor),
        ...EJES.map((e) => [e.motor[0], e.motor[1], PISO]),
        [CONTENEDOR.x0, CONTENEDOR.y0, PISO],
        [CAMARA[0] - 40, CAMARA[1], CAMARA[2]],
      ];
      const xs = puntos.map((p) => proyectar(p)[0]);
      const ys = puntos.map((p) => proyectar(p)[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      // Arriba queda libre para el recuadro de estado
      escala = Math.min((w * 0.84) / (x1 - x0), (h * 0.74) / (y1 - y0));
      cx = w * 0.52 - (escala * (x0 + x1)) / 2;
      cy = h * 0.575 - (escala * (y0 + y1)) / 2;

      const esquinas = [];
      for (const x of [CONTENEDOR.x0, CONTENEDOR.x1]) {
        for (const y of [CONTENEDOR.y0, CONTENEDOR.y1]) {
          for (const z of [CONTENEDOR.arriba, CONTENEDOR.fondo]) esquinas.push(proyectar([x, y, z]));
        }
      }
      zonaContenedor = {
        x0: Math.min(...esquinas.map((p) => p[0])) - 6,
        x1: Math.max(...esquinas.map((p) => p[0])) + 6,
        y0: Math.min(...esquinas.map((p) => p[1])) - 6,
        y1: Math.max(...esquinas.map((p) => p[1])) + 6,
      };
      colocarLlamadas();
    }

    // Llamadas de plano: punto en la pieza, línea en diagonal y luego horizontal
    const LLAMADAS = {
      robot: { ancla: () => EJES[0].motor, dx: 24, dy: -20, lado: "der" },
      camara: { ancla: () => [CAMARA[0], CAMARA[1], CAMARA[2] - 30], dx: -10, dy: 26, lado: "izq", largo: 8 },
      banda: { ancla: () => [-500, -BANDA.y, BANDA.z - BANDA.grosor], dx: 14, dy: 30, lado: "der" },
    };

    function colocarLlamadas() {
      guias = [];
      for (const [nombre, def] of Object.entries(LLAMADAS)) {
        const el = etiquetas[nombre];
        if (!el) continue;
        const [ax, ay] = proyectar(def.ancla());
        const codo = [ax + def.dx, ay + def.dy];
        const largo = def.largo ?? 12;
        const fin = [codo[0] + (def.lado === "izq" ? -largo : largo), codo[1]];
        el.classList.toggle("llamada--izq", def.lado === "izq");
        el.style.setProperty("--x", `${(fin[0] / ancho) * 100}%`);
        el.style.setProperty("--y", `${(fin[1] / alto) * 100}%`);
        guias.push([[ax, ay], codo, fin]);
      }
    }

    // Piezas del dibujo
    function linea3D(a, b, color, grosor = 1) {
      const p = proyectar(a);
      const q = proyectar(b);
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
      ctx.strokeStyle = color;
      ctx.lineWidth = grosor;
      ctx.stroke();
    }

    // Perfil de aluminio entre dos puntos (una barra con borde)
    function perfil(a, b, anchoMm, relleno = COLOR.perfil) {
      const p = proyectar(a);
      const q = proyectar(b);
      const largo = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const nx = (-(q[1] - p[1]) / largo) * ((anchoMm * escala) / 2);
      const ny = ((q[0] - p[0]) / largo) * ((anchoMm * escala) / 2);
      poligono(ctx, [[p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]], relleno, COLOR.acero, 0.8);
    }

    // Caja alineada a los ejes: se ven la cara de arriba, la de enfrente y la derecha
    function caja(x0, x1, y0, y1, z0, z1, rellenos, borde = COLOR.grafito, grosor = 1) {
      const P = (x, y, z) => proyectar([x, y, z]);
      poligono(ctx, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], rellenos[2], borde, grosor);
      poligono(ctx, [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], rellenos[1], borde, grosor);
      poligono(ctx, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], rellenos[0], borde, grosor);
    }

    // Pieza rectangular en pantalla, orientada como un eje (motores y carros)
    function bloque(centro, direccion, largoPx, anchoPx, relleno) {
      const p = proyectar(centro);
      const q = proyectar(sumar(centro, direccion));
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(ang);
      ctx.fillStyle = relleno;
      ctx.fillRect(-largoPx / 2, -anchoPx / 2, largoPx, anchoPx);
      ctx.restore();
    }

    function dibujarBote(b) {
      const a = BOTE.ancho / 2;
      const l = BOTE.largo / 2;
      caja(b.x - a, b.x + a, b.y - l, b.y + l, b.z, b.z + BOTE.alto, ["#f3e8cc", "#e6d6ad", "#d8c796"]);
      caja(b.x - 11, b.x + 11, b.y - l - 18, b.y - l, b.z + 12, b.z + 34, ["#dfe2e5", "#cdd1d5", "#bfc4c9"]);
    }

    const dentroDelContenedor = (b) =>
      b.x > CONTENEDOR.x0 && b.x < CONTENEDOR.x1 && b.y > CONTENEDOR.y0 && b.y < CONTENEDOR.y1 && b.z < BANDA.z - 10;

    function dibujarBanda() {
      const { z, y, x, grosor } = BANDA;
      for (const px of [-470, 470]) {
        for (const py of [-y + 15, y - 15]) linea3D([px, py, z - grosor], [px, py, PISO], COLOR.lineaFuerte, 1.2);
      }
      caja(-x, x, -y, y, z - grosor, z, [COLOR.blanco, "#e6e8eb", "#d9dcdf"]);

      // Tablillas que avanzan con la banda
      const P = (px, py) => proyectar([px, py, z]);
      ctx.save();
      poligono(ctx, [P(-x, -y), P(x, -y), P(x, y), P(-x, y)]);
      ctx.clip();
      for (let px = -x + avanceBanda; px < x; px += 70) linea3D([px, -y, z], [px, y, z], COLOR.linea, 1);
      ctx.restore();

      // Zona de disparo de la cámara
      ctx.setLineDash([4, 3]);
      poligono(ctx, [P(ZONA.x0, -y), P(ZONA.x1, -y), P(ZONA.x1, y), P(ZONA.x0, y)], "rgba(176, 141, 60, .13)", COLOR.oro, 1);
      ctx.setLineDash([]);
    }

    function dibujarContenedor() {
      const { x0, x1, y0, y1, arriba, fondo } = CONTENEDOR;
      const P = (x, y, z) => proyectar([x, y, z]);
      // Por dentro: fondo, pared de atrás y pared izquierda
      poligono(ctx, [P(x0, y0, fondo), P(x1, y0, fondo), P(x1, y1, fondo), P(x0, y1, fondo)], "#dfe2e5", COLOR.acero, 0.8);
      poligono(ctx, [P(x0, y1, fondo), P(x1, y1, fondo), P(x1, y1, arriba), P(x0, y1, arriba)], "#e9ebee", COLOR.acero, 0.8);
      poligono(ctx, [P(x0, y0, fondo), P(x0, y1, fondo), P(x0, y1, arriba), P(x0, y0, arriba)], "#e4e7ea", COLOR.acero, 0.8);
      botes.filter(dentroDelContenedor).forEach(dibujarBote);
      // Por fuera: pared derecha y pared de enfrente
      // Paredes de enfrente medio transparentes, para ver los botes que van cayendo
      poligono(ctx, [P(x1, y0, fondo), P(x1, y1, fondo), P(x1, y1, arriba), P(x1, y0, arriba)], "rgba(222, 225, 229, .6)", COLOR.grafito, 1);
      poligono(ctx, [P(x0, y0, fondo), P(x1, y0, fondo), P(x1, y0, arriba), P(x0, y0, arriba)], "rgba(236, 238, 241, .55)", COLOR.grafito, 1);
    }

    function dibujarCamara() {
      const [x, y, z] = CAMARA;
      const poste = EJES[1].motor;
      perfil([poste[0], poste[1], z + 30], [x, y, z + 30], 16);

      // Campo de visión hacia la zona de disparo
      const lente = proyectar([x, y, z - 30]);
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = "rgba(176, 141, 60, .6)";
      ctx.lineWidth = 1;
      for (const [px, py] of [[ZONA.x0, -BANDA.y], [ZONA.x1, -BANDA.y], [ZONA.x0, BANDA.y], [ZONA.x1, BANDA.y]]) {
        const q = proyectar([px, py, BANDA.z]);
        ctx.beginPath();
        ctx.moveTo(lente[0], lente[1]);
        ctx.lineTo(q[0], q[1]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      caja(x - 24, x + 24, y - 24, y + 24, z - 30, z + 40, ["#4a5056", "#33383d", "#26292d"], COLOR.grafito);
    }

    // Lo que "ve" la cámara: recuadro sobre el bote en la zona y su punto de agarre
    function dibujarDeteccion() {
      ctx.font = `500 ${Math.max(9, Math.round(escala * 22))}px ${FUENTE}`;
      for (const b of botes) {
        if (b.estado !== "banda") continue;
        const enZona = b.x > ZONA.x0 && b.x < ZONA.x1;
        if (!enZona && !b.visto) continue;
        const agarre = proyectar([b.x, b.y, b.z + BOTE.alto]);

        if (enZona) {
          const a = BOTE.ancho / 2 + 8;
          const l = BOTE.largo / 2 + 26;
          const esquinas = [[-a, -l], [a, -l], [a, l], [-a, l]].map(([dx, dy]) => proyectar([b.x + dx, b.y + dy, b.z + BOTE.alto]));
          const xs = esquinas.map((p) => p[0]);
          const ys = esquinas.map((p) => p[1]);
          const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys) - 4, Math.max(...ys) + 6];
          const c = 7;
          ctx.strokeStyle = COLOR.oro;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x0, y0 + c); ctx.lineTo(x0, y0); ctx.lineTo(x0 + c, y0);
          ctx.moveTo(x1 - c, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + c);
          ctx.moveTo(x1, y1 - c); ctx.lineTo(x1, y1); ctx.lineTo(x1 - c, y1);
          ctx.moveTo(x0 + c, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - c);
          ctx.stroke();
          ctx.fillStyle = COLOR.oroTinta;
          ctx.fillText(`X ${numero(b.x)} · Y ${numero(b.y)}`, x0, y0 - 5);
        }

        ctx.strokeStyle = COLOR.oro;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(agarre[0], agarre[1], 3.5, 0, Math.PI * 2);
        ctx.moveTo(agarre[0] - 8, agarre[1]); ctx.lineTo(agarre[0] + 8, agarre[1]);
        ctx.moveTo(agarre[0], agarre[1] - 8); ctx.lineTo(agarre[0], agarre[1] + 8);
        ctx.stroke();
      }
    }

    function dibujarRobot() {
      // Vigas del marco entre las esquinas de atrás y de los lados
      perfil(EJES[1].motor, EJES[0].motor, 26);
      perfil(EJES[2].motor, EJES[0].motor, 26);

      // Ejes inclinados, motores arriba y soporte central abajo, donde se unen
      for (const e of EJES) perfil(e.motor, e.fin, 26, "#dde1e5");
      for (const e of EJES) bloque(sumar(e.motor, escalar(e.dir, 22)), e.dir, Math.max(10, 52 * escala), Math.max(8, 40 * escala), COLOR.grafito);
      poligono(ctx, EJES.map((e) => proyectar(sumar(escalar(e.u, 92), [0, 0, e.fin[2] - 6]))), COLOR.grafito);

      const carros = cinematica(tcp);
      if (!carros) return;
      const juntas = EJES.map((e) => sumar(tcp, escalar(e.u, R_PLACA)));

      // Pares de varillas, carros y rótulas
      EJES.forEach((e, i) => {
        const par = escalar(e.t, MEDIO_PAR);
        linea3D(sumar(carros[i], par), sumar(juntas[i], par), COLOR.grafito, 1.3);
        linea3D(restar(carros[i], par), restar(juntas[i], par), COLOR.grafito, 1.3);
        bloque(carros[i], e.dir, Math.max(12, 44 * escala), Math.max(8, 28 * escala), COLOR.grafito);
      });

      // Placa, cuerpo de la pinza y bote sujetado
      poligono(ctx, juntas.map(proyectar), COLOR.blanco, COLOR.grafito, 1.2);
      caja(tcp[0] - 18, tcp[0] + 18, tcp[1] - 18, tcp[1] + 18, tcp[2] - 16, tcp[2], ["#eef0f2", "#d9dcdf", "#c9cdd1"]);
      if (sujetado) dibujarBote(sujetado);

      // Dedos blandos: se curvan hacia adentro al cerrar
      const lado = [cg, -sg, 0];
      ctx.strokeStyle = COLOR.oro;
      ctx.lineWidth = Math.max(2.5, 10 * escala);
      ctx.lineCap = "round";
      for (const s of [-1, 1]) {
        const raiz = proyectar(sumar(tcp, sumar(escalar(lado, s * 14), [0, 0, -16])));
        const abierto = BOTE.ancho / 2 + 3 + 16 * (1 - pinza);
        const punta = proyectar(sumar(tcp, sumar(escalar(lado, s * abierto), [0, 0, -LARGO_DEDO])));
        const control = proyectar(sumar(tcp, sumar(escalar(lado, s * (abierto + 16)), [0, 0, -LARGO_DEDO * 0.55])));
        ctx.beginPath();
        ctx.moveTo(raiz[0], raiz[1]);
        ctx.quadraticCurveTo(control[0], control[1], punta[0], punta[1]);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
    }

    function dibujarGuias() {
      const aparicion = sinMovimiento ? 1 : limitar((reloj - 1.25) / 0.4, 0, 1);
      if (!aparicion) return;
      ctx.globalAlpha = aparicion;
      for (const [ancla, codo, fin] of guias) {
        ctx.strokeStyle = COLOR.oro;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(ancla[0], ancla[1]);
        ctx.lineTo(codo[0], codo[1]);
        ctx.lineTo(fin[0], fin[1]);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ancla[0], ancla[1], 3.5, 0, Math.PI * 2);
        ctx.fillStyle = COLOR.blanco;
        ctx.fill();
        ctx.lineWidth = 1.75;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function dibujar() {
      if (!ancho) return;
      ctx.clearRect(0, 0, ancho, alto);
      ctx.save();
      const borde = alto * suave(entrada);
      if (entrada < 1) {
        ctx.beginPath();
        ctx.rect(0, 0, ancho, borde);
        ctx.clip();
      }

      // De atrás hacia adelante
      const atras = EJES[0].motor;
      perfil(atras, [atras[0], atras[1], PISO], 30);
      botes.filter((b) => b.estado === "piso").forEach(dibujarBote);
      dibujarBanda();
      botes.filter((b) => b.estado === "banda").sort((a, b) => b.y - a.y).forEach(dibujarBote);
      dibujarContenedor();
      botes.filter((b) => b.estado === "cae" && !dentroDelContenedor(b)).forEach(dibujarBote);
      dibujarCamara();
      dibujarDeteccion();
      dibujarRobot();
      for (const e of [EJES[1], EJES[2]]) perfil(e.motor, [e.motor[0], e.motor[1], PISO], 30);
      ctx.restore();

      // Línea dorada que barre el dibujo al aparecer
      if (entrada < 1) {
        ctx.fillStyle = COLOR.oro;
        ctx.globalAlpha = 1 - entrada;
        ctx.fillRect(0, borde - 1, ancho, 1.5);
        ctx.globalAlpha = 1;
      }
      dibujarGuias();
    }

    escribirLectura();
    if (!sinMovimiento) {
      crearBucle(marco, boton, (dt) => {
        actualizar(dt);
        dibujar();
      });
    }
  }

  // ------------------------------------------------------------------
  // Carrito con control de velocidad
  // ------------------------------------------------------------------
  function iniciarCarrito() {
    const panel = document.querySelector(".carrito");
    const canvas = panel?.querySelector(".carrito-lienzo");
    if (!canvas) return;
    const boton = panel.querySelector(".boton-pausa");

    // Cada motor es de primer orden con tiempo muerto, con su propio regulador
    // digital de Dahlin (T = 50 ms), como en el proyecto. Las constantes de aquí
    // son ilustrativas, no las que se midieron.
    const T = 0.05;
    const TAU = 0.3;
    const LAMBDA = 0.15;
    const a = Math.exp(-T / TAU);
    const q = Math.exp(-T / LAMBDA);
    const ganancia = (1 - q) / (1 - a);
    const MUESTRAS = 140;   // 7 s de historia en la gráfica

    const nuevoMotor = () => ({ w: 0, u1: 0, u2: 0, e1: 0, d: 0, golpe: 0, destello: 0, giro: 0 });

    function pasoMotor(m, ref) {
      const e = ref - m.w;
      const u = q * m.u1 + (1 - q) * m.u2 + ganancia * (e - a * m.e1);   // regulador de Dahlin
      m.w = a * m.w + (1 - a) * (m.u1 - m.d);                              // motor, con una muestra de retardo
      m.u2 = m.u1;
      m.u1 = u;
      m.e1 = e;
    }

    let ancho = 0;
    let alto = 0;
    let s = 1;                 // escala: el dibujo está pensado para un panel de 300 px
    let inicio = [0, 0];
    let meta = [0, 0];
    let arena = null;
    let grafica = null;
    let curvas = [];
    let granos = [];

    let izq;
    let der;
    let carro;
    let ref;
    let fase;
    let espera;
    let acumulado;
    let historia;
    let rastro;
    let velMax;

    const ctx = prepararLienzo(canvas, (w, h) => {
      encuadrar(w, h);
      if (sinMovimiento) simularCompleto();
      dibujar();
    });

    // La gráfica empieza debajo de la leyenda (HTML), que en alemán puede ocupar dos renglones
    const leyenda = panel.querySelector(".carrito-leyenda");
    function medirGrafica() {
      const abajo = leyenda ? leyenda.offsetTop + leyenda.offsetHeight : alto * 0.62 + 16;
      grafica = { x0: 16, x1: ancho - 16, y0: abajo + 20, y1: alto - 58 };
    }
    if (leyenda) {
      new ResizeObserver(() => {
        if (!ancho) return;
        medirGrafica();
        dibujar();
      }).observe(leyenda);
    }

    function reiniciar() {
      izq = nuevoMotor();
      der = nuevoMotor();
      carro = { x: inicio[0], y: inicio[1], rumbo: 0 };
      ref = 1;
      fase = "andar";
      espera = 0;
      acumulado = 0;
      historia = [];
      rastro = [[carro.x, carro.y]];
    }

    function encuadrar(w, h) {
      ancho = w;
      alto = h;
      s = Math.min(w / 300, h / 400) * 0.78;
      inicio = [w / 2, h * 0.5];
      meta = [w / 2, h * 0.18];
      velMax = (inicio[1] - meta[1]) / 4.2;
      arena = { x: w / 2 - 33 * s, y: h * 0.33, rx: 20 * s, ry: h * 0.045 };
      medirGrafica();

      // Curvas de nivel del terreno (el reto era un vehículo explorador de Marte)
      let semilla = 7;
      const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
      curvas = [];
      for (let i = 0; i < 6; i++) {
        const base = h * 0.06 + i * h * 0.1;
        const f1 = 0.012 + azar() * 0.01;
        const f2 = 0.03 + azar() * 0.02;
        const d1 = azar() * 6;
        curvas.push((x) => base + 7 * s * Math.sin(x * f1 + d1) + 3 * s * Math.sin(x * f2 + i));
      }
      granos = [];
      for (let i = 0; i < 90; i++) {
        const ang = azar() * Math.PI * 2;
        const r = Math.sqrt(azar());
        granos.push([arena.x + Math.cos(ang) * r * arena.rx, arena.y + Math.sin(ang) * r * arena.ry]);
      }
      reiniciar();
    }

    // Posición en pantalla de las ruedas de un lado (lado -1 izquierda, 1 derecha)
    const B = () => 64 * s;   // distancia entre ruedas izquierda y derecha
    function centroRuedas(lado) {
      const dx = (lado * B()) / 2;
      return [carro.x + dx * Math.cos(carro.rumbo), carro.y + dx * Math.sin(carro.rumbo)];
    }
    const enArena = ([x, y]) => ((x - arena.x) / arena.rx) ** 2 + ((y - arena.y) / arena.ry) ** 2 < 1;

    function actualizar(dt) {
      if (fase === "reiniciar") {
        espera += dt;
        if (espera > 0.35) reiniciar();
        return;
      }

      // Perturbaciones: arena bajo las ruedas izquierdas y "golpes" del clic
      for (const [m, lado] of [[izq, -1], [der, 1]]) {
        m.golpe = Math.max(0, m.golpe - dt);
        m.destello = Math.max(0, m.destello - dt * 1.6);
        m.d = (enArena(centroRuedas(lado)) ? 0.4 : 0) + (m.golpe > 0 ? 0.5 : 0);
      }

      // El regulador corre cada T; el carrito se mueve en cada cuadro
      acumulado += dt;
      while (acumulado >= T) {
        acumulado -= T;
        pasoMotor(izq, ref);
        pasoMotor(der, ref);
        historia.push([izq.w, der.w, ref]);
        if (historia.length > MUESTRAS) historia.shift();
      }

      const v = (velMax * (izq.w + der.w)) / 2;
      carro.rumbo += ((velMax * (izq.w - der.w)) / B()) * dt;
      carro.x += v * Math.sin(carro.rumbo) * dt;
      carro.y -= v * Math.cos(carro.rumbo) * dt;
      izq.giro += velMax * izq.w * dt;
      der.giro += velMax * der.w * dt;
      const ultimo = rastro[rastro.length - 1];
      if (Math.hypot(carro.x - ultimo[0], carro.y - ultimo[1]) > 2) rastro.push([carro.x, carro.y]);

      // Frena un poco antes, para que el centro del carrito se detenga sobre la meta
      if (fase === "andar" && carro.y <= meta[1] + velMax * (LAMBDA + 2 * T)) {
        fase = "frenar";
        ref = 0;
      } else if (fase === "frenar" && izq.w < 0.02 && der.w < 0.02) {
        fase = "esperar";
        espera = 0;
      } else if (fase === "esperar") {
        espera += dt;
        if (espera > 1.4) {
          fase = "reiniciar";
          espera = 0;
        }
      }
    }

    // Con "reducir movimiento": se simula todo el recorrido y se dibuja el final
    function simularCompleto() {
      reiniciar();
      for (let i = 0; i < 600 && fase !== "esperar"; i++) actualizar(1 / 60);
    }

    // Un clic perturba las ruedas del lado donde se hizo
    canvas.addEventListener("pointerdown", (e) => {
      if (sinMovimiento || fase !== "andar") return;
      const m = e.offsetX < carro.x ? izq : der;
      m.golpe = 0.6;
      m.destello = 1;
    });

    function dibujarCarro() {
      const bw = 52 * s;
      const bl = 78 * s;
      const rw = 12 * s;
      const rl = 24 * s;
      ctx.save();
      ctx.translate(carro.x, carro.y);
      ctx.rotate(carro.rumbo);

      // Ruedas con su dibujo de llanta, que avanza según la velocidad de su motor
      for (const [m, lado] of [[izq, -1], [der, 1]]) {
        for (const pos of [-1, 1]) {
          const x = (lado * B()) / 2 - rw / 2;
          const y = pos * bl * 0.3 - rl / 2;
          ctx.fillStyle = COLOR.grafito;
          ctx.fillRect(x, y, rw, rl);
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, rw, rl);
          ctx.clip();
          ctx.strokeStyle = "#5b6167";
          ctx.lineWidth = 1;
          const paso = 5 * s;
          for (let k = -paso + (m.giro % paso); k < rl + paso; k += paso) {
            ctx.beginPath();
            ctx.moveTo(x, y + rl - k);
            ctx.lineTo(x + rw, y + rl - k);
            ctx.stroke();
          }
          ctx.restore();
        }
        if (m.destello > 0) {
          ctx.strokeStyle = `rgba(176, 141, 60, ${m.destello})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse((lado * B()) / 2, 0, rw * 1.6, bl * 0.62, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Chasis, Arduino, puente H y módulo Bluetooth
      ctx.fillStyle = COLOR.blanco;
      ctx.strokeStyle = COLOR.grafito;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bl / 2, bw, bl, 6 * s);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = COLOR.acero;
      ctx.lineWidth = 1;
      ctx.strokeRect(-bw * 0.32, -bl * 0.02, bw * 0.64, bl * 0.4);
      ctx.strokeRect(-bw * 0.1, bl * 0.36, bw * 0.2, bl * 0.06);
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        ctx.moveTo(-bw * 0.24 + k * bw * 0.09, bl * 0.03);
        ctx.lineTo(-bw * 0.24 + k * bw * 0.09, bl * 0.07);
        ctx.stroke();
      }
      ctx.strokeRect(-bw * 0.22, -bl * 0.4, bw * 0.44, bl * 0.24);
      for (let k = 1; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(-bw * 0.22 + k * bw * 0.11, -bl * 0.4);
        ctx.lineTo(-bw * 0.22 + k * bw * 0.11, -bl * 0.16);
        ctx.stroke();
      }
      ctx.strokeRect(bw * 0.12, -bl * 0.1, bw * 0.16, bl * 0.05);
      // Frente
      ctx.fillStyle = COLOR.oro;
      ctx.beginPath();
      ctx.moveTo(-5 * s, -bl / 2 - 3 * s);
      ctx.lineTo(5 * s, -bl / 2 - 3 * s);
      ctx.lineTo(0, -bl / 2 - 9 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function dibujarGrafica() {
      const { x0, x1, y0, y1 } = grafica;
      const yDe = (v) => y1 - (v / 1.3) * (y1 - y0);
      ctx.strokeStyle = COLOR.lineaFuerte;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 4);
      ctx.lineTo(x0, y1);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // Cada muestra se mantiene 50 ms (escalones), como en un control digital
      const trazar = (indice, color, guiones, grosor) => {
        if (historia.length < 2) return;
        const dx = (x1 - x0) / (MUESTRAS - 1);
        const xi = (i) => x1 - (historia.length - 1 - i) * dx;
        ctx.strokeStyle = color;
        ctx.lineWidth = grosor;
        ctx.setLineDash(guiones);
        ctx.beginPath();
        ctx.moveTo(xi(0), yDe(historia[0][indice]));
        for (let i = 1; i < historia.length; i++) {
          ctx.lineTo(xi(i), yDe(historia[i - 1][indice]));
          ctx.lineTo(xi(i), yDe(historia[i][indice]));
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };
      trazar(2, COLOR.oro, [3, 3], 1.25);
      trazar(1, COLOR.acero, [4, 3], 1.6);
      trazar(0, COLOR.grafito, [], 1.6);

      ctx.fillStyle = COLOR.acero;
      ctx.font = `500 11px ${FUENTE}`;
      ctx.fillText("RPM", x0 + 4, y0 + 2);
      ctx.fillText("T = 50 ms", x0, y1 + 16);
    }

    function dibujar() {
      if (!ancho) return;
      ctx.clearRect(0, 0, ancho, alto);
      ctx.globalAlpha = fase === "reiniciar" ? 1 - limitar(espera / 0.35, 0, 1) : 1;

      // Terreno, arena, camino previsto y meta
      ctx.strokeStyle = COLOR.linea;
      ctx.lineWidth = 1;
      for (const curva of curvas) {
        ctx.beginPath();
        for (let x = 0; x <= ancho; x += 6) {
          const y = curva(x);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(107, 113, 119, .55)";
      for (const [x, y] of granos) ctx.fillRect(x, y, 1.4, 1.4);

      ctx.strokeStyle = COLOR.lineaFuerte;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(inicio[0], inicio[1]);
      ctx.lineTo(meta[0], meta[1]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = COLOR.oro;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(meta[0], meta[1], 9, 0, Math.PI * 2);
      ctx.moveTo(meta[0] - 15, meta[1]);
      ctx.lineTo(meta[0] + 15, meta[1]);
      ctx.moveTo(meta[0], meta[1] - 15);
      ctx.lineTo(meta[0], meta[1] + 15);
      ctx.stroke();

      // Recorrido real
      ctx.strokeStyle = COLOR.acero;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      rastro.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();

      dibujarCarro();
      ctx.globalAlpha = 1;

      // Separación entre la pista y la gráfica
      ctx.strokeStyle = COLOR.linea;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, alto * 0.62 - 10);
      ctx.lineTo(ancho, alto * 0.62 - 10);
      ctx.stroke();
      dibujarGrafica();
    }

    if (!sinMovimiento) {
      crearBucle(panel, boton, (dt) => {
        actualizar(dt);
        dibujar();
      });
    }
  }

  // ------------------------------------------------------------------
  // Red industrial: del gabinete a la nube y a la página web
  // ------------------------------------------------------------------
  // Dibujo genérico, no el sistema de una empresa. Paquetes de datos salen de un
  // PLC, un PC industrial y un gateway (que recibe datos seriales RS-232 y los
  // convierte a Ethernet), pasan por el switch, suben a la nube y la página los
  // grafica. Todo se dibuja en un espacio de 400 × 300 unidades que se escala.
  function iniciarRed() {
    const panel = document.querySelector(".red");
    const canvas = panel?.querySelector(".red-lienzo");
    if (!canvas) return;
    const boton = panel.querySelector(".boton-pausa");
    const W = 400;

    const TEXTOS = {
      en: { gabinete: "Control cabinet", nube: "Cloud backend", datos: "Live data", pasarela: "Gateway" },
      de: { gabinete: "Schaltschrank", nube: "Cloud-Backend", datos: "Live-Daten", pasarela: "Gateway" },
    };
    const texto = (clave) => (TEXTOS[document.documentElement.lang] || TEXTOS.en)[clave];

    // Rutas de los paquetes. Por dentro de los ductos no se ven los cables, pero
    // los paquetes sí, para seguir el camino completo.
    const SUBIDA = [[118, 104], [118, 128], [136, 128], [136, 230], [214, 230], [244, 230], [244, 146], [244, 132]];
    const RUTAS = {
      plc: { puntos: [[47, 112], [47, 128], [94, 128], [94, 104], ...SUBIDA] },
      ipc: { puntos: [[80, 144], [80, 128], [110, 128], [110, 104], ...SUBIDA] },
      // Entra por abajo como dato serial y desde el gateway sigue como Ethernet
      gw: { puntos: [[26, 300], [26, 200], [46, 200], [46, 184], [46, 152], [46, 128], [102, 128], [102, 104], ...SUBIDA], cambio: 4 },
    };
    for (const ruta of Object.values(RUTAS)) {
      ruta.largos = [0];
      for (let i = 1; i < ruta.puntos.length; i++) {
        const [a, b] = [ruta.puntos[i - 1], ruta.puntos[i]];
        ruta.largos.push(ruta.largos[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
      }
      ruta.total = ruta.largos[ruta.largos.length - 1];
    }

    function enRuta(ruta, d) {
      let i = 1;
      while (i < ruta.largos.length - 1 && ruta.largos[i] < d) i++;
      const [a, b] = [ruta.puntos[i - 1], ruta.puntos[i]];
      const u = (d - ruta.largos[i - 1]) / (ruta.largos[i] - ruta.largos[i - 1] || 1);
      return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, tramo: i - 1 };
    }

    // Estado
    let paquetes = [];
    let proximo = 0;
    const puertos = [0, 0, 0, 0];      // luz de cada puerto del switch
    let luzServidor = 0;
    let luzBase = 0;
    let luzPasarela = 0;
    let reloj = 0;
    const filas = [
      { id: "plc", nombre: "PLC", nivel: 0.6, objetivo: 0.6, luz: 0 },
      { id: "ipc", nombre: "IPC", nivel: 0.4, objetivo: 0.4, luz: 0 },
      { id: "gw", nombre: null, nivel: 0.75, objetivo: 0.75, luz: 0 },
    ];
    const valores = [];
    for (let i = 0, v = 0.5; i < 26; i++) {
      v = limitar(v + (Math.random() - 0.5) * 0.22 + (0.55 - v) * 0.12, 0.12, 0.9);
      valores.push(v);
    }
    let corrimiento = 0;                // la gráfica se recorre un paso cuando llega un dato

    function llega(fuente) {
      const ultimo = valores[valores.length - 1];
      valores.push(limitar(ultimo + (Math.random() - 0.5) * 0.24 + (0.55 - ultimo) * 0.12, 0.12, 0.9));
      valores.shift();
      corrimiento = 1;
      const fila = filas.find((f) => f.id === fuente);
      fila.objetivo = 0.25 + Math.random() * 0.7;
      fila.luz = 1;
    }

    function actualizar(dt) {
      reloj += dt;
      if (reloj >= proximo && paquetes.length < 14) {
        const r = Math.random();
        const fuente = r < 0.4 ? "gw" : r < 0.72 ? "plc" : "ipc";
        paquetes.push({ fuente, d: 0 });
        proximo = reloj + 0.45 + Math.random() * 0.35;
      }

      for (const p of paquetes) {
        p.d += 115 * dt;
        const { x, y } = enRuta(RUTAS[p.fuente], p.d);
        if (y > 99 && y < 109 && x > 88 && x < 126) puertos[limitar(Math.round((x - 94) / 8), 0, 3)] = 1;
        if (x > 214 && x < 274 && y > 188 && y < 248) luzServidor = 1;
        if (p.fuente === "gw" && y > 146 && y < 190 && x < 60) luzPasarela = 1;
      }
      paquetes = paquetes.filter((p) => {
        if (p.d < RUTAS[p.fuente].total) return true;
        llega(p.fuente);
        luzBase = 1;
        return false;
      });

      const apagar = Math.exp(-dt / 0.18);
      for (let i = 0; i < 4; i++) puertos[i] *= apagar;
      luzServidor *= apagar;
      luzBase *= Math.exp(-dt / 0.3);
      luzPasarela *= apagar;
      corrimiento *= Math.exp(-dt / 0.12);
      for (const f of filas) {
        f.nivel += (f.objetivo - f.nivel) * (1 - Math.exp(-dt / 0.25));
        f.luz *= Math.exp(-dt / 0.35);
      }
    }

    // Ayudas de dibujo en unidades del dibujo
    const ctx = prepararLienzo(canvas, () => dibujar());

    function caja(x, y, w, h, relleno, borde, grosor = 1) {
      ctx.fillStyle = relleno;
      ctx.fillRect(x, y, w, h);
      if (borde) {
        ctx.strokeStyle = borde;
        ctx.lineWidth = grosor;
        ctx.strokeRect(x, y, w, h);
      }
    }

    function trazo(puntos, color = COLOR.grafito, grosor = 1.1) {
      ctx.strokeStyle = color;
      ctx.lineWidth = grosor;
      ctx.beginPath();
      puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }

    const luz = (encendida) => (encendida > 0.05 ? `rgba(176, 141, 60, ${0.35 + 0.65 * encendida})` : COLOR.lineaFuerte);

    function letra(tam, peso = 500) {
      ctx.font = `${peso} ${tam}px ${FUENTE}`;
    }

    // Ducto ranurado (canaleta) horizontal o vertical
    function ducto(x, y, w, h) {
      caja(x, y, w, h, "#e3e6e9", COLOR.acero, 0.5);
      ctx.strokeStyle = COLOR.acero;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      if (w > h) {
        for (let i = x + 4; i < x + w - 1; i += 5) {
          ctx.moveTo(i, y); ctx.lineTo(i, y + 2.5);
          ctx.moveTo(i, y + h); ctx.lineTo(i, y + h - 2.5);
        }
      } else {
        for (let j = y + 4; j < y + h - 1; j += 5) {
          ctx.moveTo(x, j); ctx.lineTo(x + 2.5, j);
          ctx.moveTo(x + w, j); ctx.lineTo(x + w - 2.5, j);
        }
      }
      ctx.stroke();
    }

    function dibujarGabinete() {
      // Gabinete con la puerta abierta: marco, bisagras, manija y placa de montaje
      caja(9, 56, 3, 14, COLOR.grafito);
      caja(9, 240, 3, 14, COLOR.grafito);
      caja(150, 140, 3, 22, COLOR.grafito);
      caja(12, 36, 138, 240, COLOR.blanco, COLOR.grafito, 1.6);
      caja(18, 42, 126, 228, "#eceef0", COLOR.linea, 0.8);

      // Rieles DIN
      for (const y of [92, 163, 229]) caja(30, y, 102, 5, "#c9ced3", COLOR.acero, 0.4);

      // Cables visibles (los que salen de los módulos hacia los ductos)
      for (const x of [94, 102, 110, 118]) trazo([[x, 107], [x, 122]]);
      trazo([[47, 116], [47, 122]]);
      trazo([[46, 148], [46, 134]]);
      trazo([[80, 144], [80, 134]]);
      trazo([[46, 184], [46, 194]]);

      // Canaletas alrededor y entre rieles
      ducto(22, 46, 118, 12);
      ducto(22, 58, 8, 206);
      ducto(132, 58, 8, 206);
      ducto(30, 122, 102, 12);
      ducto(30, 194, 102, 12);

      // Riel 1: PLC, tres módulos de E/S y el switch industrial
      caja(34, 70, 26, 46, COLOR.grafito);
      caja(38, 75, 8, 5, "#3a3f44");
      ctx.fillStyle = `rgba(176, 141, 60, ${0.75 + 0.25 * Math.sin(reloj * 3)})`;
      ctx.fillRect(50, 76, 3, 3);
      caja(44, 108, 6, 5, "#5b6167");
      for (let m = 0; m < 3; m++) {
        const x = 63 + m * 8;
        caja(x, 72, 6, 42, COLOR.blanco, COLOR.acero, 0.6);
        for (let l = 0; l < 4; l++) {
          const encendida = Math.sin(reloj * (1.3 + m * 0.7) + l * 2.1 + m) > 0.35;
          ctx.fillStyle = encendida ? COLOR.oro : COLOR.linea;
          ctx.fillRect(x + 2, 77 + l * 5, 2, 2);
        }
        for (let l = 0; l < 3; l++) {
          ctx.fillStyle = COLOR.lineaFuerte;
          ctx.fillRect(x + 2, 100 + l * 4, 2, 2);
        }
      }
      caja(88, 72, 38, 42, COLOR.blanco, COLOR.grafito, 1);
      caja(88, 72, 38, 6, COLOR.grafito);
      for (let i = 0; i < 4; i++) {
        const x = 91 + i * 8;
        ctx.fillStyle = luz(puertos[i]);
        ctx.fillRect(x + 1, 88, 4, 3);
        caja(x, 98, 6, 7, "#33383d");
        caja(x + 2, 104, 2, 1.5, COLOR.blanco);
      }

      // Riel 2: gateway (RS-232 → Ethernet), PC industrial, fuente de 24 V e interruptor
      caja(34, 144, 24, 44, COLOR.blanco, COLOR.grafito, 1);
      caja(43, 147, 6, 6, "#33383d");
      ctx.fillStyle = "#33383d";
      ctx.beginPath();
      ctx.moveTo(40, 176); ctx.lineTo(52, 176); ctx.lineTo(50.5, 182); ctx.lineTo(41.5, 182);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = luz(luzPasarela);
      ctx.fillRect(38, 160, 3, 3);
      ctx.fillStyle = COLOR.lineaFuerte;
      ctx.fillRect(38, 166, 3, 3);

      caja(62, 144, 36, 44, "#d9dcdf", COLOR.grafito, 1);
      ctx.strokeStyle = COLOR.acero;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let x = 66; x < 96; x += 3) {
        ctx.moveTo(x, 152); ctx.lineTo(x, 182);
      }
      ctx.stroke();
      caja(77, 144, 6, 4, "#33383d");

      caja(102, 144, 18, 44, COLOR.blanco, COLOR.acero, 0.8);
      letra(5.5, 600);
      ctx.fillStyle = COLOR.acero;
      ctx.fillText("24V", 104.5, 168);
      ctx.fillStyle = COLOR.oro;
      ctx.fillRect(109, 150, 3, 3);
      caja(122, 146, 7, 40, COLOR.blanco, COLOR.acero, 0.8);
      caja(123.5, 160, 4, 8, COLOR.grafito);

      // Riel 3: clemas
      for (let x = 32, i = 0; x < 130; x += 4, i++) {
        caja(x, 216, 4, 30, i % 7 === 6 ? "#e2c26b" : i % 2 ? "#e2e5e8" : "#d3d7db", COLOR.acero, 0.3);
      }

      // Prensaestopas abajo y cable serial que viene de la máquina
      for (const x of [26, 64, 100]) caja(x - 4, 276, 8, 4, COLOR.acero);
      trazo([[26, 276], [26, 300]], COLOR.grafito, 1.3);
      letra(9);
      ctx.fillStyle = COLOR.acero;
      ctx.fillText("RS-232", 32, 294);

      letra(11, 600);
      ctx.fillStyle = COLOR.grafito;
      ctx.fillText(texto("gabinete"), 12, 28);
    }

    function dibujarNube() {
      // Cable Ethernet del switch a la nube (sale por el costado del gabinete)
      trazo([[140, 230], [214, 230]], COLOR.grafito, 1.4);
      letra(9);
      ctx.fillStyle = COLOR.acero;
      ctx.fillText("Ethernet", 154, 225);

      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = COLOR.acero;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(194, 162, 194, 126, 10);
      ctx.stroke();
      ctx.setLineDash([]);
      letra(10, 600);
      ctx.fillStyle = COLOR.grafito;
      ctx.fillText(texto("nube"), 282, 180);

      // Servidor con la API: tres unidades de rack
      for (let u = 0; u < 3; u++) {
        const y = 190 + u * 20;
        caja(214, y, 60, 16, COLOR.blanco, COLOR.grafito, 1);
        ctx.strokeStyle = COLOR.lineaFuerte;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let x = 240; x < 262; x += 3) {
          ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 12);
        }
        ctx.stroke();
        ctx.fillStyle = luz(u === 0 ? luzServidor : u === 1 ? luzServidor * 0.6 : 0.4);
        ctx.fillRect(266, y + 6, 4, 4);
      }
      letra(8, 600);
      ctx.fillStyle = COLOR.grafito;
      ctx.fillText("API", 219, 201);

      // Base de datos
      trazo([[274, 218], [302, 218]], COLOR.grafito, 1);
      const [cx, rx, ry, arriba, abajo] = [324, 22, 6, 200, 244];
      ctx.fillStyle = COLOR.blanco;
      ctx.strokeStyle = COLOR.grafito;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, abajo, rx, ry, 0, 0, Math.PI);
      ctx.lineTo(cx - rx, arriba);
      ctx.ellipse(cx, arriba, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, arriba, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = luzBase > 0.05 ? `rgba(226, 194, 107, ${luzBase})` : COLOR.blanco;
      ctx.fill();
      ctx.stroke();
      for (const y of [215, 229]) {
        ctx.beginPath();
        ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
        ctx.stroke();
      }
      letra(8, 600);
      ctx.fillStyle = COLOR.grafito;
      ctx.fillText("DB", cx - 6, 240);

      // Enlace de la nube a la página
      trazo([[244, 190], [244, 146]], COLOR.grafito, 1.2);
    }

    function dibujarNavegador() {
      ctx.fillStyle = COLOR.blanco;
      ctx.strokeStyle = COLOR.grafito;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(182, 12, 208, 134, 6);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(182, 12, 208, 134, 6);
      ctx.clip();
      caja(182, 12, 208, 16, "#eceef0");
      ctx.restore();
      trazo([[182, 28], [390, 28]], COLOR.linea, 1);
      for (const x of [191, 199, 207]) {
        ctx.fillStyle = COLOR.lineaFuerte;
        ctx.beginPath();
        ctx.arc(x, 20, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = COLOR.blanco;
      ctx.beginPath();
      ctx.roundRect(220, 15.5, 150, 9, 4.5);
      ctx.fill();
      letra(7);
      ctx.fillStyle = COLOR.acero;
      ctx.fillText("/dashboard", 226, 22.5);

      // Gráfica de los datos que van llegando
      const [x0, x1, y0, y1] = [194, 296, 48, 134];
      letra(9, 600);
      ctx.fillStyle = COLOR.grafito;
      ctx.fillText(texto("datos"), x0, 41);
      ctx.setLineDash([2, 3]);
      for (const f of [0.25, 0.5, 0.75]) trazo([[x0, y0 + (y1 - y0) * f], [x1, y0 + (y1 - y0) * f]], COLOR.linea, 0.8);
      ctx.setLineDash([]);
      trazo([[x0, y0], [x0, y1], [x1, y1]], COLOR.lineaFuerte, 1);

      const paso = (x1 - x0) / (valores.length - 2);
      const px = (i) => x0 + (i - 1 + corrimiento) * paso;
      const py = (v) => y1 - v * (y1 - y0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0 - 4, x1 - x0, y1 - y0 + 4);
      ctx.clip();
      ctx.beginPath();
      valores.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
      ctx.lineTo(px(valores.length - 1), y1);
      ctx.lineTo(px(0), y1);
      ctx.closePath();
      ctx.fillStyle = "rgba(176, 141, 60, .12)";
      ctx.fill();
      ctx.beginPath();
      valores.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
      ctx.strokeStyle = COLOR.oro;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
      const ultimo = valores[valores.length - 1];
      ctx.beginPath();
      ctx.arc(px(valores.length - 1), py(ultimo), 2.6, 0, Math.PI * 2);
      ctx.fillStyle = COLOR.oro;
      ctx.fill();

      // Equipos: nombre, luz de dato recibido y nivel
      filas.forEach((f, i) => {
        const y = 50 + i * 30;
        ctx.fillStyle = luz(f.luz);
        ctx.beginPath();
        ctx.arc(310, y - 3, 2.6, 0, Math.PI * 2);
        ctx.fill();
        letra(9, 500);
        ctx.fillStyle = COLOR.grafito;
        ctx.fillText(f.nombre || texto("pasarela"), 316, y);
        caja(308, y + 6, 72, 4, COLOR.linea);
        caja(308, y + 6, 72 * f.nivel, 4, COLOR.grafito);
      });
    }

    function dibujarPaquetes() {
      for (const p of paquetes) {
        const ruta = RUTAS[p.fuente];
        const { x, y, tramo } = enRuta(ruta, p.d);
        const serial = ruta.cambio !== undefined && tramo < ruta.cambio;
        ctx.lineWidth = 1;
        ctx.strokeStyle = COLOR.blanco;
        if (serial) {
          // Dato serial: punto redondo; después del gateway, trama Ethernet cuadrada
          ctx.beginPath();
          ctx.arc(x, y, 2.4, 0, Math.PI * 2);
          ctx.fillStyle = COLOR.oroTinta;
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = COLOR.oro;
          ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
          ctx.strokeRect(x - 2.5, y - 2.5, 5, 5);
        }
      }
    }

    function dibujar() {
      const ancho = canvas.clientWidth;
      const alto = canvas.clientHeight;
      if (!ancho) return;
      ctx.clearRect(0, 0, ancho, alto);
      ctx.save();
      const k = ancho / W;
      ctx.scale(k, k);
      dibujarGabinete();
      dibujarNube();
      dibujarNavegador();
      dibujarPaquetes();
      ctx.restore();
    }

    // Cambiar de idioma o terminar de cargar la fuente vuelve a dibujar los textos
    new MutationObserver(dibujar).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    document.fonts?.ready.then(dibujar);

    if (sinMovimiento) {
      // Imagen fija: unos segundos simulados para que haya paquetes en camino
      for (let i = 0; i < 200; i++) actualizar(1 / 30);
      dibujar();
    } else {
      crearBucle(panel, boton, (dt) => {
        actualizar(dt);
        dibujar();
      });
    }
  }

  iniciarDelta();
  iniciarCarrito();
  iniciarRed();
})();
