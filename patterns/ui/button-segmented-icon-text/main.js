/**
 * Button segmented icon to text.
 *
 * Clicking any icon button in the segmented dock captures the layout of every segment and the
 * dock container with GSAP Flip, expands the chosen button to show its icon and label side by
 * side, collapses the previous one back to an icon, and smoothly glides all siblings into place.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 1.4; // seconds for the segment width and sibling reflow
const EXPAND_EASE = 'power3.inOut'; // smooth curve visible mid-flight
const LABEL_DELAY = 0.42; // seconds before the newly revealed label slides in
const LABEL_DURATION = 0.65; // seconds for the label fade and slide
// ---------------------------------------------------------------------------------------------

const dock = document.querySelector('.segmented-dock');
const buttons = [...document.querySelectorAll('[data-seg]')];
const busLabel = document.querySelector('[data-bus-label]');
const busDetail = document.querySelector('[data-bus-detail]');

let activeButton = buttons.find((btn) => btn.classList.contains('is-expanded')) || buttons[0];
let activeTl = null;

function selectSegment(nextButton) {
  if (nextButton === activeButton) return;
  if (activeTl) activeTl.kill();

  const targets = [dock, ...buttons];
  const state = Flip.getState(targets, {
    props: 'backgroundColor,borderColor,color,boxShadow',
  });

  activeButton.classList.remove('is-expanded');
  nextButton.classList.add('is-expanded');
  activeButton = nextButton;

  const textEl = nextButton.querySelector('.seg-text');
  gsap.set(textEl, { autoAlpha: 0, x: -12 });

  const tl = gsap.timeline();
  activeTl = tl;

  tl.add(
    Flip.from(state, {
      duration: EXPAND_DURATION,
      ease: EXPAND_EASE,
      scale: false,
      prune: true,
    }),
    0,
  );

  tl.to(
    textEl,
    {
      autoAlpha: 1,
      x: 0,
      duration: LABEL_DURATION,
      ease: 'power3.out',
    },
    LABEL_DELAY,
  );

  tl.to(
    [busLabel, busDetail],
    {
      autoAlpha: 0,
      y: -6,
      duration: 0.28,
      ease: 'power2.in',
      onComplete() {
        busLabel.textContent = nextButton.dataset.label;
        busDetail.textContent = nextButton.dataset.detail;
      },
    },
    0.2,
  );

  tl.fromTo(
    [busLabel, busDetail],
    { autoAlpha: 0, y: 8 },
    { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power3.out', stagger: 0.06 },
    0.55,
  );
}

buttons.forEach((button) => {
  button.addEventListener('click', () => selectSegment(button));
});
