/**
 * Compass Horizon Pitch.
 *
 * An SVG aviation Primary Flight Display (EFIS) pitches and rolls its artificial horizon
 * smoothly with scroll progress while the right-hand altitude tape, left-hand airspeed tape,
 * and bottom compass heading scale advance continuously in sync.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the flight instruments lag behind scroll
const START_PITCH_DEG = -14; // initial nose-down pitch at top of scroll
const END_PITCH_DEG = 18; // final nose-up climb pitch at bottom of scroll
const MAX_ROLL_DEG = 24; // starting left bank angle (rolls through right bank to wings-level)
const START_ALT_FT = 11200; // starting barometric altitude in feet
const END_ALT_FT = 18000; // final barometric altitude in feet
const PX_PER_PITCH_DEG = 6.2; // vertical pixels shifted per degree of pitch
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const addSvg = (parent, tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent.appendChild(node);
  return node;
};

// Build pitch ladder (-30° to +30° in 5° steps).
const pitchLadder = document.querySelector('[data-pitch-ladder]');
for (let deg = -30; deg <= 30; deg += 5) {
  if (deg === 0) continue;
  const y = -deg * PX_PER_PITCH_DEG;
  const major = deg % 10 === 0;
  const halfW = major ? 54 : 24;
  addSvg(pitchLadder, 'line', {
    x1: -halfW,
    y1: y,
    x2: halfW,
    y2: y,
    stroke: '#f8fafc',
    'stroke-width': major ? 1.8 : 1.2,
    opacity: major ? 0.92 : 0.65,
  });
  if (major) {
    const label = `${deg > 0 ? '+' : ''}${deg}`;
    [-halfW - 18, halfW + 18].forEach((x) => {
      const t = addSvg(pitchLadder, 'text', {
        x,
        y: y + 4,
        'text-anchor': 'middle',
        fill: '#f8fafc',
        'font-family': 'ui-monospace, monospace',
        'font-size': 11,
        'font-weight': 600,
      });
      t.textContent = label;
    });
  }
}

// Build top roll bank scale ticks (-45° to +45°).
const bankTicks = document.querySelector('[data-bank-ticks]');
[-45, -30, -20, -10, 0, 10, 20, 30, 45].forEach((deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  const rOut = 174;
  const rIn = deg % 30 === 0 ? 162 : 166;
  addSvg(bankTicks, 'line', {
    x1: (Math.cos(rad) * rIn).toFixed(1),
    y1: (Math.sin(rad) * rIn).toFixed(1),
    x2: (Math.cos(rad) * rOut).toFixed(1),
    y2: (Math.sin(rad) * rOut).toFixed(1),
    stroke: deg === 0 ? '#f5b942' : '#e2e8f0',
    'stroke-width': deg === 0 ? 2.4 : 1.4,
  });
});

// Build right-hand Altitude Tape ticks (10,000 to 19,200 ft in 200 ft increments).
const altTape = document.querySelector('[data-alt-tape]');
const ALT_PX_PER_100FT = 14;
for (let ft = 9800; ft <= 19400; ft += 200) {
  const y = -(ft - START_ALT_FT) * (ALT_PX_PER_100FT / 100);
  const major = ft % 1000 === 0;
  addSvg(altTape, 'line', {
    x1: 586,
    y1: y,
    x2: major ? 604 : 596,
    y2: y,
    stroke: major ? '#f8fafc' : '#64748b',
    'stroke-width': major ? 1.8 : 1.1,
  });
  if (ft % 400 === 0) {
    const t = addSvg(altTape, 'text', {
      x: 612,
      y: y + 4,
      fill: major ? '#f8fafc' : '#94a3b8',
      'font-family': 'ui-monospace, monospace',
      'font-size': major ? 12 : 10.5,
      'font-weight': major ? 700 : 500,
    });
    t.textContent = String(ft);
  }
}

// Build left-hand Airspeed Tape ticks (190 to 330 kt).
const spdTape = document.querySelector('[data-spd-tape]');
const SPD_PX_PER_10KT = 28;
const START_SPD_KT = 236;
for (let kt = 190; kt <= 330; kt += 5) {
  const y = -(kt - START_SPD_KT) * (SPD_PX_PER_10KT / 10);
  const major = kt % 20 === 0;
  addSvg(spdTape, 'line', {
    x1: major ? 96 : 104,
    y1: y,
    x2: 114,
    y2: y,
    stroke: major ? '#f8fafc' : '#64748b',
    'stroke-width': major ? 1.8 : 1.1,
  });
  if (major) {
    const t = addSvg(spdTape, 'text', {
      x: 88,
      y: y + 4,
      'text-anchor': 'end',
      fill: '#cbd5e1',
      'font-family': 'ui-monospace, monospace',
      'font-size': 12,
      'font-weight': 600,
    });
    t.textContent = String(kt);
  }
}

// Build bottom Compass Heading Tape ticks (210° to 430°, wrapping labels past 360°).
const hdgTape = document.querySelector('[data-hdg-tape]');
const HDG_PX_PER_DEG = 5.2;
const START_HDG = 292;
const CARDINALS = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
for (let deg = 210; deg <= 450; deg += 5) {
  const x = (deg - START_HDG) * HDG_PX_PER_DEG;
  const major = deg % 10 === 0;
  addSvg(hdgTape, 'line', {
    x1: x,
    y1: 422,
    x2: x,
    y2: major ? 435 : 430,
    stroke: major ? '#e2e8f0' : '#64748b',
    'stroke-width': major ? 1.5 : 1,
  });
  if (deg % 15 === 0) {
    const norm = ((deg % 360) + 360) % 360;
    const t = addSvg(hdgTape, 'text', {
      x,
      y: 448,
      'text-anchor': 'middle',
      fill: CARDINALS[norm] ? '#38bdf8' : '#94a3b8',
      'font-family': 'ui-monospace, monospace',
      'font-size': CARDINALS[norm] ? 12 : 10,
      'font-weight': 700,
    });
    t.textContent = CARDINALS[norm] || String(norm).padStart(3, '0');
  }
}

const horizonRoll = document.querySelector('[data-horizon-roll]');
const horizonPitch = document.querySelector('[data-horizon-pitch]');
const bankPointer = document.querySelector('[data-bank-pointer]');
const altBox = document.querySelector('[data-alt-box]');
const spdBox = document.querySelector('[data-spd-box]');
const hdgBox = document.querySelector('[data-hdg-box]');

const pitchOut = document.querySelector('[data-pitch]');
const rollOut = document.querySelector('[data-roll]');
const altOut = document.querySelector('[data-alt]');
const hdgOut = document.querySelector('[data-hdg]');

function cardinal(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

function render(progress) {
  const pitch = START_PITCH_DEG + (END_PITCH_DEG - START_PITCH_DEG) * progress;
  // Sweep cleanly from left bank (-24°) -> right bank (+22° at mid-scroll) -> wings level (0°).
  const roll = -MAX_ROLL_DEG * (1 - progress) + 34 * Math.sin(progress * Math.PI);
  const alt = START_ALT_FT + (END_ALT_FT - START_ALT_FT) * progress;
  const spd = START_SPD_KT + 52 * progress;
  const hdg = START_HDG + 76 * progress;

  horizonRoll.setAttribute('transform', `translate(350, 224) rotate(${(-roll).toFixed(2)})`);
  horizonPitch.setAttribute('transform', `translate(0, ${(pitch * PX_PER_PITCH_DEG).toFixed(2)})`);
  bankPointer.setAttribute('transform', `rotate(${roll.toFixed(2)})`);

  const altY = 224 + (alt - START_ALT_FT) * (ALT_PX_PER_100FT / 100);
  altTape.setAttribute('transform', `translate(0, ${altY.toFixed(2)})`);

  const spdY = 224 + (spd - START_SPD_KT) * (SPD_PX_PER_10KT / 10);
  spdTape.setAttribute('transform', `translate(0, ${spdY.toFixed(2)})`);

  const hdgX = 350 - (hdg - START_HDG) * HDG_PX_PER_DEG;
  hdgTape.setAttribute('transform', `translate(${hdgX.toFixed(2)}, 0)`);

  const altInt = Math.round(alt / 10) * 10;
  const spdInt = Math.round(spd);
  const hdgNorm = ((Math.round(hdg) % 360) + 360) % 360;

  altBox.textContent = String(altInt);
  spdBox.textContent = String(spdInt);
  hdgBox.textContent = `${String(hdgNorm).padStart(3, '0')}°`;

  pitchOut.textContent = `${pitch >= 0 ? '+' : ''}${pitch.toFixed(1)}°`;
  const bankSide = Math.abs(roll) < 0.4 ? 'LVL' : roll < 0 ? 'L' : 'R';
  rollOut.textContent = `${Math.abs(roll).toFixed(1)}° ${bankSide}`;
  altOut.textContent = `${altInt.toLocaleString('en-US')} FT`;
  hdgOut.textContent = `${String(hdgNorm).padStart(3, '0')}° ${cardinal(hdgNorm)}`;
}

render(0);

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    ease: 'none',
    onUpdate() {
      render(state.progress);
    },
  },
  0,
);
