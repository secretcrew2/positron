import {
  computeDeterministicGeomTime,
  evaluateCameraAtTime
} from "./timeline-camera.js";
import {
  ptToPx,
  updateElementsInCameraRig
} from "./renderer.js";
import { mountBrandIntroRuntime } from "./brand-intro-runtime.js";

export function mountStageRuntime({ compositionId, scene, overlayIntervals = [], durationSec = 30, fps = 60 }) {
  const renderedElementMap = new Map();
  const geometryAtMap = new Map((scene.elements || [])
    .filter((el) => el?.id && el.timeDomain === "geometry")
    .map((el) => [el.id, computeDeterministicGeomTime(el.at ?? 0, overlayIntervals)]));
  let lastCameraKey = "";
  let lastGeomTime = -1;
  let lastRequestedTime = 0;
  let mountedRoot = null;
  let renderBrandIntro = null;

  function applyCamera({ center, zoom }, centerSvgEl, cameraRigEl) {
    const cx = Number(center[0].toFixed(3));
    const cy = Number(center[1].toFixed(3));
    const z = Number(Math.max(0.1, zoom).toFixed(4));
    const key = `${cx},${cy},${z}`;
    if (key === lastCameraKey) return;
    lastCameraKey = key;

    if (cameraRigEl) {
      cameraRigEl.setAttribute("transform", `translate(960, 540) scale(${z}) translate(${-cx}, ${-cy})`);
    } else if (centerSvgEl) {
      const vw = 1920 / z;
      const vh = 1080 / z;
      centerSvgEl.setAttribute("viewBox", `${(cx - vw / 2).toFixed(2)} ${(cy - vh / 2).toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`);
    }
  }

  function updatePendulumMotion(rootEl, geomTime, grid, physics = {}) {
    const rodEl = rootEl?.querySelector("#el-" + (physics.rodId || "string-rod"));
    const bobEl = rootEl?.querySelector("#el-" + (physics.bobId || "bob-mass"));
    const arrowEl = rootEl?.querySelector("#el-" + (physics.arrowId || "restoring-arrow"));
    if (!rodEl && !bobEl && !arrowEl) return;

    const activeGrid = grid || { ox: 960, oy: 240, sx: 45, sy: 45 };
    const pivotGrid = physics.pivot || [0, 0];
    const pivot = ptToPx(pivotGrid, activeGrid, "grid");
    const lengthGrid = Number(physics.lengthUnits) || 10;
    const maxAngleRad = ((Number(physics.maxAngleDeg) || 30) * Math.PI) / 180;
    const omega = Number(physics.angularFrequency) || 2.4;
    const startSec = Number(physics.startSec) || 0;
    const swingPhase = Math.max(0, geomTime - startSec) * omega;
    const theta = maxAngleRad * Math.cos(swingPhase);
    const gx = pivotGrid[0] + lengthGrid * Math.sin(theta);
    const gy = pivotGrid[1] - lengthGrid * Math.cos(theta);
    const bobPx = ptToPx([gx, gy], activeGrid, "grid");

    if (rodEl) {
      rodEl.setAttribute("x1", String(pivot.x));
      rodEl.setAttribute("y1", String(pivot.y));
      rodEl.setAttribute("x2", String(bobPx.x));
      rodEl.setAttribute("y2", String(bobPx.y));
      const len = Math.hypot(bobPx.x - pivot.x, bobPx.y - pivot.y) || 1;
      rodEl.style.strokeDasharray = `${len}`;
      rodEl.style.strokeDashoffset = "0";
    }

    if (bobEl) {
      const circle = bobEl.querySelector("circle");
      const baseX = Number(circle?.getAttribute("cx")) || bobPx.x;
      const baseY = Number(circle?.getAttribute("cy")) || bobPx.y;
      bobEl.setAttribute("transform", `translate(${(bobPx.x - baseX).toFixed(2)}, ${(bobPx.y - baseY).toFixed(2)})`);
    }

    if (arrowEl) {
      const sign = theta >= 0 ? -1 : 1;
      const arrowLength = Number(physics.arrowLengthUnits) || 2.6;
      const tangX = sign * Math.cos(theta) * arrowLength;
      const tangY = sign * Math.sin(theta) * arrowLength;
      const tipPx = ptToPx([gx + tangX, gy + tangY], activeGrid, "grid");
      const shaft = arrowEl.querySelector("line");
      const head = arrowEl.querySelector("polygon");
      if (shaft) {
        shaft.setAttribute("x1", String(bobPx.x));
        shaft.setAttribute("y1", String(bobPx.y));
        shaft.setAttribute("x2", String(tipPx.x));
        shaft.setAttribute("y2", String(tipPx.y));
        const len = Math.hypot(tipPx.x - bobPx.x, tipPx.y - bobPx.y) || 1;
        shaft.style.strokeDasharray = `${len}`;
        shaft.style.strokeDashoffset = "0";
      }
      if (head) {
        const angle = Math.atan2(tipPx.y - bobPx.y, tipPx.x - bobPx.x);
        const headLen = 14;
        const a1 = angle + Math.PI * 0.82;
        const a2 = angle - Math.PI * 0.82;
        const hx1 = tipPx.x + Math.cos(a1) * headLen;
        const hy1 = tipPx.y + Math.sin(a1) * headLen;
        const hx2 = tipPx.x + Math.cos(a2) * headLen;
        const hy2 = tipPx.y + Math.sin(a2) * headLen;
        head.setAttribute("points", `${tipPx.x},${tipPx.y} ${hx1.toFixed(1)},${hy1.toFixed(1)} ${hx2.toFixed(1)},${hy2.toFixed(1)}`);
        head.style.opacity = Math.abs(theta) > 0.04 ? "1" : "0";
      }
    }
  }

  function renderStageAtTime(currentTime) {
    const t = Math.max(0, Number(currentTime) || 0);
    lastRequestedTime = t;
    const rootEl = document.getElementById(compositionId);
    if (!rootEl) return;
    if (rootEl !== mountedRoot) {
      mountedRoot = rootEl;
      renderedElementMap.clear();
      lastCameraKey = "";
      lastGeomTime = -1;
      renderBrandIntro = scene.brandIntro
        ? mountBrandIntroRuntime(rootEl.querySelector("#camera-rig"), { hasFollowingContent: Boolean(scene.brandIntroHasContent) })
        : null;
    }
    const centerSvgEl = rootEl.querySelector("#center-svg");
    const cameraRigEl = rootEl.querySelector("#camera-rig");
    const geomTime = computeDeterministicGeomTime(t, overlayIntervals);
    const cam = evaluateCameraAtTime(scene.camera, t);
    applyCamera(cam, centerSvgEl, cameraRigEl);
    updateElementsInCameraRig(cameraRigEl, scene.elements, scene.grid, t, renderedElementMap, geomTime, geometryAtMap);
    renderBrandIntro?.(t);
    if (geomTime !== lastGeomTime) {
      lastGeomTime = geomTime;
      if (scene.physics?.type === "pendulum") updatePendulumMotion(rootEl, geomTime, scene.grid, scene.physics);
      if (typeof window.updatePhysicsFrame === "function") window.updatePhysicsFrame(geomTime, scene);
    }
  }

  window.__timelines = window.__timelines || {};
  const tl = typeof gsap !== "undefined" ? gsap.timeline({ paused: true, repeat: 0 }) : null;
  if (tl) tl.to({}, { duration: durationSec, ease: "none", onUpdate() { renderStageAtTime(tl.time()); } });
  window.__timelines[compositionId] = tl || { seek(s) { renderStageAtTime(s); } };
  renderStageAtTime(window.__frameClock?.time ?? lastRequestedTime);

  if (window.hyperframes && typeof window.hyperframes.onFrame === "function") {
    window.hyperframes.onFrame((frameIndex) => {
      const t = frameIndex / fps;
      window.__frameClock = { ...(window.__frameClock || {}), time: t, fps, frameIndex };
      if (tl) tl.seek(t, false);
      renderStageAtTime(t);
    });
  }
}

