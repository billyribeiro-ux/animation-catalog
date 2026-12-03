/**
 * Gallery mat aspect morph.
 * A museum-framed photograph smoothly transitions its beveled cotton-rag mat aperture between
 * square (1:1), classic (4:3), and widescreen (2.15:1) crops as the visitor scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CROPS = [
  { name: 'SQUARE', wFrac: 0.44, hFrac: 0.78, scale: 1.08 },
  { name: 'CLASSIC 4:3', wFrac: 0.66, hFrac: 0.78, scale: 1.03 },
  { name: 'WIDESCREEN', wFrac: 0.88, hFrac: 0.56, scale: 1.0 },
];
const SCRUB = 0.65; // seconds the aperture morph lags behind scroll
// ---------------------------------------------------------------------------------------------

const matboard = document.querySelector('[data-matboard]');
const aperture = document.querySelector('[data-aperture]');
const photo = document.querySelector('[data-photo]');
const pills = [...document.querySelectorAll('[data-pill]')];
const dimOut = document.querySelector('[data-dim]');
const ratioOut = document.querySelector('[data-ratio]');

let matW = 760;
let matH = 440;
const state = { t: 0 };

function lerp(a, b, k) {
  return a + (b - a) * k;
}

function applyMorph(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const seg = p < 0.5 ? 0 : 1;
  const local = seg === 0 ? p * 2 : (p - 0.5) * 2;
  const ease = local * local * (3 - 2 * local);

  const from = CROPS[seg];
  const to = CROPS[seg + 1];

  // For crop 0 (1:1 Square), enforce equal pixel width and height inside the matboard.
  const sqSize = Math.min(matW * CROPS[0].wFrac, matH * CROPS[0].hFrac);
  const w0 = sqSize;
  const h0 = sqSize;
  const h1 = Math.min(matH * CROPS[1].hFrac, (matW * CROPS[1].wFrac) * 0.75);
  const w1 = h1 * (4 / 3);
  const w2 = matW * CROPS[2].wFrac;
  const h2 = Math.min(matH * CROPS[2].hFrac, w2 / 2.15);

  const sizes = [
    [w0, h0, CROPS[0].scale],
    [w1, h1, CROPS[1].scale],
    [w2, h2, CROPS[2].scale],
  ];

  const w = lerp(sizes[seg][0], sizes[seg + 1][0], ease);
  const h = lerp(sizes[seg][1], sizes[seg + 1][1], ease);
  const sc = lerp(sizes[seg][2], sizes[seg + 1][2], ease);

  aperture.style.width = `${w.toFixed(1)}px`;
  aperture.style.height = `${h.toFixed(1)}px`;
  photo.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(4)})`;

  const aspect = w / Math.max(1, h);
  const activeIdx = p < 0.25 ? 0 : p < 0.75 ? 1 : 2;
  pills.forEach((pill, i) => pill.classList.toggle('is-active', i === activeIdx));

  const mmW = Math.round(w * 0.9);
  const mmH = Math.round(h * 0.9);
  dimOut.textContent = `${mmW} × ${mmH} mm · ${aspect.toFixed(2)}:1`;
  ratioOut.textContent = `ASPECT ${aspect.toFixed(2)} : 1 · ${CROPS[activeIdx].name}`;
}

function measure() {
  const rect = matboard.getBoundingClientRect();
  matW = Math.max(1, rect.width);
  matH = Math.max(1, rect.height);
  photo.style.width = `${Math.round(matW * 0.94)}px`;
  photo.style.height = `${Math.round(matH * 0.96)}px`;
  applyMorph(state.t);
}

new ResizeObserver(measure).observe(matboard);
measure();

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  t: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    applyMorph(state.t);
  },
});
