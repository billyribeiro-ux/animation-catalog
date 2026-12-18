/**
 * Power antenna seek. Clicking SEEK runs a timeline where the dial needle walks the FM band
 * while the power mast telescopes up tube by tube. The tuner rests on a weak carrier at the
 * half-mast mark, then locks a strong one: the stereo lamp lights, the signal meter fills and
 * the chrome brightens. Every readout is driven from the same timeline, so it always agrees
 * with the drawing.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAND_LOW = 88; // MHz printed at the left end of the dial
const BAND_SPAN = 16; // MHz across the dial (88 to 104)
const NEEDLE_SPAN = 414; // px the needle travels across the scale
const SCAN_STOPS = [0.07, 0.21, 0.42, 0.56]; // dial fractions the tuner pauses on while seeking
const LOCK_X = 0.656; // dial fraction of the strong carrier (98.5 MHz)
const SEG_LEN = [96, 92, 88, 82, 76]; // px length of each telescoping tube
const SEG_RUN = [[0.1, 0.45], [0.5, 0.85], [0.78, 1.14], [1.48, 1.8], [1.6, 1.98]]; // start/end s
const COLLAPSED_STUB = 12; // px of tube visible when retracted
const LOCK_AT = 1.86; // second the strong carrier locks
// ---------------------------------------------------------------------------------------------

const needle = document.querySelector('[data-needle]');
const freqEl = document.querySelector('[data-freq]');
const tagEl = document.querySelector('[data-tag]');
const meterEls = [...document.querySelectorAll('[data-meter] i')];
const stereo = document.querySelector('[data-stereo]');
const scopeBars = [...document.querySelectorAll('[data-scope] i')];
const antenna = document.querySelector('[data-antenna]');
const segEls = [...document.querySelectorAll('.seg')];
const seekBtn = document.querySelector('[data-seek]');

const tune = { x: 0 };
let barTimer = null;
let running = false;
let locked = false;

const setFreq = (x) => {
  freqEl.textContent = (BAND_LOW + x * BAND_SPAN).toFixed(1);
};
const setTag = (mode, cls) => {
  tagEl.textContent = mode;
  tagEl.className = 'tag' + (cls ? ' ' + cls : '');
};
const stopBars = () => {
  if (barTimer) {
    clearInterval(barTimer);
    barTimer = null;
  }
};
const barsIdle = () => {
  stopBars();
  scopeBars.forEach((b) => {
    b.style.height = '4px';
  });
};
const barsLocked = () => {
  stopBars();
  scopeBars.forEach((b) => {
    b.style.height = '13px';
  });
};
const barsScanning = () => {
  stopBars();
  barTimer = setInterval(() => {
    scopeBars.forEach((b) => {
      b.style.height = 6 + Math.random() * 21 + 'px';
    });
  }, 70);
};

function resetRadio() {
  gsap.set(segEls, { height: 0 });
  gsap.set(segEls[0], { height: COLLAPSED_STUB });
  gsap.set(needle, { x: 0 });
  tune.x = 0;
  antenna.classList.remove('lit');
  meterEls.forEach((m) => m.classList.remove('on'));
  stereo.classList.remove('on');
  setFreq(0);
  setTag('READY');
  barsIdle();
}

function lockIn() {
  setTag('STEREO', 'stereo');
  stereo.classList.add('on');
  antenna.classList.add('lit');
  barsLocked();
}

function onSeek() {
  if (running) return;
  if (locked) {
    resetRadio();
    locked = false;
  }
  running = true;
  setTag('SCAN');
  barsScanning();

  const tl = gsap.timeline({
    onComplete() {
      running = false;
      locked = true;
    },
  });
  tl.eventCallback('onUpdate', () => {
    setFreq(tune.x);
    gsap.set(needle, { x: tune.x * NEEDLE_SPAN });
  });

  // The needle walks the band: static, static, a weak carrier it rests on, then the lock.
  tl.to(tune, { x: SCAN_STOPS[0], duration: 0.22, ease: 'power1.inOut' }, 0.05)
    .to(tune, { x: SCAN_STOPS[1], duration: 0.2, ease: 'power1.inOut' }, 0.32)
    .to(tune, { x: SCAN_STOPS[2], duration: 0.23, ease: 'power1.inOut' }, 0.55)
    .call(() => setTag('WEAK', 'weak'), null, 0.82)
    .to(tune, { x: SCAN_STOPS[3], duration: 0.16, ease: 'power1.inOut' }, 1.48)
    .call(() => setTag('SCAN'), null, 1.46)
    .to(tune, { x: LOCK_X, duration: 0.18, ease: 'power1.out' }, 1.68)
    .call(lockIn, null, LOCK_AT);

  // The mast telescopes tube by tube; the signal meter fills as each tube seats.
  SEG_RUN.forEach(([a, b], i) => {
    tl.to(segEls[i], { height: SEG_LEN[i], duration: b - a, ease: 'power2.out' }, a);
    tl.call(() => meterEls[i].classList.add('on'), null, (a + b) / 2);
  });
}

seekBtn.addEventListener('click', onSeek);
resetRadio();
