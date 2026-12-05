/**
 * Position crossfade. Two photographs are stacked full-bleed; the top one is masked by a
 * linear gradient whose midpoint sits under the cursor's x-position, so the boundary is a
 * soft, feathered blend zone that slides with the pointer. The mix value glides toward the
 * pointer on a smoothed lerp, and a handle plus a readout report the current blend.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FEATHER_SHARE = 0.12; // blend zone width as a share of the deck
const FEATHER_MIN = 110; // px floor for the blend zone
const SMOOTH = 9; // 1/s glide of the crossfader toward the cursor
const MIX_MIN = 0.02; // keep a sliver of each plate always on stage
const MIX_MAX = 0.98;
// ---------------------------------------------------------------------------------------------

const deck = document.querySelector('[data-deck]');
const topPlate = document.querySelector('[data-top]');
const boundary = document.querySelector('[data-boundary]');
const readout = document.querySelector('[data-readout]');
const value = document.querySelector('[data-value]');

let mix = 0.5;
let target = 0.5;

window.addEventListener(
  'pointermove',
  (event) => {
    const share = event.clientX / Math.max(1, window.innerWidth);
    target = Math.min(MIX_MAX, Math.max(MIX_MIN, share));
  },
  { passive: true }
);

function render() {
  const width = Math.max(1, deck.clientWidth);
  const mid = mix * width;
  const half = Math.max(FEATHER_MIN, width * FEATHER_SHARE) / 2;
  const gradient =
    'linear-gradient(90deg, rgba(0,0,0,0) 0px' +
    `, rgba(0,0,0,0) ${(mid - half).toFixed(1)}px` +
    `, rgba(0,0,0,1) ${(mid + half).toFixed(1)}px` +
    ', rgba(0,0,0,1) 100%)';
  topPlate.style.webkitMaskImage = gradient;
  topPlate.style.maskImage = gradient;
  boundary.style.transform = `translateX(${mid.toFixed(1)}px)`;
  const percent = String(Math.round(mix * 100));
  value.textContent = percent;
  readout.textContent = `${percent} / ${String(100 - Math.round(mix * 100))}`;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  mix += (target - mix) * (1 - Math.exp(-dt * SMOOTH));
  render();
  requestAnimationFrame(frame);
}
render();
requestAnimationFrame(frame);
