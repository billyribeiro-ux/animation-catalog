/**
 * Origami crane unfold: seven 3D geometric paper facets hinge open step-by-step on scroll in
 * perspective space, peeling away the pale paper surface to reveal a full-bleed architectural
 * cyanotype blueprint underneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the 3D fold lags behind scroll
const MAX_WING_ANGLE = 132; // degrees the primary wing facets swing open
const MAX_CREST_ANGLE = 118; // degrees the crest and tail facets hinge back
const DEPTH_LIFT = 220; // px Z translation as facets peel outward
const CAPTIONS = [
  'Folded paper geometry holds the structural logic of the pavilion before a single beam is drawn.',
  'Primary wing and crest creases hinge open in 3D space, exposing the cyanotype truss datum beneath.',
  'Full elevation unlocked: every paper crease maps directly onto a 46-meter folded-plate cantilever.',
];
// ---------------------------------------------------------------------------------------------

const paperBackdrop = document.querySelector('[data-paper]');
const rig = document.querySelector('[data-rig]');
const hudTop = document.querySelector('[data-hud-top]');
const hudBottom = document.querySelector('[data-hud-bottom]');
const angleEl = document.querySelector('[data-angle]');
const unfoldEl = document.querySelector('[data-unfold]');
const captionEl = document.querySelector('[data-caption]');
const stepPills = [...document.querySelectorAll('[data-step]')];

const facets = {
  core: document.querySelector('[data-facet="core"]'),
  leftWing: document.querySelector('[data-facet="leftWing"]'),
  rightWing: document.querySelector('[data-facet="rightWing"]'),
  crest: document.querySelector('[data-facet="crest"]'),
  tail: document.querySelector('[data-facet="tail"]'),
  beak: document.querySelector('[data-facet="beak"]'),
  plume: document.querySelector('[data-facet="plume"]'),
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const band = (p, a, b) => smooth(clamp01((p - a) / (b - a)));
const mix = (a, b, t) => a + (b - a) * t;
const mixColor = gsap.utils.interpolate('#162638', '#eaf3fb');

function render(p) {
  const s1 = band(p, 0.0, 0.45); // outer beak & plume unfold first
  const s2 = band(p, 0.14, 0.68); // main wings swing outward in 3D
  const s3 = band(p, 0.34, 0.84); // crest & tail open vertically
  const s4 = band(p, 0.56, 1.0); // core lifts and clears to full blueprint

  // Subtle camera tilt of the entire origami assembly during mid-unfold.
  const rigTiltX = Math.sin(p * Math.PI) * 18;
  const rigTiltY = Math.sin(p * Math.PI) * -12;
  gsap.set(rig, {
    rotateX: rigTiltX,
    rotateY: rigTiltY,
    scale: mix(0.86, 1.18, s4),
  });

  // Outer tips peel outward laterally without colliding with the top HUD.
  gsap.set(facets.beak, {
    rotateY: mix(26, -122, s1),
    rotateZ: mix(-8, -28, s1),
    xPercent: mix(8, -34, s1),
    yPercent: mix(6, -4, s1),
    z: mix(28, DEPTH_LIFT * 0.85, s1),
    opacity: 1 - band(p, 0.56, 0.82),
  });
  gsap.set(facets.plume, {
    rotateY: mix(-26, 122, s1),
    rotateZ: mix(8, 28, s1),
    xPercent: mix(-8, 34, s1),
    yPercent: mix(6, -4, s1),
    z: mix(28, DEPTH_LIFT * 0.85, s1),
    opacity: 1 - band(p, 0.56, 0.82),
  });

  // Main left and right wings swing wide around inner fold hinges.
  gsap.set(facets.leftWing, {
    rotateY: mix(34, -MAX_WING_ANGLE, s2),
    rotateX: mix(8, 16, s2),
    xPercent: mix(6, -34, s2),
    z: mix(18, DEPTH_LIFT, s2),
    opacity: 1 - band(p, 0.68, 0.94),
  });
  gsap.set(facets.rightWing, {
    rotateY: mix(-34, MAX_WING_ANGLE, s2),
    rotateX: mix(8, 16, s2),
    xPercent: mix(-6, 34, s2),
    z: mix(18, DEPTH_LIFT, s2),
    opacity: 1 - band(p, 0.68, 0.94),
  });

  // Crest and tail hinge open along horizontal creases.
  gsap.set(facets.crest, {
    rotateX: mix(-28, MAX_CREST_ANGLE, s3),
    yPercent: mix(8, -14, s3),
    z: mix(12, DEPTH_LIFT * 0.8, s3),
    opacity: 1 - band(p, 0.72, 0.96),
  });
  gsap.set(facets.tail, {
    rotateX: mix(28, -MAX_CREST_ANGLE, s3),
    yPercent: mix(-8, 18, s3),
    z: mix(12, DEPTH_LIFT * 0.8, s3),
    opacity: 1 - band(p, 0.72, 0.96),
  });

  // Central diamond stays anchored longest, then unfolds flat and fades to reveal full drawing.
  gsap.set(facets.core, {
    rotateX: mix(14, 74, s4),
    scale: mix(1, 1.24, s4),
    z: mix(0, DEPTH_LIFT * 0.65, s4),
    opacity: 1 - band(p, 0.74, 0.98),
  });

  // Pale paper sheet clears early so mid-unfold reveals a deep, high-contrast cyanotype blueprint.
  const paperAlpha = 1 - band(p, 0.08, 0.44);
  gsap.set(paperBackdrop, { opacity: paperAlpha });

  // Transition HUD ink decisively ahead of mid-unfold so chalk text pops over dark blueprint.
  const ink = mixColor(band(p, 0.14, 0.36));
  hudTop.style.color = ink;
  hudBottom.style.color = ink;

  const foldDeg = Math.round(mix(168, 0, p));
  angleEl.textContent = `${String(foldDeg).padStart(3, '0')}°`;
  unfoldEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;

  const stepIdx = p < 0.34 ? 0 : p < 0.76 ? 1 : 2;
  captionEl.textContent = CAPTIONS[stepIdx];
  stepPills.forEach((pill, i) => pill.classList.toggle('active', i === stepIdx));
}

render(0);

const proxy = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(proxy.progress);
  },
}, 0);
