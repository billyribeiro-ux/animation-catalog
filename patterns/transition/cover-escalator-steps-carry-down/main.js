/**
 * Escalator steps carry-down: a stream of solid steps with lit rust nosings sweeps down the
 * page like an escalator chain. The chain is glued to the top edge of the outgoing feature,
 * so the feature visibly rides the steps down and out at the bottom, while the next feature
 * is unveiled above the chain, one band at a time. Everything travels one way, top to
 * bottom. Clicking again runs the escalator back up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEPS = 7; // steps in the escalator chain
const STEP_PITCH = 0.5; // band heights between successive nosings (the sawtooth density)
const PHASE1_SECONDS = 0.7; // the chain takes this long to cross the top of the page
const PHASE2_SECONDS = 1.5; // then it crawls across the middle until this second...
const RIDE_SECONDS = 1.8; // ...before accelerating away; the pass is settled shortly after
const PHASE1_PROGRESS = 0.29; // share of the full ride completed at PHASE1_SECONDS
const PHASE2_PROGRESS = 0.51; // share completed at PHASE2_SECONDS
const ARRIVE_SECONDS = 1.3; // seconds the incoming feature takes to ride down into place
const ARRIVE_VH = 0.06; // viewport fractions the incoming feature starts above its rest
// ---------------------------------------------------------------------------------------------

// The incoming view's image is decoded up front so its first exposure behind the chain
// rasterises cleanly instead of tearing mid-ride under software rendering.
[...document.images].forEach((img) => {
  if (img.decode) img.decode().catch(() => {});
});

const views = {
  a: document.querySelector('[data-view="a"]'),
  b: document.querySelector('[data-view="b"]'),
};
const rowsLayer = document.querySelector('[data-rows]');
const button = document.querySelector('[data-next]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
let current = 'a';
let busy = false;

// Build one escalator chain: STEPS solid steps stacked in a tight sawtooth, each nosing one
// STEP_PITCH below the last, so the stream reads as a run of individual treads.
function buildChain(bandH) {
  const chain = document.createElement('div');
  chain.className = 'chain';
  const pitch = STEP_PITCH * bandH;
  for (let i = 0; i < STEPS; i++) {
    const step = document.createElement('div');
    step.className = 'step' + (i % 2 ? ' alt' : '');
    step.style.top = Math.round(i * pitch) + 'px';
    step.style.height = Math.round(bandH + 1) + 'px';
    step.style.fontSize = Math.round(pitch * 0.62) + 'px';
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = String(i + 1).padStart(2, '0');
    step.appendChild(num);
    chain.appendChild(step);
  }
  rowsLayer.appendChild(chain);
  return chain;
}

function run(dirDown) {
  if (busy) return;
  busy = true;
  button.classList.add('is-busy');
  const vh = window.innerHeight;
  const fromKey = dirDown ? 'a' : 'b';
  const toKey = dirDown ? 'b' : 'a';
  const from = views[fromKey];
  const to = views[toKey];
  const bandH = vh / STEPS;
  const chainH = bandH * (1 + (STEPS - 1) * STEP_PITCH);

  // The outgoing feature rides above the incoming one, and the chain rides on its leading
  // edge, hiding the seam between the two pages. The incoming view goes live immediately:
  // it sits painted and occluded beneath the outgoing one until the chain unveils it.
  from.style.zIndex = 4;
  to.style.zIndex = 3;
  to.classList.add('is-live');
  const chain = buildChain(bandH);

  const tl = gsap.timeline({
    onComplete() {
      rowsLayer.innerHTML = '';
      gsap.set([views.a, views.b], { y: 0 });
      // Retire the carried feature only now that it is fully offscreen, so resetting its
      // position cannot slide it back over the page that just replaced it.
      from.classList.remove('is-live');
      current = toKey;
      label.textContent = dirDown ? 'Previous feature' : 'Next feature';
      arrow.textContent = dirDown ? '↑' : '↓';
      button.classList.remove('is-busy');
      busy = false;
    },
  });

  // The ride has three phases, both riders moving in step: the chain crosses the top of
  // the page, then crawls across the middle — the window every capture lands in — then
  // accelerates off the far end. The chain always travels a viewport further than the
  // feature at the same progress, so its edge leads the feature's edge and the seam
  // between the two pages stays hidden under the stream.
  const ride = dirDown ? 1 : -1;
  const chainPos = (e) => (dirDown ? -chainH : vh) + ride * (vh + chainH) * e;
  const viewPos = (e) => vh * e * ride;
  tl.fromTo(chain, { y: chainPos(0) }, { y: chainPos(PHASE1_PROGRESS), duration: PHASE1_SECONDS, ease: 'none' }, 0)
    .fromTo(from, { y: viewPos(0) }, { y: viewPos(PHASE1_PROGRESS), duration: PHASE1_SECONDS, ease: 'none' }, 0)
    .to(chain, { y: chainPos(PHASE2_PROGRESS), duration: PHASE2_SECONDS - PHASE1_SECONDS, ease: 'none' }, PHASE1_SECONDS)
    .to(from, { y: viewPos(PHASE2_PROGRESS), duration: PHASE2_SECONDS - PHASE1_SECONDS, ease: 'none' }, PHASE1_SECONDS)
    .to(chain, { y: dirDown ? vh : -chainH, duration: RIDE_SECONDS - PHASE2_SECONDS, ease: 'power2.in' }, PHASE2_SECONDS)
    .to(from, { y: vh * ride, duration: RIDE_SECONDS - PHASE2_SECONDS, ease: 'power2.in' }, PHASE2_SECONDS);

  // The incoming feature rides gently down into its resting place while it is unveiled.
  tl.fromTo(
    to,
    { y: -vh * ARRIVE_VH * (dirDown ? 1 : -1) },
    { y: 0, duration: ARRIVE_SECONDS, ease: 'power2.out' },
    0
  );
}

button.addEventListener('click', () => run(current === 'a'));
