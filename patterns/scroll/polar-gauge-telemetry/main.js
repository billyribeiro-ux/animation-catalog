/**
 * Polar gauge telemetry: three calibrated aviation SVG dials sweep their needles, active
 * arcs and digital readouts continuously on scroll across distinct flight-envelope curves.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the dial needles lag behind scroll
const START_DEG = -135; // lower-left calibration origin in degrees (0 = 12 o'clock)
const SWEEP_DEG = 270; // total arc span of each gauge in degrees
const GAUGES = [
  {
    name: 'Airspeed',
    code: 'IAS-01',
    unit: 'KNOTS',
    min: 0,
    max: 420,
    startVal: 42,
    endVal: 398,
    decimals: 0,
    curve: (t) => t,
    accent: '#3ee296',
    warnAt: 0.72,
    redAt: 0.88,
    nominal: '360 KT',
  },
  {
    name: 'Altitude',
    code: 'BARO-02',
    unit: 'KFT',
    min: 0,
    max: 64,
    startVal: 2.4,
    endVal: 61.8,
    decimals: 1,
    curve: (t) => 1 - (1 - t) * (1 - t) * 0.55 - (1 - t) * 0.45,
    accent: '#58b8ff',
    warnAt: 0.78,
    redAt: 0.92,
    nominal: '58.0 KFT',
  },
  {
    name: 'Core Thrust',
    code: 'N1-03',
    unit: '% RPM',
    min: 0,
    max: 110,
    startVal: 18,
    endVal: 104,
    decimals: 0,
    curve: (t) => Math.pow(t, 0.84),
    accent: '#f5b342',
    warnAt: 0.68,
    redAt: 0.85,
    nominal: '96 %',
  },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 140;
const CY = 140;
const RADIUS = 104;

const grid = document.querySelector('[data-dial-grid]');
const phaseLabel = document.querySelector('[data-phase]');
const flightFill = document.querySelector('[data-flight-fill]');
const missionClock = document.querySelector('[data-mission-clock]');

function polar(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx, cy, r, fromDeg, toDeg) {
  const start = polar(cx, cy, r, fromDeg);
  const end = polar(cx, cy, r, toDeg);
  const large = toDeg - fromDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, String(val));
  return node;
}

const controllers = GAUGES.map((cfg) => {
  const card = document.createElement('article');
  card.className = 'dial-card';
  card.innerHTML = `
    <div class="dial-head">
      <span class="dial-name">${cfg.name}</span>
      <span class="dial-code">${cfg.code}</span>
    </div>
    <div class="dial-slot"></div>
    <div class="dial-foot">
      <span>LIMIT <b>${cfg.nominal}</b></span>
      <span data-status>NOMINAL</span>
    </div>
  `;
  const svg = svgEl('svg', { class: 'dial-svg', viewBox: '0 0 280 280' });

  // Outer bezel and concentric rings
  svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: 124, fill: '#0b1018', stroke: 'rgba(173,203,236,0.16)', 'stroke-width': 1.2 }));
  svg.appendChild(svgEl('circle', { cx: CX, cy: CY, r: 74, fill: 'none', stroke: 'rgba(173,203,236,0.08)', 'stroke-width': 1 }));

  // Base calibration track + warning/redline zone bands
  svg.appendChild(svgEl('path', {
    d: arcPath(CX, CY, RADIUS, START_DEG, START_DEG + SWEEP_DEG),
    fill: 'none', stroke: 'rgba(173,203,236,0.14)', 'stroke-width': 9, 'stroke-linecap': 'round',
  }));
  svg.appendChild(svgEl('path', {
    d: arcPath(CX, CY, RADIUS + 12, START_DEG + SWEEP_DEG * cfg.warnAt, START_DEG + SWEEP_DEG * cfg.redAt),
    fill: 'none', stroke: 'rgba(245,179,66,0.7)', 'stroke-width': 3,
  }));
  svg.appendChild(svgEl('path', {
    d: arcPath(CX, CY, RADIUS + 12, START_DEG + SWEEP_DEG * cfg.redAt, START_DEG + SWEEP_DEG),
    fill: 'none', stroke: 'rgba(255,90,95,0.85)', 'stroke-width': 3.5,
  }));

  // Active swept arc
  const activeArc = svgEl('path', {
    d: arcPath(CX, CY, RADIUS, START_DEG, START_DEG + 1),
    fill: 'none', stroke: cfg.accent, 'stroke-width': 9, 'stroke-linecap': 'round',
  });
  svg.appendChild(activeArc);

  // Calibrated tick marks & numeric labels
  const majorCount = 6;
  const minorPerMajor = 4;
  const totalTicks = majorCount * minorPerMajor;
  for (let i = 0; i <= totalTicks; i++) {
    const frac = i / totalTicks;
    const deg = START_DEG + frac * SWEEP_DEG;
    const isMajor = i % minorPerMajor === 0;
    const p1 = polar(CX, CY, RADIUS - (isMajor ? 16 : 11), deg);
    const p2 = polar(CX, CY, RADIUS - 5, deg);
    svg.appendChild(svgEl('line', {
      x1: p1.x.toFixed(2), y1: p1.y.toFixed(2), x2: p2.x.toFixed(2), y2: p2.y.toFixed(2),
      stroke: isMajor ? 'rgba(232,240,248,0.75)' : 'rgba(173,203,236,0.28)',
      'stroke-width': isMajor ? 1.8 : 1,
    }));
    if (isMajor) {
      const lp = polar(CX, CY, RADIUS - 30, deg);
      const val = Math.round(cfg.min + frac * (cfg.max - cfg.min));
      const label = svgEl('text', {
        x: lp.x.toFixed(2), y: (lp.y + 3.5).toFixed(2),
        'text-anchor': 'middle', fill: '#7f94ab',
        'font-size': 10, 'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      });
      label.textContent = String(val);
      svg.appendChild(label);
    }
  }

  // Digital drum readout inside lower dial face
  svg.appendChild(svgEl('rect', {
    x: 92, y: 176, width: 96, height: 42, rx: 6,
    fill: '#070b10', stroke: 'rgba(173,203,236,0.2)', 'stroke-width': 1,
  }));
  const valueText = svgEl('text', {
    x: CX, y: 199, 'text-anchor': 'middle', fill: '#f1f5fa',
    'font-size': 20, 'font-weight': 600, 'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
  });
  const unitText = svgEl('text', {
    x: CX, y: 212, 'text-anchor': 'middle', fill: '#6e839b',
    'font-size': 9, 'letter-spacing': 1.6, 'font-family': 'Inter Var, sans-serif',
  });
  unitText.textContent = cfg.unit;
  svg.appendChild(valueText);
  svg.appendChild(unitText);

  // Needle group pivoting cleanly around (CX, CY)
  const needle = svgEl('g', { transform: `rotate(${START_DEG} ${CX} ${CY})` });
  needle.appendChild(svgEl('polygon', {
    points: `${CX - 3.5},${CY + 20} ${CX + 3.5},${CY + 20} ${CX + 1.1},${CY - RADIUS + 12} ${CX - 1.1},${CY - RADIUS + 12}`,
    fill: '#f4f7fb',
  }));
  needle.appendChild(svgEl('circle', { cx: CX, cy: CY, r: 9.5, fill: '#182231', stroke: cfg.accent, 'stroke-width': 2.5 }));
  needle.appendChild(svgEl('circle', { cx: CX, cy: CY, r: 3.2, fill: '#f4f7fb' }));
  svg.appendChild(needle);

  card.querySelector('.dial-slot').appendChild(svg);
  grid.appendChild(card);

  return {
    cfg,
    activeArc,
    needle,
    valueText,
    statusEl: card.querySelector('[data-status]'),
  };
});

const state = { progress: 0 };

function renderTelemetry(p) {
  controllers.forEach(({ cfg, activeArc, needle, valueText, statusEl }) => {
    const shaped = cfg.curve(p);
    const value = cfg.startVal + (cfg.endVal - cfg.startVal) * shaped;
    const norm = Math.max(0.005, Math.min(1, (value - cfg.min) / (cfg.max - cfg.min)));
    const angle = START_DEG + norm * SWEEP_DEG;

    needle.setAttribute('transform', `rotate(${angle.toFixed(2)} ${CX} ${CY})`);
    activeArc.setAttribute('d', arcPath(CX, CY, RADIUS, START_DEG, angle));

    const color = norm >= cfg.redAt ? '#ff5a5f' : norm >= cfg.warnAt ? '#f5b342' : cfg.accent;
    activeArc.setAttribute('stroke', color);
    valueText.textContent = value.toFixed(cfg.decimals);
    statusEl.textContent = norm >= cfg.redAt ? 'REDLINE' : norm >= cfg.warnAt ? 'CAUTION' : 'NOMINAL';
    statusEl.style.color = color;
  });

  const seconds = Math.round(p * 290);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  missionClock.textContent = `T+${mm}:${ss} · ${String(Math.round(p * 100)).padStart(3, '0')}%`;
  gsap.set(flightFill, { scaleX: Math.max(0.02, p) });

  if (p < 0.32) {
    phaseLabel.textContent = 'PHASE 01 · IGNITION HOLD';
  } else if (p < 0.72) {
    phaseLabel.textContent = 'PHASE 02 · TRANSONIC CLIMB';
  } else {
    phaseLabel.textContent = 'PHASE 03 · MAX-Q ENVELOPE';
  }
}

renderTelemetry(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      renderTelemetry(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => renderTelemetry(state.progress),
}, 0);
