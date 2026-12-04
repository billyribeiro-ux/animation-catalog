/**
 * Cmd-Tab style application switcher.
 *
 * Pressing the trigger opens a glass overlay and steps a highlight across the app tiles on a
 * fixed cadence, the way an OS switcher cycles while the shortcut is held. Holding the trigger
 * and releasing commits the focused app; a quick tap just opens the overlay and leaves it
 * cycling until a tile is chosen (or the trigger is tapped again).
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const AUTO_STEP = 0.45; // seconds between highlight steps while cycling
const OPEN_TIME = 0.42; // seconds for the overlay to appear
const HOLD_SELECT_MS = 550; // holding the trigger longer than this commits on release
const APPS = [
  { name: 'Fathom', from: '#4f8dff', to: '#2b4fd8' },
  { name: 'Ledger', from: '#3ecf8e', to: '#149a63' },
  { name: 'Tempo', from: '#ffb02e', to: '#e07c12' },
  { name: 'Halo', from: '#a06bff', to: '#6d3fd1' },
  { name: 'Quill', from: '#ff6b9d', to: '#d5396f' },
  { name: 'Atlas', from: '#2dd4bf', to: '#0f9488' },
  { name: 'Forge', from: '#ff5d5d', to: '#c92e2e' },
  { name: 'Nimbus', from: '#6ea8ff', to: '#4f6fe0' },
];
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-trigger-label]');
const overlay = document.querySelector('[data-switcher]');
const focusName = document.querySelector('[data-focus-name]');
const tiles = [...document.querySelectorAll('.tile')];
const dock = document.querySelector('[data-dock]');
const clockEl = document.querySelector('[data-clock]');

let open = false;
let focus = 0;
let cycleId = null;
let pressedAt = 0;
let labelTimer = null;

tiles.forEach((tile, i) => {
  const glyph = tile.querySelector('.glyph');
  glyph.style.background = `linear-gradient(150deg, ${APPS[i].from}, ${APPS[i].to})`;
  glyph.textContent = APPS[i].name[0];
});

// The dock mirrors the same apps.
APPS.forEach((app) => {
  const dot = document.createElement('i');
  dot.style.background = `linear-gradient(150deg, ${app.from}, ${app.to})`;
  dock.appendChild(dot);
});

function setFocus(index, animate = true) {
  focus = index;
  tiles.forEach((tile, i) => {
    const active = i === index;
    tile.classList.toggle('is-focus', active);
    gsap.to(tile, {
      scale: active ? 1.1 : 0.94,
      opacity: active ? 1 : 0.55,
      duration: animate ? 0.3 : 0,
      ease: 'power3.out',
    });
  });
  focusName.textContent = APPS[index].name;
}

function startCycle() {
  stopCycle();
  cycleId = setInterval(() => setFocus((focus + 1) % tiles.length), AUTO_STEP * 1000);
}

function stopCycle() {
  if (cycleId) {
    clearInterval(cycleId);
    cycleId = null;
  }
}

function openSwitcher() {
  open = true;
  setFocus(0, false);
  gsap.fromTo(
    overlay,
    { autoAlpha: 0, y: 14, scale: 0.95 },
    { autoAlpha: 1, y: 0, scale: 1, duration: OPEN_TIME, ease: 'power3.out' }
  );
  startCycle();
}

function closeSwitcher(chosen) {
  stopCycle();
  open = false;
  gsap.to(overlay, { autoAlpha: 0, y: 10, scale: 0.96, duration: 0.32, ease: 'power2.in' });
  if (chosen !== undefined) flashLabel(`Switched to ${APPS[chosen].name}`);
}

function flashLabel(text) {
  clearTimeout(labelTimer);
  label.textContent = text;
  labelTimer = setTimeout(() => {
    label.textContent = 'Hold to switch';
  }, 1400);
}

trigger.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  if (!open) {
    openSwitcher();
    pressedAt = performance.now();
  } else {
    closeSwitcher(focus);
  }
});

trigger.addEventListener('pointerup', () => {
  if (open && performance.now() - pressedAt > HOLD_SELECT_MS) closeSwitcher(focus);
});

tiles.forEach((tile, i) => {
  tile.addEventListener('click', () => {
    if (open) closeSwitcher(i);
  });
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && open) closeSwitcher();
});

gsap.set(overlay, { autoAlpha: 0 });
setFocus(0, false);

function tickClock() {
  const now = new Date();
  clockEl.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
tickClock();
setInterval(tickClock, 1000);
