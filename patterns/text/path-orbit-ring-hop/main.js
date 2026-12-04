/**
 * Orbit ring hop. The letters of GRAVITY orbit the outermost of three dashed rings; the
 * scroll makes them hop inward ring by ring (staggered, with a small scale pop mid-hop)
 * until the last hop brings them to the centre, where they lock sideways into the
 * headline with a slight overshoot. Ring rotation is ambient and fades out as the word
 * assembles, so the final frame holds still. Everything is a function of progress + time.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'GRAVITY';
const RINGS = [250, 178, 112]; // ring radii in viewBox units (the outermost first)
const HOPS = [
  { at: 0.18, span: 0.15 },
  { at: 0.42, span: 0.15 },
  { at: 0.66, span: 0.16 },
];
const STAGGER = 0.015; // scroll progress each letter lags its ring-mate by
const LOCK_AT = 0.82; // when the letters converge sideways into the headline
const LOCK_SPAN = 0.18;
const SPIN = 0.16; // rad per second of ambient ring rotation
const FONT_SIZE = 96; // headline letter size in px, clamped to the stage
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-rings]');
const lettersBox = document.querySelector('[data-letters]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const clamp01 = (u) => Math.max(0, Math.min(1, u));
const easeInOutCubic = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutBack = (u) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};

const letters = WORD.split('').map((ch, i) => {
  const span = document.createElement('span');
  span.className = 'orb';
  span.textContent = ch;
  lettersBox.appendChild(span);
  return { span, base: i * ((Math.PI * 2) / WORD.length) + 0.4 };
});

let width = 1;
let height = 1;
let scale = 1;
let ringR = RINGS.slice();
let slots = [];
let progress = 0;

function measure() {
  slots = [];
  const widths = letters.map((l) => l.span.offsetWidth);
  const gap = FONT_SIZE * 0.02;
  const total = widths.reduce((a, b) => a + b, 0) + gap * (letters.length - 1);
  let cursor = -total / 2;
  letters.forEach((l, i) => {
    slots.push(cursor + widths[i] / 2);
    cursor += widths[i] + gap;
  });
}

function layout() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  scale = Math.max(width / 1200, height / 700); // matches preserveAspectRatio: slice
  ringR = RINGS.map((r) => r * scale);
  const size = Math.min(FONT_SIZE, width * 0.075);
  letters.forEach((l) => {
    l.span.style.fontSize = `${size}px`;
  });
  measure();
}

function render(p, time) {
  const spinFade = 1 - clamp01((p - 0.62) / 0.2);
  const lockU = clamp01((p - LOCK_AT) / LOCK_SPAN);
  const lockE = easeOutBack(lockU);

  letters.forEach((l, i) => {
    let r = ringR[0];
    let hopU = -1;
    HOPS.forEach((hop, h) => {
      const u = clamp01((p - (hop.at + i * STAGGER)) / hop.span);
      if (u > 0) {
        const to = h < HOPS.length - 1 ? ringR[h + 1] : 0;
        r = u < 1 ? ringR[h] + (to - ringR[h]) * easeInOutCubic(u) : to;
        hopU = u < 1 ? u : -1;
      }
    });

    const theta = l.base + SPIN * time * spinFade;
    const px = width / 2 + Math.cos(theta) * r;
    const py = height / 2 + Math.sin(theta) * r;
    const sx = width / 2 + slots[i];
    const sy = height / 2;
    const x = px + (sx - px) * lockE;
    const y = py + (sy - py) * lockE;
    const pop = hopU > 0 ? 1 + 0.18 * Math.sin(Math.PI * hopU) : 1;
    const alpha = 1 - 0.25 * (r / ringR[0]);

    l.span.style.transform = `translate3d(${(x - l.span.offsetWidth / 2).toFixed(1)}px, ${(y - l.span.offsetHeight / 2).toFixed(1)}px, 0) scale(${pop.toFixed(3)})`;
    l.span.style.opacity = alpha.toFixed(3);
  });

  let radius = ringR[0];
  HOPS.forEach((hop, h) => {
    const u = clamp01((p - hop.at) / hop.span);
    if (u > 0) {
      const to = h < HOPS.length - 1 ? ringR[h + 1] : 0;
      radius = u < 1 ? ringR[h] + (to - ringR[h]) * easeInOutCubic(u) : to;
    }
  });
  const ringNo = radius <= 2 ? 4 : radius <= ringR[2] * 1.25 ? 3 : radius <= ringR[1] * 1.25 ? 2 : 1;
  readout.textContent = radius <= 2 ? 'locked' : `ring ${ringNo} · alt ${String(Math.round(radius / scale)).padStart(3, '0')}`;
  gsap.set(fill, { scaleX: p });
}

layout();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
  },
});

document.fonts.ready.then(() => {
  layout();
  render(progress, 0);
});

window.addEventListener('resize', layout);

const frame = (ms) => {
  render(progress, ms / 1000);
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
