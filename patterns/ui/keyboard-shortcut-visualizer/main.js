/**
 * Minimalist macOS keycap cluster that depresses shortcut combinations with tactile
 * shadow compression and a synchronized command-palette HUD readout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_DEPTH = 6; // px vertical travel when a keycap depresses
const COMBO_DURATION = 0.68; // seconds each shortcut stays active before advancing
const PRESS_SECONDS = 0.12; // seconds for the tactile keycap press-down
const SHORTCUTS = [
  {
    keys: ['cmd', 'k'],
    pills: ['⌘', 'K'],
    title: 'Open Command Palette',
    desc: 'Jump to any file, action, or workspace setting',
    tag: 'Quick Jump',
  },
  {
    keys: ['shift', 'p'],
    pills: ['⇧', 'P'],
    title: 'Publish Release',
    desc: 'Promote staged changes across all production nodes',
    tag: 'Deploy',
  },
  {
    keys: ['cmd', 'shift', 'f'],
    pills: ['⌘', '⇧', 'F'],
    title: 'Global Code Search',
    desc: 'Scan symbols and tokens across 142 workspace packages',
    tag: 'Search',
  },
  {
    keys: ['opt', 'space'],
    pills: ['⌥', 'Space'],
    title: 'Instant Spotlight Preview',
    desc: 'Inspect live component tokens without leaving the editor',
    tag: 'Inspect',
  },
];
// ---------------------------------------------------------------------------------------------

const keyMap = new Map([...document.querySelectorAll('[data-key]')].map((el) => [el.dataset.key, el]));
const hudCombo = document.querySelector('[data-hud-combo]');
const hudTitle = document.querySelector('[data-hud-title]');
const hudDesc = document.querySelector('[data-hud-desc]');
const hudTag = document.querySelector('[data-hud-tag]');
const dotsHost = document.querySelector('[data-dots]');

const dots = SHORTCUTS.map(() => {
  const dot = document.createElement('span');
  dot.className = 'combo-dot';
  dotsHost.appendChild(dot);
  return dot;
});

const SHADOW_UP = '0 7px 0 #b3bccd, 0 12px 20px rgba(15, 23, 42, 0.16), inset 0 1px 1px #ffffff';
const SHADOW_DOWN = '0 1px 0 #8f9bb3, 0 3px 6px rgba(15, 23, 42, 0.12), inset 0 2px 4px rgba(79, 70, 229, 0.16)';

function setKeyPressed(name, pressed, immediate = false) {
  const el = keyMap.get(name);
  if (!el) return;
  el.classList.toggle('is-pressed', pressed);
  const props = {
    y: pressed ? PRESS_DEPTH : 0,
    boxShadow: pressed ? SHADOW_DOWN : SHADOW_UP,
  };
  if (immediate) {
    gsap.set(el, props);
  } else {
    gsap.to(el, {
      ...props,
      duration: pressed ? PRESS_SECONDS : PRESS_SECONDS * 1.4,
      ease: pressed ? 'power2.out' : 'back.out(2.2)',
      overwrite: true,
    });
  }
}

let activeIndex = -1;

function applyShortcut(index, immediate = false) {
  if (index === activeIndex) return;
  activeIndex = index;
  const combo = SHORTCUTS[index];

  keyMap.forEach((_, keyName) => {
    setKeyPressed(keyName, combo.keys.includes(keyName), immediate);
  });

  hudCombo.innerHTML = combo.pills
    .map((p, idx) => `${idx > 0 ? '<span class="hud-plus">+</span>' : ''}<span class="hud-pill">${p}</span>`)
    .join('');
  hudTitle.textContent = combo.title;
  hudDesc.textContent = combo.desc;
  hudTag.textContent = combo.tag;
  dots.forEach((d, idx) => d.classList.toggle('is-active', idx === index));

  if (!immediate) {
    gsap.fromTo(
      hudCombo,
      { scale: 0.92, y: 4 },
      { scale: 1, y: 0, duration: 0.28, ease: 'back.out(2)' }
    );
  }
}

let manualUntil = 0;
const startTime = performance.now();

function tick(now) {
  if (now > manualUntil) {
    const elapsed = (now - startTime) / 1000;
    const idx = Math.floor(elapsed / COMBO_DURATION) % SHORTCUTS.length;
    applyShortcut(idx, false);
  }
  requestAnimationFrame(tick);
}

// Interactive click and physical keyboard support
keyMap.forEach((el, keyName) => {
  el.addEventListener('pointerdown', () => {
    manualUntil = performance.now() + 2600;
    const match = SHORTCUTS.findIndex((s) => s.keys.includes(keyName));
    if (match >= 0) applyShortcut(match, false);
  });
});

const CODE_TO_KEY = {
  MetaLeft: 'cmd', MetaRight: 'cmd',
  ShiftLeft: 'shift', ShiftRight: 'shift',
  AltLeft: 'opt', AltRight: 'opt',
  KeyK: 'k', KeyP: 'p', KeyF: 'f', Space: 'space',
};
window.addEventListener('keydown', (event) => {
  const mapped = CODE_TO_KEY[event.code];
  if (!mapped) return;
  manualUntil = performance.now() + 2500;
  setKeyPressed(mapped, true, false);
});
window.addEventListener('keyup', (event) => {
  const mapped = CODE_TO_KEY[event.code];
  if (!mapped) return;
  setKeyPressed(mapped, false, false);
});

applyShortcut(0, true);
requestAnimationFrame(tick);
