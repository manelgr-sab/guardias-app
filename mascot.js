window.MascotUI = (() => {
  const STORAGE_MASCOTA = "guardias_mascot_id";
  const STORAGE_EMOCION = "guardias_mascot_emocion";

  const MASCOTAS = ["bot", "doctor_muerte", "luci", "angelito"];
  const EMOCIONES = [
    "feliz", "risueno", "contrariado", "trabajando",
    "buscando", "asustado", "suspicaz", "hiper", "bailando"
  ];

  const TRUCOS = [
    { cls: "hop", haptic: "medium" },
    { cls: "spin360", haptic: "heavy" },
    { cls: "wobble", haptic: "light" }
  ];
  let ultimoTrucoIdx = -1;
  let mascotaActual = "bot";
  let emocionActual = null;

  function cargarPreferencias() {
    try {
      const m = localStorage.getItem(STORAGE_MASCOTA);
      if (m && MASCOTAS.includes(m)) mascotaActual = m;
      const e = localStorage.getItem(STORAGE_EMOCION);
      if (e && EMOCIONES.includes(e)) emocionActual = e;
    } catch (_) {}
  }
  cargarPreferencias();

  function resolverEmocion(estado, emocionOverride) {
    if (emocionOverride && EMOCIONES.includes(emocionOverride)) return emocionOverride;
    if (emocionActual && EMOCIONES.includes(emocionActual)) return emocionActual;
    if (estado === "GUARDIA") return "trabajando";
    if (estado === "NIT") return "buscando";
    if (estado === "DESC") return "feliz";
    if (estado === "DIA") return "risueno";
    return "feliz";
  }

  function renderizarEscena(estado) {
    const box = document.getElementById("heroScene");
    if (!box) return;

    if (estado === "DIA") {
      box.innerHTML = `<svg viewBox="0 0 360 90" preserveAspectRatio="none" width="100%" height="100%">
        <defs><radialGradient id="gDia" cx="57%" cy="28%" r="48%"><stop offset="0%" stop-color="#f97316" stop-opacity="0.34"/><stop offset="100%" stop-color="#f97316" stop-opacity="0"/></radialGradient></defs>
        <rect width="360" height="90" fill="url(#gDia)"/>
        <g class="scene-spin" opacity="0.24" stroke="#fdba74" stroke-width="2" stroke-linecap="round">
          <circle cx="206" cy="26" r="10" fill="#fb923c" fill-opacity="0.28" stroke="none"/>
          <line x1="206" y1="2" x2="206" y2="11"/><line x1="206" y1="41" x2="206" y2="50"/>
          <line x1="182" y1="26" x2="191" y2="26"/><line x1="221" y1="26" x2="230" y2="26"/>
          <line x1="189" y1="9" x2="195" y2="15"/><line x1="217" y1="37" x2="223" y2="43"/>
          <line x1="223" y1="9" x2="217" y2="15"/><line x1="195" y1="37" x2="189" y2="43"/>
        </g>
        <g class="scene-cloud-1" fill="#fed7aa" opacity="0.09"><ellipse cx="145" cy="70" rx="34" ry="11"/><ellipse cx="164" cy="64" rx="22" ry="10"/></g>
        <g class="scene-cloud-2" fill="#fed7aa" opacity="0.07"><ellipse cx="235" cy="78" rx="38" ry="12"/><ellipse cx="255" cy="72" rx="18" ry="9"/></g>
      </svg>`;
    } else if (estado === "NIT") {
      box.innerHTML = `<svg viewBox="0 0 360 90" preserveAspectRatio="none" width="100%" height="100%">
        <defs><radialGradient id="gNit" cx="62%" cy="30%" r="55%"><stop offset="0%" stop-color="#6366f1" stop-opacity="0.34"/><stop offset="100%" stop-color="#312e81" stop-opacity="0"/></radialGradient></defs>
        <rect width="360" height="90" fill="url(#gNit)"/>
        <circle class="scene-star" cx="125" cy="18" r="1.4" fill="#e0e7ff"/>
        <circle class="scene-star" style="animation-delay:0.9s" cx="185" cy="30" r="1.1" fill="#c7d2fe"/>
        <circle class="scene-star" style="animation-delay:1.6s" cx="235" cy="14" r="1.5" fill="#e0e7ff"/>
        <line class="scene-shoot" x1="290" y1="10" x2="308" y2="3" stroke="#e0e7ff" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`;
    } else if (estado === "GUARDIA") {
      box.innerHTML = `<svg viewBox="0 0 360 90" preserveAspectRatio="none" width="100%" height="100%">
        <defs><radialGradient id="gG" cx="14%" cy="50%" r="55%"><stop offset="0%" stop-color="#ef4444" stop-opacity="0.32"/><stop offset="100%" stop-color="#ef4444" stop-opacity="0"/></radialGradient></defs>
        <rect width="360" height="90" fill="url(#gG)"/>
        <circle class="scene-radar" cx="48" cy="45" r="24" fill="none" stroke="#f87171" stroke-width="1.5"/>
      </svg>`;
    } else if (estado === "DESC") {
      box.innerHTML = `<svg viewBox="0 0 360 90" preserveAspectRatio="none" width="100%" height="100%">
        <defs><radialGradient id="gDesc" cx="62%" cy="20%" r="55%"><stop offset="0%" stop-color="#10b981" stop-opacity="0.28"/><stop offset="100%" stop-color="#10b981" stop-opacity="0"/></radialGradient></defs>
        <rect width="360" height="90" fill="url(#gDesc)"/>
        <path class="scene-wave-1" d="M-20 66 Q40 54 100 66 T220 66 T380 66 L380 95 L-20 95 Z" fill="#34d399" opacity="0.12"/>
      </svg>`;
    } else {
      box.innerHTML = `<svg viewBox="0 0 360 90" preserveAspectRatio="none" width="100%" height="100%">
        <defs><radialGradient id="gLib" cx="50%" cy="0%" r="70%"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.20"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/></radialGradient></defs>
        <rect width="360" height="90" fill="url(#gLib)"/>
      </svg>`;
    }
  }

  function extrasEmocion(emo, colorPrincipal) {
    if (emo === "hiper") {
      return `
        <path class="mascot-sparkle" d="M53 9 L54.6 12.6 L58.4 14 L54.6 15.4 L53 19 L51.4 15.4 L47.6 14 L51.4 12.6 Z" fill="#fde047"/>
        <path class="mascot-sparkle" style="animation-delay:0.5s" d="M11 12 L12.2 14.6 L15 15.7 L12.2 16.8 L11 19.4 L9.8 16.8 L7 15.7 L9.8 14.6 Z" fill="#fef08a"/>
      `;
    }
    if (emo === "bailando") {
      return `
        <path class="mascot-float" d="M52 14 L52 8.5 L56.5 7.5 L56.5 13" fill="none" stroke="#93c5fd" stroke-width="1.8" stroke-linecap="round"/>
        <circle cx="51" cy="14.5" r="1.8" fill="#93c5fd"/>
      `;
    }
    if (emo === "trabajando") {
      return `<path class="mascot-beacon" d="M52 20 C52 20 55.5 25 55.5 27.5 A3.5 3.5 0 0 1 48.5 27.5 C48.5 25 52 20 52 20 Z" fill="#38bdf8"/>`;
    }
    if (emo === "asustado") {
      return `
        <path d="M8.5 22 Q6 27 8.5 32" fill="none" stroke="#93c5fd" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M55.5 22 Q58 27 55.5 32" fill="none" stroke="#93c5fd" stroke-width="1.7" stroke-linecap="round"/>
      `;
    }
    if (emo === "buscando") {
      return `
        <circle cx="52" cy="48" r="4.8" fill="rgba(226,232,240,0.22)" stroke="#e2e8f0" stroke-width="1.7"/>
        <line x1="55.8" y1="51.8" x2="59.5" y2="55.5" stroke="#cbd5e1" stroke-width="2.1" stroke-linecap="round"/>
      `;
    }
    return `<circle class="mascot-beacon" cx="52" cy="12" r="1.9" fill="${colorPrincipal}" opacity="0.7"/>`;
  }

  function svgBot(emo, shell, spark) {
    let face = "";
    if (emo === "risueno" || emo === "bailando") {
      face = `<path d="M23.5 34 Q27 30.5 30.5 34" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/><path d="M33.5 34 Q37 30.5 40.5 34" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/><path d="M27.5 38.5 Q32 42.5 36.5 38.5 Z" fill="#fde047"/>`;
    } else if (emo === "contrariado") {
      face = `<path d="M23.5 31 L29.5 33.5" stroke="#f87171" stroke-width="2.1" stroke-linecap="round"/><path d="M40.5 31 L34.5 33.5" stroke="#f87171" stroke-width="2.1" stroke-linecap="round"/><g class="mascot-blink"><circle cx="27" cy="35" r="2.2" fill="#fff"/><circle cx="37" cy="35" r="2.2" fill="#fff"/></g><path d="M28 40.5 Q32 38 36 40.5" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round"/>`;
    } else if (emo === "trabajando") {
      face = `<rect x="22.5" y="31" width="8.5" height="5" rx="1.8" fill="#34d399"/><rect x="33" y="31" width="8.5" height="5" rx="1.8" fill="#34d399"/><path d="M28.5 39.5 L35.5 39.5" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round"/>`;
    } else if (emo === "buscando") {
      face = `<circle cx="26.5" cy="34" r="3.4" fill="none" stroke="#38bdf8" stroke-width="1.8"/><g class="mascot-blink"><circle cx="37.5" cy="34" r="2.2" fill="#fff"/></g><path d="M30 34 L35 34" stroke="#38bdf8" stroke-width="1.5"/><circle cx="32" cy="40" r="1.6" fill="#bae6fd"/>`;
    } else if (emo === "asustado") {
      face = `<circle cx="27" cy="33.5" r="3.5" fill="#fff"/><circle cx="37" cy="33.5" r="3.5" fill="#fff"/><circle cx="27" cy="33.5" r="1.3" fill="#0f172a"/><circle cx="37" cy="33.5" r="1.3" fill="#0f172a"/><ellipse cx="32" cy="40" rx="2.6" ry="3.2" fill="#fda4af"/>`;
    } else if (emo === "suspicaz") {
      face = `<line x1="23.5" y1="32" x2="30.5" y2="33.5" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/><line x1="33.5" y1="34.5" x2="40.5" y2="32.5" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/><path d="M28.5 39.8 L35.5 39.2" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>`;
    } else if (emo === "hiper") {
      face = `<g class="mascot-blink"><circle cx="27" cy="33.5" r="3.1" fill="#fde047"/><circle cx="37" cy="33.5" r="3.1" fill="#fde047"/></g><path d="M26.5 38.5 Q32 43.5 37.5 38.5 Z" fill="#fb7185"/>`;
    } else {
      face = `<g class="mascot-blink"><circle cx="27" cy="33.5" r="2.7" fill="#ffffff"/><circle cx="37" cy="33.5" r="2.7" fill="#ffffff"/></g><path d="M28.5 39.2 Q32 41.8 35.5 39.2" fill="none" stroke="${spark}" stroke-width="2" stroke-linecap="round"/>`;
    }

    return `
      ${extrasEmocion(emo, spark)}
      <rect x="29.5" y="15.5" width="5" height="6" rx="2.5" fill="${shell}"/>
      <path d="M17.5 35 C17.5 22, 46.5 22, 46.5 35 L46.5 37.5 C46.5 44, 41.5 45, 32 45 C22.5 45, 17.5 44, 17.5 37.5 Z" fill="${shell}"/>
      <rect x="20.5" y="27.5" width="23" height="15.5" rx="6.8" fill="#0f172a" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      ${face}
    `;
  }

  function svgDoctorMuerte(emo) {
    let brows = "", eyes = "", mouth = "", gear = "";
    if (emo === "trabajando") {
      gear = `<path d="M21 20.5 L26.5 15 M24.5 14 L27.5 17 M37.5 15 L43 20.5" stroke="#cbd5e1" stroke-width="2.3" stroke-linecap="round"/>`;
      brows = `<path d="M22 30 L29 33" stroke="#334155" stroke-width="2.2" stroke-linecap="round"/><path d="M42 30 L35 33" stroke="#334155" stroke-width="2.2" stroke-linecap="round"/>`;
    } else if (emo === "contrariado") {
      brows = `<path d="M21.5 29.5 L29.5 33" stroke="#1e293b" stroke-width="2.4" stroke-linecap="round"/><path d="M42.5 29.5 L34.5 33" stroke="#1e293b" stroke-width="2.4" stroke-linecap="round"/>`;
    } else if (emo === "suspicaz") {
      brows = `<path d="M22 29 L30 30.5" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/><path d="M34 33 L42 31" stroke="#1e293b" stroke-width="2.2" stroke-linecap="round"/>`;
    }

    if (emo === "risueno" || emo === "bailando") {
      eyes = `<path d="M23.5 34.5 Q26.5 31.5 29.5 34.5" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/><path d="M34.5 34.5 Q37.5 31.5 40.5 34.5" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>`;
      mouth = `<path d="M26 39.5 Q32 45 38 39.5 Z" fill="#0f172a"/>`;
    } else if (emo === "asustado") {
      eyes = `<circle cx="26.5" cy="34" r="3.4" fill="#0f172a"/><circle cx="37.5" cy="34" r="3.4" fill="#0f172a"/><circle cx="26.5" cy="34" r="1.2" fill="#fff"/><circle cx="37.5" cy="34" r="1.2" fill="#fff"/>`;
      mouth = `<ellipse cx="32" cy="41.5" rx="3.5" ry="2.8" fill="#0f172a"/>`;
    } else if (emo === "hiper") {
      eyes = `<circle cx="26.5" cy="34" r="3.2" fill="#0f172a"/><circle cx="37.5" cy="34" r="3.2" fill="#0f172a"/><circle cx="27.5" cy="33" r="1.3" fill="#fde047"/><circle cx="38.5" cy="33" r="1.3" fill="#fde047"/>`;
      mouth = `<path d="M26.5 39.5 Q32 45 37.5 39.5 Z" fill="#fb7185" stroke="#0f172a" stroke-width="1.6"/>`;
    } else {
      eyes = `<g class="mascot-blink"><circle cx="26.5" cy="34" r="2.8" fill="#0f172a"/><circle cx="37.5" cy="34" r="2.8" fill="#0f172a"/></g>`;
      mouth = emo === "contrariado"
        ? `<path d="M28.5 41.5 Q32 39.5 35.5 41.5" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>`
        : `<path d="M28 40 Q32 42.8 36 40" fill="none" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>`;
    }

    return `
      ${extrasEmocion(emo, "#e2e8f0")}
      <g stroke="#f1f5f9" stroke-width="4.5" stroke-linecap="round">
        <line x1="11.5" y1="18.5" x2="52.5" y2="50.5"/>
        <line x1="52.5" y1="18.5" x2="11.5" y2="50.5"/>
      </g>
      <circle cx="11.5" cy="18.5" r="3.4" fill="#f8fafc"/><circle cx="52.5" cy="18.5" r="3.4" fill="#f8fafc"/>
      <circle cx="11.5" cy="50.5" r="3.4" fill="#f8fafc"/><circle cx="52.5" cy="50.5" r="3.4" fill="#f8fafc"/>
      ${gear}
      <path d="M19 34 C19 22, 45 22, 45 34 C45 39.5, 41 42, 38.5 43 L38.5 47.5 L25.5 47.5 L25.5 43 C23 42, 19 39.5, 19 34 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.3"/>
      <path d="M20.5 27.5 Q32 23 43.5 27.5" fill="none" stroke="#64748b" stroke-width="3.2"/>
      <circle cx="32" cy="25.5" r="4.5" fill="#cbd5e1" stroke="#334155" stroke-width="1.5"/>
      <circle cx="32" cy="25.5" r="1.7" fill="#0f172a"/>
      ${brows}${eyes}${mouth}
    `;
  }

  function svgLuci(emo) {
    let eyes = "", mouth = "", brows = "", headband = "";
    if (emo === "trabajando") {
      headband = `<rect x="19.5" y="25" width="25" height="3.4" rx="1.6" fill="#f8fafc"/>`;
    }
    if (emo === "risueno" || emo === "hiper" || emo === "bailando") {
      eyes = `<path d="M23 34.5 Q26.5 30.8 30 34.5" fill="none" stroke="#fde047" stroke-width="2.5" stroke-linecap="round"/><path d="M34 34.5 Q37.5 30.8 41 34.5" fill="none" stroke="#fde047" stroke-width="2.5" stroke-linecap="round"/>`;
      mouth = `<path d="M27 39.5 Q32 45 37 39.5 Z" fill="#ff2a2a" stroke="#fde047" stroke-width="1.3"/>`;
    } else if (emo === "suspicaz") {
      eyes = `<path d="M22.5 34 L30 34.5" stroke="#fde047" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="37.5" cy="34" rx="2.9" ry="1.9" fill="#fde047"/>`;
      mouth = `<path d="M28.5 41.2 L35.5 40.2" fill="none" stroke="#fb7185" stroke-width="2.2" stroke-linecap="round"/>`;
    } else if (emo === "asustado") {
      eyes = `<circle cx="26.5" cy="34" r="3.6" fill="#fef08a"/><circle cx="37.5" cy="34" r="3.6" fill="#fef08a"/><circle cx="26.5" cy="34" r="1.3" fill="#09090b"/><circle cx="37.5" cy="34" r="1.3" fill="#09090b"/>`;
      mouth = `<ellipse cx="32" cy="41.4" rx="3.2" ry="2.4" fill="#ff4d4d"/>`;
    } else {
      brows = `<path d="M22 30.2 L29.5 33" stroke="#ff2a2a" stroke-width="2.3" stroke-linecap="round"/><path d="M42 30.2 L34.5 33" stroke="#ff2a2a" stroke-width="2.3" stroke-linecap="round"/>`;
      eyes = `<g class="mascot-blink"><circle cx="26.5" cy="34.5" r="2.9" fill="#fde047"/><circle cx="37.5" cy="34.5" r="2.9" fill="#fde047"/></g>`;
      mouth = emo === "buscando"
        ? `<circle cx="32" cy="40.5" r="2.2" fill="#fde047"/>`
        : `<path d="M28 41.8 Q32 39.2 36 41.8" fill="none" stroke="#ff2a2a" stroke-width="2.3" stroke-linecap="round"/>`;
    }

    return `
      ${extrasEmocion(emo, "#ff2a2a")}
      <!-- Cuernos rojos vivos asomando fuera del anillo -->
      <path d="M22 26 C16 14, 22 10, 27.5 22 Z" fill="#ff2a2a" stroke="#7f1d1d" stroke-width="1"/>
      <path d="M42 26 C48 14, 42 10, 36.5 22 Z" fill="#ff2a2a" stroke="#7f1d1d" stroke-width="1"/>
      <!-- Tridente rojo más centrado -->
      <path d="M47.5 25 L47.5 48 M44.8 26.8 L44.8 31.5 Q47.5 34.5 50.2 31.5 L50.2 26.8" fill="none" stroke="#ff2a2a" stroke-width="2.1" stroke-linecap="round"/>
      <!-- Cara negra con reborde rojo sutil para destacar sobre fondos oscuros -->
      <ellipse cx="32" cy="35.5" rx="13.8" ry="12" fill="#09090b" stroke="#ff2a2a" stroke-width="1.6" stroke-opacity="0.72"/>
      ${headband}${brows}${eyes}${mouth}
    `;
  }

  function svgAngelito(emo) {
    let eyes = "", mouth = "", brows = "", prop = "";
    if (emo === "trabajando") {
      prop = `<rect x="46" y="37" width="8.5" height="10.5" rx="1.6" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.1"/>`;
    }
    if (emo === "risueno" || emo === "hiper" || emo === "bailando") {
      eyes = `<path d="M23.5 34.5 Q26.5 31 29.5 34.5" fill="none" stroke="#334155" stroke-width="2.1" stroke-linecap="round"/><path d="M34.5 34.5 Q37.5 31 40.5 34.5" fill="none" stroke="#334155" stroke-width="2.1" stroke-linecap="round"/>`;
      mouth = `<path d="M28 39.5 Q32 44 36 39.5 Z" fill="#fb7185" stroke="#334155" stroke-width="1.4"/>`;
    } else if (emo === "contrariado") {
      brows = `<path d="M22.5 30.5 L29.5 32.5" stroke="#334155" stroke-width="2" stroke-linecap="round"/><path d="M41.5 30.5 L34.5 32.5" stroke="#334155" stroke-width="2" stroke-linecap="round"/>`;
      eyes = `<g class="mascot-blink"><circle cx="26.5" cy="34.5" r="2.3" fill="#334155"/><circle cx="37.5" cy="34.5" r="2.3" fill="#334155"/></g>`;
      mouth = `<path d="M29.5 41.2 Q32 39.5 34.5 41.2" fill="none" stroke="#334155" stroke-width="1.9" stroke-linecap="round"/>`;
    } else if (emo === "suspicaz") {
      brows = `<path d="M22.5 30 L30 31" stroke="#334155" stroke-width="2" stroke-linecap="round"/><path d="M34 33 L41.5 31.5" stroke="#334155" stroke-width="2" stroke-linecap="round"/>`;
      eyes = `<g class="mascot-blink"><circle cx="26.5" cy="34.5" r="2.2" fill="#334155"/><circle cx="37.5" cy="34.5" r="2.2" fill="#334155"/></g>`;
      mouth = `<path d="M29.5 40.5 L34.5 40.5" stroke="#334155" stroke-width="1.9" stroke-linecap="round"/>`;
    } else if (emo === "asustado") {
      eyes = `<circle cx="26.5" cy="34" r="3" fill="#334155"/><circle cx="37.5" cy="34" r="3" fill="#334155"/><circle cx="27.2" cy="33.2" r="1.1" fill="#fff"/><circle cx="38.2" cy="33.2" r="1.1" fill="#fff"/>`;
      mouth = `<ellipse cx="32" cy="41" rx="2.7" ry="3.2" fill="#fb7185" stroke="#334155" stroke-width="1.4"/>`;
    } else {
      eyes = `<g class="mascot-blink"><circle cx="26.5" cy="34.5" r="2.4" fill="#334155"/><circle cx="37.5" cy="34.5" r="2.4" fill="#334155"/></g>`;
      mouth = emo === "buscando"
        ? `<circle cx="32" cy="40.5" r="1.8" fill="#334155"/>`
        : `<path d="M29 39.8 Q32 42.3 35 39.8" fill="none" stroke="#334155" stroke-width="1.9" stroke-linecap="round"/>`;
    }

    return `
      ${extrasEmocion(emo, "#fde047")}
      <ellipse cx="32" cy="15.5" rx="10" ry="2.8" fill="none" stroke="#facc15" stroke-width="2.4"/>
      <path d="M19.5 35 C9.5 29, 8.5 41, 19.5 42 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
      <path d="M44.5 35 C54.5 29, 55.5 41, 44.5 42 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
      <circle cx="32" cy="35.5" r="12.5" fill="#fde68a" stroke="#f59e0b" stroke-width="1.2"/>
      <circle cx="22.5" cy="38" r="2.1" fill="#fda4af" opacity="0.65"/>
      <circle cx="41.5" cy="38" r="2.1" fill="#fda4af" opacity="0.65"/>
      ${brows}${eyes}${mouth}${prop}
    `;
  }

  function renderizarMascota(estado, progreso = 0.72, emocionOverride = null) {
    const box = document.getElementById("heroMascot");
    if (!box) return;

    const r = 27.5;
    const circ = 2 * Math.PI * r;
    const clamped = Math.max(0.06, Math.min(1, progreso));
    const dashOff = circ * (1 - clamped);
    const emo = resolverEmocion(estado, emocionOverride);

    let shell = "#f4511e", ringCol = "#f4511e", spark = "#facc15";
    if (estado === "GUARDIA") { shell = "#ef4444"; ringCol = "#ef4444"; spark = "#fde047"; }
    else if (estado === "NIT") { shell = "#4f46e5"; ringCol = "#6366f1"; spark = "#93c5fd"; }
    else if (estado === "DESC") { shell = "#10b981"; ringCol = "#10b981"; spark = "#a7f3d0"; }
    else if (estado === "DIA") { shell = "#f4511e"; ringCol = "#f4511e"; spark = "#facc15"; }
    else { shell = "#38bdf8"; ringCol = "#38bdf8"; spark = "#bae6fd"; }

    let cuerpoSvg = "";
    if (mascotaActual === "doctor_muerte") cuerpoSvg = svgDoctorMuerte(emo);
    else if (mascotaActual === "luci") cuerpoSvg = svgLuci(emo);
    else if (mascotaActual === "angelito") cuerpoSvg = svgAngelito(emo);
    else cuerpoSvg = svgBot(emo, shell, spark);

    box.dataset.mascota = mascotaActual;
    box.dataset.emocion = emo;
    box.style.overflow = "visible";

    box.innerHTML = `<svg viewBox="-4 -4 72 72" style="overflow:visible">
      <circle cx="32" cy="32" r="${r}" fill="rgba(15,23,42,0.52)" stroke="rgba(148,163,184,0.22)" stroke-width="4.2"/>
      <circle class="ring-progress" cx="32" cy="32" r="${r}" fill="none" stroke="${ringCol}" stroke-width="4.2"
        stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${dashOff}" transform="rotate(-90 32 32)"/>
      <g class="mascot-float">${cuerpoSvg}</g>
    </svg>`;
  }

  function tocarMascota(onHaptic) {
    let idx = Math.floor(Math.random() * TRUCOS.length);
    if (idx === ultimoTrucoIdx) idx = (idx + 1) % TRUCOS.length;
    ultimoTrucoIdx = idx;
    const truco = TRUCOS[idx];
    if (typeof onHaptic === "function") onHaptic(truco.haptic);

    const box = document.getElementById("heroMascot");
    if (!box) return;
    box.classList.remove("hop", "spin360", "wobble");
    void box.offsetWidth;
    box.classList.add(truco.cls);
  }

  function setMascota(id) {
    if (!MASCOTAS.includes(id)) return mascotaActual;
    mascotaActual = id;
    try { localStorage.setItem(STORAGE_MASCOTA, id); } catch (_) {}
    return mascotaActual;
  }

  function setEmocion(emocion) {
    if (emocion === null || emocion === "auto" || emocion === "") {
      emocionActual = null;
      try { localStorage.removeItem(STORAGE_EMOCION); } catch (_) {}
      return null;
    }
    if (!EMOCIONES.includes(emocion)) return emocionActual;
    emocionActual = emocion;
    try { localStorage.setItem(STORAGE_EMOCION, emocion); } catch (_) {}
    return emocionActual;
  }

  function getMascota() { return mascotaActual; }
  function getEmocion() { return emocionActual; }
  function listarMascotas() { return [...MASCOTAS]; }
  function listarEmociones() { return [...EMOCIONES]; }

  return {
    renderizarEscena, renderizarMascota, tocarMascota,
    setMascota, setEmocion, getMascota, getEmocion,
    listarMascotas, listarEmociones
  };
})();
