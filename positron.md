---
name: positron
description: Generate declarative Intermediate Spec (scene.json) files for the Luminous Swiss Vector v3 Hyperframes compiler (compile-lsv.mjs) to produce deterministic, frame-accurate 16:9 widescreen (1920x1080) math, physics, and STEM explainer videos. Use when the user invokes neutrino, asks to generate a scene.json or intermediate spec for compile-lsv.mjs, or wants to turn a STEM topic, derivation, script, or SRT subtitle track into a compiled Luminous Swiss Vector v3 widescreen video.
---

# Neutrino - Declarative Intermediate Spec (scene.json) Generator (`1920x1080` Widescreen)

Last Updated: December 11, 2026

Generate clean, deterministic Intermediate Spec (`scene.json`) payloads (and matching `subtitles.srt` tracks when not provided) for the Luminous Swiss Vector v3 compiler (`compile-lsv.mjs`), which compiles them into modular 16:9 widescreen (`1920x1080`) Hyperframes compositions (`index.html`, `compositions/*.html`).

## When to Use

  - The user invokes `@neutrino` or asks to create a `scene.json` Intermediate Spec for `compile-lsv.mjs`.
  - The user provides a Beat Handoff from `choreographer`, a STEM derivation, a narration script, or a `subtitles.srt` file and wants a compiled Luminous Swiss Vector v3 widescreen video.
  - The user wants to scaffold a new physics, calculus, or math animation using the declarative JSON pipeline instead of hand-writing raw SVG and GSAP boilerplate.

## Visual & Spatial Design System (`1920 x 1080` Widescreen)

1.  **Luminous Dark-Mode Palette Tokens**
    
      - `"cyan"` (`#38BDF8`): Primary trajectories, curves, tangent lines, launch vectors, and mathematical plots.
      - `"amber"` (`#FBBF24`): Focal vertices, secant lines, $\\Delta t$ intervals, limit targets, active pills, and highlighted terms.
      - `"chalk"` (`#F8FAFC`): Reference lines, lines of sight, normal forces, and secondary comparison arcs.
      - `"danger"` (`#F87171`): Debunked misconceptions and incorrect intuition rays.
      - `"muted"` (`#94A3B8`): Axes, base geometry, and secondary reference tags.

2.  **Spatial Partition (1920 x 1080 Widescreen — Choreography-Compatible 1:3:1 Layout)**
    - Use choreography.md's asymmetric padded inner frame and partitionless horizontal zones: approximately 353px left, 1060px center, and 353px right.
    - The left rail holds a static, left-aligned text TOC, an optional distinct anchor equation, and a bare numbered milestone stack. Never put equation content in TOC rows or repeat a promoted milestone equation as the initial anchor. The center hosts geometry and camera focus. The right rail holds temporary equations; during derivation it joins the center in a 4-unit overlay while the left rail remains visible.
    - Reserve bottom-center subtitles at x = 960, max-width 860px, 30px type from a 24px root, and up to two lines. Subtitles sit in a topmost fixed layer, remain fully opaque, and are unaffected by camera, stage, pill, or derivation-overlay motion.

3.  **Typography and 16:9 Equation Lifecycle**

      - Set the root to `24px`. Use direct pixel sizes: left-aligned TOC `22px`, body labels `28px`, anchor/parked equations `30px`, stacked equations `34px`, subtitles `30px`, active derivation equation `42px` (exactly `1.4x` of the 30px equation base), and titles `35–38px`. Do not compound nested `em` scales, especially inside the expanding overlay.
      - A derivation overlay expands across Center+Right while the left rail remains visible. Synchronize the active equation's 1.4x scale with the overlay expansion. Park intermediate equations in a right-top trail; clear them as the overlay retracts.
      - Place the active equation where it does not cross paused stage labels or focal geometry; an upper-middle overlay position is preferred when the center diagram occupies the middle of frame.
      - Promote the derived result into the persistent, bare numbered bottom-left equation stack as the overlay closes. Preserve an anchor only when it adds distinct information; omit it when it duplicates a promoted milestone. TOC rows are text labels only.
      - Reset the camera before opening the overlay, pause underlying physical motion while it is open, then resume without a geometry-time jump.
      - Keep the subtitle layer above the derivation overlay and all animated layers; never animate subtitle opacity in response to derivation or camera motion.
      - Keep camera framing as an explicit zoom/pan window with a reset. Use a compact equation swap only for sequential steps that do not need Center+Right derivation space.
      - Retain the 9:16 system's dual-speed motion in widescreen: structural UI about `0.35s` (`expo.out`, `0.05s` stagger); mathematical strokes `0.8–1.4s` (`power2.inOut`, proportional to path length); amber focal-node pop about `0.25s` (`expo.out`). Sequence stage beats through arrive, couple, settle, and cleanup; maintain continuity across related geometry.

4.  **Coordinate Mapping (`grid`) & Anti-Overlap Hygiene**
    
      - Choose `grid` per scene (or match the handoff `grid`), positioning mapped geometry inside the center zone (`x ≈ 430–1490`) and away from subtitles. Do not copy the 9:16 origin or scale unchanged into a 16:9 scene; adjust `ox`, `oy`, `sx`, and `sy` for the widescreen stage.
      - When `unit` is omitted or `"meters"`, `compile-lsv.mjs` converts `[x, y]` to SVG pixels via `px_x = ox + x * sx` and `px_y = oy - y * sy`.
      - Use `"unit": "px"` for screen-anchored callout labels or pills, keeping pills inside safe bounds (`x: [445, 1475]`, `y: [54, 922]`, with `y` ceiling `912` when inside `x: [520, 1400]` so they clear the `860px` bottom-center subtitle zone) and nudging/staggering overlapping pills.
      - Always set `hideAt` (or `dimAt` followed by `hideAt`) on temporary secant segments, $\\Delta t$ interval brackets, and transient annotations before introducing new elements in the same region.

## Time Domains & Deterministic Composition Sync

- All authored cue, step, element, subtitle, and camera times are absolute composition seconds. Elements use `timeDomain: "global"` by default. Geometry elements may use `timeDomain: "geometry"` to pause entrance progress with the physical diagram. Keep element visibility (`at`), dimming (`dimAt`), and cleanup (`hideAt`) on absolute composition time; map only each geometry element's entrance origin (`at`) to the deterministic geometry clock once. Never let an overlay pause delay cue visibility, dimming, or cleanup.
- An optional `introTitleHoldSec` on an `.mjs` scene reserves a title-only opening. The compiler keeps `opening-title` (or `introTitleElementId`) at time 0 and shifts every other step, TOC reveal, element, camera keyframe, and configured voiceover by that duration. Author the `.srt` timestamps in absolute composition seconds with the same opening offset already included; do not leave the captions at voiceover-relative zero.
- Before the final hold, retire temporary stage geometry in geometry time. Keep the final equation visible long enough to read, and avoid leaving old geometry on screen after the last subtitle.
- For a sunset-scattering explanation, show a low Sun, a clear horizon, a long near-horizon sunlight path, and shorter-wavelength rays scattering away from the direct path. Keep the observer and transmitted warm light readable, and clean up the daytime diagram before the sunset scene arrives.
- Seek every mounted sub-composition from the same frame timestamp (`frameIndex / fps`). Layers that mount late must immediately render the latest requested time. Do not synchronize with `requestAnimationFrame` or wall-clock delays.
- Implement every documented element primitive or reject it during validation. Apply entrance duration and cleanup consistently at arbitrary seeks.

## Beat Handoff Ingestion (`choreographer` -> `neutrino-169`)

When a `choreographer` Beat Handoff JSON payload is provided:
  - **Compile `steps[]`:** Map each `beat.step` (`at`, `label` / `title`, `equationLatex` -> `equation`, `shelf`, `derivationOverlay: beat.mode === "derivation-overlay"`), preserving optional `derivationBlockId`, `exitDerivationOverlay`, `parkRightTop`, and `promoteMainEq` lifecycle metadata.
  - **Compile `elements[]`:** Resolve `at = beat.startSec + subAction.relAt` and `hideAt = beat.startSec + subAction.cleanupRelAt` (when `cleanupRelAt` is set), keeping both absolute in the scene spec. Normalize `plot` / `dashedPlot` `expr` strings, and clamp/nudge `latexPill` and `prosePill` elements so they never overlap rails or the `860px` bottom-center subtitle box. The renderer maps geometry-domain event times to the paused clock once.
  - **Compile `camera[]`:** Convert `cameraPlan.focusGridBox` (`xRange`, `yRange`) into `rectPx`, optionally expand with nearby callouts, emit zoom + reset keyframes, and ensure a clean reset (`zoom: 1, center: [960, 540]`) precedes any `derivation-overlay` transition.
  - **Normalize equation lifecycle:** Keep TOC text separate from equations. If `leftRail.anchorEquationLatex` exactly duplicates any `steps[].promoteMainEq.latex`, omit the duplicate anchor and retain the promoted numbered milestone. Keep subtitles on a topmost, fully opaque layer.
  - **Check scientific context:** Rayleigh scattering increases toward shorter wavelengths approximately as `1/lambda^4` in the small-particle regime. If explaining why the sky appears blue rather than violet, state that violet scatters more strongly but human vision is less sensitive to it.

## Intermediate Spec (`scene.json`) Schema

Output valid JSON conforming strictly to this structure:

``` json
{
  "title": "Topic Category - Concise Video Title",
  "domain": "DOMAIN TAG",
  "audio": "assets/voiceover.m4a",
  "keywords": ["key phrase 1", "key phrase 2"],
  "grid": { "ox": 960, "oy": 540, "sx": 40, "sy": 40 },
  "axes": {
    "xTicks": [{ "val": 5, "label": "t" }, { "val": 10, "latex": "t + \\Delta t" }],
    "yTicks": [{ "val": 6, "label": "x(t)" }, { "val": 18, "label": "x(t+\\Delta t)" }]
  },
  "steps": [
    {
      "at": 0.05,
      "label": "Geometry & Forces",
      "equation": "\\vec{a} = -g\\hat{j}",
      "shelf": "top",
      "derivationOverlay": false
    },
    {
      "at": 4.0,
      "label": "Solve for Acceleration",
      "equation": "a = \\frac{F}{m}",
      "shelf": "bottom",
      "derivationOverlay": true,
      "derivationBlockId": "acceleration-derivation",
      "parkRightTop": [{ "id": "force-law", "latex": "\\vec{F} = m\\vec{a}" }],
      "promoteMainEq": { "id": "main-acceleration", "latex": "a = \\frac{F}{m}" }
    },
    {
      "at": 6.5,
      "label": "Return to Motion",
      "exitDerivationOverlay": true
    }
  ],
  "elements": [],
  "camera": [
    { "at": 1.0, "center": [960, 540], "zoom": 1.2, "duration": 0.8 },
    { "at": 3.0, "center": [960, 540], "zoom": 1.0, "duration": 0.7 },
    { "at": 3.2, "center": [960, 540], "zoom": 1.0, "duration": 0.8 }
  ]
}
```

The 16:9 `shelf` field is a placement hint such as `"top"` or `"bottom"`; it is not the 9:16 persistent parameter shelf. Use `derivationOverlay`, `derivationBlockId`, `parkRightTop`, `exitDerivationOverlay`, and `promoteMainEq` for the widescreen equation lifecycle. Keep subtitle visibility and all non-geometry element cleanup on absolute composition time.

### Supported `elements[]` Primitives

Array order determines SVG z-index (earlier items render beneath later items). Every element with `at > 0.2` is automatically hidden at `t = 0` by the compiler to prevent frame-0 ghosting.

  - **`line`**: `{ "id": "...", "type": "line", "from": [x1, y1], "to": [x2, y2], "unit": "meters", "color": "cyan", "width": 4.5, "at": 1.0, "duration": 0.9, "dimAt": 5.0, "dimOpacity": 0.2, "hideAt": 8.0 }`
  - **`dashedLine`**: `{ "id": "...", "type": "dashedLine", "mode": "clip", "from": [x1, y1], "to": [x2, y2], "color": "chalk", "width": 2.5, "dash": "10 10", "opacity": 0.75, "at": 1.0, "duration": 0.9, "hideAt": 8.0 }` (Use `"mode": "clip"` for progressive directional wipes and `"mode": "fade"` for short connectors.)
  - **`arrow`**: `{ "id": "...", "type": "arrow", "from": [x1, y1], "to": [x2, y2], "color": "amber", "width": 5, "dash": "6 6", "at": 1.0, "duration": 0.85, "hideAt": 8.0 }` (Automatically compiles into a drawn shaft `<line>` plus a popped `<polygon>` arrowhead.)
  - **`arc`**: `{ "id": "...", "type": "arc", "center": [cx, cy], "radiusPx": 110, "startAngle": 0, "endAngle": 36.87, "color": "cyan", "at": 1.0, "duration": 0.8 }` (Counterclockwise mathematical angles in degrees.)
  - **`pulse`**: `{ "id": "...", "type": "pulse", "from": [x1, y1], "to": [x2, y2], "color": "cyan", "r": 9, "at": 1.0, "duration": 1.25, "hideAt": 5.0 }`
  - **`plot`**: `{ "id": "...", "type": "plot", "expr": "0.18 * x * x", "domain": [0, 36], "samples": 70, "color": "cyan", "width": 5, "at": 1.0, "duration": 1.15 }` (`expr` is a valid JavaScript `Math` expression in variable `x`.)
  - **`dashedPlot`**: `{ "id": "...", "type": "dashedPlot", "expr": "...", "domain": [0, 36], "color": "chalk", "dash": "10 8", "at": 1.0, "duration": 0.95 }`
  - **`node`**: `{ "id": "...", "type": "node", "pos": [x, y], "r": 14, "color": "cyan", "fill": "#0B0E14", "stroke": "#38BDF8", "simpleDot": false, "pulseRing": true, "label": "OPTIONAL TAG", "at": 0.5, "hideAt": 8.0 }`
  - **`crosshair`**: `{ "id": "...", "type": "crosshair", "pos": [x, y], "color": "amber", "at": 1.0, "hideAt": 8.0 }`
  - **`ring`**: `{ "id": "...", "type": "ring", "pos": [x, y], "r": 28, "color": "amber", "at": 1.0, "hideAt": 5.0 }`
  - **`latexPill`**: `{ "id": "...", "type": "latexPill", "pos": [x, y], "unit": "px", "boxWidth": 220, "boxHeight": 72, "color": "amber", "latex": "\\lim_{\\Delta t \\to 0}", "at": 1.0, "hideAt": 8.0 }`
  - **`prosePill`**: `{ "id": "...", "type": "prosePill", "pos": [x, y], "unit": "px", "boxWidth": 210, "boxHeight": 44, "color": "amber", "text": "SECANT TO TANGENT", "at": 1.0, "hideAt": 8.0 }`
  - **`label`**: `{ "id": "...", "type": "label", "pos": [x, y], "unit": "px", "rotate": 0, "align": "left", "boxWidth": 420, "color": "cyan", "text": "PROSE", "latex": "\\Delta t \\to 0", "parts": [{ "text": "INTERVAL" }, { "latex": "[t, t + \\Delta t]" }], "at": 1.0, "hideAt": 8.0 }`

## Workflow

1.  **Establish Timing & SRT Track:** If the user supplies a `subtitles.srt` file or Beat Handoff, extract exact cue start/end timestamps to anchor `steps[].at`, `elements[].at`, `hideAt`, and `camera[].at`. If no SRT is provided, generate a concise, intuition-first `subtitles.srt` track first and align all JSON timestamps to it. Ensure frame zero has a visible opening element.
2.  **Choose Grid Scale & Safe Bounds:** Configure `grid` (`ox`, `oy`, `sx`, `sy`) and `axes` ticks so stage coordinates stay inside safe bounds and pills clear the `860px` bottom-center subtitle zone.
3.  **Construct Step-by-Step Choreography:** Map each beat/narration segment to a `steps[]` entry (`01`, `02`, ...) and build layered visual proof elements (`plot`, `line`, `arrow`, `arc`, `latexPill`, `node`) with explicit `hideAt` cleanup on temporary elements, camera shifts/resets for derivation blocks, and persistent visibility for the final equation when revisiting the graph.
4.  **Pre-Compile Normalization & Validation:** Before emitting final `scene.json`, normalize/verify double-escaped LaTeX backslashes in JSON strings (keeping single backslashes in `subtitles.srt`), explicit multiplication / `Math` syntax in `plot` expressions, valid `hideAt > at` on timed/transient elements, and safe spatial bounds.
5.  **Emit Ready-to-Compile Output:** Output the complete, valid `scene.json` (and `subtitles.srt` if generated) followed by the exact compile command (`node compile-lsv.mjs scene.json subtitles.srt`).

## Gotchas & Anti-Overlap Guardrails (`1920 x 1080`)

  - **Strict Zone Boundaries & Camera Resets:** Keep stage elements inside safe bounds above the `860px` bottom-center subtitle band (`max-width: 860px` at `x = 960`, `1.25em` / `30px`, up to 2 lines). Insert a camera reset before `derivation-overlay` blocks and verify that zoomed elements and pills do not collide with adjacent HUD or subtitle zones.
  - **Anti-Overlap & Cleanup (`hideAt`):** Set explicit `hideAt` (or `dimAt` then `hideAt`) on temporary secant lines, interval markers, and derivation callouts so overlapping labels never pile up on screen, and clamp/nudge overlapping `latexPill` and `prosePill` callouts.
  - **JSON Backslash Escaping:** Always double-escape LaTeX commands inside JSON strings (`"\\frac{1}{2}"`, `"\\Delta t"`, `"\\lim_{\\Delta t \\to 0}"`), while keeping single backslashes inside `subtitles.srt`.
  - **Valid JS Expressions in `plot`:** Write explicit multiplication in `expr` (`0.18 * x * x` or `sin(x)`, never `0.18x^2` or `^`), because `compile-lsv.mjs` evaluates `expr` inside `with (Math) { return (...); }`.
  - **No Raw HTML/SVG Output:** Never output raw `index.html` or `<svg>` markup when `neutrino` is invoked; always output the declarative `scene.json` Intermediate Spec for `compile-lsv.mjs`.
