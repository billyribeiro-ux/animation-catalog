/**
 * Dominant-color tint fade.
 *
 * The photograph is sampled down to a tiny canvas and averaged into one dominant color, which
 * fills the media slot (and a caption swatch) while the page "waits". The image then fades in
 * on top of that tint, passing through tinted low-opacity states like a darkroom wash before
 * it resolves, and settles into a slow drift.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 1.35; // seconds the tint holds before the fade begins
const FADE = 1.7; // seconds for the photo to fade in over the tint
const SETTLE = 2.3; // seconds for the zoom to come to rest
const DRIFT = 10; // seconds of the slow breath after the photo lands
const SAMPLE = 24; // px of the sampling canvas used to average the color
// -----------------------------------------------------------------------------------------------

const photo = document.querySelector('.photo');
const tint = document.querySelector('[data-tint]');
const swatch = document.querySelector('[data-swatch]');
const hexEl = document.querySelector('[data-hex]');
const note = document.querySelector('[data-note]');

let dominant = [203, 185, 159]; // neutral fallback until the file is sampled

const toHex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;

function sample() {
  const c = document.createElement('canvas');
  c.width = SAMPLE;
  c.height = SAMPLE;
  const ctx = c.getContext('2d');
  const s = Math.max(SAMPLE / photo.naturalWidth, SAMPLE / photo.naturalHeight);
  const w = photo.naturalWidth * s;
  const h = photo.naturalHeight * s;
  ctx.drawImage(photo, (SAMPLE - w) / 2, (SAMPLE - h) / 2, w, h);
  const { data } = ctx.getImageData(0, 0, SAMPLE, SAMPLE);
  let r = 0;
  let g = 0;
  let b = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
  }
  const punch = (v) => Math.round(Math.min(255, Math.max(0, 128 + (v / n - 128) * 1.28)));
  dominant = [punch(r), punch(g), punch(b)];
  const rgb = `rgb(${dominant.join(',')})`;
  tint.style.background = rgb;
  swatch.style.background = rgb;
  hexEl.textContent = toHex(dominant);
}

if (photo.complete && photo.naturalWidth) {
  sample();
} else {
  photo.addEventListener('load', sample);
}

gsap.set(photo, { opacity: 0, scale: 1.06, transformOrigin: '50% 58%' });

gsap.from('[data-rise]', { y: 26, autoAlpha: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12 });

const tl = gsap.timeline();
tl.to(photo, { opacity: 1, duration: FADE, ease: 'power1.inOut' }, HOLD)
  .to(photo, { scale: 1, duration: SETTLE, ease: 'power2.out' }, HOLD)
  .to(tint, { opacity: 0, duration: FADE * 0.9, ease: 'power1.inOut' }, HOLD + 0.15)
  .add(() => {
    note.textContent = `resolving from ${toHex(dominant)}`;
  }, HOLD)
  .add(() => {
    note.textContent = 'plate resolved';
  }, HOLD + FADE + 0.2)
  .to(photo, { scale: 1.04, duration: DRIFT, ease: 'sine.inOut', yoyo: true, repeat: -1 }, HOLD + SETTLE + 0.3);

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  tl.kill();
  gsap.set(photo, { opacity: 1, scale: 1 });
  gsap.set(tint, { opacity: 0 });
  note.textContent = 'plate resolved';
}
