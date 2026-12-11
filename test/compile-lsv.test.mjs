import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

import {
  normalizeRawJsonLatexEscapes,
  normalizePlotExpression,
  validateSceneSpec,
  compileHandoffToScene,
  computeDeterministicGeomTime,
  extractOverlayIntervals,
  buildCompositionHtml,
  parseSrtCues
} from "../compile-lsv.mjs";

test("normalizes single-escaped LaTeX and plot expressions", () => {
  const brokenJson = '{"eq":"\\\\frac{1}{2}mv^2 + \\\\alpha"}';
  const { text } = normalizeRawJsonLatexEscapes(brokenJson);
  const parsed = JSON.parse(text);
  assert.equal(parsed.eq, "\\\\frac{1}{2}mv^2 + \\\\alpha");

  const { expr } = normalizePlotExpression("y(x) = 4.9x^2 + 2sin(x)");
  assert.equal(expr, "4.9 * x ** 2 + 2 * sin(x)");
});

test("compiles Beat Handoff JSON into validated scene.json with auto camera resets", () => {
  const sampleHandoff = {
    lessonId: "kinematics-1d-smoke",
    grid: { ox: 480, oy: 760, sx: 22, sy: 20 },
    beats: [
      {
        beatId: "beat-1-curve",
        startSec: 0,
        endSec: 4,
        mode: "stage",
        step: {
          at: 0,
          label: "Position-Time Curve",
          equationLatex: "x(t) = v_0 t + \\\\frac{1}{2} a t^2"
        },
        cameraPlan: {
          focusGridBox: {
            xRange: [0, 8],
            yRange: [0, 14],
            zoomInRelAt: 0.6,
            zoomDuration: 0.7,
            resetRelAt: 2.6,
            resetDuration: 0.7
          }
        },
        subActions: [
          {
            relAt: 0.2,
            duration: 1.2,
            elementSpec: {
              id: "pos-curve",
              type: "plot",
              expr: "0.25x^2 + 1.5x",
              domain: [0, 10],
              color: "cyan"
            }
          },
          {
            relAt: 0.8,
            cleanupRelAt: 3.5,
            elementSpec: {
              id: "slope-pill",
              type: "latexPill",
              latex: "v = \\\\frac{dx}{dt}",
              pos: [4, 10],
              color: "amber"
            }
          }
        ]
      },
      {
        beatId: "beat-2-derivation",
        startSec: 4,
        endSec: 8,
        mode: "derivation-overlay",
        step: {
          at: 4,
          label: "Velocity Derivative",
          derivationBlockId: "deriv-v",
          equationLatex: "v(t) = \\\\lim_{\\\\Delta t \\\\to 0} \\\\frac{x(t + \\\\Delta t) - x(t)}{\\\\Delta t}",
          parkRightTop: [
            { id: "rt-1", latex: "x(t) = v_0 t + \\\\frac{1}{2}at^2" }
          ],
          promoteMainEq: {
            id: "main-eq-1",
            latex: "v(t) = v_0 + at"
          }
        },
        subActions: []
      },
      {
        beatId: "beat-3-resume",
        startSec: 8,
        endSec: 11,
        mode: "stage",
        step: {
          at: 8,
          label: "Tangent Vector",
          exitDerivationOverlay: true,
          equationLatex: "v(t) = v_0 + at"
        },
        subActions: [
          {
            relAt: 0.2,
            duration: 0.8,
            elementSpec: {
              id: "vel-arrow",
              type: "arrow",
              from: [4, 10],
              to: [7, 16],
              color: "amber"
            }
          }
        ]
      }
    ]
  };

  const scene = compileHandoffToScene(sampleHandoff, {
    keywords: ["derivative", "velocity"]
  });
  const validation = validateSceneSpec(scene);
  assert.equal(validation.valid, true, `Validation errors: ${validation.errors.join("; ")}`);

  // Verify geomTime freezes during the [4, 8) derivation overlay
  const intervals = extractOverlayIntervals(scene.steps);
  assert.equal(computeDeterministicGeomTime(3.0, intervals), 3.0);
  assert.equal(computeDeterministicGeomTime(6.5, intervals), 4.0);
  assert.equal(computeDeterministicGeomTime(9.5, intervals), 5.5);

  // Verify HTML composition structure & embedded runtime hooks
  const srt = `1
00:00:00,000 --> 00:00:03,800
Watch how the position curve bends upward under constant acceleration.

2
00:00:04,000 --> 00:00:07,800
Taking the derivative gives instantaneous velocity at every instant.
`;
  const cues = parseSrtCues(srt);
  const html = buildCompositionHtml(scene, cues, { durationSec: 12, fps: 60 });

  assert.match(html, /<!DOCTYPE html>/);
  assert.match(html, /id="left-toc"/);
  assert.match(html, /id="left-anchor-eq"/);
  assert.match(html, /id="right-top-trail"/);
  assert.match(html, /id="active-derivation-eq"/);
  assert.match(html, /id="bottom-left-main-stack"/);
  assert.match(html, /id="camera-rig"/);
  assert.match(html, /id="bottom-center-subtitle-box"/);
  assert.match(html, /export function renderAtTime/);
});

test("CLI end-to-end: node compile-lsv.mjs writes normalized JSON and composition HTML", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lsv-cli-"));
  const inputJsonPath = path.join(tmpDir, "handoff.json");
  const inputSrtPath = path.join(tmpDir, "subtitles.srt");
  const outJsonPath = path.join(tmpDir, "scene.json");
  const outHtmlPath = path.join(tmpDir, "compositions", "scene.html");

  const handoff = {
    lessonId: "cli-e2e-test",
    grid: { ox: 480, oy: 760, sx: 22, sy: 20 },
    beats: [
      {
        beatId: "b1",
        startSec: 0,
        endSec: 4,
        mode: "stage",
        step: { at: 0, label: "Intro", equationLatex: "F = ma" },
        subActions: [
          {
            relAt: 0.1,
            duration: 1.0,
            elementSpec: {
              id: "force-vec",
              type: "arrow",
              from: [1, 2],
              to: [6, 2],
              color: "cyan"
            }
          }
        ]
      }
    ]
  };

  const srt = `1
00:00:00,000 --> 00:00:03,500
Newton's second law links net force directly to acceleration.
`;

  fs.writeFileSync(inputJsonPath, JSON.stringify(handoff, null, 2), "utf8");
  fs.writeFileSync(inputSrtPath, srt, "utf8");

  const compilerScript = path.resolve("compile-lsv.mjs");
  execFileSync(
    process.execPath,
    [compilerScript, inputJsonPath, inputSrtPath, "--out", outJsonPath, "--html", outHtmlPath],
    { stdio: "pipe" }
  );

  assert.equal(fs.existsSync(outJsonPath), true);
  assert.equal(fs.existsSync(outHtmlPath), true);

  const writtenScene = JSON.parse(fs.readFileSync(outJsonPath, "utf8"));
  assert.equal(writtenScene.title, "cli-e2e-test");
  assert.equal(validateSceneSpec(writtenScene).valid, true);

  const writtenHtml = fs.readFileSync(outHtmlPath, "utf8");
  assert.ok(writtenHtml.includes("Newton&#039;s second law") || writtenHtml.includes("Newton's second law"));
  assert.ok(writtenHtml.includes("force-vec"));

  fs.rmSync(tmpDir, { recursive: true, force: true });
});