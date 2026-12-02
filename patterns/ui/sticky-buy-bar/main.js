/**
 * Sticky buy bar that slides in from the bottom edge once the primary hero CTA scrolls
 * out of view, keeping purchase actions reachable alongside a scroll-reading hairline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 0.48; // seconds for the bar to slide into place
const LEAVE_DURATION = 0.34; // seconds for the bar to retract above the fold
const ENTER_EASE = 'power3.out';
const LEAVE_EASE = 'power2.in';
const TRIGGER_START = 'bottom top+=24'; // when the hero CTA clears the top edge
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-sticky-bar]');
const heroCta = document.querySelector('[data-hero-cta]');
const progressFill = document.querySelector('[data-bar-progress]');
const finishName = document.querySelector('[data-finish-name]');
const barFinish = document.querySelector('[data-bar-finish]');
const barCta = document.querySelector('[data-bar-cta]');
const swatches = [...document.querySelectorAll('[data-finish]')];

// Keep the bar hidden below the viewport before ScrollTrigger mounts.
gsap.set(bar, { yPercent: 110, autoAlpha: 0 });

let visible = false;
let barTween = null;

function setVisible(next) {
  if (next === visible) return;
  visible = next;
  if (barTween) barTween.kill();
  barTween = gsap.to(bar, {
    yPercent: next ? 0 : 110,
    autoAlpha: next ? 1 : 0,
    duration: next ? ENTER_DURATION : LEAVE_DURATION,
    ease: next ? ENTER_EASE : LEAVE_EASE,
  });
}

ScrollTrigger.create({
  trigger: heroCta,
  start: TRIGGER_START,
  onEnter: () => setVisible(true),
  onLeaveBack: () => setVisible(false),
});

// Subtle reading progress along the top border of the sticky bar.
ScrollTrigger.create({
  trigger: document.body,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    gsap.set(progressFill, { scaleX: self.progress });
  },
});

// Keep finish selection and bag feedback synced between the hero and sticky bar.
swatches.forEach((button) => {
  button.addEventListener('click', () => {
    swatches.forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    const chosen = button.dataset.finish;
    finishName.textContent = chosen;
    barFinish.textContent = chosen;
  });
});

let bagCount = 0;
function addToBag() {
  bagCount += 1;
  heroCta.textContent = `Added to Bag (${bagCount}) — $1,280`;
  barCta.textContent = `Added (${bagCount})`;
  gsap.fromTo(barCta, { scale: 0.94 }, { scale: 1, duration: 0.35, ease: 'back.out(2.2)' });
}

heroCta.addEventListener('click', addToBag);
barCta.addEventListener('click', addToBag);
