/**
 * Spiral inward: characters travel continuously clockwise and inward along an Archimedean
 * spiral r(theta) = R_max - b * theta. Each glyph rotates tangent to the curve and scales
 * proportionally with local spiral radius so letter spacing remains balanced across every turn.
 */

// --- Tunables ---------------------------------------------------------------------------------
const UNIT_PHRASE = '◆ SPIRAL INWARD TOWARD THE CORE ';
const REPEATS = 3; // number of phrase copies spanning the spiral
const TURNS = 2.65; // full clockwise revolutions from outer rim to center core
const INWARD_SPEED = 0.135; // fraction of the entire spiral traveled inward per second
const OUTER_RATIO = 0.45; // outer spiral radius relative to min(viewport width, height)
const INNER_RATIO = 0.055; // inner core radius relative to min(viewport width, height)
const GUIDE_SAMPLES = 260; // points sampled to draw the Archimedean SVG guide curve
const WARMUP = 0.5; // initial elapsed offset in seconds
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const FULL_TEXT = UNIT_PHRASE.repeat(REPEATS);
const CHARS = [...FULL_TEXT];
const COUNT = CHARS.length;
const PHI_SPAN = TURNS * Math.PI * 2;

const stageEl = document.querySelector('[data-stage]');
const svgEl = document.querySelector('[data-svg]');
const ringsGroup = document.querySelector('[data-rings]');
const guidePath = document.querySelector('[data-guide]');
const coreHalo = document.querySelector('[data-core-halo]');
const coreDot = document.querySelector('[data-core-dot]');
const glyphsEl = document.querySelector('[data-glyphs]');
const turnsEl = document.querySelector('[data-turns]');
const pitchEl = document.querySelector('[data-pitch]');
const fluxEl = document.querySelector('[data-flux]');

turnsEl.textContent = `${TURNS.toFixed(2)} REV`;

// Identify accented indices (marker diamonds + the word INWARD) so inward travel reads vividly.
const unitChars = [...UNIT_PHRASE];
const accentStart = UNIT_PHRASE.indexOf('INWARD');
const accentEnd = accentStart + 'INWARD'.length;

const nodes = CHARS.map((char, idx) => {
  const unitIdx = idx % unitChars.length;
  const el = document.createElement('span');
  let cls = 'spiral-char';
  if (char === '◆') cls += ' is-marker';
  else if (unitIdx >= accentStart && unitIdx < accentEnd) cls += ' is-accent';
  el.className = cls;
  el.textContent = char;
  glyphsEl.appendChild(el);
  return { el, isSpace: char === ' ', baseS: idx / COUNT };
});

// Three faint polar reference rings built once.
const refRings = [0.33, 0.66, 1].map((mult) => {
  const c = document.createElementNS(SVG_NS, 'circle');
  c.setAttribute('class', 'polar-ring');
  ringsGroup.appendChild(c);
  return { el: c, mult };
});

let cx = 640;
let cy = 360;
let rMax = 310;
let rMin = 36;

function layout() {
  const box = stageEl.getBoundingClientRect();
  const w = Math.max(300, box.width);
  const h = Math.max(300, box.height);
  const minDim = Math.min(w, h);
  cx = w * 0.5;
  cy = h * 0.5;
  rMax = minDim * OUTER_RATIO;
  rMin = minDim * INNER_RATIO;

  svgEl.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
  coreHalo.setAttribute('cx', cx.toFixed(1));
  coreHalo.setAttribute('cy', cy.toFixed(1));
  coreDot.setAttribute('cx', cx.toFixed(1));
  coreDot.setAttribute('cy', cy.toFixed(1));

  for (const ring of refRings) {
    ring.el.setAttribute('cx', cx.toFixed(1));
    ring.el.setAttribute('cy', cy.toFixed(1));
    ring.el.setAttribute('r', (rMax * ring.mult).toFixed(1));
  }

  // Draw the static Archimedean spiral curve r(s) = rMax - (rMax - rMin) * s.
  let d = '';
  for (let i = 0; i <= GUIDE_SAMPLES; i++) {
    const s = i / GUIDE_SAMPLES;
    const r = rMax - (rMax - rMin) * s;
    const phi = -Math.PI / 2 + PHI_SPAN * s;
    const x = cx + Math.cos(phi) * r;
    const y = cy + Math.sin(phi) * r;
    d += (i === 0 ? 'M' : 'L') + `${x.toFixed(1)},${y.toFixed(1)}`;
  }
  guidePath.setAttribute('d', d);

  const b = (rMax - rMin) / PHI_SPAN;
  pitchEl.textContent = `b = ${b.toFixed(1)} PX/RAD`;
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const startMs = performance.now();

function render(elapsed) {
  const advance = reduced ? 0 : (elapsed + WARMUP) * INWARD_SPEED;
  const drDs = -(rMax - rMin);

  for (let i = 0; i < COUNT; i++) {
    const node = nodes[i];
    if (node.isSpace) {
      node.el.style.opacity = '0';
      continue;
    }

    // s = 0 at outer rim, s -> 1 spiraling inward toward center core.
    const s = (node.baseS + advance) % 1;
    const r = rMax + drDs * s;
    const phi = -Math.PI / 2 + PHI_SPAN * s;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);

    const x = cx + cos * r;
    const y = cy + sin * r;

    // Exact Archimedean spiral tangent along increasing s (clockwise inward).
    const dxDs = drDs * cos - r * sin * PHI_SPAN;
    const dyDs = drDs * sin + r * cos * PHI_SPAN;
    const rotDeg = (Math.atan2(dyDs, dxDs) * 180) / Math.PI;

    // Scale linearly with radius so arc-length per character stays visually uniform.
    const scale = Math.max(0.14, r / rMax);

    // Smooth entry fade at outer rim and sink fade into the inner core.
    const fadeIn = Math.min(1, s / 0.07);
    const fadeOut = Math.min(1, (1 - s) / 0.12);
    const opacity = fadeIn * fadeOut;

    node.el.style.opacity = opacity.toFixed(3);
    node.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${rotDeg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
  }

  // Track the lead beacon (character 0) in the corner telemetry readout.
  const leadS = advance % 1;
  const leadR = rMax + drDs * leadS;
  const leadDeg = Math.round(((leadS * TURNS * 360) % 360 + 360) % 360);
  fluxEl.textContent = `θ ${String(leadDeg).padStart(3, '0')}° · r ${String(Math.round(leadR)).padStart(3, '0')} PX`;
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render((performance.now() - startMs) / 1000);
}).observe(stageEl);

if (!reduced) {
  function frame(now) {
    render((now - startMs) / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
