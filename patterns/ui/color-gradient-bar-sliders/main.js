/**
 * HSL sliders with a live preview. Each slider is a gradient bar with a thumb that follows
 * the pointer through a short quickTo ease; dragging retints the big preview swatch, the
 * saturation bar's gradient, and every readout in real time. Hue and saturation share one
 * state object, so either slider repaints the whole panel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HUE_START = 186; // initial hue, places the thumb near the bar's centre
const SAT_START = 78; // initial saturation, percent
const LIGHT = 56; // lightness, percent — fixed in this panel
const FOLLOW = 0.18; // seconds the thumb eases behind the pointer
// ---------------------------------------------------------------------------------------------

const state = { h: HUE_START, s: SAT_START, l: LIGHT };

const swatch = document.querySelector('[data-swatch]');
const hexEl = document.querySelector('[data-swatch-hex]');
const hslEl = document.querySelector('[data-swatch-hsl]');
const hueVal = document.querySelector('[data-hue-val]');
const satVal = document.querySelector('[data-sat-val]');
const hueTrack = document.querySelector('[data-slider="hue"]');
const satTrack = document.querySelector('[data-slider="sat"]');

function hslToHex(h, s, l) {
  const hn = ((h % 360) + 360) % 360;
  const sn = s / 100;
  const ln = l / 100;
  const k = (n) => (n + hn / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to255 = (x) => Math.round(255 * x).toString(16).padStart(2, '0');
  return '#' + (to255(f(0)) + to255(f(8)) + to255(f(12))).toUpperCase();
}

function paint() {
  const color = 'hsl(' + state.h + ' ' + state.s + '% ' + state.l + '%)';
  swatch.style.backgroundColor = color;
  satTrack.style.background =
    'linear-gradient(90deg, hsl(' + state.h + ' 0% ' + state.l + '%), hsl(' + state.h + ' 100% ' + state.l + '%))';
  hexEl.textContent = hslToHex(state.h, state.s, state.l);
  hslEl.textContent = 'H ' + state.h + ' · S ' + state.s + ' · L ' + state.l;
  hueVal.textContent = state.h + '°';
  satVal.textContent = state.s + '%';
}

function makeSlider(track, min, max, get, set) {
  const thumb = track.querySelector('.thumb');
  const xTo = gsap.quickTo(thumb, 'x', { duration: FOLLOW, ease: 'power3' });
  const thumbX = () => ((get() - min) / (max - min)) * track.clientWidth - thumb.offsetWidth / 2;
  let dragging = false;

  function apply(clientX) {
    const rect = track.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const value = Math.round(min + t * (max - min));
    if (value !== get()) {
      set(value);
      paint();
    }
    xTo(thumbX());
  }

  track.addEventListener('pointerdown', (event) => {
    dragging = true;
    event.preventDefault();
    apply(event.clientX);
  });
  window.addEventListener('pointermove', (event) => {
    if (dragging) apply(event.clientX);
  });
  window.addEventListener('pointerup', () => {
    dragging = false;
  });
  window.addEventListener('resize', () => xTo(thumbX()));

  gsap.set(thumb, { x: thumbX() });
}

makeSlider(
  hueTrack,
  0,
  360,
  () => state.h,
  (value) => {
    state.h = value;
  }
);
makeSlider(
  satTrack,
  0,
  100,
  () => state.s,
  (value) => {
    state.s = value;
  }
);
paint();
