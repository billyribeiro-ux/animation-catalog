/**
 * Category filter with FLIP reflow. A Flip state is taken on the whole wall, the
 * hidden class is toggled on tiles that do not match the chosen pill, and
 * Flip.from slides the survivors into their new cells while tiles leaving the
 * wall fade and shrink in place (Flip holds them in their old spots for the
 * exit) and returning tiles grow back in.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 2.2; // seconds the reflow takes
const EASE = 'power3.inOut'; // shared reflow curve
const STAGGER = 0.04; // seconds between neighbouring tiles' moves
const EXIT = 0.6; // seconds a leaving tile takes to fade and shrink
// ---------------------------------------------------------------------------------------------

const tiles = gsap.utils.toArray('.tile');
const pills = gsap.utils.toArray('.pill');
const count = document.querySelector('[data-count]');
let busy = false;

function apply(pill) {
  if (busy || pill.classList.contains('active')) return;
  busy = true;

  pills.forEach((p) => p.classList.toggle('active', p === pill));
  const state = Flip.getState(tiles);
  tiles.forEach((tile) => tile.classList.toggle('hidden', pill.dataset.cat !== 'all' && tile.dataset.cat !== pill.dataset.cat));
  const shown = tiles.filter((tile) => !tile.classList.contains('hidden'));
  count.textContent = `${String(shown.length).padStart(2, '0')} works on view — ${pill.dataset.label}`;

  Flip.from(state, {
    duration: FLIP,
    ease: EASE,
    scale: true,
    absolute: true,
    stagger: STAGGER,
    onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'power2.out' }),
    onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.9, duration: EXIT, ease: 'power2.in' }),
    onComplete() {
      busy = false;
    },
  });
}

pills.forEach((pill) => pill.addEventListener('click', () => apply(pill)));

gsap.from(tiles, { autoAlpha: 0, y: 18, duration: 0.6, ease: 'power2.out', stagger: 0.04 });
