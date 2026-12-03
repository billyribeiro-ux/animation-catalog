/**
 * Notification banner drop with an underdamped spring.
 *
 * The banner's vertical travel is evaluated from a closed-form damped harmonic oscillator
 * driven by wall-clock time so the drop, overshoot and rebound stay physically consistent
 * regardless of frame rate. The page shell shifts down in lockstep, while inner banner items
 * and the bottom progress bar follow through with GSAP.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STIFFNESS = 24; // spring tension; lower drops more lazily, higher snaps faster
const DAMPING = 2.6; // viscous friction; lower increases overshoot bounces
const MASS = 1.0; // effective mass of the banner
const SETTLE_TIME = 2.4; // seconds before the spring snaps to exact rest
const ITEM_STAGGER = 0.14; // seconds between inner banner elements entering
const BAR_DURATION = 2.1; // seconds for the bottom indicator bar to sweep across
// ---------------------------------------------------------------------------------------------

const banner = document.querySelector('[data-banner]');
const shell = document.querySelector('[data-shell]');
const trigger = document.querySelector('[data-trigger]');
const dismiss = document.querySelector('[data-dismiss]');
const bannerCta = document.querySelector('[data-banner-cta]');
const bannerItems = [...document.querySelectorAll('[data-banner-item]')];
const bar = document.querySelector('[data-bar]');
const eyebrow = document.querySelector('[data-eyebrow]');
const stateLabel = document.querySelector('[data-state-label]');
const statusNote = document.querySelector('[data-status]');
const headline = document.querySelector('[data-headline]');
const copy = document.querySelector('[data-copy]');
const nextImg = document.querySelector('[data-next-img]');
const caption = document.querySelector('[data-caption]');

const VIEWS = {
  standby: {
    label: 'Edition Queue · Standby',
    status: 'Banner retracted',
    button: 'Publish Release Notice',
    headline: 'Quiet objects, bound in linen and ink.',
    copy: 'Each quarter Atelier Kōro publishes a limited studio monograph documenting material research, ceramic glazes, and architectural joinery.',
    caption: 'Plate 01 · Paper Study',
  },
  live: {
    label: 'Broadcast Active · Issue 14',
    status: 'Spring banner open',
    button: 'Retract Notice',
    headline: 'Issue 14 is now open for studio dispatch.',
    copy: 'Four hundred thread-sewn copies printed on uncoated cotton stock, accompanied by an archival foil print and studio notes.',
    caption: 'Plate 02 · Release Edition',
  },
};

let isOpen = false;
let animStart = 0;
let fromProgress = 0;
let toProgress = 0;
let currentProgress = 0;
let bannerHeight = 84;
let animating = false;
let contentTl = null;

function springUnit(t) {
  if (t <= 0) return 0;
  if (t >= SETTLE_TIME) return 1;
  const omega = Math.sqrt(STIFFNESS / MASS);
  const zeta = DAMPING / (2 * Math.sqrt(STIFFNESS * MASS));
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega * t);
    return 1 - decay * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(wd * t));
  }
  return 1 - Math.exp(-omega * t) * (1 + omega * t);
}

function measure() {
  bannerHeight = Math.max(72, Math.round(banner.getBoundingClientRect().height));
  applyProgress(currentProgress);
}

function applyProgress(p) {
  currentProgress = p;
  const hiddenY = -(bannerHeight + 24);
  const bannerY = hiddenY + (0 - hiddenY) * p;
  const shellY = Math.max(0, bannerHeight * p);
  banner.style.transform = `translate3d(0, ${bannerY.toFixed(2)}px, 0)`;
  shell.style.transform = `translate3d(0, ${shellY.toFixed(2)}px, 0)`;
}

function updateCopy(open) {
  const view = open ? VIEWS.live : VIEWS.standby;
  eyebrow.classList.toggle('is-live', open);
  stateLabel.textContent = view.label;
  statusNote.textContent = view.status;
  trigger.textContent = view.button;
  headline.textContent = view.headline;
  copy.textContent = view.copy;
  caption.textContent = view.caption;
  banner.setAttribute('aria-hidden', open ? 'false' : 'true');
}

function toggle(nextOpen) {
  isOpen = nextOpen;
  fromProgress = currentProgress;
  toProgress = isOpen ? 1 : 0;
  animStart = performance.now();
  animating = true;

  if (contentTl) contentTl.kill();
  contentTl = gsap.timeline();

  if (isOpen) {
    gsap.set(bannerItems, { autoAlpha: 0, y: -16 });
    gsap.set(bar, { scaleX: 0 });
    contentTl
      .to(bannerItems, { autoAlpha: 1, y: 0, duration: 0.9, stagger: ITEM_STAGGER, ease: 'power2.out' }, 0.25)
      .to(bar, { scaleX: 1, duration: BAR_DURATION, ease: 'power1.inOut' }, 0.15)
      .to(nextImg, { opacity: 1, duration: 1.5, ease: 'power2.inOut' }, 0.2);
  } else {
    contentTl
      .to(bannerItems, { autoAlpha: 0, y: -10, duration: 0.45, ease: 'power2.in' }, 0)
      .to(bar, { scaleX: 0, duration: 0.5, ease: 'power2.in' }, 0)
      .to(nextImg, { opacity: 0, duration: 1.1, ease: 'power2.inOut' }, 0);
  }
  updateCopy(isOpen);
}

gsap.ticker.add(() => {
  if (!animating) return;
  const elapsed = (performance.now() - animStart) / 1000;
  const unit = springUnit(elapsed);
  applyProgress(fromProgress + (toProgress - fromProgress) * unit);
  if (elapsed >= SETTLE_TIME) {
    applyProgress(toProgress);
    animating = false;
  }
});

trigger.addEventListener('click', () => toggle(!isOpen));
dismiss.addEventListener('click', () => toggle(false));
bannerCta.addEventListener('click', (event) => {
  event.preventDefault();
  toggle(false);
});
window.addEventListener('resize', measure);

gsap.set(bannerItems, { autoAlpha: 0, y: -16 });
measure();
applyProgress(0);
