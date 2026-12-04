/**
 * Emoji picker. The category tabs glide a four-page grid strip sideways with a sliding pill
 * indicator; hovering a cell scales it into a pill, and clicking one sends a flying copy
 * that bursts into the composer input.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 1.8; // seconds for a page change
const FLIGHT = 0.55; // seconds an emoji spends flying to the input
// ---------------------------------------------------------------------------------------------

const PAGES = [
  ['✨', '🔥', '💜', '👀', '🙌', '😄', '🎉', '💯', '⚡', '🌙', '🍀', '🎯', '🫶', '😎', '🤙', '🌞', '🥾', '🧗', '📍', '🌄', '🎒', '☕', '🧦', '🪨'],
  ['😀', '😂', '🤩', '😍', '😎', '🥳', '😢', '😭', '😤', '🤯', '🫠', '🤗', '😴', '🤔', '🥺', '😇', '🤠', '🥰', '😜', '😉', '😌', '🤪', '😁', '🤐'],
  ['🐶', '🐱', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🦉', '🐧', '🐔', '🦄', '🐝', '🦋', '🐢', '🐙', '🐬', '🐳', '🦜', '🦩'],
  ['🍎', '🍌', '🍓', '🍑', '🥑', '🍕', '🍔', '🍟', '🌮', '🍣', '🍩', '🍪', '🎂', '🍫', '🍿', '🧁', '🥞', '🍯', '☕', '🍵', '🧋', '🍺', '🥂', '🍒'],
];
const CAT = { recent: 0, smileys: 1, animals: 2, food: 3 };

const strip = document.querySelector('[data-strip]');
const viewport = document.querySelector('[data-viewport]');
const tabs = [...document.querySelectorAll('.tab')];
const glider = document.querySelector('[data-glider]');
const input = document.querySelector('[data-input]');

for (const emojis of PAGES) {
  const page = document.createElement('div');
  page.className = 'page';
  for (const emoji of emojis) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cell';
    cell.textContent = emoji;
    page.appendChild(cell);
  }
  strip.appendChild(page);
}

let current = 0;

function alignGlider(animate) {
  const tab = tabs[current];
  const props = { x: tab.offsetLeft, width: tab.offsetWidth };
  if (animate) {
    gsap.to(glider, { ...props, duration: GLIDE, ease: 'power3.inOut', overwrite: true });
  } else {
    gsap.set(glider, props);
  }
}

function activate(name) {
  const index = CAT[name];
  if (index == null || index === current) return;
  current = index;
  tabs.forEach((tab, i) => tab.classList.toggle('active', i === index));
  gsap.to(strip, { xPercent: -100 * index, duration: GLIDE, ease: 'power3.inOut', overwrite: true });
  alignGlider(true);
}

tabs.forEach((tab) => tab.addEventListener('click', () => activate(tab.dataset.tab)));
alignGlider(false);
document.fonts.ready.then(() => alignGlider(false));

viewport.addEventListener('click', (event) => {
  const cell = event.target.closest('.cell');
  if (cell) fly(cell);
});

function fly(cell) {
  const emoji = cell.textContent;
  const from = cell.getBoundingClientRect();
  const to = input.getBoundingClientRect();
  const ghost = document.createElement('span');
  ghost.className = 'fly';
  ghost.textContent = emoji;
  document.body.appendChild(ghost);
  gsap.set(ghost, {
    x: from.left + from.width / 2,
    y: from.top + from.height / 2,
    xPercent: -50,
    yPercent: -50,
  });
  gsap.to(ghost, {
    x: to.left + 26,
    y: to.top + to.height / 2,
    scale: 0.45,
    duration: FLIGHT,
    ease: 'power2.in',
    onComplete() {
      ghost.remove();
      input.value += emoji;
      gsap.fromTo(input, { scale: 1.06 }, { scale: 1, duration: 0.3, ease: 'power2.out', overwrite: true });
    },
  });
}
