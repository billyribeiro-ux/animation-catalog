/**
 * Accordion fold strip. Six equal leaves are nested end to end (each leaf hinged on the
 * previous leaf's right edge), so alternating +/− rotations build a true concertina.
 * Scroll scrubs one fold angle from +78° through flat (mid scroll) to −78°, the camera
 * swings toward frontal as it opens, and each leaf carries a lighting shade computed from
 * its cumulative world angle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PANELS = 6; // leaves in the strip
const PW = 196; // leaf width in px (poster is PW * PANELS wide when flat)
const FOLD = 78; // fold angle at each end of the scroll range
const SWING = 34; // camera swings from this yaw toward -SWING + SWING*2 frontal
const SCRUB = 1; // seconds the fold lags behind the scroll
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const template = document.querySelector('[data-art]');
const state = { p: 0 };

// Build the nested hinge chain and stamp each leaf with its slice of the shared poster.
const panels = [];
const shades = [];
const dirs = [0];
let host = strip;
for (let i = 0; i < PANELS; i++) {
  if (i > 0) {
    const leaf = document.createElement('div');
    leaf.className = 'panel';
    host.appendChild(leaf);
    host = leaf;
    dirs.push(i % 2 === 1 ? 1 : -1);
  }
  const front = document.createElement('div');
  front.className = 'face front';
  const art = template.content.firstElementChild.cloneNode(true);
  art.style.marginLeft = `${-i * PW}px`;
  const shade = document.createElement('div');
  shade.className = 'shade';
  front.appendChild(art);
  front.appendChild(shade);
  const back = document.createElement('div');
  back.className = 'face back';
  host.appendChild(front);
  host.appendChild(back);
  panels.push(host);
  shades.push(shade);
}

gsap.set(strip, { transformOrigin: `${(PW * PANELS) / 2}px 50%` });

let scaleFit = 1;
function fit() {
  scaleFit = Math.min(1, (window.innerWidth * 0.94) / (PW * PANELS), (window.innerHeight * 0.84) / 540);
  apply();
}
window.addEventListener('resize', fit);

function apply() {
  const p = state.p;
  const e = p * p * (3 - 2 * p);
  const f = FOLD * Math.cos(p * Math.PI); // +FOLD at top, flat mid-scroll, -FOLD at bottom
  gsap.set(strip, { rotationY: -SWING + SWING * 1.65 * e, scale: scaleFit });
  let cum = 0;
  for (let i = 1; i < PANELS; i++) {
    cum += dirs[i] * f;
    gsap.set(panels[i], { rotationY: dirs[i] * f });
    shades[i].style.opacity = (0.42 * (1 - Math.cos((cum * Math.PI) / 180))).toFixed(3);
  }
  shades[0].style.opacity = (0.16 * (1 - Math.cos(((-SWING + SWING * 1.65 * e) * Math.PI) / 180))).toFixed(3);
  const deg = Math.round(f);
  readout.textContent = `${deg < 0 ? '−' : '+'}${String(Math.abs(deg)).padStart(3, '0')}°`;
  gsap.set(fill, { scaleX: p });
}

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        state.p = self.progress;
        apply();
      },
    },
  })
  .to(state, { p: 1, ease: 'none', duration: 1 }, 0);

fit();
