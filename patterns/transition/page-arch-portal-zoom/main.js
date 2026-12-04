/**
 * Arch portal zoom. A brass-lined architectural arch — a semicircle over a straight jamb,
 * drawn as an animated clip-path on the incoming view — opens at the centre of the page and
 * zooms outward until it encompasses the viewport, while the page inside the doorway
 * counter-zooms from slightly large for a sense of depth. The return CTA pulls the portal
 * shut again, revealing the first view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8;  // seconds for the arch to open and encompass the viewport
const RETURN_DURATION = 1.45; // seconds to pull the portal shut
const OVER_X = 90;     // px the final arch overshoots the viewport on each side, horizontally
const OVER_Y = 80;     // vertical overshoot
const DEPTH = 0.14;    // counter-zoom of the incoming page inside the portal
// ---------------------------------------------------------------------------------------------

const viewB = document.querySelector('[data-view-b]');
const inner = document.querySelector('[data-inner]');
const bImg = document.querySelector('[data-b-img]');
const svg = document.querySelector('.arch');
const glow = document.querySelector('[data-arch-glow]');
const line = document.querySelector('[data-arch-line]');

let vw = 1;
let vh = 1;
let cx = 0;
let cy = 0;
let fw = 10;
let fh = 10;
const proxy = { p: 0 };
let anim = null;

function measure() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  cx = vw / 2;
  cy = vh / 2;
  fw = 2 * Math.max(cx, vw - cx) + OVER_X * 2;
  fh = 2 * Math.max(cy, vh - cy) + OVER_Y * 2;
  svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
}

function archPath(w, h) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const r = w / 2;
  const yc = cy - h / 2 + r;
  const yB = cy + h / 2;
  return `M ${x0.toFixed(1)} ${yB.toFixed(1)} L ${x0.toFixed(1)} ${yc.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x1.toFixed(1)} ${yc.toFixed(1)} L ${x1.toFixed(1)} ${yB.toFixed(1)} Z`;
}

function render() {
  const p = proxy.p;
  const w = 4 + (fw - 4) * p;
  const h = 3 + (fh - 3) * p;
  viewB.style.clipPath = p >= 1 ? 'none' : `path("${archPath(w, h)}")`;
  const d = archPath(Math.min(fw * 1.04, w + 34), h * 1.02 + 12);
  line.setAttribute('d', d);
  glow.setAttribute('d', d);
  const edge = Math.min(1, p / 0.14) * (1 - Math.max(0, (p - 0.82) / 0.18));
  line.setAttribute('opacity', edge.toFixed(3));
  glow.setAttribute('opacity', (edge * 0.9).toFixed(3));
  const s = 1 + DEPTH * (1 - p);
  inner.style.transform = `scale(${s.toFixed(4)})`;
}

function go(target) {
  if (anim && anim.isActive()) return;
  anim = gsap.to(proxy, {
    p: target,
    duration: target === 1 ? DURATION : RETURN_DURATION,
    ease: 'power3.inOut',
    onUpdate: render,
  });
}

document.querySelector('[data-enter]').addEventListener('click', () => go(1));
document.querySelector('[data-return]').addEventListener('click', () => go(0));
window.addEventListener('resize', () => {
  measure();
  render();
});

// Gentle ambient drift on the court image so the opened view never sits perfectly still.
gsap.to(bImg, { x: 18, y: -10, scale: 1.06, duration: 9, yoyo: true, repeat: -1, ease: 'sine.inOut' });

measure();
render();
