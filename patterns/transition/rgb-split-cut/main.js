/**
 * RGB split cut view transition.
 *
 * Isolates the view into pure red, green and blue layers via SVG feColorMatrix filters composited
 * with mix-blend-mode: screen. On click, the channels tear apart horizontally and diagonally,
 * swap to the incoming view with staggered channel timing at the peak, and snap back into focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.32; // total seconds for the chromatic cut
const SPLIT_X = 76; // peak horizontal pixel shift for red (-) and blue (+) channels
const SPLIT_Y = 16; // peak vertical pixel shift between red and blue channels
const PEAK_SCALE = 1.05; // subtle lens punch at maximum chromatic separation
const CHANNEL_STAGGER = 0.11; // seconds separating R, G and B swaps across the midpoint
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const stage = document.querySelector('[data-rgb-stage]');
const channels = {
  r: document.querySelector('[data-ch="r"]'),
  g: document.querySelector('[data-ch="g"]'),
  b: document.querySelector('[data-ch="b"]'),
};
const button = document.querySelector('[data-switch]');
const label = document.querySelector('[data-label]');
const labels = ['Cut To Plate 02', 'Cut To Plate 01'];

let active = 0;
let busy = false;

gsap.set(views[0], { autoAlpha: 1, zIndex: 2 });
gsap.set(views[1], { autoAlpha: 0, zIndex: 1 });

function mountClone(slot, view) {
  slot.innerHTML = '';
  const clone = view.cloneNode(true);
  clone.style.opacity = '1';
  clone.style.visibility = 'visible';
  clone.removeAttribute('aria-hidden');
  slot.appendChild(clone);
}

function rgbCut(next) {
  if (busy || next === active) return;
  busy = true;

  const outgoing = views[active];
  const incoming = views[next];
  const rampEnd = DURATION * 0.34;
  const holdEnd = DURATION * 0.72;
  const swapCenter = DURATION * 0.56;
  const settleDur = DURATION - holdEnd;

  mountClone(channels.r, outgoing);
  mountClone(channels.g, outgoing);
  mountClone(channels.b, outgoing);

  gsap.set([channels.r, channels.g, channels.b], { x: 0, y: 0, scale: 1 });
  gsap.set(stage, { autoAlpha: 1 });
  gsap.set([outgoing, incoming], { autoAlpha: 0 });
  label.textContent = labels[next];

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(incoming, { autoAlpha: 1, zIndex: 2 });
      incoming.removeAttribute('aria-hidden');
      outgoing.setAttribute('aria-hidden', 'true');
      gsap.set(outgoing, { autoAlpha: 0, zIndex: 1 });
      gsap.set(stage, { autoAlpha: 0 });
      channels.r.innerHTML = '';
      channels.g.innerHTML = '';
      channels.b.innerHTML = '';
      active = next;
      busy = false;
    },
  });

  // Expand RGB channels apart into peak chromatic separation.
  tl.to(channels.r, { x: -SPLIT_X, y: -SPLIT_Y, scale: PEAK_SCALE, duration: rampEnd, ease: 'power2.inOut' }, 0)
    .to(channels.g, { x: 8, y: 5, scale: 1 + (PEAK_SCALE - 1) * 0.5, duration: rampEnd, ease: 'power2.inOut' }, 0)
    .to(channels.b, { x: SPLIT_X, y: SPLIT_Y, scale: PEAK_SCALE, duration: rampEnd, ease: 'power2.inOut' }, 0);

  // Sustain dramatic separation with slight drift across the channel swap plateau.
  tl.to(channels.r, { x: -SPLIT_X * 0.85, y: SPLIT_Y * 0.4, duration: holdEnd - rampEnd, ease: 'none' }, rampEnd)
    .to(channels.g, { x: -6, y: -4, duration: holdEnd - rampEnd, ease: 'none' }, rampEnd)
    .to(channels.b, { x: SPLIT_X * 0.88, y: -SPLIT_Y * 0.4, duration: holdEnd - rampEnd, ease: 'none' }, rampEnd);

  // Swap channels to the incoming view one wavelength at a time across the chromatic plateau.
  tl.call(() => mountClone(channels.r, incoming), null, swapCenter - CHANNEL_STAGGER)
    .call(() => mountClone(channels.g, incoming), null, swapCenter)
    .call(() => mountClone(channels.b, incoming), null, swapCenter + CHANNEL_STAGGER);

  // Recombine the three channels back into crisp alignment on the incoming view.
  tl.to(channels.r, { x: 0, y: 0, scale: 1, duration: settleDur, ease: 'power2.out' }, holdEnd)
    .to(channels.g, { x: 0, y: 0, scale: 1, duration: settleDur * 0.9, ease: 'power2.out' }, holdEnd)
    .to(channels.b, { x: 0, y: 0, scale: 1, duration: settleDur, ease: 'power2.out' }, holdEnd);
}

button.addEventListener('click', () => rgbCut(1 - active));
