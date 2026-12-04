/**
 * Organic ink drop. A wobbly closed path — built through quadratic midpoints so it stays
 * smooth — sits inside an SVG <mask> over a photograph, with three satellite droplets and an
 * ink-coloured rim just wider than the blot itself. Scroll scrubs one timeline that morphs the
 * blot, point by point, out past the viewport boundary until the photograph stands revealed.
 * The covering radius is the distance from the blot's centre to the farthest viewport corner,
 * because the rectangle is the convex hull of its corners.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BLOB_RADIUS = 0.17; // start radius of the main blot, as a fraction of min(width, height)
const WOBBLE = [0.26, 0.12]; // low- and high-frequency wobble of the rim
const SATELLITE_COUNT = 3; // droplets that grow alongside the main blot
const SPREAD = 0.8; // timeline seconds for the main blot to flood the viewport
const COVER_MARGIN = 1.14; // grown radius headroom, for the curve's sag between points
const RIM_BLEED = 1.05; // how far past the blot the ink-coloured rim reaches
const SCRUB = 1.0; // seconds the flood lags behind the scroll
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const mainPath = document.querySelector('[data-main]');
const rimPath = document.querySelector('[data-rim]');
const satellitePaths = [...document.querySelectorAll('[data-sat]')];
const headline = document.querySelector('[data-headline]');
const hint = document.querySelector('[data-hint]');
const spread = document.querySelector('[data-spread]');
const fill = document.querySelector('[data-fill]');

let timeline = null;

function blobPath(cx, cy, radius, seed) {
  const points = [];
  const count = 12;
  for (let index = 0; index < count; index++) {
    const angle = (index / count) * Math.PI * 2;
    const wobble = 1 + WOBBLE[0] * Math.sin(index * 2.1 + seed) + WOBBLE[1] * Math.sin(index * 4.7 + seed * 2.3);
    points.push([cx + Math.cos(angle) * radius * wobble, cy + Math.sin(angle) * radius * wobble]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const last = count - 1;
  let control = mid(points[last], points[0]);
  let d = `M ${control[0].toFixed(1)} ${control[1].toFixed(1)}`;
  for (let index = 0; index < count; index++) {
    const next = points[(index + 1) % count];
    control = mid(points[index], next);
    d += ` Q ${points[index][0].toFixed(1)} ${points[index][1].toFixed(1)} ${control[0].toFixed(1)} ${control[1].toFixed(1)}`;
  }
  return d + ' Z';
}

// Distance from a point to the farthest viewport corner: a disk of that radius holds the
// whole rectangle, since the rectangle is the convex hull of its corners.
function cornerReach(cx, cy) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  return Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
}

function layout() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  photo.setAttribute('width', W);
  photo.setAttribute('height', H);

  const radius = Math.min(W, H) * BLOB_RADIUS;
  const cx = W / 2;
  const cy = H / 2;
  const reach = cornerReach(cx, cy) * COVER_MARGIN;

  mainPath._start = blobPath(cx, cy, radius, 1.3);
  mainPath._cover = blobPath(cx, cy, reach, 1.3);
  rimPath._start = blobPath(cx, cy, radius * RIM_BLEED, 1.3);
  rimPath._cover = blobPath(cx, cy, reach * RIM_BLEED, 1.3);

  satellitePaths.forEach((path, index) => {
    const angle = -0.6 + index * 2.2;
    const distance = radius * (1.6 + 0.4 * index);
    const scx = cx + Math.cos(angle) * distance;
    const scy = cy + Math.sin(angle) * distance;
    const size = radius * (0.45 + 0.2 * index);
    path._start = blobPath(scx, scy, size, 2.1 + index);
    path._cover = blobPath(scx, scy, cornerReach(scx, scy) * COVER_MARGIN, 2.1 + index);
  });
}

function build() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
  }
  // Both morph states share their command structure and seed, so the `d` tween grows every
  // point outward instead of cross-fading shapes.
  gsap.set(mainPath, { attr: { d: mainPath._start } });
  gsap.set(rimPath, { attr: { d: rimPath._start } });
  satellitePaths.forEach((path) => gsap.set(path, { attr: { d: path._start } }));
  gsap.set(headline, { autoAlpha: 0, y: 18 });
  gsap.set(hint, { autoAlpha: 1 });

  timeline = gsap.timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        spread.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });
  timeline.to(mainPath, { attr: { d: mainPath._cover }, duration: SPREAD, ease: 'power2.inOut' }, 0.04);
  timeline.to(rimPath, { attr: { d: rimPath._cover }, duration: SPREAD, ease: 'power2.inOut' }, 0.04);
  satellitePaths.forEach((path, index) => {
    timeline.to(path, { attr: { d: path._cover }, duration: SPREAD * 0.9, ease: 'power2.inOut' }, 0.22 + index * 0.07);
  });
  timeline.to(hint, { autoAlpha: 0, duration: 0.08, ease: 'power1.out' }, 0.05);
  timeline.to(headline, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, 0.76);
}

let resizeId = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeId);
  resizeId = setTimeout(() => {
    layout();
    build();
    ScrollTrigger.refresh();
  }, 160);
});

layout();
build();
