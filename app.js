(() => {
  const API_URL = "https://script.google.com/macros/s/AKfycbyohjebbpjsJn31An2zqNojOaGnazolChaOMM8mLilLomEswKk1DE8IvFyRqAG9b9mP/exec";
  const i18n = window.I18N;
  const mascotUI = window.MascotUI;
  const chartsUI = window.ChartsUI;

  const tg = window.Telegram && Telegram.WebApp ? Telegram.WebApp : null;
  if (tg) {
    tg.ready();
    tg.expand();
    if (tg.setHeaderColor) tg.setHeaderColor("#0b1120");
    if (tg.setBackgroundColor) tg.setBackgroundColor("#0b1120");
  }

  function haptico(tipo = "light") {
    try {
      if (tg && tg.HapticFeedback) {
        if (tipo === "ok") tg.HapticFeedback.notificationOccurred("success");
        else tg.HapticFeedback.impactOccurred(tipo);
      }
    } catch (e) {}
  }

  const GOOGLE_CAL_COLORS = {
    "1": "#7986cb", "LAVENDER": "#7986cb",
    "2": "#33b679", "SAGE": "#33b679",
    "3": "#8e24aa", "GRAPE": "#8e24aa",
    "4": "#e67c73", "FLAMINGO": "#e67c73",
    "5": "#f6bf26", "BANANA": "#f6bf26",
    "6": "#f4511e", "TANGERINE": "#f4511e",
    "7": "#039be5", "PEACOCK": "#039be5",
    "8": "#616161", "GRAPHITE": "#616161",
    "9": "#3f51b5", "BLUEBERRY": "#3f51b5",
    "10": "#0b8043", "BASIL": "#0b8043",
    "11": "#d50000", "TOMATO": "#d50000"
  };

  const NO_VACACIONES = new Set(["LIBRE", "GL", "", "V", "PV", "AV", "AR", "P0", "CG", "HS"]);
  const CODIGOS_GUARDIA = new Set(["D", "N", "DS", "NS", "DC", "NC", "RN", "RD", "NE", "DE", "FO", "JI"]);
  const CODIGOS_NO_GUARDIA = new Set(["CG", "LIBRE", "GL", "", "V", "PV", "AV", "AR", "P0"]);
  const CODIGOS_CON_OBS = new Set(["CG", "DC", "NC"]);
  const HORAS_P0_RAPIDAS = [0, 2, 4, 6, 12];
  const TAB_INDEX = { cuadrante: 0, resumen: 1, cambios: 2 };
  let tabActualIdx = 0;

  const hoy = new Date();
  let vistaAnio = hoy.getFullYear();
  let vistaMes = hoy.getMonth() + 1;
  let diasActuales = {};
  let configTurnos = {};
  let codigosLista = ["D", "N", "DS", "NS", "DC", "NC", "RN", "RD", "NE", "DE", "FO", "JI", "CG", "V", "PV", "AV", "AR", "P0", "GL", "LIBRE"];
  let proximasGlobal = [];
  let ultimosCambiosGlobal = [];
  let fechaSeleccionada = null;
  let turnoSeleccionado = "LIBRE";
  let ultimaCambiada = null;
  let propuestaActualTexto = "";

  let codigoPendienteObs = null;
  let horasP0Seleccionadas = 0;

  const cacheMeses = {};
  const cargandoAnio = {};
  const solicitudesMes = new Map();
  let revisionCache = 0;
  let secuenciaVista = 0;

  // Todas las lecturas comparten petición por mes y versión del estado.
  // Q03: exclusión de escrituras concurrentes desde esta interfaz.
  // Q03: persistencia local de la identidad de escritura.
  const CLAVE_OPERACION_Q03 = "KUADRANT_OPERACION_V1";

  function leerOperacionLocalQ03() {
    const raw = localStorage.getItem(CLAVE_OPERACION_Q03);
    if (raw === null) return null;

    const r = JSON.parse(raw);

    if (!r ||
        !["guardar", "rango", "deshacer"].includes(r.action) ||
        typeof r.idOperacion !== "string" ||
        !/^\d{13}-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r.idOperacion)) {
      throw new Error("Registro local invalido.");
    }

    return r;
  }

  function registrarOperacionLocalQ03(action) {
    if (!["guardar", "rango", "deshacer"].includes(action)) {
      throw new Error("Accion invalida.");
    }

    if (leerOperacionLocalQ03()) return null;

    const r = {
      action,
      idOperacion: Date.now() + "-" + crypto.randomUUID()
    };

    localStorage.setItem(
      CLAVE_OPERACION_Q03, JSON.stringify(r)
    );

    return r.idOperacion;
  }

  function retirarOperacionLocalQ03(id) {
    const r = leerOperacionLocalQ03();

    if (!r || r.idOperacion !== id) {
      throw new Error("Operacion local incompatible.");
    }

    localStorage.removeItem(CLAVE_OPERACION_Q03);
  }

  async function consultarPendienteLocalQ03(pendiente) {
    try {
      const respuesta = await solicitarApi("estadoOperacion", {
        idOperacion: pendiente.idOperacion
      });

      if (!respuesta.ok) return null;

      const res = await respuesta.json();

      if (res.ok !== true ||
          res.estadoOperacion !== "FINALIZADA") return null;

      const estado = clasificarEscritura(res.resultado);

      if (estado === "DESCONOCIDO") return null;

      retirarOperacionLocalQ03(pendiente.idOperacion);
      return res.resultado;
    } catch (_) {
      return null;
    }
  }

  async function resolverManualQ03() {
    const ejecutar = () => {
      if (escrituraEnCurso) return false;

      const pendiente = leerOperacionLocalQ03();
      if (!pendiente) return false;

      // No liberar una operación todavía vigente.
      const edad = Date.now() -
        Number(pendiente.idOperacion.slice(0,13));

      if (edad < 86400000) {
        alert(i18n.t("writeManualWait"));
        return false;
      }

      if (!confirm(i18n.t("writeManualConfirm"))) {
        return false;
      }

      retirarOperacionLocalQ03(pendiente.idOperacion);
      alert(i18n.t("writeManualDone"));
      return true;
    };

    if (typeof navigator !== "undefined" &&
        navigator.locks &&
        typeof navigator.locks.request === "function") {
      return navigator.locks.request(
        "KUADRANT_ESCRITURA_V1",
        {mode:"exclusive", ifAvailable:true},
        lock => lock ? ejecutar() : false
      );
    }

    return ejecutar();
  }

  let escrituraEnCurso = false;

  async function gestionarEscritura(action, datos = {}, alGuardar = null) {
    if (escrituraEnCurso) return { estado: "OCUPADO" };

    const ejecutar = () =>
      gestionarEscrituraInternaQ03(action, datos, alGuardar);

    if (typeof navigator !== "undefined" &&
        navigator.locks &&
        typeof navigator.locks.request === "function") {
      return navigator.locks.request(
        "KUADRANT_ESCRITURA_V1",
        {mode:"exclusive", ifAvailable:true},
        lock => lock ? ejecutar() : {estado:"OCUPADO"}
      );
    }

    return ejecutar();
  }

  async function gestionarEscrituraInternaQ03(action, datos = {}, alGuardar = null) {
    if (escrituraEnCurso) return { estado: "OCUPADO" };
    escrituraEnCurso = true;

    try {
      let pendiente;

      try {
        pendiente = leerOperacionLocalQ03();
      } catch (_) {
        return { estado: "REGISTRO_LOCAL" };
      }

      if (pendiente) {
        const res = await consultarPendienteLocalQ03(pendiente);

        invalidarCache();

        let vistaActualizada = false;
        try {
          vistaActualizada =
            await cargarMes({ silencioso: true }) === true;
        } catch (_) {}

        return {
          estado: res ? "ANTERIOR_RESUELTA" : "ANTERIOR_PENDIENTE",
          res,
          vistaActualizada
        };
      }

      let idOperacion;

      try {
        idOperacion = registrarOperacionLocalQ03(action);
        if (!idOperacion) return { estado: "REGISTRO_LOCAL" };
      } catch (_) {
        return { estado: "REGISTRO_LOCAL" };
      }

      let res = null;
      let estado = "DESCONOCIDO";

      try {
        const respuesta = await solicitarApi(action, {
          ...datos, idOperacion
        });

        if (respuesta.ok) {
          res = await respuesta.json();
          estado = clasificarEscritura(res);
        }
      } catch (_) {}

      if (estado !== "DESCONOCIDO") {
        try {
          retirarOperacionLocalQ03(idOperacion);
        } catch (_) {
          return { estado: "REGISTRO_LOCAL" };
        }
      }

      if (alGuardar &&
          (estado === "CORRECTO" || estado === "PENDIENTE")) {
        alGuardar();
      }

      let vistaActualizada = false;

      if (estado !== "RECHAZADO") {
        invalidarCache();
        try {
          vistaActualizada =
            await cargarMes({ silencioso: true }) === true;
        } catch (_) {}
      }

      return { estado, res, vistaActualizada };
    } finally {
      escrituraEnCurso = false;
    }
  }

  // Q03: clasificación conservadora del resultado de escritura.
  function clasificarEscritura(res) {
    if (!res || typeof res !== "object" || Array.isArray(res)) {
      return "DESCONOCIDO";
    }

    if (res.guardado === false) {
      return res.ok === false ? "RECHAZADO" : "DESCONOCIDO";
    }

    if (res.guardado === true) {
      if (res.sincronizado === false ||
          res.recuperacionPendiente === true) {
        return "PENDIENTE";
      }
      if (res.ok === true && res.sincronizado === true) {
        return "CORRECTO";
      }
      return "DESCONOCIDO";
    }

    // Compatibilidad con Q02 y operaciones sin cambios.
    if (res.ok === true &&
        res.sincronizado !== false &&
        res.recuperacionPendiente !== true) {
      return "CORRECTO";
    }

    return "DESCONOCIDO";
  }

  function solicitarApi(action, datos = {}) {
    if (!tg || !tg.initData) return Promise.reject(new Error("Abre QUADRANT desde Telegram."));
    // POST simple: Telegram initData solo via cuerpo; sin secretos de backend ni en URL.
    return fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ ...datos, tipo: "miniapp", action, initData: tg.initData })
    });
  }

  function solicitarMes(anio, mes) {
    const revision = revisionCache;
    const clave = `${revision}:${anio}-${mes}`;
    if (solicitudesMes.has(clave)) return solicitudesMes.get(clave);
    const solicitud = solicitarApi("mes", { anio, mes })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((res) => {
        if (!res || res.ok === false || !res.dias || typeof res.dias !== "object" || Array.isArray(res.dias)) {
          throw new Error(res?.mensaje || "Respuesta de calendario inválida");
        }
        if (revision === revisionCache) cacheMeses[`${anio}-${mes}`] = res.dias;
        return res;
      })
      .finally(() => solicitudesMes.delete(clave));
    solicitudesMes.set(clave, solicitud);
    return solicitud;
  }

  function invalidarCache() {
    revisionCache++;
    Object.keys(cacheMeses).forEach((k) => delete cacheMeses[k]);
  }

  let modoRango = false;
  let rangoIni = null;
  let rangoFin = null;
  let pctTimer = null;
  let pctVal = 0;
  let overlayTimer = null;

  function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }

  function normalizarCodigo(cod) {
    return String(cod || "").trim().toUpperCase();
  }

  function resolverColor(codigo) {
    const cod = normalizarCodigo(codigo);
    if (!cod || cod === "LIBRE") return { bg: "transparent", fg: "#64748b" };
    const cfg = configTurnos[cod] || configTurnos[codigo];
    if (cfg && cfg.color) {
      const raw = String(cfg.color).toUpperCase().trim();
      const hex = /^#[0-9A-F]{6}$/.test(raw) ? raw.toLowerCase() : (GOOGLE_CAL_COLORS[raw] || "");
      if (hex) {
        const claro = (hex === "#f6bf26" || hex === "#f7fcc4");
        return { bg: hex, fg: claro ? "#1e293b" : "#ffffff" };
      }
    }
    if (cod === "CG") return { bg: "#0ea5e9", fg: "#082f49" };
    if (cod === "GL") return { bg: "#eab308", fg: "#1e293b" };
    if (cod === "V" || cod === "PV" || cod === "AV") return { bg: "#10b981", fg: "#052e16" };
    if (cod === "DN" || cod.startsWith("N")) return { bg: "#3f51b5", fg: "#ffffff" };
    return { bg: "#f4511e", fg: "#ffffff" };
  }

  function tituloLargo(codigo) {
    const cod = normalizarCodigo(codigo);
    if (!cod || cod === "LIBRE") return "·";
    const cfg = configTurnos[cod] || configTurnos[codigo];
    return (cfg && cfg.titulo) ? cfg.titulo : cod;
  }

  function textoBadge(codigo) {
    const t = tituloLargo(codigo);
    if (t === "·") return "·";
    if (t.toUpperCase().startsWith("DESC")) return "DESC";
    return t.length > 6 ? t.slice(0, 5) : t;
  }

  function esGuardiaCodigo(cod) {
    const c = normalizarCodigo(cod);
    if (CODIGOS_NO_GUARDIA.has(c)) return false;
    if (CODIGOS_GUARDIA.has(c)) return true;
    const t = normalizarCodigo(tituloLargo(c));
    if (t.includes("CANVI") || t.includes("CAMBIO") || t.includes("DESC")) return false;
    return c === "D" || c === "M" || c.startsWith("N");
  }

  function esDescVacCodigo(cod) {
    const c = normalizarCodigo(cod);
    if (!c || c === "LIBRE" || c === "CG") return false;
    const t = normalizarCodigo(tituloLargo(c));
    return t.includes("DESC") || c === "V" || c === "PV" || c === "AV";
  }

  function iconoSvg(codigo, colorHex) {
    const c = colorHex || "#38bdf8";
    const cod = normalizarCodigo(codigo);
    if (!cod || cod === "LIBRE" || cod === "CG") return "";
    if (cod === "DN" || cod.startsWith("N")) {
      return `<svg class="mini-ico pulse-slow" viewBox="0 0 24 24" fill="${c}"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`;
    }
    if (cod === "DC" || cod === "D" || cod === "M") {
      return `<svg class="mini-ico pulse-slow" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>`;
    }
    if (cod === "V" || cod === "PV" || cod === "AV") {
      return `<svg class="mini-ico" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.4"><path d="M20 6L9 17l-5-5"/></svg>`;
    }
    return "";
  }

  function aplicarTextosEstaticos() {
    document.title = i18n.t("appTitle");
    const setTxt = (id, key) => {
      const el = document.getElementById(id);
      if (el) el.textContent = i18n.t(key);
    };
    setTxt("heroLabel", "syncing");
    setTxt("heroTitle", "syncing");
    setTxt("heroSub", "calcNext");
    setTxt("btnRangeMode", "rangeBtn");
    setTxt("btnExportPng", "exportBtn");
    setTxt("lblBalanceMes", "monthBalance");
    setTxt("lblCargaGuardias", "loadTitle");
    setTxt("sparkNote", "syncingYear");
    setTxt("lblMapaAnual", "mapTitle");
    setTxt("legDay", "legDay");
    setTxt("legNight", "legNight");
    setTxt("legVac", "legVac");
    setTxt("legFree", "legFree");
    setTxt("hmTip", "hmTipDefault");
    setTxt("lblUltimosMov", "lastMoves");
    setTxt("navTabCuadranteTxt", "tabCalendar");
    setTxt("navTabResumenTxt", "tabSummary");
    setTxt("navTabCambiosTxt", "tabChanges");
    setTxt("btnProponerCambio", "proposeBtn");
    setTxt("btnCopiarRelevo", "copyBtn");
    setTxt("btnWaRelevo", "waBtn");

    const weekdaysEl = document.getElementById("weekdaysGrid");
    if (weekdaysEl) {
      weekdaysEl.innerHTML = i18n.t("weekdays").map((d) => `<div>${d}</div>`).join("");
    }
  }

  function mostrarEstado(modo, texto) {
    const ov = document.getElementById("overlay");
    const svg = document.getElementById("statusSvg");
    const pctEl = document.getElementById("haloPct");
    const glow = document.getElementById("haloGlow");
    const txtEl = document.getElementById("statusText");

    if (overlayTimer !== null) { clearTimeout(overlayTimer); overlayTimer = null; }
    if (pctTimer) { clearInterval(pctTimer); pctTimer = null; }
    txtEl.classList.remove("glitch-ok");
    txtEl.textContent = texto || "";

    const r = 42;
    const circ = 2 * Math.PI * r;

    if (modo === "loading") {
      glow.classList.remove("ok");
      pctVal = 12;
      pctEl.style.display = "block";
      pctEl.textContent = pctVal + "%";
      svg.innerHTML = `<circle class="ring-bg" cx="50" cy="50" r="${r}"></circle>
        <circle class="ring-halo-arc" id="haloArc" cx="50" cy="50" r="${r}"
          stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - pctVal / 100)}"
          transform="rotate(-90 50 50)"></circle>`;
      pctTimer = setInterval(() => {
        if (pctVal < 92) {
          pctVal += Math.max(1, Math.round((94 - pctVal) * 0.14));
          pctEl.textContent = pctVal + "%";
          const arc = document.getElementById("haloArc");
          if (arc) arc.setAttribute("stroke-dashoffset", String(circ * (1 - pctVal / 100)));
        }
      }, 120);
    } else {
      glow.classList.add("ok");
      pctEl.style.display = "none";
      svg.innerHTML = `<circle class="ring-ok" cx="50" cy="50" r="${r}"></circle><path class="check-path" d="M32 51 L45 64 L69 38"></path>`;
      txtEl.classList.add("glitch-ok");
    }
    ov.classList.add("show");
  }

  function ocultarEstado(delayMs = 0) {
    if (pctTimer) { clearInterval(pctTimer); pctTimer = null; }
    const pctEl = document.getElementById("haloPct");
    const arc = document.getElementById("haloArc");
    if (arc && pctEl && pctEl.style.display !== "none") {
      pctEl.textContent = "100%";
      arc.setAttribute("stroke-dashoffset", "0");
    }
    if (overlayTimer !== null) clearTimeout(overlayTimer);
    overlayTimer = setTimeout(() => {
      document.getElementById("overlay").classList.remove("show");
      overlayTimer = null;
    }, delayMs);
  }

  function renderizarHero() {
    const lbl = document.getElementById("heroLabel");
    const ttl = document.getElementById("heroTitle");
    const sub = document.getElementById("heroSub");

    const listaGuardias = (proximasGlobal || []).filter((p) => esGuardiaCodigo(p && p.turno));
    if (listaGuardias.length === 0) {
      mascotUI.renderizarMascota("LIBRE", 0.25);
      mascotUI.renderizarEscena("LIBRE");
      lbl.textContent = i18n.t("stateLabel");
      ttl.textContent = i18n.t("noUpcoming");
      ttl.style.color = "#f8fafc";
      sub.textContent = i18n.t("see2027");
      return;
    }

    const prox = listaGuardias[0];
    const cod = normalizarCodigo(prox.turno);
    const cfg = configTurnos[cod] || configTurnos[prox.turno] || {};
    const col = resolverColor(cod);
    const p = prox.fechaIso.split("-");
    const horaIni = cfg.todoElDia ? 0 : (cfg.hInicio || 7);
    const fechaTarget = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10), horaIni, 0, 0);
    const now = new Date();
    const diffMs = fechaTarget - now;
    const diffH = Math.max(0, Math.floor(diffMs / 3600000));
    const d = Math.floor(diffH / 24);
    const h = diffH % 24;

    const txtFecha = p[2] + "/" + p[1];
    const titulo = tituloLargo(cod);
    const tu = (titulo + " " + cod).toUpperCase();

    let progreso = 0.72;
    if (diffMs <= 0) {
      progreso = Math.min(1, Math.max(0.08, Math.abs(diffMs) / (12 * 3600000)));
    } else {
      const horasFaltan = diffMs / 3600000;
      progreso = Math.max(0.12, Math.min(0.98, 1 - (horasFaltan / Math.min(336, Math.max(96, horasFaltan + 1)))));
    }

    let estadoMascota = "DIA";
    if (diffMs <= 0) estadoMascota = "GUARDIA";
    else if (tu.includes("DESC") || cod === "V" || cod === "PV" || cod === "AV") estadoMascota = "DESC";
    else if (cod === "DN" || tu.includes("NIT") || cod.startsWith("N")) estadoMascota = "NIT";

    mascotUI.renderizarMascota(estadoMascota, progreso);
    mascotUI.renderizarEscena(estadoMascota);

    lbl.textContent = diffMs <= 0 ? i18n.t("todayLabel") : i18n.t("nextGuard", { date: txtFecha });
    ttl.textContent = titulo;
    ttl.style.color = col.bg === "transparent" ? "#f8fafc" : col.bg;
    const hh = String(horaIni).padStart(2, "0");
    sub.textContent = diffMs <= 0
      ? i18n.t("inProgress")
      : (d > 0 ? i18n.t("inDaysHours", { d, h, hh }) : i18n.t("inHours", { h, hh }));
  }

  function renderizarCalendario() {
    document.getElementById("mesTitulo").textContent = i18n.t("months")[vistaMes - 1] + " " + vistaAnio;
    const grid = document.getElementById("grid");
    grid.innerHTML = "";

    const primerDia = new Date(vistaAnio, vistaMes - 1, 1);
    const offsetLunes = (primerDia.getDay() + 6) % 7;
    const totalDias = new Date(vistaAnio, vistaMes, 0).getDate();

    for (let i = 0; i < offsetLunes; i++) {
      const empty = document.createElement("div");
      empty.className = "day empty";
      grid.appendChild(empty);
    }

    const hoyIso = hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0") + "-" + String(hoy.getDate()).padStart(2, "0");
    let hitsRango = 0;
    const minR = rangoIni && rangoFin ? (rangoIni < rangoFin ? rangoIni : rangoFin) : rangoIni;
    const maxR = rangoIni && rangoFin ? (rangoIni < rangoFin ? rangoFin : rangoIni) : rangoIni;

    for (let d = 1; d <= totalDias; d++) {
      const iso = vistaAnio + "-" + String(vistaMes).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      const info = diasActuales[iso] || { turno: "LIBRE", esCambio: false };
      const col = resolverColor(info.turno);

      const cell = document.createElement("div");
      let cls = "day";
      if (iso === hoyIso) cls += " today";
      if (iso === ultimaCambiada) cls += " flash";
      if (modoRango && minR && maxR && iso >= minR && iso <= maxR) {
        if (!NO_VACACIONES.has(normalizarCodigo(info.turno))) { cls += " in-range-hit"; hitsRango++; }
        else { cls += " in-range-skip"; }
      }
      cell.className = cls;
      cell.dataset.iso = iso;
      cell.dataset.turno = info.turno;
      cell.onclick = () => tocarDia(iso, d, info.turno);

      const num = document.createElement("div");
      num.className = "day-num";
      num.innerHTML = `<span>${d}</span>${iconoSvg(info.turno, col.bg)}`;

      const badge = document.createElement("div");
      badge.className = "badge";
      const p0Tag = info.p0Horas ? ` +${info.p0Horas}h` : "";
      badge.textContent = textoBadge(info.turno) + p0Tag;
      badge.style.background = col.bg;
      badge.style.color = col.fg;

      cell.appendChild(num);
      cell.appendChild(badge);
      if (info.esCambio || info.observaciones) {
        cell.insertAdjacentHTML("beforeend", `<svg class="ripple-cambio" viewBox="0 0 14 14"><circle class="ripple-wave" cx="7" cy="7" r="4.5" fill="none" stroke="#38bdf8" stroke-width="1.4"/><circle cx="7" cy="7" r="2.4" fill="#38bdf8"/></svg>`);
      }
      grid.appendChild(cell);
    }
    ultimaCambiada = null;
    if (modoRango) actualizarBarraRango(hitsRango, minR, maxR);
    renderizarParrillaMeses();
  }
function renderizarParrillaMeses() {
    const grid = document.getElementById("monthsGrid");
    const yearEl = document.getElementById("monthsGridYear");
    if (!grid) return;
    if (yearEl) yearEl.textContent = vistaAnio;

    const monthsShort = i18n.t("months").map((m) => m.slice(0, 3).toUpperCase());
    const mesHoy = hoy.getMonth() + 1;
    const anioHoy = hoy.getFullYear();

    grid.innerHTML = monthsShort.map((nombre, idx) => {
      const m = idx + 1;
      const cls = ["month-chip"];
      if (m === vistaMes) cls.push("is-active");
      if (m === mesHoy && vistaAnio === anioHoy) cls.push("is-today");
      return `<button type="button" class="${cls.join(" ")}" data-mes="${m}">${nombre}</button>`;
    }).join("");

    grid.querySelectorAll("[data-mes]").forEach((btn) => {
      btn.onclick = () => {
        const m = parseInt(btn.dataset.mes, 10);
        if (m === vistaMes) return;
        haptico("light");
        vistaMes = m;
        cargarMes();
      };
    });
  }
  function renderizarResumen(animar = false) {
    document.getElementById("sparkYearLabel").textContent = vistaAnio;
    document.getElementById("hmYearLabel").textContent = vistaAnio;

    chartsUI.renderizarDonut({
      vistaAnio, vistaMes, diasActuales, animar, resolverColor, tituloLargo, i18n
    });
    chartsUI.renderizarSparklineAnual({
      vistaAnio, vistaMes, cacheMeses, animar, esGuardiaCodigo, i18n
    });
    chartsUI.renderizarHeatmapAnual({
      vistaAnio, cacheMeses, animar, esDescVacCodigo, resolverColor, tituloLargo, i18n
    });
  }

  async function asegurarDatosAnio(anio) {
    const revision = revisionCache;
    const faltan = [];
    for (let m = 1; m <= 12; m++) if (!cacheMeses[`${anio}-${m}`]) faltan.push(m);
    if (!faltan.length || cargandoAnio[anio] === revision) return;
    cargandoAnio[anio] = revision;
    document.getElementById("sparkNote").textContent = i18n.t("loadingYear", { year: anio, done: 12 - faltan.length });
    try {
      const respuesta = await solicitarApi("resumenAnual", { anio });
      if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
      const res = await respuesta.json();
      if (revision !== revisionCache) return;
      if (!res?.ok || res.anio !== anio || !Array.isArray(res.meses) || res.meses.length !== 12 ||
          !res.meses.every((m, i) => m && typeof m === "object" && !Array.isArray(m) &&
            Object.entries(m).every(([fecha,d]) => fecha.startsWith(anio + "-" + String(i+1).padStart(2,"0") + "-") &&
              typeof d?.turno === "string"))) throw new Error("Resumen anual inválido");
      for (const mes of faltan) {
        const clave = anio + "-" + mes;
        if (!cacheMeses[clave]) cacheMeses[clave] = res.meses[mes-1];
      }
      if (vistaAnio === anio && tabActualIdx === TAB_INDEX.resumen) renderizarResumen(false);
    } catch (error) {
      if (revision === revisionCache && vistaAnio === anio && tabActualIdx === TAB_INDEX.resumen)
        document.getElementById("sparkNote").textContent = i18n.t("loadError", { msg: error.message });
    } finally {
      if (cargandoAnio[anio] === revision) delete cargandoAnio[anio];
    }
  }

  function renderizarCambios(animar = false) {
    const box = document.getElementById("cambiosList");
    if (!ultimosCambiosGlobal || ultimosCambiosGlobal.length === 0) {
      box.innerHTML = `<div style="color:#94a3b8;font-size:13px;">${i18n.t("noChanges")}</div>`;
      return;
    }

    const idxUltimoActivo = ultimosCambiosGlobal.findIndex((item) => item.estado !== "ANULADO");

    box.innerHTML = ultimosCambiosGlobal.map((c, idx) => {
      const esUltimoActivo = idx === idxUltimoActivo;
      const nota = c.observaciones || c.nota || i18n.t("manualNote");
      const anulado = c.estado === "ANULADO" ? ` <span style="color:#f87171;font-weight:600;">· ${i18n.t("annulled")}</span>` : "";
      return `<div class="tl-item${animar ? " stagger-in" : ""}" style="${animar ? `animation-delay:${idx * 75}ms` : ""}">
        <div>
          <div class="tl-date">${escaparHTML(c.fecha)}</div>
          <div class="tl-note" style="color:#34d399;">${escaparHTML(nota)}${anulado}</div>
        </div>
        <div class="tl-right">
          <div class="tl-shift">${escaparHTML(c.antes || "·")} → ${escaparHTML(c.despues)}</div>
          ${esUltimoActivo ? `<button class="undo-btn" data-action="undo">${i18n.t("undoBtn")}</button>` : ""}
        </div>
      </div>`;
    }).join("");

    box.querySelectorAll('[data-action="undo"]').forEach((btn) => {
      btn.onclick = () => deshacerUltimoCambio();
    });
  }
  function presentarEscritura(r, claveExito, vars = {}) {
    const avisosQ03 = {
      REGISTRO_LOCAL: "writeLocalError",
      ANTERIOR_RESUELTA: "writePreviousResolved",
      ANTERIOR_PENDIENTE: "writePreviousPending"
    };

    if (avisosQ03[r.estado]) {
      ocultarEstado(0);

      if (r.estado === "ANTERIOR_PENDIENTE" &&
          r.vistaActualizada === true) {
        alert(i18n.t("writePreviousPending"));
        resolverManualQ03().catch(() => {
          alert(i18n.t("writeLocalError"));
        });
        return;
      }

      let aviso = i18n.t(avisosQ03[r.estado]);

      if (r.estado === "ANTERIOR_RESUELTA") {
        const anterior = clasificarEscritura(r.res);

        if (anterior === "PENDIENTE") {
          aviso += "\\n" + i18n.t("writePending");
        } else if (anterior === "RECHAZADO") {
          aviso += "\\n" + i18n.t("writeRejected");
        }
      }

      if (r.vistaActualizada === false) {
        aviso += "\\n" + i18n.t("writeViewStale");
      }

      alert(aviso);
      return;
    }

    if (r.estado === "OCUPADO") {
      if (!escrituraEnCurso) {
        ocultarEstado(0);
        alert(i18n.t("writeBusy"));
      }
      return;
    }

    if (r.estado === "CORRECTO" && r.vistaActualizada) {
      haptico("ok");
      mostrarEstado("ok", i18n.t(claveExito, vars));
      ocultarEstado(550);
      return;
    }

    ocultarEstado(0);

    let mensaje;

    switch (r.estado) {
      case "CORRECTO":
        mensaje = i18n.t("writeRefreshFail");
        break;
      case "PENDIENTE":
        mensaje = i18n.t("writePending");
        break;
      case "RECHAZADO":
        mensaje = i18n.t("writeRejected");
        if (typeof r.res?.mensaje === "string") {
          mensaje += "\n" + r.res.mensaje;
        }
        break;
      default:
        mensaje = i18n.t("writeUnknown");
    }

    if (!r.vistaActualizada &&
        r.estado !== "RECHAZADO" &&
        r.estado !== "CORRECTO") {
      mensaje += "\n" + i18n.t("writeViewStale");
    }

    alert(mensaje);
  }

  function errorEscrituraInesperado() {
    ocultarEstado(0);
    alert(i18n.t("writeUnknown"));
  }

  function deshacerUltimoCambio() {
    if (escrituraEnCurso) return;
    haptico("medium");
    mostrarEstado("loading", i18n.t("undoing"));

    return gestionarEscritura("deshacer")
      .then(r => presentarEscritura(r, "reverted"))
      .catch(errorEscrituraInesperado);
  }

  function cargarMes(opciones = {}) {
    const silencioso = !!opciones.silencioso;
    const anio = vistaAnio, mes = vistaMes;
    const revision = revisionCache;
    const secuencia = ++secuenciaVista;
    const vigente = () => secuencia === secuenciaVista && revision === revisionCache;
    if (!silencioso) mostrarEstado("loading", i18n.t("loadingCalendar"));
    return solicitarMes(anio, mes)
      .then((res) => {
        if (!vigente()) return false;
        diasActuales = res.dias;
        configTurnos = res.configTurnos || {};
        proximasGlobal = res.proximas || [];
        ultimosCambiosGlobal = res.ultimosCambios || [];
        if (res.codigosDisponibles && res.codigosDisponibles.length > 0) {
          codigosLista = Array.from(new Set([...res.codigosDisponibles, "LIBRE"]));
        }
        renderizarHero();
        renderizarCalendario();
        if (tabActualIdx === TAB_INDEX.resumen) {
          renderizarResumen(false);
          asegurarDatosAnio(anio);
        }
        if (tabActualIdx === TAB_INDEX.cambios) renderizarCambios(false);
        if (!silencioso) ocultarEstado(140);
        return true;
      })
      .catch((err) => {
        if (!vigente()) return false;
        if (!silencioso) ocultarEstado(0);
        alert(i18n.t("loadError", { msg: err.message }));
        return false;
      });
  }

  function cambiarMes(delta) {
    haptico("light");
    vistaMes += delta;
    if (vistaMes < 1) { vistaMes = 12; vistaAnio--; }
    if (vistaMes > 12) { vistaMes = 1; vistaAnio++; }
    cargarMes();
  }

  function cambiarTab(nombre, btn) {
    const nuevoIdx = TAB_INDEX[nombre] ?? 0;
    if (nuevoIdx === tabActualIdx) return;
    haptico("light");
    const dirClass = nuevoIdx > tabActualIdx ? "slide-in-right" : "slide-in-left";
    tabActualIdx = nuevoIdx;

    const pill = document.getElementById("navPill");
    if (pill) pill.style.transform = `translateX(${nuevoIdx * 100}%)`;

    document.querySelectorAll(".tab-view").forEach((v) => v.classList.remove("active", "slide-in-right", "slide-in-left"));
    const vista = document.getElementById("tab-" + nombre);
    vista.classList.add("active");
    void vista.offsetWidth;
    vista.classList.add(dirClass);

    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    if (nombre === "resumen") { renderizarResumen(true); asegurarDatosAnio(vistaAnio); }
    if (nombre === "cambios") renderizarCambios(true);
  }

  function toggleModoRango() {
    haptico("medium");
    modoRango = !modoRango;
    rangoIni = null;
    rangoFin = null;
    document.getElementById("btnRangeMode").classList.toggle("active", modoRango);
    document.getElementById("rangeBar").classList.toggle("show", modoRango);
    actualizarBarraRango(0, null, null);
    renderizarCalendario();
  }

  function actualizarBarraRango(hits, minR, maxR) {
    const txt = document.getElementById("rangeBarTxt");
    const act = document.getElementById("rangeActions");
    if (!minR) {
      txt.textContent = i18n.t("rangeFirst");
      act.innerHTML = `<button class="rb-btn cancel" id="rbCancel">✕</button>`;
    } else if (minR === maxR) {
      txt.textContent = i18n.t("rangeLast");
      act.innerHTML = `<button class="rb-btn cancel" id="rbCancel">✕</button>`;
    } else {
      txt.textContent = i18n.t("rangeHits", { n: hits });
      act.innerHTML = hits > 0
        ? `<button class="rb-btn" data-range="V">V</button><button class="rb-btn" data-range="PV">PV</button><button class="rb-btn" data-range="AV">AV</button><button class="rb-btn cancel" id="rbCancel">✕</button>`
        : `<button class="rb-btn cancel" id="rbCancel">✕</button>`;
    }
    const cancelBtn = document.getElementById("rbCancel");
    if (cancelBtn) cancelBtn.onclick = () => toggleModoRango();
    act.querySelectorAll("[data-range]").forEach((btn) => {
      btn.onclick = () => aplicarRango(btn.dataset.range);
    });
  }

  function tocarDia(iso, dia, turnoActual) {
    if (escrituraEnCurso) return;
    haptico("light");
    if (modoRango) {
      if (!rangoIni || (rangoIni && rangoFin && rangoIni !== rangoFin)) { rangoIni = iso; rangoFin = iso; }
      else { rangoFin = iso; }
      renderizarCalendario();
      return;
    }
    abrirSheet(iso, dia, turnoActual);
  }

  function aplicarRango(codigo) {
    if (escrituraEnCurso || !rangoIni || !rangoFin) return;

    const ini = rangoIni < rangoFin ? rangoIni : rangoFin;
    const fin = rangoIni < rangoFin ? rangoFin : rangoIni;

    toggleModoRango();
    mostrarEstado("loading", i18n.t("applyingRange", { code: codigo }));

    return gestionarEscritura("rango", {
      inicio: ini, fin, codigo
    })
      .then(r => presentarEscritura(r, "rangeUpdated", {
        n: r.res?.cambiados ?? 0
      }))
      .catch(errorEscrituraInesperado);
  }

  function renderizarChipsP0() {
    const row = document.getElementById("p0QuickRow");
    if (!row) return;

    const fijas = HORAS_P0_RAPIDAS.filter((h) => h > 0); // [2, 4, 6, 12]
    const esCustomActivo = horasP0Seleccionadas > 0 && !fijas.includes(horasP0Seleccionadas);

    const chipsFijos = fijas.map((h) => {
      const active = horasP0Seleccionadas === h ? " active" : "";
      return `<button type="button" class="p0-chip${active}" data-p0="${h}">P0: +${h}h</button>`;
    }).join("");

    const labelCustom = esCustomActivo ? `P0: +${horasP0Seleccionadas}h` : "P0: otra";
    const chipCustom = `<button type="button" class="p0-chip${esCustomActivo ? " active" : ""}" data-p0="custom">${labelCustom}</button>`;

    row.innerHTML = chipCustom + chipsFijos;

    const guardarP0 = (nuevasHoras) => {
      if (!CODIGOS_GUARDIA.has(normalizarCodigo(turnoSeleccionado))) return;
      if (escrituraEnCurso) return;
      if (nuevasHoras === horasP0Seleccionadas) return;
      horasP0Seleccionadas = nuevasHoras;
      haptico("light");
      renderizarChipsP0();

      if (fechaSeleccionada && turnoSeleccionado && turnoSeleccionado !== "LIBRE") {
        const obsActual = diasActuales[fechaSeleccionada]?.observaciones || "";
        ejecutarGuardadoTurno(turnoSeleccionado, obsActual, nuevasHoras);
      }
    };

    row.querySelectorAll("[data-p0]").forEach((btn) => {
      btn.disabled = !CODIGOS_GUARDIA.has(normalizarCodigo(turnoSeleccionado));
      btn.onclick = () => {
        if (escrituraEnCurso) return;
        if (btn.dataset.p0 === "custom") {
          const valorInicial = horasP0Seleccionadas > 0 ? String(horasP0Seleccionadas).replace(".", ",") : "";
          const entrada = prompt("Horas de P0 (ej: 1,5):", valorInicial);
          if (entrada === null) return; // canceló

          const texto = entrada.trim().replace(",", ".");
          const num = Number(texto);
          if (!/^\d+(?:\.\d+)?$/.test(texto) || !Number.isFinite(num) || num <= 0 || num > 12 || Math.round(num * 10) < 1) {
            alert("Introduce un número válido mayor que 0 y hasta 12 (ej: 1,5).");
            return;
          }
          const redondeado = Math.round(num * 10) / 10;
          guardarP0(redondeado);
          return;
        }

        const nuevasHoras = parseFloat(btn.dataset.p0) || 0;
        guardarP0(nuevasHoras);
      };
    });
  }
  function abrirSheet(iso, dia, turnoActual) {
    fechaSeleccionada = iso;
    turnoSeleccionado = turnoActual;
    codigoPendienteObs = null;
    horasP0Seleccionadas = diasActuales[iso]?.p0Horas || 0;

    document.getElementById("sheetFecha").textContent = `${dia} de ${i18n.t("months")[vistaMes - 1]} (${tituloLargo(turnoActual)})`;
    document.getElementById("relevoPanel").style.display = "none";
    document.getElementById("obsPanel")?.classList.remove("show");
    renderizarChipsP0();

    const opts = document.getElementById("optsGrid");
    opts.innerHTML = "";
    codigosLista.filter((cod) => cod !== "P0").forEach((cod) => {
      const col = resolverColor(cod);
      const b = document.createElement("button");
      b.className = "opt-btn";
      b.style.background = col.bg === "transparent" ? "#243248" : col.bg;
      b.style.color = col.bg === "transparent" ? "#f8fafc" : col.fg;
      b.innerHTML = `<span>${escaparHTML(cod === "LIBRE" ? i18n.t("freeDelete") : tituloLargo(cod))}</span><span style="opacity:0.75;font-size:11px;">${escaparHTML(cod)}</span>`;
      b.onclick = () => prepararGuardadoTurno(cod);
      opts.appendChild(b);
    });
    document.getElementById("sheetBackdrop").classList.add("show");
  }

  function cerrarSheet() {
    codigoPendienteObs = null;
    document.getElementById("obsPanel")?.classList.remove("show");
    document.getElementById("sheetBackdrop").classList.remove("show");
  }

  function abrirFlujoRelevo() {
    haptico("medium");
    const panel = document.getElementById("relevoPanel");
    const box = document.getElementById("relevoTexto");
    panel.style.display = "block";
    box.textContent = i18n.t("checkingRelief");

    const [y, m, d] = fechaSeleccionada.split("-");
    const fechaFmt = `${d}/${m}/${y}`;
    const baseMsg = i18n.t("reliefMsg", {
      date: fechaFmt,
      title: tituloLargo(turnoSeleccionado),
      code: turnoSeleccionado
    });

    solicitarApi("relevos", { fecha: fechaSeleccionada })
      .then((r) => r.json())
      .then((res) => {
        if (res && res.ok && Array.isArray(res.libres)) {
          const lista = res.libres.length ? res.libres.join(", ") : i18n.t("reliefNone");
          propuestaActualTexto = `${baseMsg}\n${i18n.t("reliefDetected", { list: lista })}`;
        } else {
          propuestaActualTexto = `${baseMsg}\n${i18n.t("reliefPending")}`;
        }
        box.textContent = propuestaActualTexto;
      })
      .catch(() => {
        propuestaActualTexto = `${baseMsg}\n${i18n.t("reliefPending")}`;
        box.textContent = propuestaActualTexto;
      });
  }

  function copiarPropuestaRelevo() {
    if (!propuestaActualTexto) return;
    navigator.clipboard?.writeText(propuestaActualTexto);
    haptico("ok");
    alert(i18n.t("copied"));
  }

  function compartirPropuestaWhatsApp() {
    if (!propuestaActualTexto) return;
    const url = "https://wa.me/?text=" + encodeURIComponent(propuestaActualTexto);
    if (tg && tg.openLink) tg.openLink(url);
    else window.open(url, "_blank");
  }

  function prepararGuardadoTurno(codigo) {
    if (escrituraEnCurso) return;
    const cod = normalizarCodigo(codigo);
    if (CODIGOS_CON_OBS.has(cod)) {
      codigoPendienteObs = cod;
      const panel = document.getElementById("obsPanel");
      const input = document.getElementById("obsInput");
      const lbl = document.getElementById("obsCodigoLbl");
      if (lbl) lbl.textContent = cod;
      if (panel) panel.classList.add("show");
      if (input) {
        input.value = diasActuales[fechaSeleccionada]?.observaciones || "";
        input.focus();
      }
      return;
    }
    ejecutarGuardadoTurno(cod, "", horasP0Seleccionadas);
  }

  function confirmarObservacionTurno() {
    if (escrituraEnCurso) return;
    if (!codigoPendienteObs) return;
    const input = document.getElementById("obsInput");
    const obs = input ? input.value.trim() : "";
    const cod = codigoPendienteObs;
    codigoPendienteObs = null;
    document.getElementById("obsPanel")?.classList.remove("show");
    ejecutarGuardadoTurno(cod, obs, horasP0Seleccionadas);
  }

  function ejecutarGuardadoTurno(codigo, observaciones = "", horasP0 = 0) {
    if (escrituraEnCurso || !fechaSeleccionada) return;

    const fechaObj = fechaSeleccionada;
    cerrarSheet();
    mostrarEstado("loading", i18n.t("syncingCode", {
      title: tituloLargo(codigo)
    }));

    const parametros = {
      fecha: fechaObj, codigo, observaciones,
      p0Horas: CODIGOS_GUARDIA.has(normalizarCodigo(codigo))
        ? Number(horasP0 || 0) : 0
    };

    return gestionarEscritura("guardar", parametros, () => {
      ultimaCambiada = fechaObj;
      horasP0Seleccionadas = 0;
    })
      .then(r => presentarEscritura(r, "savedOk"))
      .catch(errorEscrituraInesperado);
  }

  window.mostrarTipHeatmap = (texto) => {
    haptico("light");
    document.getElementById("hmTip").textContent = texto;
  };

  function bindEventos() {
    document.getElementById("btnPrevAnio")?.addEventListener("click", () => {
  haptico("light");
  vistaAnio--;
  cargarMes();
});
document.getElementById("btnNextAnio")?.addEventListener("click", () => {
  haptico("light");
  vistaAnio++;
  cargarMes();
});
    document.getElementById("heroMascot").onclick = () => mascotUI.tocarMascota(haptico);
    document.getElementById("btnRangeMode").onclick = () => toggleModoRango();
    document.getElementById("btnPrevMes").onclick = () => cambiarMes(-1);
    document.getElementById("btnNextMes").onclick = () => cambiarMes(1);
    document.getElementById("btnExportPng").onclick = () => chartsUI.exportarMesImagen({
      vistaAnio, vistaMes, diasActuales, resolverColor, textoBadge, haptico, i18n, tg
    });

    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.onclick = () => cambiarTab(btn.dataset.tab, btn);
    });

    document.getElementById("sheetBackdrop").onclick = () => cerrarSheet();
    document.getElementById("btnCloseSheet").onclick = () => cerrarSheet();
    document.getElementById("btnProponerCambio").onclick = () => abrirFlujoRelevo();
    document.getElementById("btnCopiarRelevo").onclick = () => copiarPropuestaRelevo();
    document.getElementById("btnWaRelevo").onclick = () => compartirPropuestaWhatsApp();

    document.getElementById("btnConfirmarObs")?.addEventListener("click", confirmarObservacionTurno);
    document.getElementById("btnCancelarObs")?.addEventListener("click", () => {
      codigoPendienteObs = null;
      document.getElementById("obsPanel")?.classList.remove("show");
    });

    let touchX = 0;
    const tabCuad = document.getElementById("tab-cuadrante");
    tabCuad.addEventListener("touchstart", (e) => { touchX = e.changedTouches[0].screenX; }, { passive: true });
    tabCuad.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].screenX - touchX;
      if (Math.abs(dx) > 65) cambiarMes(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  aplicarTextosEstaticos();
  bindEventos();
  mascotUI.renderizarMascota("LIBRE", 0.25);
  mascotUI.renderizarEscena("LIBRE");
  cargarMes();
})();
