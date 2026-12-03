/**
 * SVG blob mask morph reveal.
 *
 * Three closed cubic-Bezier organic shapes are generated in SVG user coordinates and morphed
 * with MorphSVGPlugin inside a scrubbed ScrollTrigger timeline. Both the vector <mask> path
 * and a hairline contour trace morph together as the photograph settles to its full frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the blob morph lags behind the scroll
const POINTS = 12; // vertices around each organic blob contour
const IMAGE_SCALE_START = 1.14; // initial gentle zoom inside the masked plate
const BLOB_STAGES = [
  { r: 195, sx: 1.14, sy: 0.9, lobesA: 3, ampA: 0.22, lobesB: 2, ampB: 0.14, phase: 0.5 },
  { r: 355, sx: 1.24, sy: 0.94, lobesA: 4, ampA: 0.26, lobesB: 3, ampB: 0.15, phase: 2.1 },
  { r: 740, sx: 1.12, sy: 1.0, lobesA: 3, ampA: 0.04, lobesB: 2, ampB: 0.02, phase: 3.4 },
];
// ---------------------------------------------------------------------------------------------

const CX = 500;
const CY = 350;

// Convert a ring of polar points into a smooth closed cubic-Bezier SVG path.
function buildBlobPath({ r, sx, sy, lobesA, ampA, lobesB, ampB, phase }) {
  const pts = [];
  for (let i = 0; i < POINTS; i++) {
    const theta = (i / POINTS) * Math.PI * 2;
    const wave =
      1 +
      ampA * Math.sin(theta * lobesA + phase) +
      ampB * Math.cos(theta * lobesB - phase * 0.7);
    const rad = r * wave;
    pts.push({
      x: CX + Math.cos(theta) * rad * sx,
      y: CY + Math.sin(theta) * rad * sy,
    });
  }
  const n = pts.length;
  const f = (v) => v.toFixed(1);
  let d = `M ${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${f(cp1x)} ${f(cp1y)}, ${f(cp2x)} ${f(cp2y)}, ${f(p2.x)} ${f(p2.y)}`;
  }
  return `${d} Z`;
}

const stagePaths = BLOB_STAGES.map(buildBlobPath);
const maskPath = document.querySelector('#blob-mask-path');
const outlinePath = document.querySelector('#blob-outline');
const plateArt = document.querySelector('#plate-art');
const stageLabel = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

maskPath.setAttribute('d', stagePaths[0]);
outlinePath.setAttribute('d', stagePaths[0]);
gsap.set(plateArt, { scale: IMAGE_SCALE_START, svgOrigin: `${CX} ${CY}` });
gsap.set(outlinePath, { opacity: 1 });

const STAGE_NAMES = ['Aperture · Seed', 'Aperture · Bloom', 'Aperture · Full Plate'];

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(self.progress * 100);
      readout.textContent = `${String(pct).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
      const idx = self.progress < 0.35 ? 0 : self.progress < 0.82 ? 1 : 2;
      stageLabel.textContent = STAGE_NAMES[idx];
    },
  },
});

timeline
  .to([maskPath, outlinePath], { morphSVG: stagePaths[1], duration: 0.5, ease: 'sine.inOut' }, 0)
  .to([maskPath, outlinePath], { morphSVG: stagePaths[2], duration: 0.5, ease: 'power2.in' }, 0.5)
  .to(plateArt, { scale: 1, duration: 1, ease: 'power1.out' }, 0)
  .to(outlinePath, { opacity: 0, duration: 0.22, ease: 'power1.out' }, 0.78);
