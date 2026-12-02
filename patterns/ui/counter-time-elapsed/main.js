/**
 * Elapsed time counter with rolling odometer digit reels and a 60-tick minute sweep.
 *
 * Each decimal place lives inside a clipped 1-line window containing an 11-row strip (0..9
 * plus a trailing 0 for seamless 9->0 forward wrap). Wall-clock elapsed time drives GSAP
 * reel rolls on every digit change, seeded just before a minute boundary so a cascading
 * rollover is immediately visible.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const INITIAL_ELAPSED_SEC = 142 * 86400 + 8 * 3600 + 47 * 60 + 58.3; // starting uptime in seconds
const ROLL_DURATION = 0.34; // seconds for a major digit reel (d/h/m/s) to roll
const TENTHS_DURATION = 0.08; // seconds for the tenths reel to step
const ROLL_EASE = 'power3.out'; // easing curve for digit rolls
const TICK_COUNT = 60; // ticks across the minute sweep bar
// ---------------------------------------------------------------------------------------------

const UNIT_SPECS = [
  { key: 'days', digits: 3 },
  { key: 'hours', digits: 2 },
  { key: 'minutes', digits: 2 },
  { key: 'seconds', digits: 2 },
  { key: 'tenths', digits: 1 },
];

const reels = {};

function createDigitReel(duration) {
  const win = document.createElement('div');
  win.className = 'digit-window';
  const strip = document.createElement('div');
  strip.className = 'digit-strip';
  for (let i = 0; i <= 10; i++) {
    const span = document.createElement('span');
    span.textContent = String(i % 10);
    strip.appendChild(span);
  }
  win.appendChild(strip);

  const stepPct = 100 / 11;
  let value = -1;

  return {
    el: win,
    set(nextDigit, instant = false) {
      if (nextDigit === value) return;
      const prev = value;
      value = nextDigit;

      if (instant || prev < 0) {
        gsap.killTweensOf(strip);
        gsap.set(strip, { yPercent: -nextDigit * stepPct });
        return;
      }

      // Forward wrap 9 -> 0 rolls onto the 11th slot (duplicate 0), then resets cleanly to 0.
      if (prev === 9 && nextDigit === 0) {
        gsap.killTweensOf(strip);
        gsap.to(strip, {
          yPercent: -10 * stepPct,
          duration,
          ease: ROLL_EASE,
          onComplete() {
            gsap.set(strip, { yPercent: 0 });
          },
        });
      } else {
        gsap.to(strip, {
          yPercent: -nextDigit * stepPct,
          duration,
          ease: ROLL_EASE,
          overwrite: true,
        });
      }
    },
  };
}

UNIT_SPECS.forEach(({ key, digits }) => {
  const wrap = document.querySelector(`[data-unit="${key}"]`);
  const dur = key === 'tenths' ? TENTHS_DURATION : ROLL_DURATION;
  reels[key] = [];
  for (let i = 0; i < digits; i++) {
    const reel = createDigitReel(dur);
    wrap.appendChild(reel.el);
    reels[key].push(reel);
  }
});

// Build the 60-tick minute sweep bar.
const tickBar = document.querySelector('[data-tick-bar]');
const ticks = [];
for (let i = 0; i < TICK_COUNT; i++) {
  const el = document.createElement('div');
  el.className = `tick${i % 5 === 0 ? ' major' : ''}`;
  tickBar.appendChild(el);
  ticks.push(el);
}

const sweepReadout = document.querySelector('[data-sweep-readout]');
const totalSecEl = document.querySelector('[data-total-sec]');
const beatsEl = document.querySelector('[data-beats]');
const pulseDot = document.querySelector('[data-pulse]');
const toggleBtn = document.querySelector('[data-toggle]');
const rolloverBtn = document.querySelector('[data-rollover]');

let elapsed = INITIAL_ELAPSED_SEC;
let paused = false;
let lastNow = performance.now();

function renderTime(secTotal, instant = false) {
  const whole = Math.floor(secTotal);
  const tenths = Math.floor((secTotal - whole) * 10);
  const days = Math.floor(whole / 86400);
  const hours = Math.floor((whole % 86400) / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;

  const setGroup = (key, num, pad) => {
    const str = String(num).padStart(pad, '0');
    reels[key].forEach((reel, i) => reel.set(Number(str[i]), instant));
  };

  setGroup('days', days, 3);
  setGroup('hours', hours, 2);
  setGroup('minutes', minutes, 2);
  setGroup('seconds', seconds, 2);
  setGroup('tenths', tenths, 1);

  const secInMinute = seconds + tenths / 10;
  const activeTick = Math.min(TICK_COUNT - 1, Math.floor(secInMinute));
  for (let i = 0; i < TICK_COUNT; i++) {
    ticks[i].classList.toggle('is-lit', i <= activeTick);
    ticks[i].classList.toggle('is-head', i === activeTick);
  }

  sweepReadout.textContent = `${secInMinute.toFixed(1).padStart(4, '0')} / 60.0 s`;
  totalSecEl.textContent = `${secTotal.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
  beatsEl.textContent = Math.floor(secTotal * 0.5).toLocaleString('en-US');
}

// Render initial frame synchronously before starting the live clock.
renderTime(elapsed, true);

gsap.to(pulseDot, {
  scale: 1.35,
  opacity: 0.45,
  duration: 0.5,
  repeat: -1,
  yoyo: true,
  ease: 'sine.inOut',
});

function tick(now) {
  const dt = Math.max(0, (now - lastNow) / 1000);
  lastNow = now;
  if (!paused) {
    elapsed += dt;
    renderTime(elapsed, false);
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);

toggleBtn.addEventListener('click', () => {
  paused = !paused;
  toggleBtn.textContent = paused ? 'Resume' : 'Pause';
});

rolloverBtn.addEventListener('click', () => {
  elapsed = Math.floor(elapsed / 60) * 60 + 58.2;
  renderTime(elapsed, true);
});
