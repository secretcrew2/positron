---
name: positron-choreographer
description: Choreograph 4+ minute, 16:9 (1920x1080) physics and calculus explainer videos using a clean, slide-like 1:3:1 layout with no visible HUD partitions, a static left-aligned TOC and distinct anchor equation, a Center+Right derivation overlay with a synchronized 1.4x equation scale, dynamic multi-phase center-stage diagrams, bottom-left bare stacked main equations, and always-on-top bottom-center subtitles. Use when planning, directing, or storyboarding beat-by-beat visual choreography for long-form 16:9 STEM explainers or syncing SRT scripts into structured visual cue sheets and beat handoff JSON for neutrino-169.
---

# Neutrino Choreographer — Widescreen 16:9 Derivative

Last Updated: December 11, 2026

Design and choreograph 4+ minute, 16:9 (1920x1080) physics and calculus explainer videos using a slide-like, partition-free spatial architecture where geometry, equations, and narration evolve cleanly without visual clutter.

## When to Use

  - Choreographing a 4+ minute, 16:9 (1920x1080) physics, calculus, or STEM explainer video.
  - Structuring beat-by-beat visual movement for dynamic center-stage diagrams paired with multi-step derivations.
  - Converting an `.srt` subtitle track (with or without a tabular visual/lesson context table) into a timed visual choreography cue sheet and structured Beat Handoff JSON for `neutrino-169`.
  - Designing equation lifecycle rules (anchor equations, right-top temporary steps, and bottom-left stacked milestone formulas).

## Canvas and Spatial Architecture (1920x1080, 16:9)

This 1:3:1 architecture is the canonical layout for scenes compiled by `neutrino-169`. The compiler's renderer, not an alternate full-width stage/right-HUD partition, implements the spatial guidance below.

### Adaptation from the 9:16 Luminous Swiss Vector System

Preserve its dark palette, precise SVG geometry, deliberate focal accents, and deterministic motion. Recompose its portrait structure for a wide frame rather than scaling or rotating it:

  - Replace the portrait top header and its vertical step stack with a persistent left-aligned text TOC in the left rail. Place an optional, distinct governing/anchor equation below the TOC and reserve the rail bottom for persistent milestone equations.
  - Replace the portrait's single full-width stage with the center third of the 1:3:1 canvas. Keep diagram geometry and camera focus in this center zone; do not reuse portrait pixel coordinates or the portrait `grid` origin unchanged.
  - Replace the portrait equation card swap as the default for multi-step derivations with a Center+Right derivation overlay. Keep the left rail visible, scale the active equation by 1.4x during overlay expansion, park intermediate results at right-top, and hand the result into the bottom-left stack as the overlay closes. Use a compact equation swap only when the beat does not call for a full derivation.
  - Replace portrait's 140px variable shelf beneath the header with the left anchor equation or a temporary right-top equation trail. Highlight a varying parameter in the active equation or center diagram without reserving a horizontal shelf.
  - Recompose the portrait bottom caption band as a centered subtitle box at the bottom of the widescreen canvas. Keep subtitles within 860px and let the left equation stack occupy its separate rail.
  - Remove portrait Swiss divider rules. Widescreen zones are communicated through whitespace and alignment, not visible partitions.

### Motion Timing Adapted for 16:9

Retain the source system's dual-speed motion as a starting point, then coordinate it with narration and the wider derivation handoff:

  - TOC, labels, and structural UI use `expo.out`, about `0.35s` (`0.2s` for micro-motions), with a `0.05s` stagger. Left-align TOC text within the left rail; reveal items at their authored narration anchors while preserving a stable left edge and consistent line spacing.
  - Draw mathematical SVG paths with `power2.inOut`. Set duration proportionally to path length and clamp it between `0.8s` and `1.4s` so stroke speed feels consistent.
  - Pop amber focal nodes over about `0.25s` with `expo.out` after the related path reaches them.
  - Choreograph each beat through `arrive`, `couple`, `settle`, and `cleanup` phases. Maintain continuous motion across related beats; use `hideAt` or `dimAt` to clear temporary construction geometry.
  - During a derivation overlay, pause only authored physical motion with `geomTime`; resume from the same deterministic geometry clock after the overlay exits.

### Outer Framing and Padding

  - **Canvas resolution:** `1920x1080` (`16:9` widescreen).
  - **Asymmetric outer padding:** `4%` Left and Right (`~77px` per side), `2.5%` Top (`27px`), and `3%` Bottom (`32px`), defining an inner working area of `~1766 x 1021px` (`x: 77..1843`, `y: 27..1048`).
  - **No visible HUD partitions:** Do not draw dividing lines, borders, or heavy panel boxes between zones. Organize the `1:3:1` horizontal layout (`~353px` Left : `~1060px` Center : `~353px` Right) purely through alignment, whitespace, and typographic hierarchy.

### Functional Zones

1.  **Static Left Rail (`1`, `~353px` wide):**
    
      - **Top:** PPT-style Table of Contents (numbered step roadmap for instant viewer re-orientation across 4+ minutes), left-aligned within the rail with consistent line spacing. TOC rows contain concise text labels, not equations. Reveal items at authored narration anchors and highlight the active step subtly without shifting the list alignment.
      - **Upper-Lower / Mid-Left:** Optional starting or anchor equation for the topic (e.g., given function or governing law). Keep it distinct from any milestone equation later promoted into the numbered stack; omit the anchor if it would duplicate that result.
      - **Bottom-Left Stack:** Main milestone equations (e.g., `1. v = v_0 + at`, `2. x = x_0 + v_0 t + \frac{1}{2}at^2`) glide smoothly into this stack and persist. Keep stacked formulas as bare numbered equations with zero extra prose or context notes so they never overflow upward into the TOC or anchor equation.

2.  **Dynamic Center Stage (`3`, `~1060px` wide):**
    
      - Hosts the primary geometric diagram, vector plot, and `focusRegion` pan/zoom camera framing.
      - **High movement per beat:** Break each beat into multi-phase sub-actions tied to spoken phrases (`arrive`, `couple`, `settle`, `cleanup`) rather than single static pops.
      - Maintain continuous live motion across related beats (such as a particle advancing along a trajectory while a tangent vector and projection brackets update in real time).
      - Clean up temporary visual helpers (`hideAt` or `dimAt`) at beat boundaries so trajectories and construction lines do not tangle over 4+ minutes.

3.  **Right-to-Full-Size Derivation Overlay (`Center + Right` Expansion):**
    
      - During algebra and derivation blocks, the Right zone expands smoothly as an overlay covering the **Center + Right** area (`~1413px` wide) while keeping the **static Left rail** visible and leaving the **underlying center plot untouched underneath** (pause active center-plot motion while the overlay is open, then resume cleanly on exit).
      - **Active working equation:** Scales up in sync with the expansion via a shared scaling function by **`+40%` (`1.4x`)**, giving limits, fractions, and multi-term algebra generous horizontal room.
      - Place the active equation in the upper-middle of the expanded overlay when needed to keep it clear of the paused stage's focal labels and geometry. Keep the diagram visible as subdued context without letting it intersect equation glyphs.
      - **Right-top temporary equations:** When an intermediate equation is used and will not reappear in that block, scale it down to its parked size and keep it visible at the **right-top** as a step trail throughout that derivation block. Clear all temporary right-top equations (`hideAt`) when the derivation overlay retracts.
      - **Result handoff:** If the derivation produces a main equation, animate it smoothly into the **bottom-left stack** as the overlay closes.
      - The overlay and its backdrop must remain below the subtitle layer. Keep subtitles fully opaque and visible above the stage, pills, camera moves, and derivation overlay.

4.  **Bottom-Center Subtitles:**
    
      - Render `.srt` captions strictly at the **bottom center** (`max-width: 860px`, centered at `x = 960`, `30px` type from the `24px` root, wrapping cleanly onto up to 2 lines when needed).
      - Never stretch subtitles into the bottom-left or bottom-right corners so they maintain clear separation from the bottom-left stacked equations.

## Typography Scale (`24px` Root)

Set the root font size to **24px**. Use these as direct target sizes (or as `rem` values computed from the root), and never compound nested `em` multipliers inside the derivation overlay:

      - **Left TOC items:** `22px`, left-aligned
      - **Base body / UI labels:** `28px`
      - **Anchor and parked right-top equations:** `30px`
      - **Stacked bottom-left main equations:** `34px`
  - **Bottom-center subtitles:** `30px`
      - **Active derivation equation:** `42px`, exactly 1.4x the 30px equation base, synchronized with overlay expansion
  - **Top / section title:** `35–38px`

## Timeline and Equation Handoff Contract

  - Treat SRT cues, beat times, step times, element `at`/`dimAt`/`hideAt`, and camera keyframes as absolute composition time in seconds.
  - For an optional title-only pre-roll, set `introTitleHoldSec` in the scene and keep the title element at frame zero. Shift all lesson beats and voiceover by the same duration, and author SRT timestamps with that duration already included so captions and narration begin together.
  - Keep the deterministic geomTime clock separate and pause geometry entrance progress and physical motion while a derivation overlay is open. Evaluate element visibility (at), dimming (dimAt), and cleanup (hideAt) against absolute composition time so overlays never postpone cues or cleanup. Map each geometry element's authored at time to its geometry-clock entrance origin exactly once; do not remap dimAt or hideAt.
  - Clear temporary stage geometry before the final hold. Keep the final milestone equation readable for a short end hold without leaving stale scene geometry after the last subtitle.
  - Derivation equations must hand off visibly from their stage position into the overlay, and the result must hand off into the bottom-left stack as the overlay closes. Keep parked equations visible above the overlay at right-top.
  - Render each frame by seeking all mounted sub-compositions to `frameIndex / fps`. A delayed sub-composition must catch up to the most recently requested frame time as soon as it mounts; do not use `requestAnimationFrame` or wall-clock delays to synchronize layers.

## Workflow Steps

1.  **Extract Lesson Roadmap and Anchor Math:**
    
      - Break the 4+ minute topic into 4 to 7 concise PPT-style TOC steps for the static Left rail.
      - Identify an optional starting/anchor equation (mid-left) and the milestone equations that accumulate in the bottom-left stack. Do not repeat the same formula in both places, and do not place formula text in TOC rows.
      - Start with a visible visual arrival at frame zero; do not leave an empty stage under the opening subtitle.

2.  **Ingest `.srt` Timestamps and Visual/Lesson Context:**
    
      - Use `.srt` cue start and end timestamps (`startSec`, `endSec`) as the primary timing spine.
      - Pair `.srt` cues with a tabular visual/lesson context input when provided (or infer context cleanly from the `.srt` narration and topic roadmap when omitted).

3.  **Segment `.srt` Cues into Grouped Visual Beats:**
    
      - Group 1 to 4 contiguous `.srt` subtitle cues into coherent **visual beats**, preserving exact `.srt` start and end timestamps (`startSec`, `endSec`).
      - Within each grouped beat, assign timed **sub-actions** (`arrive`, `couple`, `settle`, `cleanup`) with relative offsets (`relAt`, `duration`, `cleanupRelAt`) and `focusGridBox` zoom/reset windows aligned to spoken phrases.

4.  **Choreograph Mode Transitions (Geometry vs. Derivation Overlay):**
    
      - Tag each beat as either `geometry` (`1:3:1` layout, `pausesGeomTime: false`) or `derivation-overlay` (`Center + Right` expanded overlay, `pausesGeomTime: true`, pre-overlay camera reset).
      - For every `derivation-overlay` block, specify:
          - Underlying center-plot motion pause and resume behavior (`geomTime`).
          - Active derivation equation scaling (`42px`, exactly `1.4x` from the 30px equation base).
          - Intermediate equations parked at right-top (`30px`) for the block and cleared on exit.
          - Closing milestone formula promoted as a bare numbered item to the bottom-left stack (`34px`, no prose).

5.  **Output the Choreography Cue Sheet and Beat Handoff JSON:**
    
      - Present a structured cue table containing: **Beat ID & Timecode**, **Active TOC Step**, **Mode (`geometry` / `derivation-overlay`)**, **Center-Stage Sub-Actions & Cleanup (`hideAt`/`dimAt`)**, and **Equation State (Left Anchor / Right-Top Temp / Bottom-Left Stack)**.
      - Emit a structured **Beat Handoff JSON** payload (`lessonId`, `fps`, `rootFontPx: 24`, `grid`, `leftRail`, and `beats[]` with `beatId`, `cueIds`, `startSec`, `endSec`, `mode`, `pausesGeomTime`, `step`, `subActions`, and `cameraPlan`) for direct compilation by `neutrino-169`.

## Gotchas

  - **Never add visible HUD lines or heavy boxes:** Dividing lines violate the clean slide-like aesthetic and make `focusRegion` zooms feel boxed in.
  - **Keep bottom-left stacked equations bare:** Adding prose captions or descriptions to stacked formulas causes vertical overflow into the Left TOC and anchor equation.
  - **Avoid `em` compounding inside scaled containers:** Use direct pixel targets for equations. Set the active equation to `42px` (1.4x of its 30px base) and synchronize the scale with the overlay so KaTeX symbols do not double-scale.
  - **Pause underlying plot motion during derivation overlays:** Leaving curves or particles animating behind a derivation overlay creates distracting background motion.
  - **Keep derivation type clear of stage labels:** Review a frame in the middle of each overlay and move or dim focal geometry if the active equation crosses its labels.
  - **Make visual context match the narration:** For a sunset path, show a low Sun, a horizon, a longer near-horizon ray, and shorter-wavelength light scattering away from the direct beam.
  - **Keep subtitles strictly inside the `860px` bottom-center box and above every visual layer:** Derivation opacity, camera transforms, and stage motion must not reduce subtitle opacity or cover the caption. Allowing wide captions to bleed left collides with the bottom-left equation stack; keep single backslashes in `.srt` cues.
