/**
 * Variable Width Breathe Bar.
 * Smoothly interpolates Mona Sans across its full variable width axis (75% to 125%) and
 * coupled weight axis in a continuous breathing loop, framed by expanding caliper brackets
 * and a centered horizontal expansion bar.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 4.2; // seconds for one full condensed -> extended -> condensed breath
const MIN_WDTH = 75; // narrowest variable width value (%)
const MAX_WDTH = 125; // widest variable width value (%)
const MIN_WGHT = 340; // lighter weight when compressed
const MAX_WGHT = 880; // bolder weight when extended
const MIN_TRACK = -0.05; // em letter-spacing when compressed
const MAX_TRACK = 0.045; // em letter-spacing when extended
const WARMUP = 0.0; // seconds offset on load
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const bar = document.querySelector('[data-bar]');
const stateEl = document.querySelector('[data-state]');
const wdthEl = document.querySelector('[data-wdth]');
const wghtEl = document.querySelector('[data-wght]');

function render(now) {
  const phase = ((now + WARMUP) % CYCLE) / CYCLE;
  const breath = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);

  const wdth = MIN_WDTH + (MAX_WDTH - MIN_WDTH) * breath;
  const wght = MIN_WGHT + (MAX_WGHT - MIN_WGHT) * breath;
  const track = MIN_TRACK + (MAX_TRACK - MIN_TRACK) * breath;

  headline.style.fontVariationSettings = `'wdth' ${wdth.toFixed(2)}, 'wght' ${wght.toFixed(0)}`;
  headline.style.fontStretch = `${wdth.toFixed(1)}%`;
  headline.style.fontWeight = String(Math.round(wght));
  headline.style.letterSpacing = `${track.toFixed(4)}em`;

  const barScale = 0.24 + 0.76 * breath;
  bar.style.transform = `translateX(-50%) scaleX(${barScale.toFixed(4)})`;

  wdthEl.textContent = wdth.toFixed(1);
  wghtEl.textContent = String(Math.round(wght));
  const label = breath < 0.34 ? 'Condensed' : breath > 0.66 ? 'Extended' : 'Regular';
  stateEl.textContent = `${label} · ${Math.round(wdth)}%`;
}

document.fonts.ready.then(() => {
  render(0);
  function loop(ms) {
    render(ms / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});
