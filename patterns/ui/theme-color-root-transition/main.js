import gsap from 'gsap';

// --- Tunables ---
const DURATION = 1.8;
const EASE = 'power2.inOut';
const THEMES = {
  obsidian: {
    '--t-bg': '#0f1115',
    '--t-surface': '#181b22',
    '--t-surface-2': '#222631',
    '--t-ink': '#f2f0eb',
    '--t-muted': '#9398a6',
    '--t-accent': '#d97742',
    '--t-border': '#2b303d',
  },
  alabaster: {
    '--t-bg': '#f5f2eb',
    '--t-surface': '#ffffff',
    '--t-surface-2': '#ece7dc',
    '--t-ink': '#17191f',
    '--t-muted': '#616673',
    '--t-accent': '#2b59c3',
    '--t-border': '#dcd5c7',
  },
  sage: {
    '--t-bg': '#131c18',
    '--t-surface': '#1b2822',
    '--t-surface-2': '#24352d',
    '--t-ink': '#edf3ef',
    '--t-muted': '#8ea398',
    '--t-accent': '#c89b3c',
    '--t-border': '#2f443a',
  },
  terracotta: {
    '--t-bg': '#efe5d8',
    '--t-surface': '#faf5ee',
    '--t-surface-2': '#e5d6c3',
    '--t-ink': '#261c17',
    '--t-muted': '#705d52',
    '--t-accent': '#b84a39',
    '--t-border': '#d8c5ae',
  },
};

const root = document.documentElement;
const buttons = Array.from(document.querySelectorAll('.theme-btn'));
const tokenBg = document.querySelector('[data-token="bg"]');
const tokenSurface = document.querySelector('[data-token="surface"]');
const tokenAccent = document.querySelector('[data-token="accent"]');

let currentTheme = 'obsidian';
let activeTween = null;

function rgbToHex(rgb) {
  const m = rgb.match(/\d+/g);
  if (!m || m.length < 3) return rgb;
  return (
    '#' +
    m
      .slice(0, 3)
      .map((n) => Number(n).toString(16).padStart(2, '0'))
      .join('')
  );
}

function syncReadout() {
  const styles = getComputedStyle(root);
  tokenBg.textContent = `--t-bg: ${rgbToHex(styles.getPropertyValue('--t-bg').trim())}`;
  tokenSurface.textContent = `--t-surface: ${rgbToHex(styles.getPropertyValue('--t-surface').trim())}`;
  tokenAccent.textContent = `--t-accent: ${rgbToHex(styles.getPropertyValue('--t-accent').trim())}`;
}

function applyTheme(name) {
  const target = THEMES[name];
  if (!target || name === currentTheme) return;
  currentTheme = name;

  buttons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.theme === name);
  });

  if (activeTween) activeTween.kill();
  activeTween = gsap.to(root, {
    ...target,
    duration: DURATION,
    ease: EASE,
    onUpdate: syncReadout,
    onComplete: syncReadout,
  });
}

buttons.forEach((btn) => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
});
