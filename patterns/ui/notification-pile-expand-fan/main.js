/**
 * Notification pile expand fan. Unread cards sit stacked as a pile with rotation and depth
 * offsets; clicking the pile fans them into a tidy vertical stack, each card straightening
 * and travelling to its slot on a staggered back-ease settle while the stage grows to fit.
 * Clicking again restacks the pile in reverse order.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GAP = 12; // px between fanned cards
const FAN_TIME = 1.25; // seconds per card's travel
const FAN_EASE = 'back.out(1.5)'; // settle curve when fanning out
const FAN_STAGGER = 0.1; // seconds between successive cards
const PILE_TIME = 0.7; // seconds per card's travel when restacking
const PILE_EASE = 'power3.inOut';
const PILE_STAGGER = 0.05;
const PILE_STEP_X = 12; // px of horizontal scatter in the pile
const PILE_STEP_Y = 6; // px of vertical peek per card
const PILE_ROT = 2.8; // degrees of twist per card
// ---------------------------------------------------------------------------------------------

const module = document.querySelector('[data-pile]');
const stage = document.querySelector('[data-stage]');
const hint = document.querySelector('[data-hint]');
const cards = [...stage.querySelectorAll('.notif')];
const n = cards.length;
let expanded = false;

cards.forEach((card, i) => {
  card.style.zIndex = i + 1;
  card.style.boxShadow = '0 10px 26px rgba(5, 14, 10, 0.35)';
});

const cardH = () => cards[0].offsetHeight; // layout height — untouched by the pile's rotation/scale

const pilePose = (i) => ({
  x: (i - (n - 1) / 2) * PILE_STEP_X,
  y: i * PILE_STEP_Y,
  rotation: (i - (n - 1) / 2) * PILE_ROT,
  scale: 1 - (n - 1 - i) * 0.02,
});

const fanPose = (i, h) => ({
  x: 0,
  y: i * (h + GAP),
  rotation: 0,
  scale: 1,
});

const layout = (animate) => {
  const h = cardH();
  const stageH = expanded ? 12 + n * (h + GAP) - GAP + 18 : 12 + (n - 1) * PILE_STEP_Y + h + 18;
  if (animate) {
    cards.forEach((card, i) => {
      const pose = expanded ? fanPose(i, h) : pilePose(i);
      gsap.to(card, {
        ...pose,
        duration: expanded ? FAN_TIME : PILE_TIME,
        ease: expanded ? FAN_EASE : PILE_EASE,
        delay: expanded ? i * FAN_STAGGER : (n - 1 - i) * PILE_STAGGER,
        overwrite: 'auto',
      });
    });
    gsap.to(stage, { height: stageH, duration: 0.9, ease: 'power3.inOut', overwrite: 'auto' });
  } else {
    gsap.killTweensOf([...cards, stage]);
    cards.forEach((card, i) => gsap.set(card, expanded ? fanPose(i, h) : pilePose(i)));
    gsap.set(stage, { height: stageH });
  }
};

layout(false);

module.addEventListener('click', () => {
  expanded = !expanded;
  hint.textContent = expanded ? 'Click again to stack the pile back up' : 'Click the pile to fan it out';
  layout(true);
});

window.addEventListener('resize', () => layout(false));
