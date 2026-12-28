window.I18N = (() => {
  const catalog = {
    es: {
      appTitle: "Guardias",
      syncing: "Sincronizando…",
      calcNext: "Calculando próxima guardia",
      rangeBtn: "🌴 Rango",
      rangeFirst: "Toca el primer día",
      rangeLast: "Ahora toca el último día",
      rangeHits: "{n} guardias sustituibles",
      exportBtn: "📷 PNG",
      exportSubtitle: "Exportado desde Guardias Mini App",
      exportFail: "No se pudo exportar el PNG en este visor.",
      tabCalendar: "Cuadrante",
      tabSummary: "Resumen",
      tabChanges: "Cambios",
      monthBalance: "Balance del mes",
      noMonthEvents: "Sin eventos este mes.",
      loadTitle: "Carga de guardias",
      syncingYear: "Sincronizando meses del año…",
      loadingYear: "Cargando {year} ({done}/12 meses)…",
      guardsCount: "{n} guardias",
      yearAvg: "Media: {avg} guardias/mes · mes seleccionado resaltado en naranja",
      yearSynced: "Sincronizados {done}/12 meses de {year}…",
      mapTitle: "Mapa anual",
      vacDescBadge: "{n} vac/desc",
      legDay: "Día",
      legNight: "Noche",
      legVac: "Vac/Desc",
      legFree: "Libre",
      hmTipDefault: "Toca un día para ver detalle",
      lastMoves: "Últimos movimientos",
      noChanges: "No hay cambios registrados.",
      manualNote: "Manual",
      annulled: "Anulado",
      undoBtn: "↩️ Deshacer",
      undoing: "Deshaciendo último cambio…",
      reverted: "Cambio revertido",
      undoMissing: "Aún no está habilitado 'action=deshacer' en Código.gs.",
      undoFail: "No se pudo deshacer. Revisa el endpoint 'action=deshacer' en Código.gs.",
      loadingCalendar: "Cargando cuadrante…",
      loadError: "Error al cargar: {msg}",
      stateLabel: "Estado",
      noUpcoming: "Sin guardias próximas",
      see2027: "Desliza o pulsa › para ver 2027",
      todayLabel: "Hoy",
      nextGuard: "Próxima guardia · {date}",
      inProgress: "En curso o programada hoy",
      inDaysHours: "En {d}d {h}h ({hh}:00)",
      inHours: "En {h}h ({hh}:00)",
      freeDelete: "Libre / Borrar",
      proposeBtn: "🔁 Proponer cambio / Buscar relevo",
      checkingRelief: "Consultando disponibilidad de relevos…",
      copyBtn: "📋 Copiar",
      waBtn: "💬 WhatsApp",
      copied: "Mensaje copiado al portapapeles.",
      syncingCode: "Sincronizando {title}…",
      savedOk: "Guardado ✓",
      writePending: "Cambio guardado. Recuperación del calendario pendiente.",
      writeRejected: "El cambio no se ha guardado.",
      writeUnknown: "Resultado desconocido. Comprueba el cuadrante y el historial antes de repetir.",
      writeRefreshFail: "Cambio guardado, pero no se ha podido actualizar la vista. Recarga el cuadrante.",
      writeViewStale: "La vista puede estar desactualizada. Recarga el cuadrante.",
      saveFail: "No se pudo guardar el cambio.",
      saveError: "Error al guardar: {msg}",
      applyingRange: "Aplicando {code} al rango…",
      rangeUpdated: "{n} guardias actualizadas",
      reliefMsg:
        "🔁 Propuesta de cambio\n• Día: {date}\n• Mi turno actual: {title} ({code})\n• ¿Alguien libre / disponible para relevo?",
      reliefDetected: "• Libres detectados: {list}",
      reliefNone: "Nadie marcado como libre aún",
      reliefPending: "(Consulta multiusuario lista para activar en Código.gs)",
      weekdays: ["L", "M", "X", "J", "V", "S", "D"],
      exportWeekdays: ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"],
      months: [
        "enero", "febrero", "marzo", "abril", "mayo", "junio",
        "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
      ],
      monthsShort: ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]
    },
    ca: {
      appTitle: "Guàrdies",
      syncing: "Sincronitzant…",
      calcNext: "Calculant la propera guàrdia",
      rangeBtn: "🌴 Rang",
      rangeFirst: "Toca el primer dia",
      rangeLast: "Ara toca l'últim dia",
      rangeHits: "{n} guàrdies substituïbles",
      exportBtn: "📷 PNG",
      exportSubtitle: "Exportat des de Guàrdies Mini App",
      exportFail: "No s'ha pogut exportar el PNG en aquest visor.",
      tabCalendar: "Quadrant",
      tabSummary: "Resum",
      tabChanges: "Canvis",
      monthBalance: "Balanç del mes",
      noMonthEvents: "Sense esdeveniments aquest mes.",
      loadTitle: "Càrrega de guàrdies",
      syncingYear: "Sincronitzant mesos de l'any…",
      loadingYear: "Carregant {year} ({done}/12 mesos)…",
      guardsCount: "{n} guàrdies",
      yearAvg: "Mitjana: {avg} guàrdies/mes · mes seleccionat en taronja",
      yearSynced: "Sincronitzats {done}/12 mesos de {year}…",
      mapTitle: "Mapa anual",
      vacDescBadge: "{n} vac/desc",
      legDay: "Dia",
      legNight: "Nit",
      legVac: "Vac/Desc",
      legFree: "Lliure",
      hmTipDefault: "Toca un dia per veure'n el detall",
      lastMoves: "Últims moviments",
      noChanges: "No hi ha canvis registrats.",
      manualNote: "Manual",
      annulled: "Anul·lat",
      undoBtn: "↩️ Desfer",
      undoing: "Desfent l'últim canvi…",
      reverted: "Canvi revertit",
      undoMissing: "Encara no està habilitat 'action=deshacer' a Código.gs.",
      undoFail: "No s'ha pogut desfer. Revisa l'endpoint 'action=deshacer' a Código.gs.",
      loadingCalendar: "Carregant quadrant…",
      loadError: "Error en carregar: {msg}",
      stateLabel: "Estat",
      noUpcoming: "Sense guàrdies properes",
      see2027: "Llisca o prem › per veure 2027",
      todayLabel: "Avui",
      nextGuard: "Propera guàrdia · {date}",
      inProgress: "En curs o programada avui",
      inDaysHours: "D'aquí {d}d {h}h ({hh}:00)",
      inHours: "D'aquí {h}h ({hh}:00)",
      freeDelete: "Lliure / Esborrar",
      proposeBtn: "🔁 Proposar canvi / Buscar relleu",
      checkingRelief: "Consultant disponibilitat de relleus…",
      copyBtn: "📋 Copiar",
      waBtn: "💬 WhatsApp",
      copied: "Missatge copiat al porta-retalls.",
      syncingCode: "Sincronitzant {title}…",
      savedOk: "Desat ✓",
      writePending: "Canvi desat. Recuperació del calendari pendent.",
      writeRejected: "El canvi no s'ha desat.",
      writeUnknown: "Resultat desconegut. Comprova el quadrant i l'historial abans de repetir.",
      writeRefreshFail: "Canvi desat, però no s'ha pogut actualitzar la vista. Recarrega el quadrant.",
      writeViewStale: "La vista pot estar desactualitzada. Recarrega el quadrant.",
      saveFail: "No s'ha pogut desar el canvi.",
      saveError: "Error en desar: {msg}",
      applyingRange: "Aplicant {code} al rang…",
      rangeUpdated: "{n} guàrdies actualitzades",
      reliefMsg:
        "🔁 Proposta de canvi\n• Dia: {date}\n• El meu torn actual: {title} ({code})\n• Algú lliure / disponible per a relleu?",
      reliefDetected: "• Lliures detectats: {list}",
      reliefNone: "Ningú marcat com a lliure encara",
      reliefPending: "(Consulta multiusuari a punt per activar a Código.gs)",
      weekdays: ["D", "Dm", "Dc", "Dj", "Dv", "Ds", "Dg"],
      exportWeekdays: ["DLL", "DMA", "DME", "DIJ", "DIV", "DIS", "DIU"],
      months: [
        "gener", "febrer", "març", "abril", "maig", "juny",
        "juliol", "agost", "setembre", "octubre", "novembre", "desembre"
      ],
      monthsShort: ["G", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"]
    }
  };

  let currentLang = "es";

  function setLang(lang) {
    currentLang = catalog[lang] ? lang : "es";
    document.documentElement.lang = currentLang;
  }

  function getLang() {
    return currentLang;
  }

  function t(key, vars = {}) {
    const dict = catalog[currentLang] || catalog.es;
    let raw = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : catalog.es[key];
    if (Array.isArray(raw)) return raw;
    if (typeof raw !== "string") return String(key);
    return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
  }

  return { setLang, getLang, t };
})();
