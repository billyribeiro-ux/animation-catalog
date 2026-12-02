/**
 * Directional slices reveal transition.
 *
 * Divides the incoming view into vertical column slices that all travel in one direction (upward
 * by default) with a sequential left-to-right stagger, sweeping across the outgoing view like
 * rising architectural slats before handing off cleanly to the interactive incoming DOM.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLICE_COUNT = 7; // number of vertical columns traveling across the viewport
const SLICE_DURATION = 0.72; // seconds for one slice to complete its travel
const STAGGER = 0.068; // seconds separating each adjacent slice
const DIRECTION = 'up'; // 'up' (bottom -> top) or 'down' (top -> bottom)
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const views = [...document.querySelectorAll('[data-view]')];
const stage = document.querySelector('[data-slices]');
const button = document.querySelector('[data-switch]');
const label = document.querySelector('[data-label]');
const labels = ['Reveal Volume II', 'Reveal Volume I'];
const edgeColors = ['#c44a27', '#92d896'];

let active = 0;
let busy = false;

gsap.set(views[0], { autoAlpha: 1, zIndex: 2 });
gsap.set(views[1], { autoAlpha: 0, zIndex: 1 });

function revealBySlices(next) {
  if (busy || next === active) return;
  busy = true;

  const outgoing = views[active];
  const incoming = views[next];
  const fromY = DIRECTION === 'up' ? 104 : -104;

  stage.innerHTML = '';
  const movers = [];
  const colPct = 100 / SLICE_COUNT;

  for (let i = 0; i < SLICE_COUNT; i++) {
    const slot = document.createElement('div');
    slot.className = 'slice-slot';
    slot.style.left = `${i * colPct}%`;
    // Slight +0.8px overlap prevents sub-pixel hairlines between adjacent moving slices.
    slot.style.width = `calc(${colPct}% + 0.8px)`;

    const mover = document.createElement('div');
    mover.className = 'slice-mover';
    mover.style.setProperty('--edge-color', edgeColors[next]);

    const inner = document.createElement('div');
    inner.className = 'slice-inner';
    inner.style.left = `${-i * 100}%`;
    inner.style.width = `${SLICE_COUNT * 100}%`;

    const clone = incoming.cloneNode(true);
    clone.style.opacity = '1';
    clone.style.visibility = 'visible';
    clone.removeAttribute('aria-hidden');
    inner.appendChild(clone);

    mover.appendChild(inner);
    slot.appendChild(mover);
    stage.appendChild(slot);
    movers.push(mover);
  }

  gsap.set(movers, { yPercent: fromY });
  gsap.set(stage, { autoAlpha: 1 });
  wrap.classList.toggle('is-forest', next === 1);
  label.textContent = labels[next];

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(incoming, { autoAlpha: 1, zIndex: 2 });
      incoming.removeAttribute('aria-hidden');
      gsap.set(outgoing, { autoAlpha: 0, zIndex: 1, y: 0, scale: 1 });
      outgoing.setAttribute('aria-hidden', 'true');
      gsap.set(stage, { autoAlpha: 0 });
      stage.innerHTML = '';
      active = next;
      busy = false;
    },
  });

  // Subtle counter-drift on the outgoing view adds depth as the slices sweep upward.
  tl.to(
    outgoing,
    {
      y: DIRECTION === 'up' ? -24 : 24,
      scale: 0.985,
      duration: SLICE_DURATION + STAGGER * (SLICE_COUNT - 1),
      ease: 'power2.inOut',
    },
    0,
  ).to(
    movers,
    {
      yPercent: 0,
      duration: SLICE_DURATION,
      stagger: STAGGER,
      ease: EASE,
    },
    0,
  );
}

button.addEventListener('click', () => revealBySlices(1 - active));
