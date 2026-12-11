# SPEC — One Ride, Four Kinematics Equations

**GOAL:** The viewer understands that four constant-acceleration equations are connected views of one motion and can use the same example to check them.

**OUTPUT:** HyperFrames, 1920×1080, 60 fps, 16:9; 72 seconds.

**TIME:** 72 seconds × 60 fps = 4,320 frames, including a 4-second silent title hold. The SRT begins at 00:00:04,000; this kinematics scene has no voiceover attached.

**LOOK:** `#0B0E14` background; `#F8FAFC` chalk labels and reference geometry; cyan `#38BDF8` for velocity and the graph; amber `#FBBF24` for the cart, area, and answer. Inter labels, root 24 px; TOC 22 px; body labels 28 px; parked equations 30 px; bottom-left equations 34 px; overlay equations 42 px. KaTeX supplies mathematical layout. Flat SVG; no glow, blur, gradients, particles, or visible zone dividers.

**OBJECTS:** A single cart marker on a horizontal track; a v–t graph with `u = 2 m/s`, constant `a = 1.5 m/s²`, and `t = 4 s`; a rectangle-plus-triangle area decomposition; a trapezoid average-velocity cue; a 20 m endpoint.

**MOTION:** One continuous graph grows from the cart track. Structural labels reveal in 0.35 s; mathematical strokes take 0.8–1.2 s. Amber endpoints arrive after their connecting lines. Each derivation gets a camera reset, a center-right equation overlay, a 1.4× working equation, a short right-top trail, and an equation handoff to the left stack. Geometry entrance progress and physical motion pause during overlays; authored visibility and cleanup remain absolute. All frame times use `frameIndex / fps`; no `requestAnimationFrame` or wall-clock scheduling.

**SHOTS:** See [storyboard.md](storyboard.md). The key beats are the hook, the four equation derivations, and one worked check with `v = 8 m/s` and `s = 20 m`.

**BANNED:** Four disconnected formula cards; a completed graph appearing at once; a formula used without its derivation; hiding the constant-acceleration assumption; unexplained sign conventions; overflowing the center zone; labels under 28 px unless they are mathematical subscripts; decorative glow or particles; any audio asset that was not supplied.

**QA:** Check 0–4 s for the title hold; 4 s for the first cart/question frame; 12.5–19.2 s for the first derivation; 20.5–27.5 s for the area proof; 28–40.5 s for time elimination and visible t cancellation; 42–51.5 s for average velocity; and 51.5–72 s for the numeric example, cleanup, and readable final hold. Verify all four routes produce the same 20 m displacement.
