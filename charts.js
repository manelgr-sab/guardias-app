window.ChartsUI = (() => {
  let hmVerticalInicializado = false;
  let ultimoContextoHeatmap = null;

  function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);
  }

  function enlazarTips(svg) {
    svg.onclick = (event) => {
      const celda = event.target.closest("[data-tip]");
      if (celda && svg.contains(celda)) window.mostrarTipHeatmap(celda.dataset.tip);
    };
  }

  function dibujarRectRedondeado(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, w, h, rad);
    } else {
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }
  }

  function renderizarDonut(ctx) {
    const { vistaAnio, vistaMes, diasActuales, animar, resolverColor, tituloLargo, i18n } = ctx;
    document.getElementById("resumenMesTitulo").textContent = i18n.t("months")[vistaMes - 1] + " " + vistaAnio;

    const conteo = {};
    let total = 0;
    Object.values(diasActuales).forEach((d) => {
      if (!d.turno || d.turno === "LIBRE") return;
      conteo[d.turno] = (conteo[d.turno] || 0) + 1;
      total++;
    });

    const svg = document.getElementById("donutSvg");
    const leg = document.getElementById("resumenLegend");
    svg.innerHTML = "";
    leg.innerHTML = "";

    if (animar) {
      svg.classList.remove("donut-enter");
      void svg.offsetWidth;
      svg.classList.add("donut-enter");
    }

    if (total === 0) {
      svg.innerHTML = `<circle cx="60" cy="60" r="44" fill="none" stroke="#334155" stroke-width="14"/><text x="60" y="65" text-anchor="middle" fill="#94a3b8" font-size="14" font-weight="700">0</text>`;
      leg.innerHTML = `<div style="color:#94a3b8;font-size:13px;">${i18n.t("noMonthEvents")}</div>`;
      return;
    }

    const r = 44;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    Object.keys(conteo).sort((a, b) => conteo[b] - conteo[a]).forEach((k) => {
      const val = conteo[k];
      const frac = val / total;
      const col = resolverColor(k).bg;
      const dash = frac * circ;
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", "60");
      c.setAttribute("cy", "60");
      c.setAttribute("r", r);
      c.setAttribute("fill", "none");
      c.setAttribute("stroke", col);
      c.setAttribute("stroke-width", "14");
      c.setAttribute("stroke-dasharray", `${dash} ${circ - dash}`);
      c.setAttribute("stroke-dashoffset", -offset);
      c.setAttribute("transform", "rotate(-90 60 60)");
      svg.appendChild(c);
      offset += dash;
      leg.innerHTML += `<div class="legend-item"><div class="legend-left"><span class="swatch" style="background:${col}"></span><span>${escaparHTML(tituloLargo(k))}</span></div><strong>${val}</strong></div>`;
    });
    svg.insertAdjacentHTML("beforeend", `<text x="60" y="66" text-anchor="middle" fill="#f8fafc" font-size="22" font-weight="800">${total}</text>`);
  }

  function renderizarSparklineAnual(ctx) {
    const { vistaAnio, vistaMes, cacheMeses, animar, esGuardiaCodigo, i18n } = ctx;
    const svg = document.getElementById("sparklineSvg");
    const badge = document.getElementById("sparkTotalBadge");
    const note = document.getElementById("sparkNote");
    if (!svg) return;

    const vals = [];
    let cargados = 0;
    let totalGuardias = 0;
    for (let m = 1; m <= 12; m++) {
      const dm = cacheMeses[`${vistaAnio}-${m}`];
      if (!dm) { vals.push(0); continue; }
      cargados++;
      let g = 0;
      Object.values(dm).forEach((d) => { if (esGuardiaCodigo(d.turno)) g++; });
      vals.push(g);
      totalGuardias += g;
    }

    badge.textContent = i18n.t("guardsCount", { n: totalGuardias });
    const maxVal = Math.max(8, ...vals);
    const padL = 18, padR = 14, padT = 18, padB = 26;
    const w = 340 - padL - padR, h = 118 - padT - padB, stepX = w / 11;

    const pts = vals.map((v, i) => ({
      x: padL + i * stepX,
      y: padT + h - (v / maxVal) * h,
      v, m: i + 1, ok: !!cacheMeses[`${vistaAnio}-${i + 1}`]
    }));

    let lineD = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6, cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6, cp2y = p2.y - (p3.y - p1.y) / 6;
      lineD += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    const areaD = `${lineD} L ${pts[11].x} ${padT + h} L ${pts[0].x} ${padT + h} Z`;

    const monthsShort = i18n.t("monthsShort");
    const dots = pts.map((p) => {
      const isVista = p.m === vistaMes;
      const col = isVista ? "#f97316" : (p.ok ? "#38bdf8" : "#475569");
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isVista ? 4.4 : 2.8}" fill="${col}" stroke="#0b1120" stroke-width="1.4"/>
        ${isVista ? `<text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" fill="#fdba74" font-size="9.5" font-weight="800">${p.v}</text>` : ""}`;
    }).join("");

    const labels = pts.map((p, i) => `<text x="${p.x.toFixed(1)}" y="110" text-anchor="middle" fill="${p.m === vistaMes ? "#f8fafc" : "#64748b"}" font-size="9.5" font-weight="${p.m === vistaMes ? "800" : "600"}">${monthsShort[i]}</text>`).join("");

    svg.innerHTML = `<defs>
        <linearGradient id="sparkArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.38"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/></linearGradient>
        <linearGradient id="sparkStroke" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#38bdf8"/><stop offset="60%" stop-color="#818cf8"/><stop offset="100%" stop-color="#f97316"/></linearGradient>
      </defs>
      <line x1="${padL}" y1="${padT + h}" x2="${340 - padR}" y2="${padT + h}" stroke="rgba(148,163,184,0.18)" stroke-width="1"/>
      <path class="${animar ? "spark-area-enter" : ""}" d="${areaD}" fill="url(#sparkArea)"/>
      <path id="sparkLinePath" d="${lineD}" fill="none" stroke="url(#sparkStroke)" stroke-width="2.5" stroke-linecap="round"/>
      ${dots}${labels}`;

    if (animar) {
      const lp = document.getElementById("sparkLinePath");
      if (lp && lp.getTotalLength) {
        const len = lp.getTotalLength();
        lp.style.strokeDasharray = `${len}`;
        lp.style.strokeDashoffset = `${len}`;
        lp.getBoundingClientRect();
        lp.style.transition = "stroke-dashoffset 1.1s cubic-bezier(0.22, 1, 0.36, 1)";
        lp.style.strokeDashoffset = "0";
      }
    }

    note.textContent = cargados === 12
      ? i18n.t("yearAvg", { avg: (totalGuardias / 12).toFixed(1) })
      : i18n.t("yearSynced", { done: cargados, year: vistaAnio });
  }

  function renderizarHeatmapVertical(ctx) {
    const { vistaAnio, cacheMeses, esDescVacCodigo, resolverColor, tituloLargo, i18n } = ctx;
    const svg = document.getElementById("heatmapVertSvg");
    if (!svg) return;

    const colMesW = 36;
    const gap = 6;
    const usableW = 340 - colMesW - gap * 7 - 12;
    const cell = Math.floor(usableW / 7);
    const step = cell + gap;

    const offsetIni = (new Date(vistaAnio, 0, 1).getDay() + 6) % 7;
    const esBisiesto = (vistaAnio % 4 === 0 && vistaAnio % 100 !== 0) || (vistaAnio % 400 === 0);
    const totalDias = esBisiesto ? 366 : 365;
    const totalSemanas = Math.ceil((totalDias + offsetIni) / 7);
    const height = totalSemanas * step + 16;

    const months = i18n.t("months");
    const marcasMes = [];
    const celdas = [];
    let ultimoMes = -1;

    for (let idx = 0; idx < totalDias; idx++) {
      const dt = new Date(vistaAnio, 0, 1 + idx);
      const m = dt.getMonth() + 1;
      const d = dt.getDate();
      const colIdx = (idx + offsetIni) % 7;
      const rowIdx = Math.floor((idx + offsetIni) / 7);

      const x = colMesW + 6 + colIdx * step;
      const y = 8 + rowIdx * step;

      if (m !== ultimoMes && d <= 7) {
        ultimoMes = m;
        marcasMes.push(
          `<text x="6" y="${(y + cell * 0.68).toFixed(1)}" fill="#94a3b8" font-size="10" font-weight="800">${months[m - 1].slice(0, 3).toUpperCase()}</text>`
        );
      }

      const iso = `${vistaAnio}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dm = cacheMeses[`${vistaAnio}-${m}`];
      const turno = dm && dm[iso] ? dm[iso].turno : "";

      let fill = "rgba(148,163,184,0.06)";
      let textFill = "#64748b";
      if (dm) {
        if (esDescVacCodigo(turno)) {
          fill = "#10b981";
          textFill = "#052e16";
        } else if (turno && turno !== "LIBRE") {
          fill = resolverColor(turno).bg;
          textFill = resolverColor(turno).fg || "#f8fafc";
        } else {
          fill = "rgba(148,163,184,0.16)";
          textFill = "#cbd5e1";
        }
      }

      const txt = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")} · ${turno ? tituloLargo(turno) : i18n.t("legFree")}`;
      celdas.push(
        `<g class="hm-cell" data-tip="${escaparHTML(txt)}">` +
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="5" fill="${fill}" stroke="rgba(255,255,255,0.06)" stroke-width="0.8"/>` +
          `<text x="${(x + cell / 2).toFixed(1)}" y="${(y + cell * 0.66).toFixed(1)}" text-anchor="middle" fill="${textFill}" font-size="9.5" font-weight="800">${d}</text>` +
        `</g>`
      );
    }

    svg.setAttribute("viewBox", `0 0 340 ${height}`);
    svg.innerHTML = marcasMes.join("") + celdas.join("");
    enlazarTips(svg);
  }

  function enlazarToggleVertical(ctx) {
    const btn = document.getElementById("btnToggleHmVertical");
    const box = document.getElementById("hmVertCollapse");
    if (!btn || !box) return;

    const hostCard = box.closest(".card");
    if (hostCard) hostCard.classList.add("hm-host-card");

    if (!hmVerticalInicializado) {
      hmVerticalInicializado = true;
      btn.addEventListener("click", () => {
        const abrir = !box.classList.contains("is-open");
        box.classList.toggle("is-open", abrir);
        document.body.classList.toggle("hm-vert-fullscreen", abrir);
        btn.setAttribute("aria-expanded", String(abrir));
        btn.textContent = abrir ? "✕ Cerrar" : "⤢ Vertical";

        if (abrir) {
          renderizarHeatmapVertical(ultimoContextoHeatmap || ctx);
          const wrap = document.getElementById("heatmapVertWrap");
          if (wrap) wrap.scrollTop = 0;
        }
      });
    }

    if (box.classList.contains("is-open")) {
      renderizarHeatmapVertical(ctx);
    }
  }

  function renderizarHeatmapAnual(ctx) {
    const { vistaAnio, cacheMeses, animar, esDescVacCodigo, resolverColor, tituloLargo, i18n } = ctx;
    const svg = document.getElementById("heatmapSvg");
    const vacBadge = document.getElementById("hmVacBadge");
    if (!svg) return;

    ultimoContextoHeatmap = ctx;

    const cell = 8.4, gap = 2.2, step = cell + gap, offX = 14, offY = 16;
    const offsetIni = (new Date(vistaAnio, 0, 1).getDay() + 6) % 7;
    const esBisiesto = (vistaAnio % 4 === 0 && vistaAnio % 100 !== 0) || (vistaAnio % 400 === 0);
    const totalDias = esBisiesto ? 366 : 365;

    let totalVac = 0, ultimoMesLabel = -1;
    const rects = [], monthLabels = [];
    const months = i18n.t("months");

    for (let idx = 0; idx < totalDias; idx++) {
      const dt = new Date(vistaAnio, 0, 1 + idx);
      const m = dt.getMonth() + 1, d = dt.getDate();
      const colIdx = Math.floor((idx + offsetIni) / 7), rowIdx = (idx + offsetIni) % 7;
      const x = offX + colIdx * step, y = offY + rowIdx * step;

      if (m !== ultimoMesLabel) {
        ultimoMesLabel = m;
        monthLabels.push(`<text x="${x.toFixed(1)}" y="10" fill="#64748b" font-size="8" font-weight="700">${months[m - 1].slice(0, 3).toUpperCase()}</text>`);
      }

      const iso = `${vistaAnio}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dm = cacheMeses[`${vistaAnio}-${m}`];
      const turno = dm && dm[iso] ? dm[iso].turno : "";
      let fill = "rgba(148,163,184,0.06)";
      if (dm) {
        if (esDescVacCodigo(turno)) { fill = "#10b981"; totalVac++; }
        else if (turno && turno !== "LIBRE") fill = resolverColor(turno).bg;
        else fill = "rgba(148,163,184,0.14)";
      }
      const txt = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")} · ${turno ? tituloLargo(turno) : i18n.t("legFree")}`;
      rects.push(`<rect class="hm-cell" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="2" fill="${fill}" data-tip="${escaparHTML(txt)}"/>`);
    }

    const dayMarks = ["L", "", "X", "", "V", "", "D"].map((l, i) =>
      l ? `<text x="2" y="${(offY + i * step + 7).toFixed(1)}" fill="#64748b" font-size="7.5" font-weight="700">${l}</text>` : ""
    ).join("");
    const widthTotal = offX + Math.ceil((totalDias + offsetIni) / 7) * step + 4;
    svg.setAttribute("viewBox", `0 0 ${widthTotal.toFixed(0)} 96`);
    svg.innerHTML = dayMarks + monthLabels.join("") + rects.join("");
    enlazarTips(svg);
    vacBadge.textContent = i18n.t("vacDescBadge", { n: totalVac });

    if (animar) {
      svg.classList.remove("hm-enter");
      void svg.offsetWidth;
      svg.classList.add("hm-enter");
    }

    enlazarToggleVertical(ctx);
  }

  async function exportarMesImagen(ctx) {
    const { vistaAnio, vistaMes, diasActuales, resolverColor, textoBadge, haptico, i18n, tg } = ctx;
    haptico("medium");
    try {
      const canvas = document.createElement("canvas");
      const W = 980, H = 760;
      canvas.width = W; canvas.height = H;
      const ctx2d = canvas.getContext("2d");
      if (!ctx2d) throw new Error("Canvas no disponible");

      const grad = ctx2d.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#172554");
      grad.addColorStop(0.55, "#0b1120");
      grad.addColorStop(1, "#070c17");
      ctx2d.fillStyle = grad;
      ctx2d.fillRect(0, 0, W, H);

      const monthName = i18n.t("months")[vistaMes - 1].toUpperCase();
      ctx2d.fillStyle = "#f8fafc";
      ctx2d.font = "800 34px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx2d.fillText(`Cuadrante · ${monthName} ${vistaAnio}`, 40, 68);

      ctx2d.fillStyle = "#94a3b8";
      ctx2d.font = "600 16px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx2d.fillText(i18n.t("exportSubtitle"), 40, 98);

      const diasSem = i18n.t("exportWeekdays");
      const padX = 40, topY = 132, gap = 10, cellW = (W - padX * 2 - gap * 6) / 7, cellH = 84;

      ctx2d.fillStyle = "#94a3b8";
      ctx2d.font = "700 15px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx2d.textAlign = "center";
      diasSem.forEach((d, i) => ctx2d.fillText(d, padX + i * (cellW + gap) + cellW / 2, topY));

      const primerDia = new Date(vistaAnio, vistaMes - 1, 1);
      const offsetLunes = (primerDia.getDay() + 6) % 7;
      const totalDias = new Date(vistaAnio, vistaMes, 0).getDate();

      for (let d = 1; d <= totalDias; d++) {
        const idx = offsetLunes + d - 1;
        const colIdx = idx % 7, rowIdx = Math.floor(idx / 7);
        const x = padX + colIdx * (cellW + gap);
        const y = topY + 18 + rowIdx * (cellH + gap);
        const iso = `${vistaAnio}-${String(vistaMes).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const info = diasActuales[iso] || { turno: "LIBRE" };
        const col = resolverColor(info.turno);

        ctx2d.fillStyle = "rgba(30, 41, 59, 0.85)";
        dibujarRectRedondeado(ctx2d, x, y, cellW, cellH, 14);
        ctx2d.fill();

        ctx2d.fillStyle = "#cbd5e1";
        ctx2d.font = "700 16px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx2d.textAlign = "left";
        ctx2d.fillText(String(d), x + 12, y + 26);

        if (info.turno && info.turno !== "LIBRE") {
          ctx2d.fillStyle = col.bg === "transparent" ? "#334155" : col.bg;
          dibujarRectRedondeado(ctx2d, x + 10, y + 40, cellW - 20, 32, 8);
          ctx2d.fill();

          ctx2d.fillStyle = col.fg;
          ctx2d.font = "800 13px -apple-system, BlinkMacSystemFont, sans-serif";
          ctx2d.textAlign = "center";
          ctx2d.fillText(textoBadge(info.turno), x + cellW / 2, y + 61);
        }
      }

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("No se pudo generar la imagen");

      const fileName = `cuadrante-${vistaAnio}-${String(vistaMes).padStart(2, "0")}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${i18n.t("appTitle")} ${monthName} ${vistaAnio}`
        });
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = fileName;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (tg && tg.openLink) {
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
    } catch (err) {
      console.error("exportarMesImagen:", err);
      alert(i18n.t("exportFail"));
    }
  }

  return {
    renderizarDonut,
    renderizarSparklineAnual,
    renderizarHeatmapAnual,
    renderizarHeatmapVertical,
    exportarMesImagen
  };
})();
