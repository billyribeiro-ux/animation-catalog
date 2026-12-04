/**
 * Drill-down menu push.
 *
 * Tapping a category pushes its submenu in from the right while the parent list slides out
 * to the left, with the panel height easing between the two lists and the submenu rows
 * cascading in; the back row reverses the whole push.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PUSH = 1.15; // seconds for the pane push
const PUSH_EASE = 'power3.inOut';
const ITEM_STAGGER = 0.09; // seconds between submenu rows
const ITEM_TRAVEL = 26; // px each submenu row slides in from
// ---------------------------------------------------------------------------------------------

const SUBMENUS = {
  playback: {
    title: 'Playback',
    rows: [
      ['Crossfade', 'On'],
      ['Equalizer', 'Late night'],
      ['Volume normalisation', 'On'],
      ['Gapless playback', 'On'],
    ],
  },
  downloads: {
    title: 'Downloads',
    rows: [
      ['Format', 'Lossless'],
      ['Wi-Fi only', 'Off'],
      ['Cache limit', '20 GB'],
      ['Clear cache', '›'],
    ],
  },
  sync: {
    title: 'Sync',
    rows: [
      ['Devices', '3 linked'],
      ['Last sync', '2 min ago'],
      ['Mobile uploads', 'On'],
      ['Conflict copies', '0'],
    ],
  },
  notifications: {
    title: 'Notifications',
    rows: [
      ['New releases', 'Daily digest'],
      ['Playlist activity', 'On'],
      ['Tour alerts', 'Off'],
      ['Quiet hours', '23:00–07:00'],
    ],
  },
  account: {
    title: 'Account',
    rows: [
      ['Plan', 'Duo'],
      ['Student status', 'Verified'],
      ['Linked emails', '2 addresses'],
      ['Sign out everywhere', '›'],
    ],
  },
};

const viewport = document.querySelector('[data-viewport]');
const parentPane = document.querySelector('[data-parent]');
const subPane = document.querySelector('[data-sub]');
const titleEl = document.querySelector('[data-title]');
const footEl = document.querySelector('[data-foot]');
const categories = [...document.querySelectorAll('.category')];

let current = null;
let animating = false;

viewport.style.height = `${parentPane.offsetHeight}px`;

const swapLabel = (tl, element, text, fadeOutAt, fadeInAt) => {
  tl.to(element, { autoAlpha: 0, y: -5, duration: 0.22, ease: 'power2.in' }, fadeOutAt)
    .add(() => {
      element.textContent = text;
    }, fadeOutAt + 0.22)
    .to(element, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, fadeInAt);
};

function renderSub(key) {
  const data = SUBMENUS[key];
  subPane.innerHTML = `
    <li>
      <button class="row back" data-back type="button">
        <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M11 4 L6 9 L11 14" /></svg>
        <span class="name">${data.title}</span>
      </button>
    </li>
    ${data.rows
      .map(
        ([name, val]) => `
    <li class="row item"><span class="name">${name}</span><span class="val">${val}</span></li>`
      )
      .join('')}`;
  subPane.querySelector('[data-back]').addEventListener('click', close);
}

function open(key) {
  if (current || animating) return;
  animating = true;
  current = key;
  renderSub(key);
  const data = SUBMENUS[key];
  const items = subPane.querySelectorAll('.item');
  gsap.set(subPane, { xPercent: 100 });
  const tl = gsap.timeline({ onComplete: () => (animating = false) });
  tl.to(viewport, { height: subPane.offsetHeight, duration: PUSH, ease: PUSH_EASE }, 0)
    .to(parentPane, { xPercent: -100, duration: PUSH, ease: PUSH_EASE }, 0)
    .to(subPane, { xPercent: 0, duration: PUSH, ease: PUSH_EASE }, 0)
    .fromTo(
      items,
      { x: ITEM_TRAVEL, autoAlpha: 0 },
      { x: 0, autoAlpha: 1, duration: 0.55, ease: 'power3.out', stagger: ITEM_STAGGER },
      0.5
    );
  swapLabel(tl, titleEl, data.title, 0.25, 0.55);
  swapLabel(tl, footEl, `${data.title.toLowerCase()} · ${data.rows.length} settings · synced 2 min ago`, 1.35, 1.6);
}

function close() {
  if (!current || animating) return;
  animating = true;
  current = null;
  const items = subPane.querySelectorAll('.item');
  const tl = gsap.timeline({ onComplete: () => (animating = false) });
  tl.to(items, { x: ITEM_TRAVEL, autoAlpha: 0, duration: 0.22, ease: 'power2.in', stagger: 0.03 }, 0)
    .to(viewport, { height: parentPane.offsetHeight, duration: 0.85, ease: PUSH_EASE }, 0.15)
    .to(subPane, { xPercent: 100, duration: 0.85, ease: PUSH_EASE }, 0.15)
    .to(parentPane, { xPercent: 0, duration: 0.85, ease: PUSH_EASE }, 0.15);
  swapLabel(tl, titleEl, 'Library', 0.2, 0.5);
  swapLabel(tl, footEl, '5 categories · synced 2 min ago', 0.2, 0.5);
}

categories.forEach((row) => {
  row.addEventListener('click', () => open(row.dataset.cat));
});
