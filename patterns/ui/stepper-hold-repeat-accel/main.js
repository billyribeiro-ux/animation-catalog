/**
 * Hold-to-repeat stepper. A press ticks once, then after a short delay a repeat loop starts
 * whose interval eases from 190 ms down to 45 ms, so the odometer digits roll faster and
 * faster while the button is held; releasing hands the loop to a decay phase that stretches
 * the interval back out before it stops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRICE = 38;
const MIN_QTY = 1;
const MAX_QTY = 999;
const INITIAL_DELAY = 0.3; // seconds held before the repeat starts
const START_INTERVAL = 0.19; // seconds between ticks when the repeat begins
const MIN_INTERVAL = 0.045; // fastest tick interval
const RAMP = 1.6; // seconds from slow to fast
const DECAY = 0.75; // seconds from fast back to slow after release
// ---------------------------------------------------------------------------------------------

const digits = [...document.querySelectorAll('.digit')].map((el) => {
  const strip = el.querySelector('[data-strip]');
  for (let d = 0; d <= 10; d++) {
    const b = document.createElement('b');
    b.textContent = String(d % 10);
    strip.appendChild(b);
  }
  return { strip, cur: 0 };
});
const rateFill = document.querySelector('[data-rate-fill]');
const rateText = document.querySelector('[data-rate-text]');
const subtotal = document.querySelector('[data-subtotal]');
const plusBtn = document.querySelector('[data-plus]');
const minusBtn = document.querySelector('[data-minus]');

const state = { qty: 1 };
const at = (i) => -(i / 11) * 100; // strip holds digits 0..9 plus a trailing 0

function setCol(col, d, instant) {
  if (d === col.cur) return;
  const from = col.cur;
  col.cur = d;
  gsap.killTweensOf(col.strip);
  if (instant) {
    gsap.set(col.strip, { yPercent: at(d) });
  } else if (from === 9 && d === 0) {
    // roll through the trailing 0, then jump invisibly back to the real one
    gsap.timeline()
      .to(col.strip, { yPercent: at(10), duration: 0.16, ease: 'power2.in' })
      .set(col.strip, { yPercent: 0 });
  } else if (from === 0 && d === 9) {
    gsap.fromTo(col.strip, { yPercent: at(0) }, { yPercent: at(9), duration: 0.34, ease: 'power3.out' });
  } else {
    gsap.fromTo(col.strip, { yPercent: at(from) }, { yPercent: at(d), duration: 0.3, ease: 'power3.out' });
  }
}

function render(instant) {
  const str = String(state.qty).padStart(3, '0');
  digits.forEach((col, i) => setCol(col, Number(str[i]), instant));
  subtotal.textContent = `£${(state.qty * PRICE).toFixed(2)}`;
}
render(true);

function pulse(btn) {
  gsap.fromTo(btn, { scale: 0.88 }, { scale: 1, duration: 0.18, ease: 'power2.out', overwrite: true });
}

function setRate(interval) {
  if (interval == null) {
    rateFill.style.transform = 'scaleX(0)';
    rateText.textContent = 'hold to repeat';
    return;
  }
  rateFill.style.transform = `scaleX(${((START_INTERVAL - interval) / (START_INTERVAL - MIN_INTERVAL)).toFixed(3)})`;
  rateText.textContent = `${(1 / interval).toFixed(1)} ticks/s`;
}

const hold = { phase: 'idle', dir: 0, t0: 0, decayT0: 0, lastTick: 0, btn: null };

function tick(dir) {
  pulse(dir > 0 ? plusBtn : minusBtn);
  const next = Math.max(MIN_QTY, Math.min(MAX_QTY, state.qty + dir));
  if (next === state.qty) {
    stopHold();
    return;
  }
  state.qty = next;
  render(false);
}

function startHold(dir, btn) {
  if (hold.phase !== 'idle') return;
  hold.phase = 'delay';
  hold.dir = dir;
  hold.btn = btn;
  hold.t0 = gsap.ticker.time;
  hold.lastTick = gsap.ticker.time;
  btn.classList.add('pressed');
  tick(dir); // one tick immediately, like a first click
}

function stopHold() {
  if (hold.btn) hold.btn.classList.remove('pressed');
  hold.phase = 'idle';
  hold.btn = null;
  setRate(null);
}

function rampInterval(heldFor) {
  const x = Math.min(1, heldFor / RAMP);
  const eased = 1 - (1 - x) * (1 - x);
  return START_INTERVAL + (MIN_INTERVAL - START_INTERVAL) * eased;
}

gsap.ticker.add(() => {
  const now = gsap.ticker.time;
  if (hold.phase === 'delay') {
    if (now - hold.t0 >= INITIAL_DELAY) {
      hold.phase = 'ramp';
      hold.t0 = now;
      hold.lastTick = now - START_INTERVAL; // fire the first repeat tick right away
    }
  } else if (hold.phase === 'ramp') {
    const interval = rampInterval(now - hold.t0);
    setRate(interval);
    let guard = 0;
    while (now - hold.lastTick >= interval && guard < 40) {
      hold.lastTick += interval;
      tick(hold.dir);
      guard++;
      if (hold.phase !== 'ramp') break;
    }
  } else if (hold.phase === 'decay') {
    const x = Math.min(1, (now - hold.decayT0) / DECAY);
    const eased = x * x * (3 - 2 * x);
    const interval = MIN_INTERVAL + (START_INTERVAL - MIN_INTERVAL) * eased;
    setRate(interval);
    let guard = 0;
    while (now - hold.lastTick >= interval && guard < 40) {
      hold.lastTick += interval;
      tick(hold.dir);
      guard++;
      if (hold.phase !== 'decay') break;
    }
    if (hold.phase === 'decay' && x >= 1) stopHold();
  }
});

plusBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  startHold(1, plusBtn);
});
minusBtn.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  startHold(-1, minusBtn);
});

function onRelease() {
  if (hold.phase === 'delay') {
    stopHold();
  } else if (hold.phase === 'ramp') {
    hold.phase = 'decay';
    hold.decayT0 = gsap.ticker.time;
    hold.lastTick = Math.min(hold.lastTick, gsap.ticker.time);
  }
}
window.addEventListener('pointerup', onRelease);
window.addEventListener('pointercancel', onRelease);
