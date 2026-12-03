/**
 * Chevron vertical rise: three nested upward-pointing chevron wedges sweep from bottom to
 * top—two graphic accent ribbons leading a third chevron clip-path that reveals the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // total seconds for all three nested chevrons to clear the viewport
const CHEVRON_DEPTH = 26; // vertical drop from apex to outer wings (% of viewport height)
const BAND_HEIGHT = 17; // thickness of each leading chevron band (% of viewport height)
const LAYER_LAG = 0.08; // progress offset between each nested chevron wedge
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const leadBand = document.querySelector('[data-chevron="0"]');
const midBand = document.querySelector('[data-chevron="1"]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const LABELS = ['Ascend · Issue 05', 'Ascend · Issue 04'];
const PALETTES = [
  ['#ff5a1f', '#171f36'],
  ['#3b6dff', '#261a12'],
];

let current = 0;
let busy = false;

function ribbonClip(apex) {
  const wing = apex + CHEVRON_DEPTH;
  const bottomApex = apex + BAND_HEIGHT;
  const bottomWing = wing + BAND_HEIGHT;
  return `polygon(0% ${wing}%, 50% ${apex}%, 100% ${wing}%, 100% ${bottomWing}%, 50% ${bottomApex}%, 0% ${bottomWing}%)`;
}

function revealClip(apex) {
  const wing = apex + CHEVRON_DEPTH;
  return `polygon(0% ${wing}%, 50% ${apex}%, 100% ${wing}%, 100% 100%, 0% 100%)`;
}

function mapApex(localProgress, extraTravel) {
  const start = 104;
  const end = -(CHEVRON_DEPTH + extraTravel);
  return start + (end - start) * localProgress;
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = scenes[current];
  const incoming = scenes[next];
  const [leadColor, midColor] = PALETTES[next];

  leadBand.style.background = leadColor;
  midBand.style.background = midColor;

  incoming.classList.add('is-incoming');
  gsap.set([leadBand, midBand], { visibility: 'visible' });

  const state = { t: 0 };
  const span = 1 - LAYER_LAG * 2;
  const local = (t, offset) => Math.max(0, Math.min(1, (t - offset) / span));

  const render = () => {
    const p0 = local(state.t, 0);
    const p1 = local(state.t, LAYER_LAG);
    const p2 = local(state.t, LAYER_LAG * 2);

    leadBand.style.clipPath = ribbonClip(mapApex(p0, BAND_HEIGHT + 6));
    midBand.style.clipPath = ribbonClip(mapApex(p1, BAND_HEIGHT + 6));
    incoming.style.clipPath = revealClip(mapApex(p2, 4));
  };

  render();

  gsap.to(state, {
    t: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate: render,
    onComplete() {
      outgoing.classList.remove('is-current');
      incoming.classList.remove('is-incoming');
      incoming.classList.add('is-current');
      incoming.style.clipPath = 'none';
      gsap.set([leadBand, midBand], { visibility: 'hidden' });
      current = next;
      label.textContent = LABELS[current];
      busy = false;
    },
  });
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
