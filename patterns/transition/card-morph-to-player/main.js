/**
 * Row morphs into player. Clicking an episode in the queue FLIP-morphs it into a rich
 * expanded player: the artwork and headline grow with the card, the compact-only parts
 * leave and the player-only parts (description, progress, controls) enter, while the
 * sibling rows glide down to make room. Clicking the open card collapses it back.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.6; // seconds for the layout morph
const MORPH_EASE = 'power3.inOut';
const ENTER_DELAY = 0.4; // seconds before player-only parts start arriving
// ---------------------------------------------------------------------------------------------

const SELECTOR = '.episode, .episode .swap';

document.querySelectorAll('.episode').forEach((row) => {
  row.addEventListener('click', () => {
    const state = Flip.getState(SELECTOR);
    const wasOpen = row.classList.contains('is-open');
    document.querySelectorAll('.episode.is-open').forEach((other) => other.classList.remove('is-open'));
    row.classList.toggle('is-open', !wasOpen);

    Flip.from(state, {
      duration: MORPH_DURATION,
      ease: MORPH_EASE,
      nested: true,
      absolute: true,
      onEnter: (els) =>
        gsap.fromTo(els, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, delay: ENTER_DELAY, ease: 'power1.out', overwrite: true }),
      onLeave: (els) => gsap.to(els, { autoAlpha: 0, duration: 0.25, overwrite: true }),
    });
  });
});
