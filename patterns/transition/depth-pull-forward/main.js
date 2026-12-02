/**
 * Depth Pull Forward transition.
 *
 * Two full-viewport editorial views share a 3D perspective stage. On click, the outgoing view
 * accelerates forward past the camera while the incoming view pulls out of deep negative Z-space
 * into focus, with internal foreground/midground layers offset along Z for optical parallax.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.65; // total transition seconds
const PULL_DEPTH = -1100; // starting translateZ (px) of the incoming view
const PASS_DEPTH = 640; // exit translateZ (px) as the outgoing view passes the camera
const PARALLAX_SPREAD = 160; // extra Z offset between typography and imagery during travel
const DEPTH_SCALE = 0.58; // starting scale of the deep incoming room before pulling forward
const EASE_IN = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

gsap.ticker.lagSmoothing(0);

const views = [...document.querySelectorAll('[data-view]')];
const rings = [...document.querySelectorAll('[data-ring]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const chrome = document.querySelector('[data-chrome]');
const roomReadout = document.querySelector('[data-room]');
const depthReadout = document.querySelector('[data-depth-readout]');
const hint = document.querySelector('[data-hint]');

let current = 0;
let busy = false;

function getLayers(view) {
  return {
    front: view.querySelector('[data-layer="front"]'),
    mid: view.querySelector('[data-layer="mid"]'),
  };
}

function setRestingState(activeIndex) {
  views.forEach((view, index) => {
    const active = index === activeIndex;
    const { front, mid } = getLayers(view);
    gsap.set(view, {
      zIndex: active ? 3 : 1,
      autoAlpha: active ? 1 : 0,
      z: active ? 0 : PULL_DEPTH,
      scale: active ? 1 : DEPTH_SCALE,
      pointerEvents: active ? 'auto' : 'none',
    });
    gsap.set(front, { z: 0, x: 0 });
    gsap.set(mid, { z: 0, x: 0 });
    view.setAttribute('aria-hidden', active ? 'false' : 'true');
  });
  gsap.set(rings, { autoAlpha: 0, z: PULL_DEPTH * 0.85, scale: 0.55 });
}

function syncChrome(index) {
  const dark = index === 1;
  chrome.classList.toggle('is-dark', dark);
  chrome.classList.toggle('is-light', !dark);
  trigger.classList.toggle('is-dark', dark);
  hint.classList.toggle('is-dark', dark);
  hint.classList.toggle('is-light', !dark);
  roomReadout.textContent = dark ? 'Room 02 / 02' : 'Room 01 / 02';
  label.textContent = dark ? 'Return to Acoustic Stone' : 'Pull Next Room Forward';
}

setRestingState(0);
syncChrome(0);

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const fromView = views[current];
  const toView = views[next];
  const fromLayers = getLayers(fromView);
  const toLayers = getLayers(toView);

  // Incoming view starts deep in Z-space behind the active room.
  gsap.set(toView, {
    zIndex: 2,
    autoAlpha: 0,
    z: PULL_DEPTH,
    scale: DEPTH_SCALE,
    pointerEvents: 'none',
  });
  gsap.set(toLayers.front, { z: -PARALLAX_SPREAD, x: -32 });
  gsap.set(toLayers.mid, { z: -PARALLAX_SPREAD * 0.45, x: 32 });
  gsap.set(fromView, { zIndex: 3, pointerEvents: 'none' });

  const state = { zMeters: -11.0 };

  const tl = gsap.timeline({
    onUpdate() {
      depthReadout.textContent = `Z ${state.zMeters >= 0 ? '+' : ''}${state.zMeters.toFixed(2)}m`;
    },
    onComplete() {
      current = next;
      setRestingState(current);
      depthReadout.textContent = 'Z 0.00m';
      busy = false;
    },
  });

  // Outgoing view accelerates forward past the camera lens.
  tl.to(
    fromView,
    {
      z: PASS_DEPTH,
      scale: 1.32,
      autoAlpha: 0,
      duration: DURATION * 0.72,
      ease: 'power2.in',
    },
    0,
  );
  tl.to(
    fromLayers.front,
    { z: PARALLAX_SPREAD, x: -42, duration: DURATION * 0.72, ease: 'power2.in' },
    0,
  );
  tl.to(
    fromLayers.mid,
    { z: PARALLAX_SPREAD * 0.55, x: 42, duration: DURATION * 0.72, ease: 'power2.in' },
    0,
  );

  // Incoming view pulls forward out of depth and locks cleanly into the viewport.
  tl.to(
    toView,
    {
      autoAlpha: 1,
      duration: DURATION * 0.28,
      ease: 'power2.out',
    },
    DURATION * 0.06,
  );
  tl.to(
    toView,
    {
      z: 0,
      scale: 1,
      duration: DURATION * 0.94,
      ease: EASE_IN,
    },
    DURATION * 0.06,
  );
  tl.to(
    [toLayers.front, toLayers.mid],
    {
      z: 0,
      x: 0,
      duration: DURATION * 0.94,
      ease: 'power3.out',
    },
    DURATION * 0.06,
  );

  // Concentric depth guides rush forward through Z-space during the crossing.
  rings.forEach((ring, i) => {
    const start = i * 0.16;
    tl.fromTo(
      ring,
      { autoAlpha: 0, z: PULL_DEPTH * 0.85, scale: 0.58 },
      { autoAlpha: 0.85, z: 0, scale: 1, duration: DURATION * 0.44, ease: 'power2.out' },
      start,
    );
    tl.to(
      ring,
      { autoAlpha: 0, z: PASS_DEPTH * 0.75, scale: 1.28, duration: DURATION * 0.44, ease: 'power2.in' },
      start + DURATION * 0.44,
    );
  });

  tl.to(state, { zMeters: 0, duration: DURATION, ease: 'power2.out' }, 0);
  tl.call(() => syncChrome(next), null, DURATION * 0.52);
}

trigger.addEventListener('click', () => transitionTo(current === 0 ? 1 : 0));
