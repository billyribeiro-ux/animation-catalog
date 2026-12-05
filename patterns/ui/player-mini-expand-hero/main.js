/**
 * Player mini expand hero. Tapping the mini bar expands it into a full player while Flip
 * morphs the cover thumbnail into the hero artwork, the meta block to a centred title and
 * the controls to a full transport. Controls that only exist in the expanded state are kept
 * out of Flip's targets and faded in on the wall clock, so the morph never stomps their
 * inline styles. Tapping again runs the whole morph in reverse.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.7; // seconds for the full morph
const EASE = 'power3.inOut';
const EXTRA_DELAY = 0.75; // seconds after the tap before expanded-only controls fade in
const EXTRA_TIME = 0.55; // seconds those controls take to fade in
const SCRIM = 0.6; // backdrop opacity when open
const FILL_END = 0.35; // progress-bar position once open
// ---------------------------------------------------------------------------------------------

const player = document.querySelector('[data-player]');
const main = player.querySelector('.player-main');
const cover = player.querySelector('.cover');
const meta = player.querySelector('.meta');
const controls = player.querySelector('.controls');
const extra = player.querySelector('.player-extra');
const collapse = player.querySelector('[data-collapse]');
const skips = [...player.querySelectorAll('.ctl.skip')];
const scrim = document.querySelector('[data-scrim]');
const fill = player.querySelector('[data-fill]');
const playBtn = player.querySelector('.ctl.play');

let open = false;

const toggle = () => {
  open = !open;
  // Only elements that exist in BOTH states are Flip targets; anything that merely appears
  // in the expanded state is revealed separately below.
  const state = Flip.getState([player, main, cover, meta, controls], { props: 'borderRadius' });
  player.classList.toggle('is-open', open);
  gsap.to(scrim, { autoAlpha: open ? SCRIM : 0, duration: 0.7, ease: 'power1.out' });
  if (open) {
    gsap.fromTo(fill, { scaleX: 0.31 }, { scaleX: FILL_END, duration: 2, ease: 'none' });
  }
  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    nested: true,
  });
  const revealed = [collapse, extra, ...skips];
  if (open) {
    gsap.fromTo(revealed, { autoAlpha: 0 }, { autoAlpha: 1, duration: EXTRA_TIME, delay: EXTRA_DELAY, ease: 'power1.out', overwrite: 'auto' });
  } else {
    gsap.to(revealed, { autoAlpha: 0, duration: 0.2, ease: 'power1.in', overwrite: 'auto' });
  }
};

player.addEventListener('click', toggle);
playBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  player.classList.toggle('is-playing');
});
