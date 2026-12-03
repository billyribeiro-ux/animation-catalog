/**
 * Accordion animating height to auto between items.
 *
 * Each panel measures its true natural height just before animating, transitions smoothly in
 * pixels from its current rendered height, and restores height: 'auto' on completion so text
 * wraps cleanly on resize.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.4; // seconds for height collapse and expand
const EASE = 'sine.inOut';
const CONTENT_STAGGER = 0.16; // seconds between inner content blocks settling
const SINGLE_OPEN = true; // collapse open siblings when expanding another item
// ---------------------------------------------------------------------------------------------

const CAPTIONS = [
  'Daylight Envelopes — South Elevation',
  'Acoustic Timber Vaults — Reading Hall',
  'Thermal Basalt Courtyard — West Cloister',
  'Cantilevered Roof Canopy — North Threshold',
];

const items = [...document.querySelectorAll('[data-acc-item]')];
const plates = [...document.querySelectorAll('[data-plate]')];
const captionEl = document.querySelector('[data-plate-caption]');
const indexEl = document.querySelector('[data-plate-index]');

let activeIndex = 0;

// Set initial icon rotation on the open item without animation.
items.forEach((item, index) => {
  const icon = item.querySelector('.acc-icon');
  const open = index === activeIndex;
  gsap.set(icon, { rotation: open ? 45 : 0 });
});

function measureNaturalHeight(panel) {
  const current = panel.offsetHeight;
  gsap.set(panel, { height: 'auto' });
  const target = panel.offsetHeight;
  gsap.set(panel, { height: current });
  return { current, target };
}

function collapseItem(item) {
  const panel = item.querySelector('[data-acc-panel]');
  const trigger = item.querySelector('.acc-trigger');
  const icon = item.querySelector('.acc-icon');
  const blocks = item.querySelectorAll('[data-acc-block]');

  gsap.killTweensOf([panel, icon, ...blocks]);
  item.classList.remove('is-open');
  trigger.setAttribute('aria-expanded', 'false');

  const currentHeight = panel.offsetHeight;
  gsap.fromTo(
    panel,
    { height: currentHeight },
    { height: 0, duration: DURATION, ease: EASE }
  );
  gsap.to(icon, { rotation: 0, duration: DURATION * 0.85, ease: EASE });
  gsap.to(blocks, {
    opacity: 0,
    y: -6,
    duration: DURATION * 0.88,
    ease: 'power1.in',
  });
}

function expandItem(item, index) {
  const panel = item.querySelector('[data-acc-panel]');
  const trigger = item.querySelector('.acc-trigger');
  const icon = item.querySelector('.acc-icon');
  const blocks = item.querySelectorAll('[data-acc-block]');

  gsap.killTweensOf([panel, icon, ...blocks]);
  item.classList.add('is-open');
  trigger.setAttribute('aria-expanded', 'true');

  const { current, target } = measureNaturalHeight(panel);

  gsap.fromTo(
    panel,
    { height: current },
    {
      height: target,
      duration: DURATION,
      ease: EASE,
      onComplete() {
        gsap.set(panel, { height: 'auto' });
      },
    }
  );
  gsap.to(icon, { rotation: 45, duration: DURATION * 0.85, ease: EASE });
  gsap.fromTo(
    blocks,
    { opacity: 0.1, y: 18 },
    {
      opacity: 1,
      y: 0,
      duration: DURATION * 0.78,
      delay: DURATION * 0.12,
      stagger: CONTENT_STAGGER,
      ease: 'sine.out',
    }
  );

  switchPlate(index);
}

function switchPlate(index) {
  plates.forEach((img, i) => {
    gsap.killTweensOf(img);
    gsap.to(img, {
      opacity: i === index ? 1 : 0,
      scale: i === index ? 1 : 1.04,
      duration: DURATION * 0.85,
      ease: 'power2.inOut',
    });
  });
  captionEl.textContent = CAPTIONS[index];
  indexEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
}

items.forEach((item, index) => {
  const trigger = item.querySelector('.acc-trigger');
  trigger.addEventListener('click', () => {
    const isOpen = item.classList.contains('is-open');
    if (isOpen) {
      collapseItem(item);
      activeIndex = -1;
      return;
    }
    if (SINGLE_OPEN) {
      items.forEach((other, otherIndex) => {
        if (otherIndex !== index && other.classList.contains('is-open')) {
          collapseItem(other);
        }
      });
    }
    activeIndex = index;
    expandItem(item, index);
  });
});
