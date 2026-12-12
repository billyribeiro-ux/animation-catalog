/**
 * Mission-control countdown. The T-minus clock runs on flickering amber lamps, a HOLD
 * panel slams over the frozen readout and blinks, then the hold releases: the clock
 * tumbles through the last seconds to a green GO lamp, a liftoff stamp lands and the
 * clock counts T-plus before the console resets. All state changes are GSAP tweens and
 * class flips — no CSS transitions or keyframes, so the compositor never drops a layer.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const T0 = 10; // seconds the countdown starts from
const HOLD_AT = 8; // T-minus value the clock freezes at
const HOLD_FOR = 2.0; // seconds the HOLD panel stays on
const TUMBLE = 0.85; // seconds to fall from the hold to T-zero
const GO_FOR = 1.4; // seconds the GO lamp holds before the liftoff count
const LIFT_RUN = 2.4; // seconds the T+ clock counts after liftoff
const BLINK = 0.65; // seconds per half-cycle of the HOLD blink
const PULSE = 0.65; // seconds per half-cycle of the GO lamp pulse
// ---------------------------------------------------------------------------------------------

const root = document.querySelector('[data-console]');
const clockEl = document.querySelector('[data-clock]');
const gmtEl = document.querySelector('[data-gmt]');
const banner = document.querySelector('.banner');
const goEl = document.querySelector('.go-pill');
const stampEl = document.querySelector('.stamp');
const lamps = [...document.querySelectorAll('.lamp')];

const state = { s: T0, plus: false, idle: 0 };
const paint = () => {
  clockEl.textContent = `T${state.plus ? '+' : '-'}00:00:${String(Math.max(0, Math.round(state.s))).padStart(2, '0')}`;
};
paint();

let blinkTween = null;
let pulseTween = null;

const showHold = () => {
  root.classList.add('hold');
  gsap.killTweensOf(banner);
  gsap.set(banner, { autoAlpha: 1, scale: 1 });
  gsap.from(banner, { scale: 1.18, duration: 0.32, ease: 'back.out(2)' });
  blinkTween = gsap.to(banner, { opacity: 0.6, duration: BLINK, delay: 0.45, repeat: -1, yoyo: true, ease: 'sine.inOut' });
};
const releaseHold = () => {
  root.classList.remove('hold');
  if (blinkTween) blinkTween.kill();
  gsap.killTweensOf(banner);
  gsap.set(banner, { autoAlpha: 0 });
};
const showGo = () => {
  root.classList.remove('urgent');
  root.classList.add('go');
  paint();
  gsap.killTweensOf(goEl);
  gsap.fromTo(goEl, { autoAlpha: 1, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' });
  pulseTween = gsap.to(goEl, { opacity: 0.72, duration: PULSE, delay: 0.4, repeat: -1, yoyo: true, ease: 'sine.inOut' });
};
const showLift = () => {
  state.plus = true;
  root.classList.add('lift');
  paint();
  gsap.killTweensOf(stampEl);
  gsap.fromTo(stampEl, { autoAlpha: 0, scale: 1.4 }, { autoAlpha: 1, scale: 1, duration: 0.25, ease: 'power3.out' });
};
const resetAll = () => {
  root.classList.remove('go', 'lift', 'urgent', 'hold');
  if (pulseTween) pulseTween.kill();
  gsap.killTweensOf([goEl, banner, stampEl]);
  gsap.set(goEl, { autoAlpha: 0 });
  gsap.set(stampEl, { autoAlpha: 0 });
  gsap.set(banner, { autoAlpha: 0 });
  state.plus = false;
  state.s = T0;
  paint();
};

const T = {
  hold: T0 - HOLD_AT,
  tumble: T0 - HOLD_AT + HOLD_FOR,
  go: T0 - HOLD_AT + HOLD_FOR + TUMBLE,
  lift: T0 - HOLD_AT + HOLD_FOR + TUMBLE + GO_FOR,
  end: T0 - HOLD_AT + HOLD_FOR + TUMBLE + GO_FOR + LIFT_RUN,
};

const tl = gsap.timeline({ repeat: -1 });
tl.to(state, { s: HOLD_AT, duration: T0 - HOLD_AT, ease: 'none', onUpdate: paint }, 0);
tl.call(showHold, null, T.hold);
tl.to(state, { idle: 1, duration: HOLD_FOR, ease: 'none' }, T.hold);
tl.call(releaseHold, null, T.tumble);
tl.to(state, { s: 0, duration: TUMBLE, ease: 'power2.in', onUpdate: paint }, T.tumble);
tl.call(showGo, null, T.go);
tl.to(state, { idle: 1, duration: GO_FOR, ease: 'none' }, T.go);
tl.call(showLift, null, T.lift);
tl.to(state, { s: Math.round(LIFT_RUN), duration: LIFT_RUN, ease: 'none', onUpdate: paint }, T.lift);
tl.call(resetAll, null, T.end);
tl.to(state, { idle: 1, duration: 1.55, ease: 'none' }, T.end);

// GMT wall clock in the header.
let acc = 0;
gsap.ticker.add((time, deltaMs) => {
  acc += deltaMs;
  if (acc > 250) {
    acc = 0;
    gmtEl.textContent = new Date().toTimeString().slice(0, 8);
  }
});

// Lamps flicker while the countdown runs; they hold steady through HOLD and GO.
setInterval(() => {
  if (root.classList.contains('hold') || root.classList.contains('go')) return;
  const lamp = lamps[Math.floor(Math.random() * lamps.length)];
  lamp.classList.add('dim');
  setTimeout(() => lamp.classList.remove('dim'), 130);
}, 240);
