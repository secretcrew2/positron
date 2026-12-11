const LATEX_CONTROL_CHAR_MAP = new Map([
  ["\b", "\\\\b"],
  ["\f", "\\\\f"],
  ["\n", "\\\\n"],
  ["\r", "\\\\r"],
  ["\t", "\\\\t"]
]);

const SINGLE_BACKSLASH_BEFORE_LATEX_RE = /(?<!\\)\\(?![\\"/bfnrtu])/g;

export function normalizeRawJsonLatexEscapes(rawJsonText) {
  let repaired = String(rawJsonText ?? "");
  const fixes = [];

  repaired = repaired.replace(/[\b\f\n\r\t]/g, (ch) => {
    const replacement = LATEX_CONTROL_CHAR_MAP.get(ch);
    if (replacement) {
      fixes.push(`Escaped literal control character ${JSON.stringify(ch)}`);
      return replacement;
    }
    return ch;
  });

  repaired = repaired.replace(SINGLE_BACKSLASH_BEFORE_LATEX_RE, () => {
    fixes.push("Doubled single backslash before LaTeX command");
    return "\\\\";
  });

  repaired = repaired.replace(/\\{4,}(?=[a-zA-Z{])/g, (run) => {
    if (run !== "\\\\") {
      fixes.push(`Normalized ${run.length}-backslash run to valid JSON double backslash`);
    }
    return "\\\\";
  });

  return { text: repaired, fixes };
}

const MATH_FUNCS = [
  "sin", "cos", "tan", "asin", "acos", "atan", "atan2",
  "sinh", "cosh", "tanh", "sqrt", "cbrt", "exp", "log",
  "log10", "log2", "abs", "pow", "min", "max", "floor",
  "ceil", "round", "sign"
];
const MATH_FUNC_PATTERN = MATH_FUNCS.join("|");

export function normalizePlotExpression(rawExpr, { allowedVar = "x" } = {}) {
  let expr = String(rawExpr ?? "").trim();
  const changes = [];

  if (!expr) {
    return { expr: "0", changes: ["Empty plot expression defaulted to 0"] };
  }

  const eqMatch = expr.match(/^(?:[a-zA-Z_]\w*(?:\s*\([^)]*\))?\s*)=\s*(.+)$/);
  if (eqMatch) {
    expr = eqMatch[1].trim();
    changes.push("Stripped leading assignment prefix");
  }

  if (/\\cdot|\u00b7|\u00d7/.test(expr)) {
    expr = expr.replace(/\\cdot|\u00b7|\u00d7/g, " * ");
    changes.push("Converted multiplication dot/cross to '*'");
  }

  if (/\^/.test(expr)) {
    expr = expr.replace(/\s*\^\s*/g, " ** ");
    changes.push("Converted '^' exponentiation to '**'");
  }

  const numBeforeIdentRe = new RegExp(
    `(\\b\\d+(?:\\.\\d+)?)\\s*(?=(?:${allowedVar}|${MATH_FUNC_PATTERN}|PI|E)\\b)`,
    "g"
  );
  if (numBeforeIdentRe.test(expr)) {
    expr = expr.replace(numBeforeIdentRe, "$1 * ");
    changes.push("Inserted explicit '*' between numeric coefficient and identifier");
  }

  if (/\b(\d+(?:\.\d+)?)\s*\(/.test(expr)) {
    expr = expr.replace(/\b(\d+(?:\.\d+)?)\s*\(/g, "$1 * (");
    changes.push("Inserted explicit '*' between number and '('");
  }

  const parenBeforeRightRe = new RegExp(
    `\\)\\s*(?=\\(|\\b(?:${allowedVar}|${MATH_FUNC_PATTERN}|PI|E)\\b|\\b\\d)`,
    "g"
  );
  if (parenBeforeRightRe.test(expr)) {
    expr = expr.replace(parenBeforeRightRe, ") * ");
    changes.push("Inserted explicit '*' after ')'");
  }

  const varBeforeParenRe = new RegExp(`\\b(${allowedVar})\\s*\\(`, "g");
  if (varBeforeParenRe.test(expr)) {
    expr = expr.replace(varBeforeParenRe, "$1 * (");
    changes.push(`Inserted explicit '*' between '${allowedVar}' and '('`);
  }

  if (/\bpi\b/i.test(expr)) {
    expr = expr.replace(/\bpi\b/gi, "PI");
    changes.push("Normalized 'pi' to 'PI' for Math scope");
  }

  expr = expr.replace(/\s+/g, " ").trim();
  return { expr, changes };
}

export function validatePlotExpression(el) {
  const errors = [];
  const expr = el?.expr;

  if (typeof expr !== "string" || expr.trim().length === 0) {
    errors.push(`Element "${el?.id || "unknown"}" (${el?.type}) is missing a string expr.`);
    return errors;
  }

  if (/\^/.test(expr)) {
    errors.push(`Element "${el.id}" has unnormalized '^' in expr ("${expr}"); use '**'.`);
  }

  let fn;
  try {
    // eslint-disable-next-line no-new-func
    fn = new Function("x", `with (Math) { return (${expr}); }`);
  } catch (err) {
    errors.push(`Element "${el.id}" expr failed syntax check ("${expr}"): ${err.message}`);
    return errors;
  }

  for (const xVal of [0, 1, 2.5]) {
    try {
      const val = fn(xVal);
      if (typeof val !== "number" || Number.isNaN(val)) {
        errors.push(`Element "${el.id}" expr ("${expr}") returned non-numeric value at x=${xVal}.`);
        break;
      }
    } catch (err) {
      errors.push(`Element "${el.id}" expr threw at x=${xVal}: ${err.message}`);
      break;
    }
  }

  return errors;
}

const TRANSIENT_TYPES = new Set([
  "pulse", "ring", "crosshair", "dashedLine", "latexPill", "prosePill", "label"
]);
const SUPPORTED_TYPES = new Set([
  "line", "dashedLine", "arrow", "arc", "pulse", "plot", "dashedPlot",
  "node", "crosshair", "ring", "latexPill", "prosePill", "label"
]);

function toCanvasPx(pt, grid, unit) {
  if (!Array.isArray(pt) || pt.length < 2) return null;
  if (unit === "px") return { x: pt[0], y: pt[1] };
  return { x: grid.ox + pt[0] * grid.sx, y: grid.oy - pt[1] * grid.sy };
}

export function validateSceneSpec(scene) {
  const errors = [];
  const warnings = [];

  if (!scene || typeof scene !== "object") {
    return { valid: false, errors: ["Scene must be a JSON object."], warnings };
  }

  for (const key of ["title", "domain", "grid", "steps", "elements", "camera"]) {
    if (!(key in scene)) errors.push(`Missing required key "${key}".`);
  }

  const grid = scene.grid || { ox: 960, oy: 540, sx: 40, sy: 40 };
  const steps = Array.isArray(scene.steps) ? scene.steps : [];
  const elements = Array.isArray(scene.elements) ? scene.elements : [];
  const camera = Array.isArray(scene.camera) ? scene.camera : [];
  const maxStepAt = steps.reduce((m, s) => Math.max(m, Number(s.at) || 0), 0);

  for (const el of elements) {
    const id = el.id || "(unnamed)";
    const at = Number(el.at ?? 0);

    if (!SUPPORTED_TYPES.has(el.type)) errors.push(`Element "${id}" has unsupported type "${el.type}".`);
    if (el.timeDomain != null && !["global", "geometry"].includes(el.timeDomain)) {
      errors.push(`Element "${id}" has invalid timeDomain "${el.timeDomain}"; use "global" or "geometry".`);
    }

    if (el.type === "plot" || el.type === "dashedPlot") {
      errors.push(...validatePlotExpression(el));
    }

    if (el.hideAt != null) {
      if (typeof el.hideAt !== "number" || Number.isNaN(el.hideAt) || el.hideAt <= at) {
        errors.push(`Element "${id}" has hideAt (${el.hideAt}) <= at (${at}).`);
      }
    } else if (TRANSIENT_TYPES.has(el.type)) {
      warnings.push(`Transient element "${id}" (${el.type}) has no hideAt.`);
    }

    for (const pt of [
      toCanvasPx(el.pos, grid, el.unit),
      toCanvasPx(el.from, grid, el.unit),
      toCanvasPx(el.to, grid, el.unit)
    ]) {
      if (!pt) continue;
      if (pt.x >= 520 && pt.x <= 1400 && pt.y >= 930 && (el.hideAt == null || el.hideAt > maxStepAt)) {
        warnings.push(
          `Element "${id}" at (${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) may enter the 860px bottom-center subtitle zone.`
        );
      }
    }
  }

  for (const kf of camera) {
    if (!Array.isArray(kf.center) || kf.center.length < 2 || typeof kf.zoom !== "number") {
      errors.push(`Camera keyframe at t=${kf.at} requires center [x, y] and numeric zoom.`);
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}
