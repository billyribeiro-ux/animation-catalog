import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.55,
  maxBankDeg: 6.5,
  pointerRangeX: 110,
  pointerRangeY: 75,
};

const SVG_NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  return node;
}

// Build Pitch Ladder rungs (-15 to +15 deg)
const pitchRungs = document.getElementById('pitch-rungs');
for (const deg of [-15, -10, -5, 5, 10, 15]) {
  const y = -deg * 8.4;
  const g = el('g');
  const isNeg = deg < 0;
  const dash = isNeg ? '7 6' : '';
  const tickDir = isNeg ? -8 : 8;
  const label = `${deg > 0 ? '+' : ''}${deg}`;

  const leftLine = el('path', {
    class: 'hud-stroke draw-nav',
    'stroke-width': '1.6',
    d: `M -92 ${y} L -42 ${y} L -42 ${y + tickDir}`,
    ...(dash ? { 'stroke-dasharray': dash } : {}),
  });
  const rightLine = el('path', {
    class: 'hud-stroke draw-nav',
    'stroke-width': '1.6',
    d: `M 92 ${y} L 42 ${y} L 42 ${y + tickDir}`,
    ...(dash ? { 'stroke-dasharray': dash } : {}),
  });
  g.append(
    leftLine,
    rightLine,
    el('text', { class: 'hud-text', x: '-99', y: y + 4, 'font-size': '11', 'text-anchor': 'end' }, label),
    el('text', { class: 'hud-text', x: '99', y: y + 4, 'font-size': '11', 'text-anchor': 'start' }, label)
  );
  pitchRungs.appendChild(g);
}

// Build Heading Tape ticks
const headingTicks = document.getElementById('heading-ticks');
for (let i = -8; i <= 8; i++) {
  const x = 640 + i * 20;
  const major = i % 2 === 0;
  headingTicks.appendChild(
    el('line', {
      class: 'hud-stroke',
      'stroke-width': major ? '1.5' : '1',
      'stroke-opacity': major ? '0.9' : '0.45',
      x1: x,
      y1: major ? 100 : 104,
      x2: x,
      y2: 108,
    })
  );
  if (major && i % 4 === 0) {
    const val = (274 + i * 2.5 + 360) % 360;
    headingTicks.appendChild(
      el(
        'text',
        { class: 'hud-text-dim', x, y: 94, 'font-size': '9', 'text-anchor': 'middle' },
        String(Math.round(val)).padStart(3, '0')
      )
    );
  }
}

// Build Roll Scale ticks along bottom arc (r = 200)
const rollTicks = document.getElementById('roll-ticks');
for (const ang of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) {
  const rad = ((90 + ang) * Math.PI) / 180;
  const isMajor = ang % 15 === 0 || ang === 0;
  const r0 = 200;
  const r1 = isMajor ? 214 : 208;
  rollTicks.appendChild(
    el('line', {
      class: 'hud-stroke',
      'stroke-width': isMajor ? '1.6' : '1.1',
      x1: (Math.cos(rad) * r0).toFixed(1),
      y1: (Math.sin(rad) * r0).toFixed(1),
      x2: (Math.cos(rad) * r1).toFixed(1),
      y2: (Math.sin(rad) * r1).toFixed(1),
    })
  );
}

// Build Airspeed & Altitude Tapes
const spdTicks = document.getElementById('spd-ticks');
for (let i = -5; i <= 5; i++) {
  const y = 347 + i * 28;
  const major = i % 2 === 0;
  spdTicks.appendChild(
    el('line', {
      class: 'hud-stroke',
      'stroke-width': major ? '1.4' : '1',
      x1: major ? 22 : 28,
      y1: y,
      x2: 36,
      y2: y,
    })
  );
  if (major && i !== 0) {
    spdTicks.appendChild(
      el(
        'text',
        { class: 'hud-text-dim', x: 16, y: y + 4, 'font-size': '10', 'text-anchor': 'end' },
        String(480 - i * 10)
      )
    );
  }
}

const altTicks = document.getElementById('alt-ticks');
for (let i = -5; i <= 5; i++) {
  const y = 347 + i * 28;
  const major = i % 2 === 0;
  altTicks.appendChild(
    el('line', {
      class: 'hud-stroke',
      'stroke-width': major ? '1.4' : '1',
      x1: 0,
      y1: y,
      x2: major ? 14 : 8,
      y2: y,
    })
  );
  if (major && i !== 0) {
    altTicks.appendChild(
      el(
        'text',
        { class: 'hud-text-dim', x: 20, y: y + 4, 'font-size': '10', 'text-anchor': 'start' },
        ((18400 - i * 200) / 1000).toFixed(1)
      )
    );
  }
}

const drawNavEls = Array.from(document.querySelectorAll('.draw-nav'));
const drawLengths = drawNavEls.map((node) => {
  const len = typeof node.getTotalLength === 'function' ? node.getTotalLength() : 200;
  node.style.strokeDasharray = `${len}`;
  node.style.strokeDashoffset = `${len}`;
  return len;
});

const dom = {
  plate: document.getElementById('plate'),
  glassTint: document.getElementById('glass-tint'),
  scanlines: document.getElementById('scanlines'),
  layerNav: document.getElementById('layer-nav'),
  layerLock: document.getElementById('layer-lock'),
  pitchGroup: document.getElementById('pitch-group'),
  rollPointer: document.getElementById('roll-pointer'),
  fpm: document.getElementById('fpm'),
  fpmLabel: document.getElementById('fpm-label'),
  tdBox: document.getElementById('td-box'),
  lockRing: document.getElementById('lock-ring'),
  steerLine: document.getElementById('steer-line'),
  hdgVal: document.getElementById('hdg-val'),
  spdVal: document.getElementById('spd-val'),
  altVal: document.getElementById('alt-val'),
  rngVal: document.getElementById('rng-val'),
  statusDot: document.getElementById('status-dot'),
  statusText: document.getElementById('status-text'),
  avionicsChip: document.getElementById('avionics-chip'),
  kicker: document.getElementById('kicker'),
  desc: document.getElementById('desc'),
  legendSteps: Array.from(document.querySelectorAll('.legend-step')),
};

const STAGES = [
  {
    status: 'HUD STBY · CLEAN CANOPY',
    dot: 'rgba(244, 241, 234, 0.45)',
    kicker: 'Combiner Optics · Stage 01',
    desc: 'Unobstructed ridge plate through dichroic cockpit optics before symbology powers up.',
  },
  {
    status: 'HUD PWR · NAV MODE',
    dot: '#58ff9c',
    kicker: 'Combiner Optics · Stage 02',
    desc: 'Green phosphor pitch ladder, heading tape, and bank scale align to the horizon.',
  },
  {
    status: 'HUD A/G · TARGET LOCK',
    dot: '#ffd166',
    kicker: 'Combiner Optics · Stage 03',
    desc: 'Velocity vector, airspeed and altitude tapes, and TD diamond lock onto the ridge saddle.',
  },
];

const state = {
  t: 0,
  pointerX: 0,
  pointerY: 0,
  smoothPX: 0,
  smoothPY: 0,
  activeStage: -1,
};

function clamp01(v) {
  return Math.min(Math.max(v, 0), 1);
}

function render() {
  const t = state.t;

  // Phase curves:
  // t=0.0 => clean plate
  // t=0.5 => nav ladder & roll arc drawn cleanly
  // t=1.0 => full HUD stack locked on target
  const navIn = clamp01((t - 0.14) / 0.34);
  const lockIn = clamp01((t - 0.60) / 0.34);

  // Plate transforms: slight roll, zoom-in, and vertical pitch shift
  const bankDeg =
    t < 0.5
      ? -3.4 * (t / 0.5)
      : -3.4 + (CONFIG.maxBankDeg + 3.4) * ((t - 0.5) / 0.5);
  const scale = 1.0 + t * 0.11;
  const shiftX = -t * 18 + state.smoothPX * -14;
  const shiftY = -t * 14 + state.smoothPY * -10;
  const desat = 1.0 - t * 0.42;
  const bright = 1.0 - t * 0.28;
  const hue = t * 18;

  dom.plate.style.transform = `translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)}) rotate(${(bankDeg * -0.5).toFixed(2)}deg)`;
  dom.plate.style.filter = `saturate(${desat.toFixed(2)}) brightness(${bright.toFixed(2)}) hue-rotate(${hue.toFixed(1)}deg) contrast(${(1 + t * 0.14).toFixed(2)})`;

  dom.glassTint.style.opacity = (0.18 + t * 0.78).toFixed(3);
  dom.scanlines.style.opacity = (t * 0.65).toFixed(3);

  // Nav layer draw-on
  dom.layerNav.style.opacity = navIn.toFixed(3);
  for (let i = 0; i < drawNavEls.length; i++) {
    drawNavEls[i].style.strokeDashoffset = `${(drawLengths[i] * (1 - navIn)).toFixed(1)}`;
  }

  // Pitch ladder counter-banks and drifts vertically
  const pitchOffset = (t - 0.5) * -28;
  dom.pitchGroup.setAttribute(
    'transform',
    `translate(640, ${(355 + pitchOffset).toFixed(1)}) rotate(${bankDeg.toFixed(2)})`
  );
  dom.rollPointer.setAttribute('transform', `rotate(${bankDeg.toFixed(2)})`);

  // Velocity vector follows scripted curve + pointer tracking
  const baseFpmX = 640 + Math.sin(t * Math.PI * 1.15) * 34 + (t > 0.5 ? (t - 0.5) * 70 : 0);
  const baseFpmY = 355 + (t - 0.5) * -32;
  const fpmX = baseFpmX + state.smoothPX * CONFIG.pointerRangeX;
  const fpmY = baseFpmY + state.smoothPY * CONFIG.pointerRangeY;
  dom.fpm.style.opacity = clamp01((t - 0.22) / 0.25).toFixed(3);
  dom.fpm.setAttribute('transform', `translate(${fpmX.toFixed(1)}, ${fpmY.toFixed(1)})`);

  const az = ((fpmX - 640) / 14).toFixed(1);
  const elDeg = ((355 - fpmY) / 12).toFixed(1);
  dom.fpmLabel.textContent = `FPM ${az >= 0 ? '+' : ''}${az} / ${elDeg >= 0 ? '+' : ''}${elDeg}`;
  dom.avionicsChip.textContent = `AZ ${String(az).padStart(4, ' ')}° · EL ${String(elDeg).padStart(4, ' ')}°`;

  // Target lock layer
  dom.layerLock.style.opacity = lockIn.toFixed(3);
  const tdX = 848 + (1 - lockIn) * 34;
  const tdY = 250 + (1 - lockIn) * -22;
  dom.tdBox.setAttribute('transform', `translate(${tdX.toFixed(1)}, ${tdY.toFixed(1)})`);
  dom.lockRing.setAttribute('transform', `rotate(${(t * 140).toFixed(1)})`);
  dom.steerLine.setAttribute('x1', fpmX.toFixed(1));
  dom.steerLine.setAttribute('y1', fpmY.toFixed(1));
  dom.steerLine.setAttribute('x2', tdX.toFixed(1));
  dom.steerLine.setAttribute('y2', tdY.toFixed(1));

  // Readouts
  dom.hdgVal.textContent = String(Math.round(268 + t * 14)).padStart(3, '0');
  dom.spdVal.textContent = String(Math.round(438 + t * 44));
  dom.altVal.textContent = Math.round(19200 - t * 750).toLocaleString('en-US');
  dom.rngVal.textContent = `RNG ${(6.8 - t * 2.6).toFixed(1)} NM`;

  const stageIdx = t >= 0.72 ? 2 : t >= 0.28 ? 1 : 0;
  if (stageIdx !== state.activeStage) {
    state.activeStage = stageIdx;
    const s = STAGES[stageIdx];
    dom.statusText.textContent = s.status;
    dom.statusDot.style.background = s.dot;
    dom.statusDot.style.boxShadow = stageIdx > 0 ? `0 0 10px ${s.dot}` : 'none';
    dom.kicker.textContent = s.kicker;
    dom.desc.textContent = s.desc;
    dom.legendSteps.forEach((node, i) => node.classList.toggle('is-active', i === stageIdx));
  }
}

// Smooth pointer tracking for FPM velocity vector
const stageEl = document.getElementById('stage');
stageEl.addEventListener('pointermove', (e) => {
  const rect = stageEl.getBoundingClientRect();
  state.pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
  state.pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
});

stageEl.addEventListener('pointerleave', () => {
  state.pointerX = 0;
  state.pointerY = 0;
});

gsap.ticker.add(() => {
  const dx = state.pointerX - state.smoothPX;
  const dy = state.pointerY - state.smoothPY;
  if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
    state.smoothPX += dx * 0.14;
    state.smoothPY += dy * 0.14;
    render();
  }
});

render();

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(state, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: render,
  });
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      state.t = self.progress;
      render();
    },
  });
}
