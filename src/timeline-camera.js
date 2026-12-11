import {
  CANVAS,
  PILL_SAFE_BOUNDS,
  SAFE_VIEW,
  clamp,
  easeInOutCubic
} from "./layout.js";

// ============================================================================
// Deterministic geomTime Across Derivation Overlays & Scrubbing
// ============================================================================

export function extractOverlayIntervals(steps = []) {
  const sorted = [...steps]
    .filter((s) => typeof s.at === "number" && !Number.isNaN(s.at))
    .sort((a, b) => a.at - b.at);

  const raw = [];
  let openStart = null;

  for (const step of sorted) {
    const wantsOpen = Boolean(step.derivationOverlay) && !step.exitDerivationOverlay;
    if (wantsOpen && openStart === null) {
      openStart = step.at;
    } else if ((!wantsOpen || step.exitDerivationOverlay) && openStart !== null) {
      if (step.at > openStart) raw.push({ start: openStart, end: step.at });
      openStart = null;
    }
  }
  if (openStart !== null) raw.push({ start: openStart, end: Infinity });

  const merged = [];
  for (const iv of raw) {
    const prev = merged[merged.length - 1];
    if (prev && iv.start <= prev.end) {
      prev.end = Math.max(prev.end, iv.end);
    } else {
      merged.push({ ...iv });
    }
  }
  return merged;
}

export function isTimeInsideOverlay(targetTime, overlayIntervals = []) {
  return overlayIntervals.some((iv) => targetTime >= iv.start && targetTime < iv.end);
}

export function computeDeterministicGeomTime(targetTime, overlayIntervals = []) {
  const t = Math.max(0, Number(targetTime) || 0);
  let pausedSec = 0;

  for (const iv of overlayIntervals) {
    if (iv.start >= t) break;
    const overlapEnd = Math.min(t, iv.end);
    if (overlapEnd > iv.start) pausedSec += overlapEnd - iv.start;
  }

  return Math.max(0, Number((t - pausedSec).toFixed(6)));
}

export function seekStageTimelineToGeomTime(stageTimeline, geomTime) {
  if (!stageTimeline) return 0;
  const dur = Math.max(0.001, stageTimeline.duration() || 1);
  const clamped = clamp(geomTime, 0, dur);
  stageTimeline.pause();
  stageTimeline.seek(clamped, false);
  return clamped;
}

// ============================================================================
// Camera focusRegion Framing, Callout Expansion & Overlay Auto-Resets
// ============================================================================

export function gridBoxToRectPx({ xRange, yRange }, grid) {
  const [gx0, gx1] = xRange;
  const [gy0, gy1] = yRange;

  const pxX0 = grid.ox + Math.min(gx0, gx1) * grid.sx;
  const pxX1 = grid.ox + Math.max(gx0, gx1) * grid.sx;
  const pxYTop = grid.oy - Math.max(gy0, gy1) * grid.sy;
  const pxYBottom = grid.oy - Math.min(gy0, gy1) * grid.sy;

  return {
    xMin: Math.min(pxX0, pxX1),
    xMax: Math.max(pxX0, pxX1),
    yMin: Math.min(pxYTop, pxYBottom),
    yMax: Math.max(pxYTop, pxYBottom)
  };
}

export function expandRectPxWithCallouts(
  baseRectPx,
  elements = [],
  grid,
  { zoomStart, zoomEnd, proximityPx = 260 } = {}
) {
  const calloutTypes = new Set(["latexPill", "prosePill", "label"]);
  let { xMin, xMax, yMin, yMax } = baseRectPx;

  for (const el of elements) {
    if (!calloutTypes.has(el.type) || !Array.isArray(el.pos)) continue;
    if (typeof zoomStart === "number" && typeof el.hideAt === "number" && el.hideAt <= zoomStart) continue;
    if (typeof zoomEnd === "number" && typeof el.at === "number" && el.at > zoomEnd) continue;

    const cx = el.unit === "px" ? el.pos[0] : grid.ox + el.pos[0] * grid.sx;
    const cy = el.unit === "px" ? el.pos[1] : grid.oy - el.pos[1] * grid.sy;
    const w = Number(el.boxWidth) || 220;
    const h = Number(el.boxHeight) || 54;

    let bMinX = cx - w / 2;
    let bMaxX = cx + w / 2;
    if (el.align === "left") {
      bMinX = cx;
      bMaxX = cx + w;
    } else if (el.align === "right") {
      bMinX = cx - w;
      bMaxX = cx;
    }

    const bMinY = cy - h / 2;
    const bMaxY = cy + h / 2;

    if (
      bMaxX >= baseRectPx.xMin - proximityPx &&
      bMinX <= baseRectPx.xMax + proximityPx &&
      bMaxY >= baseRectPx.yMin - proximityPx &&
      bMinY <= baseRectPx.yMax + proximityPx
    ) {
      xMin = Math.min(xMin, bMinX);
      xMax = Math.max(xMax, bMaxX);
      yMin = Math.min(yMin, bMinY);
      yMax = Math.max(yMax, bMaxY);
    }
  }

  return { xMin, xMax, yMin, yMax };
}

export function computeFocusCamera({
  rectPx,
  at,
  duration = 0.85,
  maxZoom = 2.4,
  padRatio = 0.15,
  safeView = SAFE_VIEW
}) {
  const safeW = safeView.maxX - safeView.minX;
  const safeH = safeView.maxY - safeView.minY;
  const safeCenterX = (safeView.minX + safeView.maxX) / 2;
  const safeCenterY = (safeView.minY + safeView.maxY) / 2;

  const rawW = Math.max(1, (rectPx.xMax - rectPx.xMin) * (1 + padRatio));
  const rawH = Math.max(1, (rectPx.yMax - rectPx.yMin) * (1 + padRatio));

  const zoom = Number(clamp(Math.min(safeW / rawW, safeH / rawH), 0.5, maxZoom).toFixed(3));
  const regCenterX = (rectPx.xMin + rectPx.xMax) / 2;
  const regCenterY = (rectPx.yMin + rectPx.yMax) / 2;

  const cx = regCenterX + (CANVAS.width / 2 - safeCenterX) / zoom;
  const cy = regCenterY + (CANVAS.height / 2 - safeCenterY) / zoom;

  return {
    at,
    center: [Number(cx.toFixed(1)), Number(cy.toFixed(1))],
    zoom,
    duration
  };
}

export function createResetCamera(at, duration = 0.8) {
  return {
    at,
    center: [CANVAS.width / 2, CANVAS.height / 2],
    zoom: 1,
    duration
  };
}

export function ensureDerivationOverlayResets(steps = [], camera = [], resetDuration = 0.8) {
  const sortedSteps = [...steps].sort((a, b) => a.at - b.at);
  const nextCamera = [...camera];

  for (let i = 0; i < sortedSteps.length; i++) {
    const step = sortedSteps[i];
    if (!step.derivationOverlay) continue;
    const prev = i > 0 ? sortedSteps[i - 1] : null;
    if (prev && prev.derivationOverlay) continue;

    const cameraAtOverlay = evaluateCameraAtTime(nextCamera, step.at);
    const alreadyReset =
      Math.abs(cameraAtOverlay.zoom - 1) < 0.001 &&
      Math.abs(cameraAtOverlay.center[0] - CANVAS.width / 2) < 0.5 &&
      Math.abs(cameraAtOverlay.center[1] - CANVAS.height / 2) < 0.5;

    if (!alreadyReset) {
      const prior = nextCamera.filter((kf) => kf.at < step.at).sort((a, b) => b.at - a.at)[0];
      const earliest = prior ? prior.at + (prior.duration ?? 0) : 0;
      const ideal = Math.max(0, step.at - resetDuration);
      const at = earliest < step.at ? Math.max(ideal, earliest) : step.at;
      const dur = Math.max(0, Math.min(resetDuration, step.at - at));
      nextCamera.push(createResetCamera(Number(at.toFixed(3)), Number(dur.toFixed(3))));
    }
  }

  return nextCamera.sort((a, b) => a.at - b.at);
}

export function evaluateCameraAtTime(cameraKeyframes = [], t = 0) {
  const DEFAULT_CAM = { center: [960, 540], zoom: 1 };
  if (!Array.isArray(cameraKeyframes) || cameraKeyframes.length === 0) {
    return DEFAULT_CAM;
  }

  const sorted = [...cameraKeyframes]
    .filter((kf) => typeof kf.at === "number" && Array.isArray(kf.center) && typeof kf.zoom === "number")
    .sort((a, b) => a.at - b.at);

  if (sorted.length === 0 || t < sorted[0].at) {
    return DEFAULT_CAM;
  }

  let state = { center: [...DEFAULT_CAM.center], zoom: DEFAULT_CAM.zoom };

  for (let i = 0; i < sorted.length; i++) {
    const kf = sorted[i];
    if (t < kf.at) return state;
    const duration = Math.max(0, Number(kf.duration) || 0);
    const nextAt = sorted[i + 1]?.at ?? Infinity;
    const transitionEnd = Math.min(kf.at + duration, nextAt);
    const progress = duration > 0 ? clamp((Math.min(t, transitionEnd) - kf.at) / duration, 0, 1) : 1;
    const eased = easeInOutCubic(progress);
    state = {
      center: [
        state.center[0] + (kf.center[0] - state.center[0]) * eased,
        state.center[1] + (kf.center[1] - state.center[1]) * eased
      ],
      zoom: state.zoom + (kf.zoom - state.zoom) * eased
    };
    if (t < transitionEnd || t < nextAt) return state;
  }

  return state;
}

// ============================================================================
// Pill Safe Clamping & Overlap Stagger/Nudge Resolution
// ============================================================================

export function compilePillElement(el, grid, bounds = PILL_SAFE_BOUNDS) {
  const isLatex = el.type === "latexPill";
  const w = Number(el.boxWidth) || (isLatex ? 220 : 210);
  const h = Number(el.boxHeight) || (isLatex ? 72 : 44);
  const align = el.align || "center";

  const rawX = el.unit === "px" ? el.pos[0] : grid.ox + el.pos[0] * grid.sx;
  const rawY = el.unit === "px" ? el.pos[1] : grid.oy - el.pos[1] * grid.sy;

  let minCx = bounds.minX + w / 2;
  let maxCx = bounds.maxX - w / 2;
  if (align === "left") {
    minCx = bounds.minX;
    maxCx = bounds.maxX - w;
  } else if (align === "right") {
    minCx = bounds.minX + w;
    maxCx = bounds.maxX;
  }

  const x = Number(clamp(rawX, minCx, maxCx).toFixed(1));
  const inSubtitleXBand = x >= 520 && x <= 1400;
  const ceilingY = inSubtitleXBand ? Math.min(bounds.maxY, 912) : bounds.maxY;
  const y = Number(clamp(rawY, bounds.minY + h / 2, ceilingY - h / 2).toFixed(1));

  return {
    id: el.id,
    type: el.type,
    align,
    x,
    y,
    boxWidth: w,
    boxHeight: h,
    color: el.color || "amber",
    content: isLatex ? el.latex : el.text,
    at: el.at ?? 0,
    hideAt: el.hideAt ?? null
  };
}

function getPillBox(p) {
  let xMin = p.x - p.boxWidth / 2;
  let xMax = p.x + p.boxWidth / 2;
  if (p.align === "left") {
    xMin = p.x;
    xMax = p.x + p.boxWidth;
  } else if (p.align === "right") {
    xMin = p.x - p.boxWidth;
    xMax = p.x;
  }
  return {
    xMin,
    xMax,
    yMin: p.y - p.boxHeight / 2,
    yMax: p.y + p.boxHeight / 2
  };
}

export function resolvePillCollisions(
  pills = [],
  { gapPx = 14, staggerSec = 0.25, bounds = PILL_SAFE_BOUNDS } = {}
) {
  const placed = [];
  const sorted = [...pills].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));

  for (const raw of sorted) {
    const pill = { ...raw };
    let box = getPillBox(pill);

    for (const prev of placed) {
      const timeOverlap =
        (pill.at ?? 0) < (prev.hideAt ?? Infinity) &&
        (prev.at ?? 0) < (prev.hideAt ?? Infinity);
      if (!timeOverlap) continue;

      const prevBox = getPillBox(prev);
      const spaceOverlap =
        box.xMin - gapPx < prevBox.xMax &&
        box.xMax + gapPx > prevBox.xMin &&
        box.yMin - gapPx < prevBox.yMax &&
        box.yMax + gapPx > prevBox.yMin;
      if (!spaceOverlap) continue;

      const upY = prevBox.yMin - gapPx - pill.boxHeight / 2;
      const downY = prevBox.yMax + gapPx + pill.boxHeight / 2;

      if (upY >= bounds.minY + pill.boxHeight / 2) {
        pill.y = Number(upY.toFixed(1));
      } else if (downY <= bounds.maxY - pill.boxHeight / 2) {
        pill.y = Number(downY.toFixed(1));
      } else {
        pill.at = Number(((pill.at ?? 0) + staggerSec).toFixed(3));
      }

      const reclamped = compilePillElement(
        { ...pill, pos: [pill.x, pill.y], unit: "px" },
        { ox: 0, oy: 0, sx: 1, sy: 1 },
        bounds
      );
      pill.x = reclamped.x;
      pill.y = reclamped.y;
      box = getPillBox(pill);
    }

    placed.push(pill);
  }

  return placed;
}
