/**
 * Select Picker Live Preview.
 *
 * A theme-shop settings page pairing a customizable base-select picker with live full-page
 * theme preview. Hovering any palette option card recolors the entire document via root
 * custom properties and glides the checkmark indicator smoothly into the hovered card.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CHECK_DURATION = 0.34; // seconds for the checkmark to glide to the active option
const CHECK_EASE = 'power3.out';
const THEMES = {
  paper: {
    name: 'Paper Cream',
    kicker: 'Paper Cream · Archival Light',
    title: 'Designed for long reading sessions',
    bg: '#F3EDE0',
    surface: '#FFFDF8',
    ink: '#191713',
    accent: '#225C42',
  },
  midnight: {
    name: 'Midnight',
    kicker: 'Midnight · Nocturnal Dark',
    title: 'Low-glare contrast for late-night builds',
    bg: '#0C1220',
    surface: '#151E33',
    ink: '#F1F5FD',
    accent: '#58A6FF',
  },
  terracotta: {
    name: 'Terracotta',
    kicker: 'Terracotta · Warm Studio Clay',
    title: 'Sun-baked warmth with crisp cream panels',
    bg: '#C65031',
    surface: '#FDF3EB',
    ink: '#2B140D',
    accent: '#9B2F15',
  },
};
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const picker = document.querySelector('[data-picker]');
const check = document.querySelector('[data-check]');
const nativeSelect = document.querySelector('[data-select]');
const options = [...document.querySelectorAll('[data-option]')];

const badgeEl = document.querySelector('[data-badge]');
const triggerLabelEl = document.querySelector('[data-trigger-label]');
const specKickerEl = document.querySelector('[data-spec-kicker]');
const specTitleEl = document.querySelector('[data-spec-title]');
const hexBgEl = document.querySelector('[data-hex-bg]');
const hexSurfaceEl = document.querySelector('[data-hex-surface]');
const hexInkEl = document.querySelector('[data-hex-ink]');
const hexAccentEl = document.querySelector('[data-hex-accent]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let activeId = 'paper';

function seatCheckmark(optionEl, immediate = false) {
  const y = optionEl.offsetTop + optionEl.offsetHeight * 0.5 - check.offsetHeight * 0.5;
  if (immediate || reduced) {
    gsap.set(check, { y, scale: 1 });
    return;
  }
  gsap.killTweensOf(check);
  gsap.to(check, {
    y,
    duration: CHECK_DURATION,
    ease: CHECK_EASE,
    overwrite: 'auto',
  });
  gsap.fromTo(
    check,
    { scale: 0.84 },
    { scale: 1, duration: CHECK_DURATION, ease: 'back.out(2.2)', overwrite: false }
  );
}

function applyTheme(id, immediate = false) {
  const deck = THEMES[id];
  if (!deck) return;
  const changed = id !== activeId;
  activeId = id;

  if (id === 'paper') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', id);
  }
  nativeSelect.value = id;

  badgeEl.textContent = `Theme: ${deck.name}`;
  triggerLabelEl.textContent = deck.name;
  specKickerEl.textContent = deck.kicker;
  specTitleEl.textContent = deck.title;
  hexBgEl.textContent = deck.bg;
  hexSurfaceEl.textContent = deck.surface;
  hexInkEl.textContent = deck.ink;
  hexAccentEl.textContent = deck.accent;

  let activeOption = options[0];
  options.forEach((opt) => {
    const match = opt.dataset.option === id;
    opt.classList.toggle('is-active', match);
    opt.setAttribute('aria-selected', match ? 'true' : 'false');
    if (match) activeOption = opt;
  });

  if (changed || immediate) {
    seatCheckmark(activeOption, immediate);
  }
}

function resolveOptionFromPointer(clientY) {
  let closest = options[0];
  let bestDist = Infinity;
  for (const opt of options) {
    const rect = opt.getBoundingClientRect();
    const mid = rect.top + rect.height * 0.5;
    const dist = Math.abs(clientY - mid);
    if (dist < bestDist) {
      bestDist = dist;
      closest = opt;
    }
  }
  return closest;
}

picker.addEventListener('pointermove', (e) => {
  const opt = resolveOptionFromPointer(e.clientY);
  if (opt && opt.dataset.option !== activeId) {
    applyTheme(opt.dataset.option);
  }
});

options.forEach((opt) => {
  opt.addEventListener('pointerenter', () => applyTheme(opt.dataset.option));
  opt.addEventListener('click', () => applyTheme(opt.dataset.option));
  opt.addEventListener('focus', () => applyTheme(opt.dataset.option));
});

nativeSelect.addEventListener('change', () => applyTheme(nativeSelect.value));

window.addEventListener('resize', () => {
  const current = options.find((o) => o.dataset.option === activeId) || options[0];
  seatCheckmark(current, true);
});

document.fonts.ready.then(() => {
  applyTheme('paper', true);
});
applyTheme('paper', true);
