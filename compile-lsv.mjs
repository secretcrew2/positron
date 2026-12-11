#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseSrtCues } from "./src/layout.js";
import { normalizePlotExpression, normalizeRawJsonLatexEscapes, validateSceneSpec } from "./src/validate.js";
import { ensureDerivationOverlayResets } from "./src/timeline-camera.js";
import { compileHandoffToScene, writeCompositionHtmlFile } from "./src/html-builder.js";

export * from "./src/layout.js";
export * from "./src/validate.js";
export * from "./src/timeline-camera.js";
export * from "./src/renderer.js";
export * from "./src/html-builder.js";

async function loadSceneInput(inputPath) {
  const ext = path.extname(inputPath).toLowerCase();
  if (ext === ".mjs" || ext === ".js") {
    const mod = await import(`${pathToFileURL(inputPath).href}?t=${Date.now()}`);
    return { parsed: structuredClone(mod.default ?? mod.scene ?? mod), fixes: [] };
  }
  const rawText = fs.readFileSync(inputPath, "utf8");
  const { text: fixedJsonText, fixes } = normalizeRawJsonLatexEscapes(rawText);
  return { parsed: JSON.parse(fixedJsonText), fixes };
}

function canonicalizeEquation(latex) {
  return String(latex ?? "").replace(/\s+/g, "");
}

export function normalizeEquationLifecycle(scene) {
  const anchor = scene?.leftRail?.anchorEquationLatex;
  if (typeof anchor !== "string" || !anchor.trim()) return false;

  const anchorKey = canonicalizeEquation(anchor);
  const duplicatesPromotedResult = (scene.steps || []).some((step) =>
    typeof step?.promoteMainEq?.latex === "string" &&
    canonicalizeEquation(step.promoteMainEq.latex) === anchorKey
  );

  if (!duplicatesPromotedResult) return false;
  delete scene.leftRail.anchorEquationLatex;
  return true;
}

export function applyIntroTitleHold(scene) {
  const holdSec = Number(scene?.introTitleHoldSec);
  if (!Number.isFinite(holdSec) || holdSec <= 0) return 0;

  const titleId = scene.introTitleElementId || "opening-title";
  const titleElement = (scene.elements || []).find((element) => element.id === titleId);
  if (!titleElement) throw new Error(`Intro title hold requires an element with id="${titleId}".`);
  const shift = (item, key = "at") => {
    if (Number.isFinite(Number(item?.[key]))) item[key] = Number((Number(item[key]) + holdSec).toFixed(3));
  };

  for (const step of scene.steps || []) shift(step);
  for (const item of scene.leftRail?.tocItems || []) {
    if (item && typeof item === "object") shift(item, "revealAt");
  }
  for (const element of scene.elements || []) {
    if (element.id === titleId) {
      element.at = 0;
      element.hideAt = holdSec;
      continue;
    }
    shift(element);
    shift(element, "hideAt");
    shift(element, "dimAt");
  }
  for (const keyframe of scene.camera || []) shift(keyframe);
  if (Number.isFinite(Number(scene.physics?.startSec))) shift(scene.physics, "startSec");

  const configuredAudioStart = Number(scene.audioStartSec ?? scene.audio?.startSec ?? 0);
  if (scene.audio) scene.audioStartSec = Number((configuredAudioStart + holdSec).toFixed(3));

  delete scene.introTitleHoldSec;
  delete scene.introTitleElementId;
  return holdSec;
}

export function applyBrandIntro(scene) {
  if (!scene?.brandIntro) return 0;
  const hasContent = scene.brandIntroHasContent ?? Boolean(
    (scene.steps || []).length ||
    (scene.elements || []).length ||
    (scene.camera || []).length ||
    scene.audio
  );
  scene.brandIntroHasContent = hasContent;
  if (!hasContent) return 0;

  const offsetSec = Number(scene.brandIntroDurationSec) || 12;
  if (scene.brandIntroOffsetApplied) return offsetSec;
  const shift = (item, key = "at") => {
    if (Number.isFinite(Number(item?.[key]))) item[key] = Number((Number(item[key]) + offsetSec).toFixed(3));
  };

  for (const step of scene.steps || []) shift(step);
  for (const item of scene.leftRail?.tocItems || []) {
    if (item && typeof item === "object") shift(item, "revealAt");
  }
  for (const element of scene.elements || []) {
    shift(element);
    shift(element, "hideAt");
    shift(element, "dimAt");
  }
  for (const keyframe of scene.camera || []) shift(keyframe);
  if (Number.isFinite(Number(scene.physics?.startSec))) shift(scene.physics, "startSec");

  if (scene.audio) {
    const configuredAudioStart = Number(scene.audioStartSec ?? scene.audio?.startSec ?? 0);
    scene.audioStartSec = Number((configuredAudioStart + offsetSec).toFixed(3));
  }
  if (Number.isFinite(Number(scene.compositionDurationSec))) {
    scene.compositionDurationSec = Number((Number(scene.compositionDurationSec) + offsetSec).toFixed(3));
  }

  scene.brandIntroOffsetSec = offsetSec;
  scene.brandIntroOffsetApplied = true;
  return offsetSec;
}

export function offsetSrtTimestamps(srtText, offsetSec) {
  const offsetMs = Math.round(Number(offsetSec) * 1000);
  if (!Number.isFinite(offsetMs) || offsetMs <= 0) return String(srtText ?? "");
  return String(srtText ?? "").replace(/(\d{2}):(\d{2}):(\d{2}),(\d{3})/g, (_match, hh, mm, ss, mmm) => {
    const totalMs = (((Number(hh) * 60 + Number(mm)) * 60 + Number(ss)) * 1000 + Number(mmm) + offsetMs);
    const outH = Math.floor(totalMs / 3600000);
    const outM = Math.floor((totalMs % 3600000) / 60000);
    const outS = Math.floor((totalMs % 60000) / 1000);
    const outMs = totalMs % 1000;
    return `${String(outH).padStart(2, "0")}:${String(outM).padStart(2, "0")}:${String(outS).padStart(2, "0")},${String(outMs).padStart(3, "0")}`;
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.error(
      "Usage: node compile-lsv.mjs <scene-or-handoff.mjs|json> [subtitles.srt] [--out normalized-scene.json] [--html compositions/main.html]"
    );
    process.exit(1);
  }

  const inputPath = path.resolve(args[0]);
  const inputExt = path.extname(inputPath).toLowerCase();
  const srtArg = args.find((a) => !a.startsWith("--") && a.endsWith(".srt"));
  const outFlagIdx = args.indexOf("--out");
  const defaultOutPath =
    inputExt === ".mjs" || inputExt === ".js"
      ? path.resolve(path.dirname(inputPath), `${path.basename(inputPath, inputExt)}.json`)
      : inputPath;
  const outPath =
    outFlagIdx !== -1 && args[outFlagIdx + 1]
      ? path.resolve(args[outFlagIdx + 1])
      : defaultOutPath;

  const htmlFlagIdx = args.indexOf("--html");
  const htmlOutPath =
    htmlFlagIdx !== -1 && args[htmlFlagIdx + 1]
      ? path.resolve(args[htmlFlagIdx + 1])
      : path.resolve("index.html");

  let { parsed, fixes } = await loadSceneInput(inputPath);

  if (Array.isArray(parsed.beats) && !Array.isArray(parsed.steps)) {
    parsed = compileHandoffToScene(parsed);
  }

  const brandIntroOffsetSec = applyBrandIntro(parsed);
  applyIntroTitleHold(parsed);

  if (normalizeEquationLifecycle(parsed)) {
    console.warn(
      "  NOTE: Removed a left-rail anchor equation that duplicates a promoted milestone; the formula will enter once in the numbered stack."
    );
  }

  if (Array.isArray(parsed.elements)) {
    for (const el of parsed.elements) {
      if (el.type === "plot" || el.type === "dashedPlot") {
        el.expr = normalizePlotExpression(el.expr).expr;
      }
    }
  }

  if (Array.isArray(parsed.steps) && Array.isArray(parsed.camera)) {
    parsed.camera = ensureDerivationOverlayResets(parsed.steps, parsed.camera, 0.8);
  }

  const validation = validateSceneSpec(parsed);
  if (!validation.valid) {
    console.error("Pre-compile validation failed:");
    for (const err of validation.errors) console.error("  ERROR:", err);
    process.exit(1);
  }

  for (const w of validation.warnings) {
    console.warn("  WARN:", w);
  }

  let srtText = "";
  let cues = [];
  if (srtArg && fs.existsSync(path.resolve(srtArg))) {
    srtText = fs.readFileSync(path.resolve(srtArg), "utf8");
    if (brandIntroOffsetSec > 0) srtText = offsetSrtTimestamps(srtText, brandIntroOffsetSec);
    cues = parseSrtCues(srtText);
    console.log(`Loaded ${cues.length} subtitle cues from ${path.basename(srtArg)}`);
  }

  fs.writeFileSync(outPath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
  const writtenHtmlPath = writeCompositionHtmlFile(parsed, srtText, htmlOutPath);
  const geometryElementCount = (parsed.elements || []).filter((el) => el.timeDomain === "geometry").length;

  console.log(
    `Normalized & validated ${path.basename(outPath)} (${fixes.length} JSON backslash fix(es)).`
  );
  if (geometryElementCount > 0) {
    console.log(
      `Rendered ${geometryElementCount} geometry elements with paused entrance progress; cue visibility, dimming, cleanup, and subtitles remain on absolute time.`
    );
  }
  console.log(`Wrote composition HTML: ${writtenHtmlPath}`);
}

const __filename = fileURLToPath(import.meta.url);
const isDirectRun =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  main();
}
