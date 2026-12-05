/**
 * Lane collapse with a pile: toggling a kanban lane narrows it to a spine while its
 * cards fly into an overlapping deck at the top (Flip records positions, the lane width
 * and body height tween in lockstep); expanding fans the cards back into place.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.7; // seconds for the collapse and the pile
const PILE_H = 172; // collapsed lane body height
const STAGGER = 0.045; // seconds between cards joining the pile
// ---------------------------------------------------------------------------------------------

const lane = document.querySelector('.ideas');
const toggle = lane.querySelector('.lane-toggle');
const chevron = toggle.querySelector('svg');
const body = lane.querySelector('.lane-body');
const cards = gsap.utils.toArray('.ideas .card');
let busy = false;
let autoH = 0;

toggle.addEventListener('click', () => {
  if (busy) return;
  busy = true;

  autoH = body.offsetHeight; // natural, expanded height — kept for the re-expand
  const state = Flip.getState(cards);
  const collapsed = lane.classList.toggle('is-collapsed');

  gsap.to(chevron, { rotation: collapsed ? 180 : 0, duration: 0.55, ease: 'power2.inOut' });
  gsap.to(body, {
    height: collapsed ? PILE_H : autoH,
    duration: DURATION,
    ease: 'power3.inOut',
    onComplete: () => {
      if (!collapsed) body.style.height = '';
    },
  });
  Flip.from(state, {
    duration: DURATION,
    ease: 'power3.inOut',
    absolute: true,
    stagger: collapsed ? STAGGER : { each: STAGGER, from: 'end' },
    onComplete: () => (busy = false),
  });
});

// Board entrance.
gsap.from('.lane', { y: 16, autoAlpha: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out' });
