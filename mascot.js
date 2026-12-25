window.MascotUI = (() => {
  const TRUCOS = [
    { cls: "hop", haptic: "medium" },
    { cls: "spin360", haptic: "heavy" },
    { cls: "wobble", haptic: "light" }
  ];
  let ultimoTrucoIdx = -1;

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

  function renderizarMascota(estado, progreso = 0.72) {
    const box = document.getElementById("heroMascot");
    if (!box) return;

    const r = 28;
    const circ = 2 * Math.PI * r;
    const clamped = Math.max(0.06, Math.min(1, progreso));
    const dashOff = circ * (1 - clamped);

    let shell = "#f4511e", ringCol = "#f4511e", spark = "#facc15", extra = "", face = "";
    if (estado === "GUARDIA") {
      shell = "#ef4444"; ringCol = "#ef4444"; spark = "#fde047";
      extra = `<circle class="mascot-beacon" cx="32" cy="14" r="3" fill="#fca5a5"/>`;
      face = `<circle cx="27" cy="33" r="2.7" fill="#f8fafc"/><circle cx="37" cy="33" r="2.7" fill="#f8fafc"/><path d="M28.5 39.2 Q32 42 35.5 39.2" fill="none" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>`;
    } else if (estado === "NIT") {
      shell = "#4f46e5"; ringCol = "#6366f1"; spark = "#93c5fd";
      extra = `<text class="mascot-zzz" x="42" y="21" font-size="9" font-weight="800" fill="#a5b4fc">Z</text>`;
      face = `<path d="M24 33.5 Q27 31 30 33.5" fill="none" stroke="#e0e7ff" stroke-width="2.1" stroke-linecap="round"/><path d="M34 33.5 Q37 31 40 33.5" fill="none" stroke="#e0e7ff" stroke-width="2.1" stroke-linecap="round"/>`;
    } else if (estado === "DESC") {
      shell = "#10b981"; ringCol = "#10b981"; spark = "#a7f3d0";
      extra = `<path class="mascot-sparkle" d="M45 14 L46.8 18 L51 19.5 L46.8 21 L45 25 L43.2 21 L39 19.5 L43.2 18 Z" fill="${spark}"/>`;
      face = `<rect x="22.5" y="30" width="8.5" height="5.5" rx="2" fill="#34d399"/><rect x="33" y="30" width="8.5" height="5.5" rx="2" fill="#34d399"/><path d="M28 39.5 Q32 42.5 36 39.5" fill="none" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round"/>`;
    } else if (estado === "DIA") {
      shell = "#f4511e"; ringCol = "#f4511e"; spark = "#facc15";
      extra = `<path class="mascot-sparkle" d="M45 14 L46.7 18 L50.8 19.5 L46.7 21 L45 25 L43.3 21 L39.2 19.5 L43.3 18 Z" fill="${spark}"/>`;
      face = `<g class="mascot-blink"><circle cx="27" cy="33" r="2.8" fill="#ffffff"/><circle cx="37" cy="33" r="2.8" fill="#ffffff"/></g><path d="M28.5 39.2 Q32 41.8 35.5 39.2" fill="none" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>`;
    } else {
      shell = "#38bdf8"; ringCol = "#38bdf8"; spark = "#bae6fd";
      extra = `<path class="mascot-sparkle" d="M45 14 L46.5 17.5 L50 19 L46.5 20.5 L45 24 L43.5 20.5 L40 19 L43.5 17.5 Z" fill="${spark}"/>`;
      face = `<g class="mascot-blink"><circle cx="27" cy="33" r="2.6" fill="#ffffff"/><circle cx="37" cy="33" r="2.6" fill="#ffffff"/></g><path d="M29 39.5 Q32 41.5 35 39.5" fill="none" stroke="#bae6fd" stroke-width="1.9" stroke-linecap="round"/>`;
    }

    box.innerHTML = `<svg viewBox="0 0 64 64">
      <circle cx="32" cy="32" r="${r}" fill="rgba(15,23,42,0.72)" stroke="rgba(148,163,184,0.22)" stroke-width="4.2"/>
      <circle class="ring-progress" cx="32" cy="32" r="${r}" fill="none" stroke="${ringCol}" stroke-width="4.2"
        stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${dashOff}" transform="rotate(-90 32 32)"/>
      <g class="mascot-float">
        ${extra}
        <rect x="29.5" y="19" width="5" height="4.5" rx="2.5" fill="${shell}"/>
        <path d="M18 35 C18 23, 46 23, 46 35 L46 37 C46 43, 41 44, 32 44 C23 44, 18 43, 18 37 Z" fill="${shell}"/>
        <rect x="21" y="27.5" width="22" height="15" rx="6.5" fill="#0f172a" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
        ${face}
      </g>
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

  return { renderizarEscena, renderizarMascota, tocarMascota };
})();
