/**
 * Toggle changing color as it switches.
 *
 * A single progress driver interpolates through a three-stop chromatic palette (dusk indigo ->
 * electric violet -> solar coral-amber) so the track, glowing thumb core, swatch and ambient
 * backdrop morph vividly across the switch travel rather than fading through muddy grey.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.8; // seconds for the thumb and color morph to traverse
const EASE = 'power1.inOut'; // smooth symmetrical curve keeping the violet midpoint prominent
const PALETTE = ['#2d3e7c', '#9b3cf0', '#ff6b2b']; // off -> mid-transition -> on
const KELVIN_MIN = 2700; // color temperature at OFF
const KELVIN_MAX = 5600; // color temperature at ON
// ---------------------------------------------------------------------------------------------

const toggle = document.querySelector('[data-toggle]');
const thumb = document.querySelector('[data-thumb]');
const core = document.querySelector('[data-core]');
const ambient = document.querySelector('[data-ambient]');
const pin = document.querySelector('[data-pin]');
const swatch = document.querySelector('[data-swatch]');
const hexEl = document.querySelector('[data-hex]');
const kelvinEl = document.querySelector('[data-kelvin]');
const stateEl = document.querySelector('[data-state]');

const colorAt = gsap.utils.interpolate(PALETTE);
const state = { t: 0 };
let active = false;

function parseRgb(colorStr) {
  const hexMatch = colorStr.trim().match(/^#([0-9a-f]{6})$/i);
  if (hexMatch) {
    const num = parseInt(hexMatch[1], 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
  const parts = colorStr.match(/\d+/g);
  if (parts && parts.length >= 3) {
    return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
  }
  return [45, 62, 124];
}

function toHex([r, g, b]) {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function applyProgress(t) {
  const travel = toggle.clientWidth - thumb.offsetWidth - 24;
  const color = colorAt(t);
  const rgbArr = parseRgb(color);
  const rgb = `${rgbArr[0]}, ${rgbArr[1]}, ${rgbArr[2]}`;

  gsap.set(thumb, { x: travel * t, rotation: t * 180 });
  toggle.style.background = color;
  toggle.style.boxShadow = `inset 0 4px 16px rgba(0, 0, 0, 0.3), 0 18px 48px rgba(${rgb}, 0.52)`;
  core.style.background = color;
  core.style.boxShadow = `0 0 22px rgba(${rgb}, 0.85)`;
  ambient.style.background = `radial-gradient(64% 66% at ${62 - t * 12}% 50%, rgba(${rgb}, ${0.34 + t * 0.14}), transparent 72%)`;
  swatch.style.background = color;
  pin.style.left = `${t * 100}%`;
  pin.style.borderColor = color;

  const kelvin = Math.round(KELVIN_MIN + (KELVIN_MAX - KELVIN_MIN) * t);
  const label = t < 0.25 ? 'DUSK INDIGO' : t < 0.75 ? 'MORPH VIOLET' : 'SOLAR AMBER';
  kelvinEl.textContent = `${kelvin} K`;
  hexEl.textContent = `${toHex(rgbArr)} · ${label}`;
  stateEl.textContent = t < 0.15 ? 'SCENE OFF' : t < 0.85 ? 'MORPHING' : 'SOLAR ACTIVE';
}

applyProgress(0);

toggle.addEventListener('click', () => {
  active = !active;
  toggle.setAttribute('aria-pressed', String(active));

  gsap.to(state, {
    t: active ? 1 : 0,
    duration: DURATION,
    ease: EASE,
    overwrite: true,
    onUpdate: () => applyProgress(state.t),
  });
});

window.addEventListener('resize', () => applyProgress(state.t));
