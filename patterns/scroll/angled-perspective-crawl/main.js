/**
 * Perspective crawl. A text plane is rotated toward a vanishing point inside a CSS perspective
 * stage; scroll scrubs the copy's travel along the plane while the plane's tilt eases from
 * steep to shallow, so the crawl climbs away from the reader and flattens as it arrives.
 * The trigger is the untransformed track; only elements inside the perspective stage rotate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT_START = 63; // degrees of plane tilt at the top of the scroll
const TILT_END = 54; // degrees of tilt at the end; the plane flattens as it arrives
const NEAR_RUN = 0.28; // share of the scroll spent entering from the bottom edge
const NEAR_Y = 240; // plane-local px below the vanishing line where the copy starts
const FAR_EXTRA = 400; // px past its own height that the copy recedes by the end
const TRACK_VH = 760; // height of the scroll track in viewport heights
// ---------------------------------------------------------------------------------------------

const stars = document.querySelector('[data-stars]');
const plane = document.querySelector('[data-plane]');
const copy = document.querySelector('[data-copy]');
const logo = document.querySelector('[data-logo]');
const endcard = document.querySelector('[data-endcard]');
const ctx = stars.getContext('2d');

let starSeed = 11;
const random = () => {
  starSeed = (starSeed * 16807) % 2147483647;
  return starSeed / 2147483647;
};
const starField = [];
const VH = () => window.innerHeight;

function drawStars() {
  const w = window.innerWidth;
  const h = stars.clientHeight || VH() * 1.28;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  stars.width = Math.round(w * dpr);
  stars.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  starField.length = 0;
  for (let i = 0; i < 340; i++) {
    starField.push([random() * w, random() * h, random() * 1.4 + 0.3, random() * 0.5 + 0.15]);
  }
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#cfd8e6';
  for (const [x, y, r, a] of starField) {
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Travel along the plane: positive local y is toward the camera (the copy enters huge from the
// bottom edge); negative y recedes into the screen and converges at the vanishing line.
let endOffset = 0;

function measure() {
  endOffset = -(copy.offsetHeight + FAR_EXTRA);
}

function travel(p) {
  if (p < NEAR_RUN) {
    const local = p / NEAR_RUN;
    return NEAR_Y * (1 - local);
  }
  const s = (p - NEAR_RUN) / (1 - NEAR_RUN);
  return endOffset * easeInOut(s);
}

function render(p) {
  const tilt = TILT_START + (TILT_END - TILT_START) * easeInOut(p);
  plane.style.transform = `translateX(-50%) rotateX(${tilt.toFixed(2)}deg)`;
  copy.style.transform = `translateY(${travel(p).toFixed(1)}px)`;
  copy.style.opacity = (1 - 0.5 * clamp01((p - 0.84) / 0.14)).toFixed(3);
  stars.style.transform = `translateY(${(-p * VH() * 0.1).toFixed(1)}px)`;
  const logoFade = 1 - clamp01(p / 0.13);
  logo.style.opacity = logoFade.toFixed(3);
  logo.style.transform = `translateY(${(-clamp01(p / 0.13) * 8).toFixed(1)}vh) scale(${(1 + clamp01(p / 0.13) * 0.12).toFixed(3)})`;
  const endIn = clamp01((p - 0.88) / 0.12);
  endcard.style.opacity = endIn.toFixed(3);
  endcard.style.transform = `translateY(${((1 - endIn) * 30).toFixed(1)}px)`;
}

measure();
render(0);
drawStars();

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});

document.fonts.ready.then(() => {
  measure();
  render(0);
  ScrollTrigger.refresh();
});

window.addEventListener('resize', () => {
  measure();
  drawStars();
  render(0);
});
