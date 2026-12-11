import fs from "node:fs";
import path from "node:path";
import {
  CANVAS,
  PILL_SAFE_BOUNDS,
  ZONES,
  clamp,
  clamp01,
  easeInOutCubic,
  escapeHtml,
  getLayoutStylesCss,
  parseSrtCues,
  renderSubtitleBoxHtml,
  wrapSubtitleLines
} from "./layout.js";
import { normalizePlotExpression } from "./validate.js";
import {
  computeFocusCamera,
  compilePillElement,
  createResetCamera,
  ensureDerivationOverlayResets,
  evaluateCameraAtTime,
  expandRectPxWithCallouts,
  extractOverlayIntervals,
  gridBoxToRectPx,
  isTimeInsideOverlay,
  resolvePillCollisions,
  seekStageTimelineToGeomTime
} from "./timeline-camera.js";
import { buildBrandIntroSvgMarkup } from "./brand-intro-runtime.js";
import {
  computeElementStateAtTime,
  computeEquationHudState,
  createElementNode,
  createSvgEl,
  ptToPx,
  renderLatexInto,
  resolveColor,
  samplePlotPoints,
  updateElementsInCameraRig
} from "./renderer.js";

function safeJson(obj) {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

function serializeHelpers(fns) {
  return fns.map((fn) => fn.toString()).join("\n\n");
}

export function compileHandoffToScene(handoff, {
  domain = "Physics & Calculus",
  audio = null,
  keywords = [],
  axes = { xLabel: "t", yLabel: "y" }
} = {}) {
  const grid = handoff.grid || { ox: 960, oy: 540, sx: 40, sy: 40 };
  const beats = [...(handoff.beats || [])].sort((a, b) => a.startSec - b.startSec);

  const steps = beats.map((beat) => {
    const s = beat.step || {};
    const isOverlay = beat.mode === "derivation-overlay";
    const stepObj = {
      at: Number((s.at ?? beat.startSec).toFixed(3)),
      label: s.label || beat.beatId,
      equation: s.equationLatex ?? null,
      shelf: s.shelf || (isOverlay ? "bottom" : "top"),
      derivationOverlay: isOverlay
    };
    if (s.derivationBlockId) stepObj.derivationBlockId = s.derivationBlockId;
    if (s.exitDerivationOverlay) stepObj.exitDerivationOverlay = true;
    if (Array.isArray(s.parkRightTop) && s.parkRightTop.length > 0) stepObj.parkRightTop = s.parkRightTop;
    if (s.promoteMainEq) stepObj.promoteMainEq = s.promoteMainEq;
    return stepObj;
  });

  const rawElements = [];
  for (const beat of beats) {
    for (const sub of beat.subActions || []) {
      const spec = { ...(sub.elementSpec || {}) };
      spec.at = Number((beat.startSec + (sub.relAt ?? 0)).toFixed(3));
      if (sub.cleanupRelAt != null) {
        spec.hideAt = Number((beat.startSec + sub.cleanupRelAt).toFixed(3));
      }
      if (typeof sub.duration === "number" && spec.duration == null) {
        spec.duration = Number(sub.duration.toFixed(3));
      }
      if (!spec.timeDomain) spec.timeDomain = spec.type === "latexPill" || spec.type === "prosePill"
        ? "global"
        : ["geometry", "stage"].includes(beat.mode) ? "geometry" : "global";
      if (spec.type === "plot" || spec.type === "dashedPlot") {
        spec.expr = normalizePlotExpression(spec.expr).expr;
      }
      rawElements.push(spec);
    }
  }

  const nonPills = [];
  const pills = [];
  for (const el of rawElements) {
    if (el.type === "latexPill" || el.type === "prosePill") {
      pills.push(compilePillElement(el, grid, PILL_SAFE_BOUNDS));
    } else {
      nonPills.push(el);
    }
  }

  const resolvedPills = resolvePillCollisions(pills, {
    gapPx: 14,
    staggerSec: 0.25,
    bounds: PILL_SAFE_BOUNDS
  }).map((p) => ({
    id: p.id,
    type: p.type,
    latex: p.type === "latexPill" ? p.content : undefined,
    text: p.type === "prosePill" ? p.content : undefined,
    pos: [p.x, p.y],
    unit: "px",
    align: p.align,
    boxWidth: p.boxWidth,
    boxHeight: p.boxHeight,
    color: p.color,
    at: p.at,
    ...(p.hideAt != null ? { hideAt: p.hideAt } : {})
  }));

  const elements = [...nonPills, ...resolvedPills].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));

  const keyframes = [];
  for (const beat of beats) {
    const fg = beat.cameraPlan?.focusGridBox;
    if (!fg) continue;

    const zoomInAt = Number((beat.startSec + (fg.zoomInRelAt ?? 0.8)).toFixed(3));
    const zoomDuration = fg.zoomDuration ?? 0.8;
    const resetDuration = fg.resetDuration ?? 0.75;
    const resetAt = Number(
      (
        beat.startSec +
        (fg.resetRelAt ?? Math.max(fg.zoomInRelAt ?? 0.8, (beat.endSec - beat.startSec) - resetDuration - 0.25))
      ).toFixed(3)
    );

    let rectPx = gridBoxToRectPx(fg, grid);
    if (fg.includeCallouts !== false) {
      rectPx = expandRectPxWithCallouts(rectPx, elements, grid, {
        zoomStart: zoomInAt,
        zoomEnd: resetAt + resetDuration
      });
    }

    keyframes.push(
      computeFocusCamera({
        rectPx,
        at: zoomInAt,
        duration: zoomDuration,
        maxZoom: fg.maxZoom ?? 2.4,
        padRatio: fg.padRatio ?? 0.15
      })
    );

    if (resetAt > zoomInAt) {
      keyframes.push(createResetCamera(resetAt, resetDuration));
    }
  }

  keyframes.sort((a, b) => a.at - b.at);
  const camera = ensureDerivationOverlayResets(steps, keyframes, 0.8);

  return {
    title: handoff.lessonId || "Untitled Scene",
    fps: Number(handoff.fps) || 60,
    domain,
    audio,
    keywords,
    grid,
    leftRail: handoff.leftRail || null,
    axes,
    steps,
    elements,
    camera
  };
}

export function buildStageLayerHtml(scene, {
  overlayIntervals = [],
  durationSec = 30,
  fps = 60,
  compositionId = "lsv-stage"
} = {}) {
  const isFullCanvas = Boolean(scene.brandIntro);
  const viewBox = isFullCanvas ? "0 0 1920 1080" : "430.1 27 1059.8 1020.6";
  const introMarkup = isFullCanvas ? buildBrandIntroSvgMarkup() : "";
  return `<template>
  <div
    id="${escapeHtml(compositionId)}"
    class="clip"
    data-composition-id="${escapeHtml(compositionId)}"
    data-start="0"
    data-duration="${Number(durationSec) || 30}"
    style="position: relative; width: 100%; height: 100%;"
  >
    <svg id="center-svg" viewBox="${viewBox}" preserveAspectRatio="none" width="1920" height="1080" style="width:100%;height:100%;display:block;overflow:visible;">
      <g id="camera-rig">${introMarkup}</g>
    </svg>
    <script type="module">
      import { mountStageRuntime } from "../src/stage-runtime.js";
      mountStageRuntime({
        compositionId: ${safeJson(compositionId)},
        scene: ${safeJson(scene)},
        overlayIntervals: ${safeJson(overlayIntervals)},
        durationSec: ${Number(durationSec) || 30},
        fps: ${Number(fps) || 60}
      });
    </script>
  </div>
</template>`;
}

export function buildPillLayerHtml(scene, {
  durationSec = 30,
  fps = 60,
  compositionId = "lsv-pills"
} = {}) {
  const helpers = serializeHelpers([
    clamp,
    clamp01,
    easeInOutCubic,
    evaluateCameraAtTime,
    computeElementStateAtTime,
    resolveColor
  ]);

  return `<template>
  <div id="${escapeHtml(compositionId)}" class="clip" data-composition-id="${escapeHtml(compositionId)}" data-start="0" data-duration="${Number(durationSec) || 30}" style="position:relative;width:100%;height:100%;">
    <div id="center-pill-layer" class="center-pill-layer"></div>
    <script type="module">
      const COMP_ID = ${safeJson(compositionId)};
      const SCENE = ${safeJson(scene)};
      const DURATION_SEC = ${Number(durationSec) || 30};
      const FPS = ${Number(fps) || 60};
      const renderedPillMap = new Map();
      ${helpers}

      function getPillLayerElement() {
        return document.getElementById(COMP_ID)?.querySelector("#center-pill-layer")
          || document.getElementById("center-pill-layer");
      }

      function projectToLayer(pxX, pxY, cam) {
        const z = cam?.zoom || 1;
        const cx = cam?.center?.[0] ?? 960;
        const cy = cam?.center?.[1] ?? 540;
        const stageX = 960 + (pxX - cx) * z;
        const stageY = 540 + (pxY - cy) * z;
        const safeX = clamp(stageX, 445, 1475);
        const safeCeiling = safeX >= 520 && safeX <= 1400 ? 912 : 922;
        const safeY = clamp(stageY, 54, safeCeiling);
        if (SCENE.brandIntro) {
          return {
            x: (safeX / 1920) * 100,
            y: (safeY / 1080) * 100,
            scale: z
          };
        }
        return {
          x: ((safeX - 430.1) / 1059.8) * 100,
          y: ((safeY - 27) / 1020.6) * 100,
          scale: z
        };
      }

      function renderPillsAtTime(currentTime) {
        const pillLayerEl = getPillLayerElement();
        if (!pillLayerEl) return;
        const t = Math.max(0, Number(currentTime) || 0);
        const cam = evaluateCameraAtTime(SCENE.camera, t);
        const grid = SCENE.grid || { ox: 960, oy: 540, sx: 40, sy: 40 };
        for (const el of SCENE.elements || []) {
          if (el.type !== "latexPill" && el.type !== "prosePill") continue;
          let node = renderedPillMap.get(el.id);
          if (!node) {
            const stroke = resolveColor(el.color);
            node = document.createElement("div");
            node.id = \`pill-\${el.id}\`;
            node.className = "scene-pill-box";
            node.setAttribute("data-layout-allow-overflow", "true");
            node.style.border = \`1.5px solid \${stroke}\`;
            node.style.color = stroke;
            if (el.boxWidth) node.style.minWidth = \`\${el.boxWidth}px\`;
            if (el.boxHeight) node.style.minHeight = \`\${el.boxHeight}px\`;
            node.style.fontSize = el.type === "latexPill" ? "25.2px" : "28px";
            if (el.type === "prosePill") {
              node.style.whiteSpace = "normal";
              node.style.lineHeight = "1.15";
              node.style.textAlign = "center";
            }
            if (el.type === "latexPill" && el.latex && window.katex?.render) {
              window.katex.render(el.latex, node, { throwOnError: false });
            } else node.textContent = el.latex || el.text || "";
            renderedPillMap.set(el.id, node);
          }
          if (node.parentElement !== pillLayerEl) pillLayerEl.appendChild(node);
          const { visible, progress, opacity } = computeElementStateAtTime(el, t);
          if (!visible) { node.style.display = "none"; continue; }
          const rawX = el.unit === "px" ? Number(el.pos[0]) : grid.ox + Number(el.pos[0]) * grid.sx;
          const rawY = el.unit === "px" ? Number(el.pos[1]) : grid.oy - Number(el.pos[1]) * grid.sy;
          const proj = projectToLayer(rawX, rawY, cam);
          const popScale = 0.85 + 0.15 * progress;
          node.style.display = "flex";
          node.style.opacity = String(opacity);
          node.style.left = \`\${proj.x.toFixed(2)}%\`;
          node.style.top = \`\${proj.y.toFixed(2)}%\`;
          node.style.transform = \`translate(-50%, -50%) scale(\${(proj.scale * popScale).toFixed(3)})\`;
        }
      }

      window.__timelines = window.__timelines || {};
      const tl = typeof gsap !== "undefined" ? gsap.timeline({ paused: true, repeat: 0 }) : null;
      if (tl) tl.to({}, { duration: DURATION_SEC, ease: "none", onUpdate() { renderPillsAtTime(tl.time()); } });
      window.__timelines[COMP_ID] = tl || { seek(s) { renderPillsAtTime(s); } };
      renderPillsAtTime(window.__frameClock?.time ?? 0);
      if (window.hyperframes && typeof window.hyperframes.onFrame === "function") {
        window.hyperframes.onFrame((frameIndex) => {
          const t = frameIndex / FPS;
          window.__frameClock = { ...(window.__frameClock || {}), time: t, fps: FPS, frameIndex };
          if (tl) tl.seek(t, false);
          renderPillsAtTime(t);
        });
      }
    </script>
  </div>
</template>`;
}

export function buildHudLayerHtml(scene, {
  overlayIntervals = [],
  durationSec = 30,
  fps = 60,
  compositionId = "lsv-hud"
} = {}) {
  const helpers = serializeHelpers([
    clamp01,
    easeInOutCubic,
    isTimeInsideOverlay,
    computeEquationHudState,
    renderLatexInto
  ]);

  return `<template>
  <div
    id="${escapeHtml(compositionId)}"
    class="clip"
    data-composition-id="${escapeHtml(compositionId)}"
    data-start="0"
    data-duration="${Number(durationSec) || 30}"
    style="position: relative; width: 100%; height: 100%;"
  >
    <div id="zone-left" class="zone-left">
      <div id="left-toc"></div>
      <div id="left-anchor-eq" data-layout-allow-overflow="true"></div>
      <div id="bottom-left-main-stack" class="bottom-left-main-stack"></div>
    </div>

    <div id="zone-right" class="zone-right">
      <div id="right-top-trail" class="right-top-trail-eq" data-layout-allow-overflow="true"></div>
    </div>

    <div id="derivation-overlay" class="derivation-overlay" data-layout-allow-occlusion="true" aria-hidden="true">
      <div id="active-derivation-eq" class="active-derivation-eq" data-layout-allow-overflow="true"></div>
    </div>

    <script type="module">
      const COMP_ID = ${safeJson(compositionId)}, SCENE = ${safeJson(scene)}, OVERLAY_INTERVALS = ${safeJson(overlayIntervals)}, DURATION_SEC = ${Number(durationSec) || 30}, FPS = ${Number(fps) || 60};

      ${helpers}

      let lastHudKey = "";
      let lastRequestedTime = 0;
      let mountedHudRoot = null;

      function getHudElements() {
        const root = document.getElementById(COMP_ID);
        if (!root) return null;
        if (root !== mountedHudRoot) {
          mountedHudRoot = root;
          lastHudKey = "";
        }
        return {
          root,
          overlay: root.querySelector("#derivation-overlay"),
          toc: root.querySelector("#left-toc"),
          anchor: root.querySelector("#left-anchor-eq"),
          trail: root.querySelector("#right-top-trail"),
          activeEq: root.querySelector("#active-derivation-eq"),
          mainStack: root.querySelector("#bottom-left-main-stack")
        };
      }

      function updateTimedHudMotion(t, derivationStep, interval, hud) {
        const openProgress = interval && derivationStep
          ? easeInOutCubic(Math.min(clamp01((t - interval.start) / 0.32), clamp01((interval.end - t) / 0.32)))
          : 0;
        if (hud.activeEq) {
          hud.activeEq.style.opacity = String(openProgress);
          hud.activeEq.style.transform = \`translateY(\${((1 - openProgress) * 12).toFixed(2)}px) scale(\${(0.98 + 0.02 * openProgress).toFixed(4)})\`;
        }
        for (const row of hud.mainStack?.querySelectorAll(".stacked-main-eq") || []) {
          const visibleAt = Number(row.dataset.visibleAt);
          const progress = easeInOutCubic(clamp01((t - visibleAt) / 0.5));
          row.style.opacity = String(progress);
          row.style.transform = \`translate(\${((1 - progress) * 820).toFixed(1)}px, \${((1 - progress) * -460).toFixed(1)}px) scale(\${(0.98 + progress * 0.02).toFixed(4)})\`;
        }
        for (const row of hud.activeEq?.querySelectorAll(".derivation-step-item") || []) {
          const visibleAt = Number(row.dataset.visibleAt);
          const progress = easeInOutCubic(clamp01((t - visibleAt) / 0.36));
          const activeWeight = row.classList.contains("is-current") ? 1 : 0.72;
          row.style.opacity = String(progress * activeWeight);
          row.style.transform = "translateY(" + ((1 - progress) * 18).toFixed(1) + "px) scale(" + (0.98 + progress * 0.02).toFixed(4) + ")";
        }
        for (const row of hud.trail?.querySelectorAll(".trail-eq-item") || []) {
          const visibleAt = Number(row.dataset.visibleAt);
          const arrive = easeInOutCubic(clamp01((t - visibleAt) / 0.48));
          const leave = interval && Number.isFinite(interval.end)
            ? easeInOutCubic(clamp01((interval.end - t) / 0.48))
            : 1;
          const progress = Math.min(arrive, leave);
          row.style.opacity = String(progress);
          row.style.transform = \`translate(\${((1 - progress) * -500).toFixed(1)}px, \${((1 - progress) * 480).toFixed(1)}px) scale(\${(1.33 - 0.33 * progress).toFixed(4)})\`;
        }
      }

      export function renderHudAtTime(currentTime) {
        const t = Math.max(0, Number(currentTime) || 0);
        lastRequestedTime = t;
        const hud = getHudElements();
        if (!hud) return;
        const inOverlay = isTimeInsideOverlay(t, OVERLAY_INTERVALS);
        const activeInterval = OVERLAY_INTERVALS.find((iv) => t >= iv.start - 0.55 && t < iv.end + 0.55) || null;

        if (hud.overlay) {
          hud.overlay.classList.toggle("is-open", inOverlay);
          const interval = OVERLAY_INTERVALS.find((iv) => t >= iv.start - 0.55 && t < iv.end + 0.55);
          const openP = interval ? clamp01((t - interval.start) / 0.55) : 0;
          const closeP = interval ? clamp01((interval.end - t) / 0.55) : 0;
          const overlayP = interval ? easeInOutCubic(Math.min(openP, closeP)) : 0;
          hud.overlay.style.opacity = String(overlayP);
          hud.overlay.style.transform = \`scale(\${(0.96 + 0.04 * overlayP).toFixed(4)})\`;
          hud.overlay.setAttribute("aria-hidden", String(overlayP < 0.01));
        }

        const hudState = computeEquationHudState(SCENE, t);
        const { steps, activeStep, mainStack } = hudState;
        let { rightTopTrail, derivationStack } = hudState;
        if (activeInterval && Number.isFinite(activeInterval.end) && t >= activeInterval.end) {
          const closingState = computeEquationHudState(SCENE, activeInterval.end - 0.001);
          rightTopTrail = closingState.rightTopTrail;
          derivationStack = closingState.derivationStack;
        }
        const activeStepIdx = activeStep ? (activeStep.tocIndex ?? steps.indexOf(activeStep)) : -1;
        const derivationStep = steps.filter((step) => step.derivationOverlay && step.at <= t).pop() || null;
        const activeEqLatex = derivationStep?.equation || derivationStep?.equationLatex || "";
        const anchorLatex = SCENE.leftRail?.anchorEquationLatex || "";

        const hudKey = JSON.stringify({
          activeStepIdx,
          inOverlay: Boolean(activeInterval && derivationStep),
          activeEqLatex,
          derivationStack,
          anchorLatex,
          rightTopTrail,
          mainStack,
          tocReveal: steps.map((step, idx) => {
            const item = SCENE.leftRail?.tocItems?.[idx];
            const revealAt = typeof item === "object" && typeof item.revealAt === "number"
              ? item.revealAt
              : (step.at ?? idx * 3.5) + 0.25;
            return t >= Math.max(0.4, revealAt);
          })
        });
        updateTimedHudMotion(t, derivationStep, activeInterval, hud);
        if (hudKey === lastHudKey) return;
        lastHudKey = hudKey;

        if (hud.toc) {
          const tocItems = SCENE.leftRail?.tocItems?.length
            ? SCENE.leftRail.tocItems
            : steps.map((s, i) => \`\${i + 1}. \${s.label || s.title || \`Step \${i + 1}\`}\`);
          hud.toc.innerHTML = "";
          tocItems.forEach((itemText, idx) => {
            const row = document.createElement("div");
            const revealAt = typeof itemText === "object" && typeof itemText.revealAt === "number"
              ? itemText.revealAt
              : (steps[idx]?.at ?? idx * 3.5) + 0.25;
            const revealProgress = easeInOutCubic(clamp01((t - Math.max(0.4, revealAt)) / 0.35));
            row.className = "toc-item" + (idx === activeStepIdx ? " is-active" : "");
            row.style.fontSize = "22px";
            row.style.textAlign = "left";
            row.style.opacity = String(revealProgress * (idx === activeStepIdx ? 1 : 0.65));
            row.style.transform = \`translateY(\${((1 - revealProgress) * 10).toFixed(2)}px)\`;
            row.textContent = typeof itemText === "string" ? itemText : itemText.text;
            hud.toc.appendChild(row);
          });
        }

        renderLatexInto(hud.anchor, anchorLatex, { fontPx: 30 });

        if (hud.trail) {
          hud.trail.innerHTML = "";
          for (const item of rightTopTrail) {
            const row = document.createElement("div");
            row.className = "trail-eq-item";
            row.setAttribute("data-layout-allow-overflow", "true");
            row.dataset.visibleAt = String(item.visibleAt ?? t);
            renderLatexInto(row, item.latex, { fontPx: item.fontPx ?? 30 });
            hud.trail.appendChild(row);
          }
        }

        if (hud.activeEq) {
          hud.activeEq.innerHTML = "";
          const visibleStack = activeInterval && derivationStep ? derivationStack : [];
          visibleStack.forEach((item, index) => {
            const row = document.createElement("div");
            const isCurrent = index === visibleStack.length - 1;
            row.className = "derivation-step-item" + (isCurrent ? " is-current" : "");
            row.setAttribute("data-layout-allow-overflow", "true");
            row.dataset.visibleAt = String(item.at);
            renderLatexInto(row, item.latex, { fontPx: isCurrent ? (item.fontPx ?? 42) : 30 });
            hud.activeEq.appendChild(row);
          });
          const eqProgress = activeInterval && derivationStep
            ? easeInOutCubic(Math.min(clamp01((t - activeInterval.start) / 0.32), clamp01((activeInterval.end - t) / 0.32)))
            : 0;
          hud.activeEq.style.opacity = String(eqProgress);
          hud.activeEq.style.transform = \`translateY(\${((1 - eqProgress) * 12).toFixed(2)}px) scale(\${(0.98 + 0.02 * eqProgress).toFixed(4)})\`;
        }

        if (hud.mainStack) {
          hud.mainStack.innerHTML = "";
          for (const eq of mainStack) {
            const row = document.createElement("div");
            row.className = "stacked-main-eq";
            row.setAttribute("data-layout-allow-overflow", "true");
            row.dataset.visibleAt = String(eq.visibleAt);
            renderLatexInto(row, eq.bareLatex, { fontPx: eq.fontPx ?? 34 });
            hud.mainStack.appendChild(row);
          }
        }
        updateTimedHudMotion(t, derivationStep, activeInterval, hud);
      }

      window.__timelines = window.__timelines || {};
      const tl = typeof gsap !== "undefined" ? gsap.timeline({ paused: true, repeat: 0 }) : null;
      if (tl) {
        tl.to({}, {
          duration: DURATION_SEC,
          ease: "none",
          onUpdate() { renderHudAtTime(tl.time()); }
        });
      }
      window.__timelines[COMP_ID] = tl || { seek(s) { renderHudAtTime(s); } };
      renderHudAtTime(window.__frameClock?.time ?? lastRequestedTime);

      if (window.hyperframes && typeof window.hyperframes.onFrame === "function") {
        window.hyperframes.onFrame((frameIndex) => {
          const t = frameIndex / FPS;
          window.__frameClock = { ...(window.__frameClock || {}), time: t, fps: FPS, frameIndex };
          if (tl) tl.seek(t, false);
          renderHudAtTime(t);
        });
      }
    </script>
  </div>
</template>`.replace(/^[ \t]*\r?\n/gm, "");
}

export function buildCompositionHtml(scene, cues = [], {
  title = scene.title || "Luminous Swiss Vector Composition",
  durationSec = 30,
  fps = 60,
  audioSrc = "",
  audioStartSec = 0,
  stageSrc = "./compositions/stage-layer.html",
  pillsSrc = "./compositions/pills-layer.html",
  hudSrc = "./compositions/hud-layer.html"
} = {}) {
  const compositionId = (title || "lsv-scene")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "lsv-scene";
  const stageCompId = `${compositionId}-stage`;
  const pillsCompId = `${compositionId}-pills`;
  const hudCompId = `${compositionId}-hud`;
  const sceneHostClass = scene.brandIntro ? "clip" : "clip zone-center";
  const fullFrameStyle = scene.brandIntro ? 'style="position:absolute;inset:0;width:100%;height:100%;"' : "";
  const layoutCss = getLayoutStylesCss();
  const keywords = Array.isArray(scene.keywords) ? scene.keywords : [];

  const subHelpers = serializeHelpers([
    escapeHtml,
    wrapSubtitleLines,
    renderSubtitleBoxHtml
  ]);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
  <style>
${layoutCss}

.center-pill-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.scene-pill-box {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: rgba(11, 14, 20, 0.94);
  font-weight: 600;
  padding: 6px 12px;
  box-sizing: border-box;
  white-space: nowrap;
}

#left-anchor-eq {
  margin-top: 20px;
  width: 100%;
  text-align: center;
}

#right-top-trail {
  margin-top: 12px;
}

.derivation-overlay {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
  background: rgba(11, 14, 20, 0.56);
}

.subtitle-line {
  display: block;
}

.toc-item.is-active {
  color: #FBBF24;
  font-weight: 600;
}

.trail-eq-item + .trail-eq-item {
  margin-top: 10px;
}

.stacked-main-eq + .stacked-main-eq {
  margin-top: 8px;
}
  </style>
</head>
<body>
  <div
    id="stage-root"
    class="stage-root"
    data-composition-id="${escapeHtml(compositionId)}"
    data-width="${CANVAS.width}"
    data-height="${CANVAS.height}"
    data-fps="${Number(fps) || 60}"
    data-duration="${Number(durationSec) || 30}"
  >
    ${audioSrc ? `<audio id="voiceover-audio" class="clip" data-track-kind="audio" data-start="${Math.max(0, Number(audioStartSec) || 0)}" data-duration="${Math.max(0, (Number(durationSec) || 30) - (Number(audioStartSec) || 0))}" data-volume="1" preload="auto" src="${escapeHtml(audioSrc)}"></audio>` : ""}
    <div
      id="${escapeHtml(stageCompId)}"
      class="${sceneHostClass}"
      data-composition-id="${escapeHtml(stageCompId)}"
      data-composition-src="${escapeHtml(stageSrc)}"
      data-start="0"
      data-duration="${Number(durationSec) || 30}"
      ${fullFrameStyle}
    ></div>

    <div
      id="${escapeHtml(pillsCompId)}"
      class="${sceneHostClass}"
      data-composition-id="${escapeHtml(pillsCompId)}"
      data-composition-src="${escapeHtml(pillsSrc)}"
      data-start="0"
      data-duration="${Number(durationSec) || 30}"
      ${fullFrameStyle}
    ></div>

    <div
      id="${escapeHtml(hudCompId)}"
      class="clip"
      data-composition-id="${escapeHtml(hudCompId)}"
      data-composition-src="${escapeHtml(hudSrc)}"
      data-start="0"
      data-duration="${Number(durationSec) || 30}"
      style="position: absolute; inset: 0; width: 100%; height: 100%;"
    ></div>
  </div>

  <div id="bottom-center-subtitle-box" class="bottom-center-subtitle-box" aria-live="polite"></div>

  <script type="module">
    const COMPOSITION_ID = ${safeJson(compositionId)};
    const STAGE_ID = ${safeJson(stageCompId)};
    const PILLS_ID = ${safeJson(pillsCompId)};
    const HUD_ID = ${safeJson(hudCompId)};
    const CUES = ${safeJson(cues)};
    const KEYWORDS = ${safeJson(keywords)};
    const DURATION_SEC = ${Number(durationSec) || 30};
    const FPS = ${Number(fps) || 60};
    const ZONES = ${safeJson(ZONES)};

    ${subHelpers}

    const subtitleEl = document.getElementById("bottom-center-subtitle-box");
    let lastSubtitleHtml = "";
    let latestRequestedTime = window.__frameClock?.time ?? 0;

    export function renderAtTime(currentTime) {
      const t = Math.max(0, Number(currentTime) || 0);
      latestRequestedTime = t;
      window.__frameClock = { ...(window.__frameClock || {}), time: t, fps: FPS, frameIndex: Math.round(t * FPS) };
      window.__timelines?.[STAGE_ID]?.seek?.(t, false);
      window.__timelines?.[PILLS_ID]?.seek?.(t, false);
      window.__timelines?.[HUD_ID]?.seek?.(t, false);

      const nextHtml = renderSubtitleBoxHtml(CUES, KEYWORDS, t);
      if (nextHtml !== lastSubtitleHtml && subtitleEl) {
        lastSubtitleHtml = nextHtml;
        subtitleEl.innerHTML = nextHtml;
      }
    }

    window.__timelines = window.__timelines || {};
    window.__frameClock = window.__frameClock || { time: latestRequestedTime, fps: FPS, frameIndex: Math.round(latestRequestedTime * FPS) };
    const masterTl = typeof gsap !== "undefined" ? gsap.timeline({ paused: true, repeat: 0 }) : null;
    if (masterTl) {
      masterTl.to({}, {
        duration: DURATION_SEC,
        ease: "none",
        onUpdate() { renderAtTime(masterTl.time()); }
      });
    }
    window.__timelines[COMPOSITION_ID] = masterTl || { seek(s) { renderAtTime(s); } };
    window.renderAtTime = renderAtTime;
    renderAtTime(latestRequestedTime);

    if (window.hyperframes && typeof window.hyperframes.onFrame === "function") {
      window.hyperframes.onFrame((frameIndex) => {
        const t = frameIndex / FPS;
        window.__frameClock = { ...(window.__frameClock || {}), time: t, fps: FPS, frameIndex };
        if (masterTl) masterTl.seek(t, false);
        renderAtTime(t);
      });
    } else if (masterTl && typeof gsap !== "undefined") {
      masterTl.play(0);
    }
  </script>
</body>
</html>`;
}

export function writeCompositionHtmlFile(scene, srtText = "", htmlOutPath = "compositions/main.html") {
  const cues = parseSrtCues(srtText);
  const lastCueEnd = cues.reduce((max, c) => Math.max(max, c.endSec || 0), 0);
  const lastStepAt = (scene.steps || []).reduce((max, s) => Math.max(max, s.at || 0), 0);
  const lastElementEnd = (scene.elements || []).reduce((max, el) => Math.max(max, el.hideAt ?? ((el.at || 0) + (el.duration || 0))), 0);
  const requestedDuration = Number(scene.compositionDurationSec);
  const durationSec = Number.isFinite(requestedDuration) && requestedDuration > 0
    ? requestedDuration
    : Math.max(10, Math.ceil(Math.max(lastCueEnd, lastStepAt, lastElementEnd) + 2));
  const fps = Math.max(1, Number(scene.fps ?? scene.audio?.fps) || 60);

  const compositionId = (scene.title || "lsv-scene")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "lsv-scene";
  const overlayIntervals = extractOverlayIntervals(scene.steps || []);

  const resolved = path.resolve(htmlOutPath);
  const parentDir = path.dirname(resolved);
  const compsDir = path.resolve("compositions");
  fs.mkdirSync(parentDir, { recursive: true });
  fs.mkdirSync(compsDir, { recursive: true });

  const stageFile = path.join(compsDir, "stage-layer.html");
  const pillsFile = path.join(compsDir, "pills-layer.html");
  const hudFile = path.join(compsDir, "hud-layer.html");

  fs.writeFileSync(
    stageFile,
    buildStageLayerHtml(scene, {
      overlayIntervals,
      durationSec,
      fps,
      compositionId: `${compositionId}-stage`
    }),
    "utf8"
  );

  fs.writeFileSync(
    pillsFile,
    buildPillLayerHtml(scene, {
      durationSec,
      fps,
      compositionId: `${compositionId}-pills`
    }),
    "utf8"
  );

  fs.writeFileSync(
    hudFile,
    buildHudLayerHtml(scene, {
      overlayIntervals,
      durationSec,
      fps,
      compositionId: `${compositionId}-hud`
    }),
    "utf8"
  );

  const stageRel = path.relative(parentDir, stageFile).replace(/\\/g, "/");
  const pillsRel = path.relative(parentDir, pillsFile).replace(/\\/g, "/");
  const hudRel = path.relative(parentDir, hudFile).replace(/\\/g, "/");
  const rawAudioSrc = typeof scene.audio === "string" ? scene.audio : scene.audio?.src;
  let audioSrc = "";
  if (typeof rawAudioSrc === "string" && rawAudioSrc.trim()) {
    const source = rawAudioSrc.trim();
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(source)) {
      audioSrc = source;
    } else {
      const absoluteAudioPath = path.resolve(source);
      const relativeAudioPath = path.relative(parentDir, absoluteAudioPath).replace(/\\/g, "/");
      audioSrc = relativeAudioPath.startsWith(".") ? relativeAudioPath : `./${relativeAudioPath}`;
    }
  }

  const html = buildCompositionHtml(scene, cues, {
    title: scene.title,
    durationSec,
    fps,
    audioSrc,
    audioStartSec: scene.audioStartSec ?? scene.audio?.startSec ?? 0,
    stageSrc: stageRel.startsWith(".") ? stageRel : `./${stageRel}`,
    pillsSrc: pillsRel.startsWith(".") ? pillsRel : `./${pillsRel}`,
    hudSrc: hudRel.startsWith(".") ? hudRel : `./${hudRel}`
  });

  fs.writeFileSync(resolved, html, "utf8");
  return resolved;
}
