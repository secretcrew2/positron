export const CANVAS = Object.freeze({ width: 1920, height: 1080 });

export const PADDING = Object.freeze({
  left: Number((CANVAS.width * 0.04).toFixed(1)),   // ~76.8px
  right: Number((CANVAS.width * 0.04).toFixed(1)),  // ~76.8px
  top: Number((CANVAS.height * 0.025).toFixed(1)),  // 27px
  bottom: Number((CANVAS.height * 0.03).toFixed(1)) // 32.4px
});

export const INNER = Object.freeze({
  x: PADDING.left,
  y: PADDING.top,
  width: CANVAS.width - PADDING.left - PADDING.right,
  height: CANVAS.height - PADDING.top - PADDING.bottom
});

const COL_UNIT = INNER.width / 5; // ~353.2px per unit in a 1 : 3 : 1 split

export const ZONES = Object.freeze({
  left: Object.freeze({ x: INNER.x, width: COL_UNIT }),
  center: Object.freeze({ x: INNER.x + COL_UNIT, width: COL_UNIT * 3 }),
  right: Object.freeze({ x: INNER.x + COL_UNIT * 4, width: COL_UNIT }),
  overlayCenterRight: Object.freeze({ x: INNER.x + COL_UNIT, width: COL_UNIT * 4 }),
  subtitle: Object.freeze({
    centerX: CANVAS.width / 2, // 960px
    maxWidth: 860,
    fontEm: 1.25, // 30px from 24px root
    maxLines: 2
  })
});

export const SAFE_VIEW = Object.freeze({
  minX: 450,
  maxX: 1470,
  minY: 56,
  maxY: 925
});

export const PILL_SAFE_BOUNDS = Object.freeze({
  minX: 445,
  maxX: 1475,
  minY: 54,
  maxY: 922
});

export const ROOT_FONT_PX = 24;

export function emToPx(emValue) {
  return Number((ROOT_FONT_PX * emValue).toFixed(2));
}

export function clamp(val, min, max) {
  if (min > max) return (min + max) / 2;
  return Math.max(min, Math.min(max, val));
}

export function clamp01(val) {
  return Math.max(0, Math.min(1, val));
}

export function easeInOutCubic(p) {
  const x = clamp01(p);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function getLayoutStylesCss() {
  return `
:root {
  --root-px: ${ROOT_FONT_PX}px;
  --pad-top: ${PADDING.top}px;
  --pad-right: ${PADDING.right}px;
  --pad-bottom: ${PADDING.bottom}px;
  --pad-left: ${PADDING.left}px;
  --subtitle-max-w: ${ZONES.subtitle.maxWidth}px;
}

html, body {
  width: ${CANVAS.width}px;
  height: ${CANVAS.height}px;
  margin: 0;
  padding: 0;
  font-size: var(--root-px);
  overflow: hidden;
  background: #0B0E14;
  color: #F8FAFC;
  font-family: "Inter", sans-serif;
  -webkit-font-smoothing: antialiased;
}

code, pre, .mono {
  font-family: "JetBrains Mono", monospace;
}

/* Partitionless 1:3:1 zones: no borders or heavy panel boxes */
.zone-left, .zone-center, .zone-right {
  position: absolute;
  top: var(--pad-top);
  height: ${INNER.height}px;
  border: none;
  background: transparent;
}

.zone-left {
  left: var(--pad-left);
  width: ${ZONES.left.width.toFixed(1)}px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: left;
}

.zone-center {
  left: ${ZONES.center.x.toFixed(1)}px;
  width: ${ZONES.center.width.toFixed(1)}px;
  overflow: hidden;
}

.zone-right {
  left: ${ZONES.right.x.toFixed(1)}px;
  width: ${ZONES.right.width.toFixed(1)}px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  text-align: right;
}

#left-toc {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  padding-top: 8px;
  text-align: left;
}

.toc-item {
  width: 100%;
  font-size: 22px;
  line-height: 1.4;
  margin-bottom: 0;
  letter-spacing: 0.01em;
  color: rgba(248, 250, 252, 0.72);
  text-align: left;
  transition: none;
}

.toc-item:last-child {
  margin-bottom: 0;
}

.derivation-overlay {
  position: absolute;
  top: var(--pad-top);
  left: ${ZONES.overlayCenterRight.x.toFixed(1)}px;
  width: ${ZONES.overlayCenterRight.width.toFixed(1)}px;
  height: ${INNER.height}px;
  pointer-events: none;
  opacity: 0;
  transform: scale(0.96);
  transition: none;
  z-index: 2;
}

.derivation-overlay.is-open {
  pointer-events: auto;
  opacity: 1;
  transform: scale(1);
}

.active-derivation-eq {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  width: min(1120px, 100%);
  max-height: 900px;
  box-sizing: border-box;
  padding: 28px 40px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  border-radius: 14px;
  background: rgba(11, 14, 20, 0.94);
  text-align: center;
}

.derivation-step-item {
  max-width: 100%;
  color: rgba(248, 250, 252, 0.72);
  line-height: 1.25;
}

.derivation-step-item.is-current {
  color: #F8FAFC;
}

.right-top-trail-eq {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  position: relative;
  z-index: 3;
}

.bottom-left-main-stack {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(var(--pad-bottom) + 6px);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  /* Each KaTeX row is sized once from the 24px root. */
}

.active-derivation-eq, .right-top-trail-eq, #left-anchor-eq {
  overflow-wrap: anywhere;
}

.bottom-center-subtitle-box {
  position: fixed;
  left: 50%;
  bottom: var(--pad-bottom);
  transform: translateX(-50%);
  z-index: 10000;
  isolation: isolate;
  opacity: 1;
  max-width: var(--subtitle-max-w);
  width: min(var(--subtitle-max-w), calc(100vw - ${(PADDING.left + PADDING.right).toFixed(0)}px));
  font-size: ${ZONES.subtitle.fontEm}em; /* 30px from 24px root */
  line-height: 1.24;
  text-align: center;
  pointer-events: none;
}

.subtitle-kw {
  color: #FBBF24;
  font-weight: 700;
}
`.trim();
}

function parseSrtTimestampToSec(ts) {
  const m = String(ts).trim().match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/);
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
}

export function parseSrtCues(srtText = "") {
  const blocks = String(srtText).replace(/\r\n/g, "\n").trim().split(/\n\s*\n/);
  const cues = [];

  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trimEnd());
    if (lines.length < 2) continue;
    const idx = /^\d+$/.test(lines[0].trim()) ? 1 : 0;
    const rangeMatch = lines[idx]?.match(/(.+?)\s*-->\s*(.+)/);
    if (!rangeMatch) continue;
    const startSec = parseSrtTimestampToSec(rangeMatch[1]);
    const endSec = parseSrtTimestampToSec(rangeMatch[2]);
    const text = lines.slice(idx + 1).join(" ").trim();
    if (text) cues.push({ startSec, endSec, text });
  }

  return cues;
}

export function wrapSubtitleLines(
  rawText,
  maxLines = ZONES.subtitle.maxLines,
  maxCharsPerLine = 44
) {
  const cleaned = String(rawText || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxCharsPerLine) return [cleaned];

  const words = cleaned.split(" ");
  const lines = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxCharsPerLine || lines.length === maxLines - 1) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

export function renderSubtitleBoxHtml(cues = [], keywords = [], currentTime = 0) {
  const active = cues.find((c) => currentTime >= c.startSec && currentTime < c.endSec);
  if (!active) return "";

  const sortedKw = [...keywords]
    .filter((k) => typeof k === "string" && k.trim().length > 0)
    .sort((a, b) => b.length - a.length);

  const lines = wrapSubtitleLines(active.text, ZONES.subtitle.maxLines, 44);
  return lines
    .map((line) => {
      let html = escapeHtml(line);
      for (const kw of sortedKw) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        html = html.replace(new RegExp(`(${escaped})`, "gi"), '<span class="subtitle-kw">$1</span>');
      }
      return `<span class="subtitle-line">${html}</span>`;
    })
    .join("");
}
