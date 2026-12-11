const SVG_NS = "http://www.w3.org/2000/svg";

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const smooth01 = (value) => {
  const p = clamp01(value);
  return p * p * (3 - 2 * p);
};
const between = (t, start, end) => smooth01((t - start) / Math.max(0.001, end - start));

function trajectoryAt(p) {
  const u = clamp01(p);
  return {
    x: 280 + 650 * u,
    y: 820 - 1020 * u + 700 * u * u,
    dx: 650,
    dy: -1020 + 1400 * u
  };
}

function trajectoryPath() {
  return Array.from({ length: 81 }, (_, index) => {
    const p = index / 80;
    const { x, y } = trajectoryAt(p);
    return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(" ");
}

function tickPath(p, size = 11) {
  const point = trajectoryAt(p);
  const length = Math.hypot(point.dx, point.dy) || 1;
  const nx = -point.dy / length;
  const ny = point.dx / length;
  return `M ${(point.x - nx * size).toFixed(1)} ${(point.y - ny * size).toFixed(1)} L ${(point.x + nx * size).toFixed(1)} ${(point.y + ny * size).toFixed(1)}`;
}

function circle(id, cx, cy, extra = "") {
  return `<circle id="${id}" cx="${cx}" cy="${cy}" ${extra}/>`;
}

export function buildBrandIntroSvgMarkup() {
  const ticks = Array.from({ length: 8 }, (_, index) => {
    const p = 0.12 + index * 0.105;
    return `<path id="intro-time-tick-${index + 1}" d="${tickPath(p)}" stroke="#F8FAFC" stroke-width="3" stroke-linecap="round" opacity="0"/>`;
  }).join("");

  const soundParticles = Array.from({ length: 17 }, (_, index) => {
    const x = 960 + index * 26;
    return circle(`intro-sound-particle-${index + 1}`, x, 540, `r="6" fill="#F8FAFC" opacity="0"`);
  }).join("");

  const magneticGlyphs = Array.from({ length: 9 }, (_, index) => {
    const x = 570 + index * 100;
    return `<g id="intro-b-glyph-${index + 1}" transform="translate(${x} 540)" opacity="0">
      <circle r="15" fill="#0B0E14" stroke="#FBBF24" stroke-width="3"/>
      <circle class="intro-b-dot" r="4.5" fill="#FBBF24"/>
      <path class="intro-b-cross" d="M -5 -5 L 5 5 M 5 -5 L -5 5" fill="none" stroke="#FBBF24" stroke-width="3" stroke-linecap="round" opacity="0"/>
    </g>`;
  }).join("");

  return `<g id="intro-art">
    <g id="intro-sound-layer" opacity="0">
      ${Array.from({ length: 4 }, (_, index) => circle(`intro-sound-front-${index + 1}`, 930, 500, `r="1" fill="none" stroke="${index % 2 ? "#38BDF8" : "#F8FAFC"}" stroke-width="3" opacity="0"`)).join("")}
      <path id="intro-sound-axis" d="M 930 540 L 1420 540" stroke="#64748B" stroke-width="2" stroke-dasharray="5 12" opacity="0"/>
      ${soundParticles}
    </g>

    <path id="intro-trajectory" d="${trajectoryPath()}" fill="none" stroke="#38BDF8" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0"/>
    <g id="intro-time-ticks">${ticks}</g>
    <line id="intro-velocity-shaft" x1="280" y1="820" x2="360" y2="780" stroke="#FBBF24" stroke-width="6" stroke-linecap="round" opacity="0"/>
    <polygon id="intro-velocity-head" points="360,780 345,779 352,792" fill="#FBBF24" opacity="0"/>
    <text id="intro-velocity-label" x="0" y="0" fill="#FBBF24" font-family="Inter, sans-serif" font-size="28" font-weight="700" opacity="0">v</text>
    ${circle("intro-particle", 280, 820, `r="15" fill="#FBBF24" stroke="#F8FAFC" stroke-width="3" opacity="0"`)}
    ${circle("intro-impact-flash", 930, 500, `r="4" fill="#F8FAFC" opacity="0"`)}

    <g id="intro-em-layer" opacity="0">
      <path id="intro-electric-wave" d="" fill="none" stroke="#38BDF8" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <line id="intro-propagation-arrow" x1="530" y1="540" x2="1420" y2="540" stroke="#F8FAFC" stroke-width="3" stroke-linecap="round"/>
      <polygon id="intro-propagation-head" points="1420,540 1401,530 1401,550" fill="#F8FAFC"/>
      <text x="1435" y="548" fill="#F8FAFC" font-family="Inter, sans-serif" font-size="28" font-weight="600">k</text>
      ${magneticGlyphs}
      <g id="intro-field-triad" transform="translate(1260 300)" opacity="0">
        <line x1="0" y1="0" x2="0" y2="-88" stroke="#38BDF8" stroke-width="5" stroke-linecap="round"/>
        <polygon points="0,-94 -8,-78 8,-78" fill="#38BDF8"/>
        <text x="13" y="-76" fill="#38BDF8" font-family="Inter, sans-serif" font-size="28" font-weight="700">E</text>
        <line x1="0" y1="0" x2="90" y2="0" stroke="#F8FAFC" stroke-width="4" stroke-linecap="round"/>
        <polygon points="98,0 82,-8 82,8" fill="#F8FAFC"/>
        <text x="102" y="8" fill="#F8FAFC" font-family="Inter, sans-serif" font-size="28" font-weight="700">k</text>
        <circle cx="0" cy="55" r="13" fill="none" stroke="#FBBF24" stroke-width="4"/>
        <circle cx="0" cy="55" r="4" fill="#FBBF24"/>
        <text x="18" y="63" fill="#FBBF24" font-family="Inter, sans-serif" font-size="28" font-weight="700">B</text>
      </g>
    </g>

    <g id="intro-orbit-layer" opacity="0">
      <ellipse id="intro-orbit-a" cx="960" cy="540" rx="560" ry="215" transform="rotate(-22 960 540)" fill="none" stroke="#38BDF8" stroke-width="5" stroke-dasharray="2400" stroke-dashoffset="2400"/>
      <ellipse id="intro-orbit-b" cx="960" cy="540" rx="490" ry="175" transform="rotate(27 960 540)" fill="none" stroke="#FBBF24" stroke-width="4" stroke-dasharray="2100" stroke-dashoffset="2100"/>
      ${circle("intro-orbit-particle", 0, 0, `r="10" fill="#F8FAFC" opacity="0"`) }
    </g>

    <g id="intro-title-lockup" opacity="0">
      <text x="960" y="168" text-anchor="middle" fill="#F8FAFC" font-family="Inter, sans-serif" font-size="64" font-weight="700" letter-spacing="3">SCIENCE IN MOTION</text>
      <text x="960" y="216" text-anchor="middle" fill="#38BDF8" font-family="Inter, sans-serif" font-size="28" font-weight="600" letter-spacing="5">MOTION · WAVES · FIELDS</text>
      <line x1="760" y1="246" x2="1160" y2="246" stroke="#FBBF24" stroke-width="3" stroke-linecap="round"/>
    </g>

    <g id="intro-logo-lockup" opacity="0">
      <image id="intro-logo-image" href="assets/logo.svg" x="590" y="170" width="740" height="740" preserveAspectRatio="xMidYMid meet"/>
    </g>
  </g>`;
}

function byId(root, id) {
  return root.querySelector(`#${id}`);
}

function setOpacity(node, value) {
  if (node) node.setAttribute("opacity", String(clamp01(value)));
}

function arrowHeadPoints(x1, y1, x2, y2, size = 20) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const backX = x2 - Math.cos(angle) * size;
  const backY = y2 - Math.sin(angle) * size;
  const side = size * 0.54;
  const leftX = backX + Math.cos(angle + Math.PI / 2) * side;
  const leftY = backY + Math.sin(angle + Math.PI / 2) * side;
  const rightX = backX + Math.cos(angle - Math.PI / 2) * side;
  const rightY = backY + Math.sin(angle - Math.PI / 2) * side;
  return `${x2.toFixed(1)},${y2.toFixed(1)} ${leftX.toFixed(1)},${leftY.toFixed(1)} ${rightX.toFixed(1)},${rightY.toFixed(1)}`;
}

export function mountBrandIntroRuntime(cameraRigEl, { hasFollowingContent = false } = {}) {
  if (!cameraRigEl) return () => {};

  const trajectory = byId(cameraRigEl, "intro-trajectory");
  const trajectoryLength = trajectory?.getTotalLength?.() || 1;
  const trajectoryTicks = Array.from({ length: 8 }, (_, index) => byId(cameraRigEl, `intro-time-tick-${index + 1}`));
  const soundFronts = Array.from({ length: 4 }, (_, index) => byId(cameraRigEl, `intro-sound-front-${index + 1}`));
  const soundParticles = Array.from({ length: 17 }, (_, index) => byId(cameraRigEl, `intro-sound-particle-${index + 1}`));
  const magneticGlyphs = Array.from({ length: 9 }, (_, index) => byId(cameraRigEl, `intro-b-glyph-${index + 1}`));
  const magneticDots = magneticGlyphs.map((node) => node?.querySelector(".intro-b-dot"));
  const magneticCrosses = magneticGlyphs.map((node) => node?.querySelector(".intro-b-cross"));
  const orbitParticle = byId(cameraRigEl, "intro-orbit-particle");
  const introArt = byId(cameraRigEl, "intro-art");
  const orbitA = byId(cameraRigEl, "intro-orbit-a");
  const orbitB = byId(cameraRigEl, "intro-orbit-b");

  const nodes = {
    velocityShaft: byId(cameraRigEl, "intro-velocity-shaft"),
    velocityHead: byId(cameraRigEl, "intro-velocity-head"),
    velocityLabel: byId(cameraRigEl, "intro-velocity-label"),
    particle: byId(cameraRigEl, "intro-particle"),
    impact: byId(cameraRigEl, "intro-impact-flash"),
    soundLayer: byId(cameraRigEl, "intro-sound-layer"),
    soundAxis: byId(cameraRigEl, "intro-sound-axis"),
    emLayer: byId(cameraRigEl, "intro-em-layer"),
    electricWave: byId(cameraRigEl, "intro-electric-wave"),
    fieldTriad: byId(cameraRigEl, "intro-field-triad"),
    orbitLayer: byId(cameraRigEl, "intro-orbit-layer"),
    title: byId(cameraRigEl, "intro-title-lockup"),
    logo: byId(cameraRigEl, "intro-logo-lockup")
  };

  const tickFractions = trajectoryTicks.map((_, index) => 0.12 + index * 0.105);
  const initialPoint = trajectoryAt(0);
  const initialTip = { x: initialPoint.x + 85, y: initialPoint.y - 40 };
  if (nodes.velocityShaft) {
    nodes.velocityShaft.setAttribute("x1", initialPoint.x);
    nodes.velocityShaft.setAttribute("y1", initialPoint.y);
    nodes.velocityShaft.setAttribute("x2", initialTip.x);
    nodes.velocityShaft.setAttribute("y2", initialTip.y);
  }
  if (nodes.velocityHead) nodes.velocityHead.setAttribute("points", arrowHeadPoints(initialPoint.x, initialPoint.y, initialTip.x, initialTip.y));

  function render(currentTime) {
    const requestedTime = Math.max(0, Number(currentTime) || 0);
    if (hasFollowingContent && requestedTime >= 12) {
      setOpacity(introArt, 0);
      return requestedTime;
    }
    const t = Math.min(12, requestedTime);
    setOpacity(introArt, 1);
    const travel = clamp01(t / 1.7);
    const particlePoint = trajectoryAt(travel);
    const tangentLength = Math.hypot(particlePoint.dx, particlePoint.dy) || 1;
    const vectorLength = 118;
    const tipX = particlePoint.x + (particlePoint.dx / tangentLength) * vectorLength;
    const tipY = particlePoint.y + (particlePoint.dy / tangentLength) * vectorLength;
    const trailOpacity = 1 - between(t, 1.53, 1.9);
    const flightOn = 1 - between(t, 1.58, 1.82);

    if (trajectory) {
      trajectory.setAttribute("stroke-dasharray", String(trajectoryLength));
      trajectory.setAttribute("stroke-dashoffset", String(trajectoryLength * (1 - travel)));
      setOpacity(trajectory, trailOpacity * smooth01(t / 0.12));
    }
    trajectoryTicks.forEach((tick, index) => setOpacity(tick, trailOpacity * between(t, 1.7 * tickFractions[index], 1.7 * tickFractions[index] + 0.1)));
    setOpacity(nodes.particle, flightOn);
    if (nodes.particle) {
      nodes.particle.setAttribute("cx", particlePoint.x.toFixed(2));
      nodes.particle.setAttribute("cy", particlePoint.y.toFixed(2));
    }
    if (nodes.velocityShaft) {
      nodes.velocityShaft.setAttribute("x1", particlePoint.x.toFixed(2));
      nodes.velocityShaft.setAttribute("y1", particlePoint.y.toFixed(2));
      nodes.velocityShaft.setAttribute("x2", tipX.toFixed(2));
      nodes.velocityShaft.setAttribute("y2", tipY.toFixed(2));
    }
    if (nodes.velocityHead) nodes.velocityHead.setAttribute("points", arrowHeadPoints(particlePoint.x, particlePoint.y, tipX, tipY));
    setOpacity(nodes.velocityShaft, flightOn);
    setOpacity(nodes.velocityHead, flightOn);
    setOpacity(nodes.velocityLabel, flightOn);
    if (nodes.velocityLabel) {
      nodes.velocityLabel.setAttribute("x", (tipX + 12).toFixed(1));
      nodes.velocityLabel.setAttribute("y", (tipY - 10).toFixed(1));
    }

    const soundIn = between(t, 1.62, 1.9);
    const soundOut = 1 - between(t, 3.18, 3.58);
    const soundAlpha = soundIn * soundOut;
    setOpacity(nodes.soundLayer, soundAlpha);
    setOpacity(nodes.soundAxis, soundAlpha * 0.55);
    const soundElapsed = Math.max(0, t - 1.7);
    soundFronts.forEach((front, index) => {
      const radius = Math.max(1, 24 + soundElapsed * (210 + index * 22) - index * 70);
      front?.setAttribute("r", radius.toFixed(1));
      setOpacity(front, soundAlpha * Math.max(0, 0.8 - index * 0.13));
    });
    soundParticles.forEach((node, index) => {
      const restX = 960 + index * 26;
      const phase = ((restX - 930) / 185) * Math.PI * 2 - soundElapsed * 9.4;
      const displacement = 18 * Math.sin(phase);
      node?.setAttribute("cx", (restX + displacement).toFixed(2));
      node?.setAttribute("r", (4.5 + Math.abs(Math.cos(phase)) * 2).toFixed(1));
      setOpacity(node, soundAlpha * (0.55 + 0.35 * Math.abs(Math.cos(phase))));
    });
    const impactIn = between(t, 1.56, 1.7);
    const impactOut = 1 - between(t, 1.78, 2.08);
    setOpacity(nodes.impact, impactIn * impactOut);
    if (nodes.impact) nodes.impact.setAttribute("r", (4 + between(t, 1.56, 1.95) * 48).toFixed(1));

    const emIn = between(t, 3.22, 3.62);
    const emOut = 1 - between(t, 6.55, 7.25);
    const emAlpha = emIn * emOut;
    setOpacity(nodes.emLayer, emAlpha);
    setOpacity(nodes.fieldTriad, emAlpha * between(t, 4.15, 4.65) * (1 - between(t, 6.45, 7.1)));
    const emElapsed = Math.max(0, t - 3.35);
    const wavePoints = [];
    const waveNumber = (2 * Math.PI) / 340;
    const omega = (2 * Math.PI) / 1.35;
    for (let index = 0; index <= 56; index += 1) {
      const x = 520 + index * (900 / 56);
      const phase = waveNumber * (x - 520) - omega * emElapsed;
      const y = 540 - 118 * Math.sin(phase) * between(t, 3.3, 3.9);
      wavePoints.push(`${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    nodes.electricWave?.setAttribute("d", wavePoints.join(" "));

    magneticGlyphs.forEach((glyph, index) => {
      const x = 570 + index * 100;
      const phase = waveNumber * (x - 520) - omega * emElapsed;
      const value = Math.sin(phase);
      const symbolAlpha = emAlpha * (0.4 + 0.6 * Math.abs(value));
      glyph?.setAttribute("transform", `translate(${x} 540) scale(${(0.82 + Math.abs(value) * 0.18).toFixed(3)})`);
      setOpacity(glyph, symbolAlpha);
      setOpacity(magneticDots[index], value >= 0 ? symbolAlpha : 0);
      setOpacity(magneticCrosses[index], value < 0 ? symbolAlpha : 0);
    });

    const orbitIn = between(t, 6.55, 7.25);
    const orbitOut = 1 - between(t, 9.15, 9.9);
    const orbitAlpha = orbitIn * orbitOut;
    setOpacity(nodes.orbitLayer, orbitAlpha);
    const logoMatch = between(t, 8.25, 9.85);
    orbitA?.setAttribute("rx", (560 - logoMatch * 270).toFixed(1));
    orbitA?.setAttribute("ry", (215 - logoMatch * 124).toFixed(1));
    orbitB?.setAttribute("rx", (490 - logoMatch * 235).toFixed(1));
    orbitB?.setAttribute("ry", (175 - logoMatch * 92).toFixed(1));
    orbitA?.setAttribute("stroke-dashoffset", String(2400 * (1 - orbitIn)));
    orbitB?.setAttribute("stroke-dashoffset", String(2100 * (1 - orbitIn)));
    const particleAngle = emElapsed * 1.35;
    orbitParticle?.setAttribute("cx", (960 + (560 - logoMatch * 270) * Math.cos(particleAngle)).toFixed(1));
    orbitParticle?.setAttribute("cy", (540 + (215 - logoMatch * 124) * Math.sin(particleAngle)).toFixed(1));
    setOpacity(orbitParticle, orbitAlpha);

    const titleIn = between(t, 4.82, 5.0);
    const titleOut = 1 - between(t, 9.62, 9.95);
    setOpacity(nodes.title, titleIn * titleOut);
    const logoIn = between(t, 9.68, 10.0);
    setOpacity(nodes.logo, logoIn);
    return t;
  }

  render(0);
  return render;
}
