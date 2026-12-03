/**
 * Glitch RGB channel cut: three isolated pure Red, Green, and Blue viewport channels composited
 * with screen blending separate horizontally into vivid chromatic fringes, hard-cut from scene A
 * to scene B at peak displacement, and snap back into razor-sharp alignment.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PEAK_SPLIT_PX = 54; // maximum horizontal RGB channel displacement in pixels
const SPLIT_DURATION = 0.8; // seconds tearing outgoing scene A channels apart before the cut
const LOCK_DURATION = 0.78; // seconds converging incoming scene B channels back to 0 px
const JITTER_Y = 3; // slight vertical sync bounce in pixels during peak cut
const SCANLINE_OPACITY = 0.4; // horizontal broadcast scanline sheen during separation
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const rgbStage = document.querySelector('[data-rgb]');
const scanlines = document.querySelector('[data-scanlines]');
const chR = document.querySelector('[data-ch="r"]');
const chG = document.querySelector('[data-ch="g"]');
const chB = document.querySelector('[data-ch="b"]');
const slots = [
  document.querySelector('[data-slot="r"]'),
  document.querySelector('[data-slot="g"]'),
  document.querySelector('[data-slot="b"]'),
];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Cut · Channel B', 'Cut · Channel A'];
let current = 0;
let busy = false;

function loadSceneIntoChannels(sourceScene) {
  slots.forEach((slot) => {
    slot.innerHTML = '';
    const clone = sourceScene.cloneNode(true);
    clone.classList.add('is-active');
    clone.removeAttribute('data-scene');
    slot.appendChild(clone);
  });
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = scenes[current];
  const incoming = scenes[next];

  loadSceneIntoChannels(outgoing);
  gsap.set(rgbStage, { visibility: 'visible' });
  gsap.set([chR, chG, chB], { x: 0, y: 0 });
  gsap.set(scanlines, { opacity: 0 });

  const s = PEAK_SPLIT_PX;
  const t1 = SPLIT_DURATION * 0.36;
  const t2 = SPLIT_DURATION * 0.7;
  const cutAt = SPLIT_DURATION;

  const tl = gsap.timeline({
    onComplete() {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      gsap.set(rgbStage, { visibility: 'hidden' });
      gsap.set(scanlines, { opacity: 0 });
      slots.forEach((slot) => {
        slot.innerHTML = '';
      });
      current = next;
      label.textContent = LABELS[current];
      trigger.classList.toggle('is-b', current === 1);
      busy = false;
    },
  });

  // Escalating horizontal RGB separation on Scene A
  tl.to(scanlines, { opacity: SCANLINE_OPACITY, duration: 0.2, ease: 'power1.out' }, 0)
    .to(chR, { x: -s * 0.35, y: -1, duration: t1, ease: 'power2.inOut' }, 0)
    .to(chG, { x: s * 0.12, y: 1, duration: t1, ease: 'power2.inOut' }, 0)
    .to(chB, { x: s * 0.38, y: 0, duration: t1, ease: 'power2.inOut' }, 0)
    .to(chR, { x: -s * 0.72, y: JITTER_Y, duration: t2 - t1, ease: 'power2.in' }, t1)
    .to(chG, { x: s * 0.22, y: -JITTER_Y * 0.6, duration: t2 - t1, ease: 'power2.in' }, t1)
    .to(chB, { x: s * 0.78, y: 1, duration: t2 - t1, ease: 'power2.in' }, t1)
    .to(chR, { x: -s, y: -JITTER_Y, duration: cutAt - t2, ease: 'power1.in' }, t2)
    .to(chG, { x: s * 0.26, y: JITTER_Y * 0.5, duration: cutAt - t2, ease: 'power1.in' }, t2)
    .to(chB, { x: s * 1.04, y: -1, duration: cutAt - t2, ease: 'power1.in' }, t2)
    // Hard scene swap right at peak chromatic separation, inverting split direction
    .call(
      () => {
        loadSceneIntoChannels(incoming);
        gsap.set(chR, { x: s * 0.96, y: JITTER_Y });
        gsap.set(chG, { x: -s * 0.24, y: -1 });
        gsap.set(chB, { x: -s * 0.92, y: -JITTER_Y });
      },
      [],
      cutAt
    )
    // Damped horizontal convergence locking into crisp Scene B
    .to(chR, { x: -s * 0.34, y: -1, duration: LOCK_DURATION * 0.38, ease: 'power2.out' }, cutAt + 0.03)
    .to(chG, { x: s * 0.1, y: 1, duration: LOCK_DURATION * 0.38, ease: 'power2.out' }, cutAt + 0.03)
    .to(chB, { x: s * 0.36, y: 0, duration: LOCK_DURATION * 0.38, ease: 'power2.out' }, cutAt + 0.03)
    .to(chR, { x: 0, y: 0, duration: LOCK_DURATION * 0.58, ease: 'power3.out' }, cutAt + LOCK_DURATION * 0.41)
    .to(chG, { x: 0, y: 0, duration: LOCK_DURATION * 0.58, ease: 'power3.out' }, cutAt + LOCK_DURATION * 0.41)
    .to(chB, { x: 0, y: 0, duration: LOCK_DURATION * 0.58, ease: 'power3.out' }, cutAt + LOCK_DURATION * 0.41)
    .to(scanlines, { opacity: 0, duration: LOCK_DURATION * 0.45, ease: 'power2.in' }, cutAt + LOCK_DURATION * 0.52);
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
