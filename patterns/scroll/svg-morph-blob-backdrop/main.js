/**
 * Morphing blob backdrop. An organic SVG blob sits behind the page and morphs continuously
 * between four hand-authored silhouettes as you scroll. All silhouettes share the same
 * twelve radial points, so the morph is a plain point-by-point interpolation with a smooth
 * ease, and the interpolated points are rebuilt into a closed Catmull-Rom path each update.
 * A scrubbed trigger over the whole page drives it; a small readout names the current form.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8;     // seconds the morph lags behind the scroll
const ROTATION = 36;   // total degrees the blob turns across the whole page
const FORMS = [        // twelve radial radii per silhouette, sampled every 30 degrees
  [300, 315, 330, 320, 300, 310, 325, 330, 315, 300, 295, 305], // round
  [430, 415, 360, 280, 235, 225, 240, 285, 355, 420, 450, 445], // lying down
  [230, 240, 290, 360, 420, 450, 440, 420, 360, 290, 245, 230], // standing up
  [380, 300, 250, 300, 390, 440, 380, 300, 255, 290, 360, 420], // three soft lobes
];
// -----------------------------------------------------------------------------------------------

const blob = document.querySelector('[data-blob]');
const blobSvg = document.querySelector('[data-blob-svg]');
const label = document.querySelector('[data-form]');
const COUNT = 12;
const CENTER = 500;

// Closed Catmull-Rom spline through the points, emitted as cubic beziers.
function blobPath(pts) {
  const n = pts.length;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d} Z`;
}

let last = -1;
function render(progress) {
  if (Math.abs(progress - last) < 0.0008) return;
  last = progress;

  const scaled = progress * (FORMS.length - 1);
  const i = Math.min(FORMS.length - 2, Math.floor(scaled));
  const t = scaled - i;
  const eased = t * t * (3 - 2 * t); // dwell a little near each silhouette

  const pts = [];
  for (let k = 0; k < COUNT; k++) {
    const r = FORMS[i][k] + (FORMS[i + 1][k] - FORMS[i][k]) * eased;
    const angle = (k / COUNT) * Math.PI * 2 - Math.PI / 2;
    pts.push([CENTER + Math.cos(angle) * r, CENTER + Math.sin(angle) * r]);
  }
  blob.setAttribute('d', blobPath(pts));
  gsap.set(blobSvg, { rotation: progress * ROTATION });
  const shown = Math.min(FORMS.length, Math.round(scaled) + 1);
  label.textContent = `Form ${String(shown).padStart(2, '0')} / ${String(FORMS.length).padStart(2, '0')}`;
}

const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: 'main',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      render(state.p);
    },
  },
});
render(0);
