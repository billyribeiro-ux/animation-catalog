/**
 * Menu accordion submenu expand.
 * Clicking a top-level menu item animates its submenu height open while rotating the indicator
 * and staggering the child links in; clicking again collapses it cleanly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.7; // seconds for the accordion height expansion
const STAGGER = 0.08; // seconds between submenu links
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const items = [...document.querySelectorAll('[data-accordion-item]')];
const statusEl = document.querySelector('[data-status]');
const previewImg = document.querySelector('[data-preview-img]');

let activeItem = null;

function closeItem(item) {
  const trigger = item.querySelector('[data-accordion-trigger]');
  const submenu = item.querySelector('[data-submenu]');
  const plus = item.querySelector('[data-plus]');
  const links = item.querySelectorAll('[data-sub-link]');

  trigger.setAttribute('aria-expanded', 'false');
  gsap.killTweensOf([submenu, plus, links]);
  gsap.to(submenu, { height: 0, duration: DURATION * 0.75, ease: EASE });
  gsap.to(plus, { rotation: 0, duration: DURATION * 0.6, ease: EASE });
  gsap.to(links, { autoAlpha: 0, y: -8, duration: 0.35, ease: 'power2.in' });
}

function openItem(item) {
  const trigger = item.querySelector('[data-accordion-trigger]');
  const submenu = item.querySelector('[data-submenu]');
  const plus = item.querySelector('[data-plus]');
  const links = item.querySelectorAll('[data-sub-link]');

  trigger.setAttribute('aria-expanded', 'true');
  gsap.killTweensOf([submenu, plus, links]);
  gsap.set(links, { autoAlpha: 0, y: 18 });

  const targetHeight = submenu.scrollHeight;
  gsap.to(submenu, {
    height: targetHeight,
    duration: DURATION,
    ease: EASE,
    onComplete() {
      gsap.set(submenu, { height: 'auto' });
    },
  });
  gsap.to(plus, { rotation: 45, duration: DURATION * 0.85, ease: EASE });
  gsap.to(links, {
    autoAlpha: 1,
    y: 0,
    duration: DURATION * 0.7,
    stagger: STAGGER,
    delay: 0.15,
    ease: 'power3.out',
  });
  gsap.to(previewImg, { scale: 1.07, duration: DURATION, ease: EASE });
  statusEl.textContent = trigger.querySelector('.label').textContent;
}

items.forEach((item) => {
  const trigger = item.querySelector('[data-accordion-trigger]');
  trigger.addEventListener('click', () => {
    if (activeItem === item) {
      closeItem(item);
      activeItem = null;
      gsap.to(previewImg, { scale: 1, duration: DURATION * 0.8, ease: EASE });
      statusEl.textContent = 'Collapsed';
      return;
    }
    if (activeItem) closeItem(activeItem);
    openItem(item);
    activeItem = item;
  });
});
