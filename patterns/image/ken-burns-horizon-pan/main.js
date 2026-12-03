/**
 * Ken Burns horizon pan: a slow, eased cinematic pan and subtle dolly zoom glide across a wide
 * frame on scroll while crop corner guides, horizon hairline, center reticle, edge scale needle,
 * and panoramic minimap track the active crop window.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the cinematic pan lags behind the scroll
const PAN_X_PCT = 14; // horizontal travel range from +PAN_X_PCT to -PAN_X_PCT
const PAN_Y_PCT = 4.5; // gentle vertical drift along the horizon
const ZOOM_START = 1.28; // starting magnification of the wide frame
const ZOOM_MID = 1.42; // subtle peak magnification mid-pan
const ZOOM_END = 1.32; // settling magnification at the far edge
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const guides = document.querySelector('[data-guides]');
const reticle = document.querySelector('[data-reticle]');
const horizon = document.querySelector('[data-horizon]');
const ruler = document.querySelector('[data-ruler]');
const needle = document.querySelector('[data-needle]');
const minibox = document.querySelector('[data-minibox]');
const panEl = document.querySelector('[data-pan]');
const zoomEl = document.querySelector('[data-zoom]');

// Populate crisp viewfinder ruler ticks along the bottom edge.
const TICK_COUNT = 25;
for (let i = 0; i < TICK_COUNT; i++) {
  const tick = document.createElement('i');
  if (i % 6 === 0) tick.className = 'major';
  ruler.appendChild(tick);
}

const state = { progress: 0 };

function render() {
  const p = state.progress;
  // Smooth cubic ease-in-out curve for cinematic Ken Burns feel.
  const eased = p < 0.5 ? 4 * p * p * p : 1 - ((-2 * p + 2) ** 3) / 2;

  const panX = PAN_X_PCT * (1 - 2 * eased);
  const panY = PAN_Y_PCT * (0.6 - 1.2 * eased);
  // Parabolic zoom swell peaking cleanly at midpoint.
  const zoom = (1 - eased) * (1 - eased) * ZOOM_START
    + 2 * (1 - eased) * eased * ZOOM_MID
    + eased * eased * ZOOM_END;

  photo.style.transform = `translate3d(${panX.toFixed(2)}%, ${panY.toFixed(2)}%, 0) scale(${zoom.toFixed(4)})`;

  // Crop guides breathe subtly with magnification and track the focal horizon.
  const insetPx = 18 + (zoom - ZOOM_START) * 56;
  guides.style.inset = `${insetPx.toFixed(1)}px`;

  const reticleX = -180 + 360 * eased;
  const reticleY = -12 + 24 * Math.sin(eased * Math.PI);
  reticle.style.transform = `translate3d(${reticleX.toFixed(1)}px, ${reticleY.toFixed(1)}px, 0)`;
  horizon.style.transform = `translateY(${(panY * 2.2).toFixed(1)}px)`;

  const rulerW = Math.max(1, ruler.clientWidth - 2);
  needle.style.transform = `translateX(${(eased * rulerW).toFixed(1)}px)`;

  const miniTrack = 170 * 0.44;
  minibox.style.transform = `translateX(${(eased * miniTrack).toFixed(1)}px)`;

  const dispPan = -panX;
  panEl.textContent = `${dispPan >= 0 ? '+' : ''}${dispPan.toFixed(1)}%`;
  zoomEl.textContent = `${zoom.toFixed(2)}×`;
}

render();
new ResizeObserver(render).observe(ruler);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
}, 0);
