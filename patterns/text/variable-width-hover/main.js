/**
 * Variable width hover: hovering or focusing an editorial index row interpolates Mona Sans's
 * real `wdth` variable axis from condensed (75) to extended (125) alongside a subtle weight lift.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIDTH_REST = 75; // condensed resting wdth axis value (Mona Sans min: 75)
const WIDTH_HOVER = 125; // extended hovered wdth axis value (Mona Sans max: 125)
const WEIGHT_REST = 420; // resting wght axis value
const WEIGHT_HOVER = 640; // slightly bolder wght on hover for crisp presence
const EXPAND_DURATION = 1.05; // seconds to expand from condensed to extended
const CONTRACT_DURATION = 0.65; // seconds to return to condensed on leave
const EASE_IN = 'power2.inOut';
const EASE_OUT = 'power3.out';
// ---------------------------------------------------------------------------------------------

const directory = document.querySelector('[data-directory]');
const entries = [...document.querySelectorAll('[data-entry]')];
const statusEl = document.querySelector('[data-status]');
const axisEl = document.querySelector('[data-axis]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let activeEntry = null;

function formatStatus(w) {
  const rounded = Math.round(w);
  const label = rounded < 92 ? 'CONDENSED' : rounded < 112 ? 'EXPANDING' : 'EXTENDED';
  return `WDTH ${String(rounded).padStart(3, '0')} — ${label}`;
}

entries.forEach((entry) => {
  const titleEl = entry.querySelector('[data-title]');
  const fillEl = entry.querySelector('[data-fill]');
  const valEl = entry.querySelector('[data-val]');

  const state = {
    wdth: WIDTH_REST,
    wght: WEIGHT_REST,
    ratio: 0,
  };

  function apply() {
    const w = state.wdth;
    const wt = state.wght;
    titleEl.style.fontVariationSettings = `"wdth" ${w.toFixed(1)}, "wght" ${wt.toFixed(0)}`;
    titleEl.style.fontStretch = `${w.toFixed(1)}%`;
    gsap.set(fillEl, { scaleX: state.ratio });
    valEl.textContent = `wdth ${String(Math.round(w)).padStart(3, '0')}`;

    if (activeEntry === entry) {
      statusEl.textContent = formatStatus(w);
      axisEl.textContent = `font-variation-settings: "wdth" ${Math.round(w)}, "wght" ${Math.round(wt)}`;
    }
  }

  function activate() {
    activeEntry = entry;
    directory.classList.add('has-active');
    entries.forEach((item) => item.classList.toggle('is-active', item === entry));

    gsap.to(state, {
      wdth: WIDTH_HOVER,
      wght: WEIGHT_HOVER,
      ratio: 1,
      duration: reduced ? 0.01 : EXPAND_DURATION,
      ease: EASE_IN,
      overwrite: 'auto',
      onUpdate: apply,
    });
  }

  function deactivate() {
    entry.classList.remove('is-active');
    if (activeEntry === entry) {
      activeEntry = null;
      directory.classList.remove('has-active');
      statusEl.textContent = formatStatus(WIDTH_REST);
      axisEl.textContent = `font-variation-settings: "wdth" ${WIDTH_REST}, "wght" ${WEIGHT_REST}`;
    }

    gsap.to(state, {
      wdth: WIDTH_REST,
      wght: WEIGHT_REST,
      ratio: 0,
      duration: reduced ? 0.01 : CONTRACT_DURATION,
      ease: EASE_OUT,
      overwrite: 'auto',
      onUpdate: apply,
    });
  }

  apply();
  entry.addEventListener('pointerenter', activate);
  entry.addEventListener('pointerleave', deactivate);
  entry.addEventListener('focus', activate);
  entry.addEventListener('blur', deactivate);
});
