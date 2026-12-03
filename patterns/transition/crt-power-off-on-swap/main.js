/**
 * CRT power off-on swap: collapses the outgoing view vertically into a glowing horizontal
 * scanline, pinches it to a flashing center phosphor dot, then expands the incoming scene back
 * to full height.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLLAPSE_Y_DURATION = 0.56; // seconds for the outgoing view to squash into a scanline
const COLLAPSE_X_DURATION = 0.42; // seconds for the scanline to pinch into the center dot
const DOT_HOLD = 0.24; // seconds the center phosphor dot flashes before powering back on
const EXPAND_X_DURATION = 0.36; // seconds for the incoming horizontal beam to shoot across
const EXPAND_Y_DURATION = 0.62; // seconds for the incoming view to open vertically
const LINE_SCALE_Y = 0.006; // vertical scale of the collapsed horizontal beam
// ---------------------------------------------------------------------------------------------

const monitor = document.querySelector('[data-monitor]');
const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const wash = document.querySelector('[data-wash]');
const beam = document.querySelector('[data-beam]');
const halo = document.querySelector('[data-halo]');
const dot = document.querySelector('[data-dot]');
const channelLabel = document.querySelector('[data-channel]');
const stateLabel = document.querySelector('[data-state]');
const trigger = document.querySelector('[data-trigger]');

const CHANNELS = ['CH 01 / ANALOG ARCHIVE', 'CH 02 / DIGITAL TELEMETRY'];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let currentIndex = 0;
let busy = false;

function setActiveView(index) {
  views.forEach((view, i) => {
    const active = i === index;
    view.classList.toggle('is-active', active);
    view.setAttribute('aria-hidden', String(!active));
  });
  monitor.dataset.active = String(index);
  channelLabel.textContent = CHANNELS[index];
}

function swap() {
  if (busy) return;
  const nextIndex = (currentIndex + 1) % views.length;

  if (reduced) {
    currentIndex = nextIndex;
    setActiveView(currentIndex);
    return;
  }

  busy = true;
  stateLabel.innerHTML = 'CRT DEFLECTION · <strong>CYCLING</strong>';

  const t1 = COLLAPSE_Y_DURATION;
  const t2 = t1 + COLLAPSE_X_DURATION;
  const t3 = t2 + DOT_HOLD;
  const t4 = t3 + EXPAND_X_DURATION;

  const tl = gsap.timeline({
    onComplete() {
      currentIndex = nextIndex;
      busy = false;
      stateLabel.innerHTML = 'BEAM LOCKED · <strong>ACTIVE</strong>';
      gsap.set([stage, wash, beam, halo, dot], { clearProps: 'transform,opacity' });
    },
  });

  // Phase 1: vertical collapse into a hot phosphor scanline.
  tl.to(stage, { scaleY: LINE_SCALE_Y, duration: COLLAPSE_Y_DURATION, ease: 'power3.in' }, 0)
    .to(wash, { opacity: 0.9, duration: COLLAPSE_Y_DURATION * 0.85, ease: 'power2.in' }, 0.08)
    .fromTo(beam, { opacity: 0, scaleX: 1, scaleY: 1.6 }, { opacity: 1, scaleY: 1, duration: 0.22, ease: 'power2.out' }, t1 - 0.16)
    .to(halo, { opacity: 0.7, scale: 0.85, duration: 0.35, ease: 'power2.out' }, t1 - 0.12);

  // Phase 2: horizontal pinch into a blazing center dot.
  tl.to(stage, { scaleX: 0.015, opacity: 0, duration: COLLAPSE_X_DURATION, ease: 'power3.in' }, t1)
    .to(beam, { scaleX: 0.02, duration: COLLAPSE_X_DURATION, ease: 'power3.in' }, t1)
    .fromTo(dot, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1.35, duration: 0.24, ease: 'power2.out' }, t2 - 0.14)
    .to(halo, { opacity: 1, scale: 1.2, duration: 0.24, ease: 'power2.out' }, t2 - 0.12)
    .to(beam, { opacity: 0, duration: 0.12 }, t2 - 0.06);

  // Mid-flash hold & scene swap while the tube is pinched to the center phosphor dot.
  tl.call(() => setActiveView(nextIndex), [], t2 + DOT_HOLD * 0.35)
    .to(dot, { scale: 0.9, duration: DOT_HOLD * 0.7, ease: 'sine.inOut' }, t2 + 0.05);

  // Phase 3: power-on beam shoots across horizontally, then expands vertically into scene B.
  tl.set(stage, { scaleX: 0.02, scaleY: LINE_SCALE_Y, opacity: 1 }, t3)
    .set(beam, { scaleX: 0.02, opacity: 1 }, t3)
    .to(dot, { opacity: 0, scale: 0.2, duration: 0.18, ease: 'power2.in' }, t3 + 0.04)
    .to(beam, { scaleX: 1, duration: EXPAND_X_DURATION, ease: 'power3.out' }, t3)
    .to(stage, { scaleX: 1, duration: EXPAND_X_DURATION, ease: 'power3.out' }, t3)
    .to(stage, { scaleY: 1, duration: EXPAND_Y_DURATION, ease: 'power4.out' }, t4 - 0.08)
    .to(wash, { opacity: 0, duration: EXPAND_Y_DURATION * 0.9, ease: 'power2.out' }, t4)
    .to(beam, { opacity: 0, duration: 0.28, ease: 'power2.out' }, t4 + 0.04)
    .to(halo, { opacity: 0, scale: 1.6, duration: 0.45, ease: 'power2.out' }, t4);
}

trigger.addEventListener('click', swap);
