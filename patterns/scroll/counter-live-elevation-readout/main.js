/**
 * Live elevation readout. Scroll position is altitude: from Everest to the Challenger Deep.
 * A fixed HUD re-renders altitude, depth, pressure, descent percentage and zone on every
 * update, an altimeter tape of ticks and landmarks slides past a fixed marker, the
 * background darkens toward abyss black, and five captions crossfade at depth windows.
 * Everything is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ALT_START = 8848; // Everest summit, metres
const ALT_END = -10935; // Challenger Deep
const TAPE_TOP = 9250; // altitude at the top edge of the tape
const TAPE_BOTTOM = -11500; // altitude at the bottom edge of the tape
const PX_PER_M = 0.16; // tape scale
const TICK_STEP = 250; // metres between ticks
const LABEL_EVERY = 1000; // metres between labelled ticks
const FADE = 0.05; // caption crossfade width, in scroll progress
const SKY = [
  // progress -> RGB, lerped between stops
  [0.0, [20, 44, 62]],
  [0.44, [11, 27, 41]],
  [0.56, [7, 17, 25]],
  [1.0, [2, 5, 9]],
];
const LANDMARKS = [
  [8848, 'Everest summit', true],
  [5050, 'Camp IV', false],
  [0, 'Sea level', true],
  [-332, 'Sperm whale dive', false],
  [-1000, 'Twilight ends', false],
  [-3800, 'Titanic wreck', false],
  [-6000, 'Abyssal plain', false],
  [-10935, 'Challenger Deep', true],
];
const ZONES = [
  [3000, 'Alpine'],
  [100, 'Lowland'],
  [-0.5, 'Surface'],
  [-200, 'Sunlit zone'],
  [-1000, 'Twilight zone'],
  [-4000, 'Midnight zone'],
  [-6000, 'Abyssal zone'],
  [-Infinity, 'Hadal zone'],
];
const CAP_WINDOWS = [
  [0.0, 0.3],
  [0.34, 0.54],
  [0.58, 0.72],
  [0.76, 0.88],
  [0.92, 1.01],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tape = document.querySelector('[data-tape]');
const altEl = document.querySelector('[data-alt]');
const depthEl = document.querySelector('[data-depth]');
const pressEl = document.querySelector('[data-press]');
const descEl = document.querySelector('[data-desc]');
const zoneEl = document.querySelector('[data-zone]');
const caps = [...document.querySelectorAll('[data-cap]')];

const el = (cls) => {
  const node = document.createElement('div');
  node.className = cls;
  return node;
};

for (let a = TAPE_TOP; a >= TAPE_BOTTOM; a -= TICK_STEP) {
  const y = `${((TAPE_TOP - a) * PX_PER_M).toFixed(1)}px`;
  const major = a % LABEL_EVERY === 0;
  const tick = el(major ? 'tick major' : 'tick');
  tick.style.top = y;
  tape.appendChild(tick);
  if (major) {
    const label = el('tlabel');
    label.style.top = y;
    label.textContent = a.toLocaleString('en-US');
    tape.appendChild(label);
  }
}
for (const [altitude, name, strong] of LANDMARKS) {
  const y = `${((TAPE_TOP - altitude) * PX_PER_M).toFixed(1)}px`;
  if (altitude === 0) {
    const sea = el('seatick');
    sea.style.top = y;
    tape.appendChild(sea);
  }
  const mark = el(`lm${strong ? ' strong' : ''}`);
  mark.style.top = y;
  mark.textContent = name;
  tape.appendChild(mark);
}

const zoneAt = (alt) => ZONES.find(([threshold]) => alt >= threshold)[1];

const colorAt = (p) => {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [pa, ca] = SKY[i];
    const [pb, cb] = SKY[i + 1];
    if (p <= pb) {
      const t = (p - pa) / (pb - pa);
      return ca.map((c, j) => Math.round(c + (cb[j] - c) * t));
    }
  }
  return SKY[SKY.length - 1][1];
};

const clamp01 = (t) => Math.min(1, Math.max(0, t));
let vh = window.innerHeight;

const update = (p) => {
  const alt = ALT_START + (ALT_END - ALT_START) * p;
  tape.style.transform = `translateY(${(vh / 2 - (TAPE_TOP - alt) * PX_PER_M).toFixed(1)}px)`;
  altEl.textContent = `${alt < 0 ? '−' : '+'}${Math.round(Math.abs(alt)).toLocaleString('en-US')}`;
  depthEl.textContent = alt >= 0 ? '0' : Math.round(-alt).toLocaleString('en-US');
  pressEl.textContent = (alt >= 0 ? Math.exp(-alt / 8434) : 1 + -alt / 10.1).toFixed(2);
  descEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
  zoneEl.textContent = zoneAt(alt);
  const top = colorAt(clamp01(p - 0.06));
  const bottom = colorAt(clamp01(p + 0.06));
  stage.style.background = `linear-gradient(180deg, rgb(${top.join(',')}), rgb(${bottom.join(',')}))`;
  caps.forEach((cap, i) => {
    const [a, b] = CAP_WINDOWS[i];
    const alpha = a === 0 ? clamp01((b - p) / FADE) : clamp01((p - a) / FADE) * clamp01((b - p) / FADE);
    cap.style.opacity = alpha.toFixed(3);
    cap.style.visibility = alpha <= 0 ? 'hidden' : 'visible';
    cap.style.transform = `translateY(${((1 - alpha) * 14).toFixed(1)}px)`;
  });
};

let lastProgress = 0;

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: true,
  onUpdate(self) {
    lastProgress = self.progress;
    update(self.progress);
  },
});

window.addEventListener('resize', () => {
  vh = window.innerHeight;
  update(lastProgress);
});

update(0);
