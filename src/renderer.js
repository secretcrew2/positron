import { clamp01 } from "./layout.js";

export function resolveColor(token) {
  const palette = {
    cyan: "#38BDF8",
    amber: "#FBBF24",
    chalk: "#F8FAFC",
    danger: "#F87171",
    muted: "#94A3B8"
  };
  return palette[token] || token || "#38BDF8";
}

export function ptToPx(pt, grid, unit) {
  if (!Array.isArray(pt) || pt.length < 2) return { x: 0, y: 0 };
  if (unit === "px") return { x: Number(pt[0]), y: Number(pt[1]) };
  return {
    x: Number((grid.ox + Number(pt[0]) * grid.sx).toFixed(2)),
    y: Number((grid.oy - Number(pt[1]) * grid.sy).toFixed(2))
  };
}

export function computeElementStateAtTime(el, globalTime, geomTime = globalTime, geomAt = el.at ?? 0) {
  const t = Math.max(0, Number(globalTime) || 0);
  const animationTime = el.timeDomain === "geometry"
    ? Math.max(0, Number(geomTime) || 0)
    : t;
  const at = Number(el.at ?? 0);
  const animationAt = el.timeDomain === "geometry" ? Number(geomAt ?? at) : at;
  const duration = Math.max(0.001, Number(el.duration ?? 0.6));
  const hideAt = el.hideAt != null ? Number(el.hideAt) : null;
  const dimAt = el.dimAt != null ? Number(el.dimAt) : null;
  const dimOpacity = typeof el.dimOpacity === "number" ? el.dimOpacity : 0.22;
  const baseOpacity = typeof el.opacity === "number" ? el.opacity : 1;

  if (t === 0 && at > 0.2) {
    return { visible: false, progress: 0, opacity: 0 };
  }
  if (t < at) {
    return { visible: false, progress: 0, opacity: 0 };
  }
  if (hideAt != null && t >= hideAt) {
    return { visible: false, progress: 1, opacity: 0 };
  }

  const progress = animationAt === 0 && el.duration == null
    ? 1
    : clamp01((animationTime - animationAt) / duration);
  let opacity = baseOpacity;

  if (dimAt != null && t >= dimAt) {
    const dimFade = clamp01((t - dimAt) / 0.25);
    opacity = baseOpacity * (1 - dimFade) + dimOpacity * dimFade;
  }

  return { visible: true, progress, opacity };
}

export function createSvgEl(tag, attrs = {}) {
  const svgNs = "http://www.w3.org/2000/svg";
  const node = document.createElementNS(svgNs, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) node.setAttribute(k, String(v));
  }
  return node;
}

export function samplePlotPoints(el, grid) {
  const [x0, x1] = Array.isArray(el.domain) ? el.domain : [0, 12];
  const samples = Math.max(8, Number(el.samples) || 64);
  // eslint-disable-next-line no-new-func
  const fn = new Function("x", `with (Math) { return (${el.expr || "0"}); }`);
  const pts = [];

  for (let i = 0; i <= samples; i++) {
    const x = x0 + ((x1 - x0) * i) / samples;
    const y = fn(x);
    if (typeof y === "number" && Number.isFinite(y)) {
      pts.push(ptToPx([x, y], grid, el.unit || "meters"));
    }
  }
  return pts;
}

export function createElementNode(el, grid) {
  if (el.type === "latexPill" || el.type === "prosePill") {
    return null;
  }

  const stroke = resolveColor(el.color);
  const width = Number(el.width) || 4;

  if (el.type === "line") {
    const p1 = ptToPx(el.from, grid, el.unit);
    const p2 = ptToPx(el.to, grid, el.unit);
    const line = createSvgEl("line", {
      id: `el-${el.id}`,
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      stroke,
      "stroke-width": width,
      "stroke-linecap": "round"
    });
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
    line.style.strokeDasharray = `${len}`;
    line.style.strokeDashoffset = `${len}`;
    return { root: line, kind: "strokeDraw", totalLen: len };
  }

  if (el.type === "dashedLine") {
    const p1 = ptToPx(el.from, grid, el.unit);
    const p2 = ptToPx(el.to, grid, el.unit);
    const line = createSvgEl("line", {
      id: `el-${el.id}`,
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      stroke,
      "stroke-width": el.width || 2.5,
      "stroke-dasharray": el.dash || "10 10"
    });
    if (el.mode === "clip") {
      const len = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
      line.style.strokeDasharray = `${len}`;
      line.style.strokeDashoffset = `${len}`;
      return { root: line, kind: "strokeDraw", totalLen: len, preserveDash: true };
    }
    return { root: line, kind: "fade" };
  }

  if (el.type === "arrow") {
    const p1 = ptToPx(el.from, grid, el.unit);
    const p2 = ptToPx(el.to, grid, el.unit);
    const g = createSvgEl("g", { id: `el-${el.id}` });
    const shaft = createSvgEl("line", {
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      stroke,
      "stroke-width": el.width || 5,
      "stroke-linecap": "round",
      ...(el.dash ? { "stroke-dasharray": el.dash } : {})
    });
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const headLen = Math.max(12, (el.width || 5) * 3.2);
    const a1 = angle + Math.PI * 0.82;
    const a2 = angle - Math.PI * 0.82;
    const hx1 = p2.x + Math.cos(a1) * headLen;
    const hy1 = p2.y + Math.sin(a1) * headLen;
    const hx2 = p2.x + Math.cos(a2) * headLen;
    const hy2 = p2.y + Math.sin(a2) * headLen;
    const head = createSvgEl("polygon", {
      points: `${p2.x},${p2.y} ${hx1.toFixed(1)},${hy1.toFixed(1)} ${hx2.toFixed(1)},${hy2.toFixed(1)}`,
      fill: stroke
    });
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
    shaft.style.strokeDasharray = `${len}`;
    shaft.style.strokeDashoffset = `${len}`;
    head.style.opacity = "0";
    g.appendChild(shaft);
    g.appendChild(head);
    return { root: g, kind: "arrow", shaft, head, totalLen: len };
  }

  if (el.type === "plot" || el.type === "dashedPlot") {
    const pts = samplePlotPoints(el, grid);
    const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    const pathEl = createSvgEl("path", {
      id: `el-${el.id}`,
      d,
      fill: "none",
      stroke,
      "stroke-width": el.width || (el.type === "plot" ? 5 : 2.5),
      ...(el.type === "dashedPlot" ? { "stroke-dasharray": el.dash || "10 8" } : {})
    });
    let totalLen = 1;
    try {
      totalLen = pathEl.getTotalLength() || 1;
    } catch {
      totalLen = Math.max(1, pts.length * 14);
    }
    if (el.type === "plot") {
      pathEl.style.strokeDasharray = `${totalLen}`;
      pathEl.style.strokeDashoffset = `${totalLen}`;
    }
    return { root: pathEl, kind: el.type === "plot" ? "strokeDraw" : "fade", totalLen };
  }

  if (el.type === "node") {
    const pos = ptToPx(el.pos, grid, el.unit);
    const r = Number(el.r) || 12;
    const g = createSvgEl("g", { id: `el-${el.id}` });
    const circle = createSvgEl("circle", {
      cx: pos.x,
      cy: pos.y,
      r,
      fill: el.fill || "#0B0E14",
      stroke: el.stroke || stroke,
      "stroke-width": 3.5
    });
    g.appendChild(circle);
    if (el.label) {
      const txt = createSvgEl("text", {
        x: pos.x + r + 8,
        y: pos.y + 5,
        fill: stroke,
        "font-size": "28",
        "font-weight": "600"
      });
      txt.textContent = el.label;
      g.appendChild(txt);
    }
    return { root: g, kind: "pop" };
  }

  if (el.type === "arc") {
    const { x, y } = ptToPx(el.center || [0, 0], grid, el.unit);
    const radius = Math.max(1, Number(el.radiusPx) || 110);
    const start = Number(el.startAngle) || 0;
    const end = Number(el.endAngle) || 0;
    const toPoint = (deg) => {
      const rad = (deg * Math.PI) / 180;
      return [x + radius * Math.cos(rad), y - radius * Math.sin(rad)];
    };
    const [sx, sy] = toPoint(start);
    const [ex, ey] = toPoint(end);
    const delta = end - start;
    const d = `M ${sx} ${sy} A ${radius} ${radius} 0 ${Math.abs(delta) > 180 ? 1 : 0} ${delta >= 0 ? 0 : 1} ${ex} ${ey}`;
    const pathEl = createSvgEl("path", { id: `el-${el.id}`, d, fill: "none", stroke, "stroke-width": width });
    return { root: pathEl, kind: "fade" };
  }

  if (el.type === "pulse") {
    const from = ptToPx(el.from, grid, el.unit);
    const to = ptToPx(el.to, grid, el.unit);
    const dot = createSvgEl("circle", { id: `el-${el.id}`, cx: from.x, cy: from.y, r: Number(el.r) || 9, fill: stroke });
    return { root: dot, kind: "pulse", from, to };
  }

  if (el.type === "ring") {
    const pos = ptToPx(el.pos, grid, el.unit);
    return { root: createSvgEl("circle", { id: `el-${el.id}`, cx: pos.x, cy: pos.y, r: Number(el.r) || 28, fill: "none", stroke, "stroke-width": width }), kind: "pop" };
  }

  if (el.type === "crosshair") {
    const pos = ptToPx(el.pos, grid, el.unit);
    const g = createSvgEl("g", { id: `el-${el.id}` });
    const size = Number(el.size) || 18;
    g.appendChild(createSvgEl("line", { x1: pos.x - size, y1: pos.y, x2: pos.x + size, y2: pos.y, stroke, "stroke-width": width }));
    g.appendChild(createSvgEl("line", { x1: pos.x, y1: pos.y - size, x2: pos.x, y2: pos.y + size, stroke, "stroke-width": width }));
    return { root: g, kind: "pop" };
  }

  if (el.type === "label") {
    const pos = ptToPx(el.pos, grid, el.unit);
    const box = createSvgEl("foreignObject", { id: `el-${el.id}`, x: pos.x, y: pos.y, width: Number(el.boxWidth) || 420, height: Number(el.boxHeight) || 72 });
    const inner = document.createElement("div");
    inner.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
    inner.style.color = stroke;
    inner.style.fontSize = `${Number(el.fontPx) || 24}px`;
    inner.style.textAlign = el.align || "left";
    if (el.latex) renderLatexInto(inner, el.latex);
    else if (Array.isArray(el.parts)) {
      for (const part of el.parts) {
        const span = document.createElement("span");
        if (part.latex) renderLatexInto(span, part.latex);
        else span.textContent = part.text || "";
        inner.appendChild(span);
      }
    } else inner.textContent = el.text || "";
    box.appendChild(inner);
    return { root: box, kind: "fade" };
  }

  return null;
}

export function updateElementsInCameraRig(cameraRigEl, elements = [], grid, globalTime = 0, elementMap = new Map(), geomTime = globalTime, geometryAtMap = new Map()) {
  if (!cameraRigEl) return;
  const activeGrid = grid || { ox: 960, oy: 540, sx: 40, sy: 40 };

  for (const el of elements) {
    if (!el?.id) continue;
    let entry = elementMap.get(el.id);
    if (!entry) {
      entry = createElementNode(el, activeGrid);
      if (!entry) continue;
      elementMap.set(el.id, entry);
      cameraRigEl.appendChild(entry.root);
    }

    const geomAt = geometryAtMap.get(el.id) ?? el.at ?? 0;
    const { visible, progress, opacity } = computeElementStateAtTime(el, globalTime, geomTime, geomAt);
    if (!visible) {
      entry.root.style.display = "none";
      entry.root.style.opacity = "0";
      continue;
    }

    entry.root.style.display = "";
    entry.root.style.opacity = String(entry.kind === "fade" ? opacity * progress : opacity);

    if (entry.kind === "strokeDraw") {
      if (!entry.preserveDash) entry.root.style.strokeDasharray = String(entry.totalLen);
      entry.root.style.strokeDashoffset = String((1 - progress) * entry.totalLen);
    } else if (entry.kind === "arrow") {
      entry.shaft.style.strokeDashoffset = String((1 - progress) * entry.totalLen);
      entry.head.style.opacity = progress >= 0.82 ? "1" : "0";
    } else if (entry.kind === "pop") {
      const scale = 0.85 + 0.15 * progress;
      entry.root.style.transformBox = "fill-box";
      entry.root.style.transformOrigin = "center";
      entry.root.style.transform = `scale(${scale.toFixed(3)})`;
    } else if (entry.kind === "pulse") {
      entry.root.setAttribute("cx", String(entry.from.x + (entry.to.x - entry.from.x) * progress));
      entry.root.setAttribute("cy", String(entry.from.y + (entry.to.y - entry.from.y) * progress));
    }
  }
}

export function computeEquationHudState(scene, t) {
  const steps = [...(scene?.steps || [])].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const activeStep = steps.filter((s) => (s.at ?? 0) <= t).pop() || null;

  let activeBlockId = null;
  let rightTopTrail = [];
  let derivationStack = [];
  const mainStack = [];

  for (const s of steps) {
    if ((s.at ?? 0) > t) break;

    if (s.exitDerivationOverlay) {
      activeBlockId = null;
      rightTopTrail = [];
      derivationStack = [];
    } else if (s.derivationOverlay) {
      if (s.derivationBlockId && s.derivationBlockId !== activeBlockId) {
        activeBlockId = s.derivationBlockId;
        rightTopTrail = [];
        derivationStack = [];
      }
      const derivationLatex = s.equation || s.equationLatex;
      if (derivationLatex && !derivationStack.some((item) => item.at === (s.at ?? 0))) {
        derivationStack.push({
          id: s.id || `derivation-${derivationStack.length + 1}`,
          at: s.at ?? 0,
          latex: derivationLatex,
          fontPx: s.derivationFontPx ?? 42
        });
      }
      if (Array.isArray(s.parkRightTop)) {
        for (const item of s.parkRightTop) {
          if (item?.latex && !rightTopTrail.some((x) => x.id === item.id || x.latex === item.latex)) {
            rightTopTrail.push({
              id: item.id || `rt-${rightTopTrail.length + 1}`,
              latex: item.latex,
              fontPx: item.fontPx ?? 30,
              visibleAt: s.at ?? 0
            });
          }
        }
      }
    } else if (activeBlockId !== null) {
      activeBlockId = null;
      rightTopTrail = [];
      derivationStack = [];
    }

    if (s.promoteMainEq?.latex) {
      const idx = mainStack.length + 1;
      const bareLatex = `${idx}.\\; ${s.promoteMainEq.latex}`;
      if (!mainStack.some((m) => m.rawLatex === s.promoteMainEq.latex)) {
        const closesAt = s.derivationOverlay
          ? (steps.find((candidate) => candidate.at > s.at && (!candidate.derivationOverlay || candidate.exitDerivationOverlay))?.at ?? Infinity)
          : s.at;
        mainStack.push({
          id: s.promoteMainEq.id || `main-${idx}`,
          rawLatex: s.promoteMainEq.latex,
          bareLatex,
          fontPx: s.promoteMainEq.fontPx ?? 34,
          visibleAt: closesAt
        });
      }
    }
  }

  return { steps, activeStep, rightTopTrail, derivationStack, mainStack };
}

export function renderLatexInto(el, latex, { fontPx = null, fontEm = null } = {}) {
  if (!el) return;
  if (typeof fontPx === "number") {
    el.style.fontSize = `${fontPx}px`;
  } else if (typeof fontEm === "number") {
    // Compatibility for existing scene specs; resolve the 24px root once.
    el.style.fontSize = `${fontEm * 24}px`;
  }
  if (!latex) {
    el.innerHTML = "";
    return;
  }
  if (typeof window !== "undefined" && window.katex && typeof window.katex.render === "function") {
    window.katex.render(latex, el, { throwOnError: false, displayMode: false });
  } else {
    el.textContent = latex;
  }
}
