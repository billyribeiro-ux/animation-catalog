/**
 * Hover text color split: each letter separates into additive screen-blended RGB channel copies
 * on hover, with a damped pointer vector steering the prism angle and local dispersion bloom.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPLIT_X = 12; // px base horizontal separation of red and cyan channels at center
const BASE_SPLIT_Y = 5; // px base vertical separation across the RGB channels
const POINTER_PULL_X = 42; // px extra horizontal dispersion driven by pointer x
const POINTER_PULL_Y = 44; // px extra vertical dispersion driven by pointer y
const PROXIMITY_BOOST = 0.45; // smooth local dispersion bloom on letters closest to pointer x
const DURATION = 0.55; // seconds for the chromatic split to open and close
const DAMPING = 0.16; // per-frame pointer follow smoothing factor
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const links = [...document.querySelectorAll('.split-link')];

function buildChannels(word) {
  const text = word.textContent.trim();
  word.textContent = '';
  word.setAttribute('aria-label', text);
  const chars = [];
  for (const glyph of text) {
    const cell = document.createElement('span');
    cell.className = 'ch';
    cell.setAttribute('aria-hidden', 'true');
    const content = glyph === ' ' ? '\u00a0' : glyph;

    const base = document.createElement('span');
    base.className = 'ch-base';
    base.textContent = content;

    const r = document.createElement('span');
    r.className = 'ch-r';
    r.textContent = content;

    const g = document.createElement('span');
    g.className = 'ch-g';
    g.textContent = content;

    const b = document.createElement('span');
    b.className = 'ch-b';
    b.textContent = content;

    cell.append(base, r, g, b);
    word.append(cell);
    chars.push({ base, r, g, b });
  }
  return chars;
}

const rows = links.map((link) => {
  const word = link.querySelector('[data-split]');
  const chars = buildChannels(word);
  const item = {
    link,
    chars,
    mix: 0,
    px: 0.5,
    py: 0.5,
    targetX: 0.5,
    targetY: 0.5,
    dirty: false,
  };

  function readPointer(event) {
    const rect = link.getBoundingClientRect();
    item.targetX = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / Math.max(1, rect.width));
    item.targetY = gsap.utils.clamp(0, 1, (event.clientY - rect.top) / Math.max(1, rect.height));
  }

  link.addEventListener('pointerenter', (event) => {
    readPointer(event);
    item.px = item.targetX;
    item.py = item.targetY;
    item.dirty = true;
    gsap.to(item, { mix: 1, duration: reduced ? 0.2 : DURATION, ease: 'power3.out', overwrite: true });
  });

  link.addEventListener('pointermove', (event) => {
    readPointer(event);
    item.dirty = true;
  });

  link.addEventListener('pointerleave', () => {
    item.targetX = 0.5;
    item.targetY = 0.5;
    item.dirty = true;
    gsap.to(item, { mix: 0, duration: reduced ? 0.2 : DURATION * 0.8, ease: 'power3.out', overwrite: true });
  });

  return item;
});

function renderRow(item) {
  const m = item.mix;
  const scale = (reduced ? 0.35 : 1) * m;
  const dx = item.px - 0.5;
  const dy = item.py - 0.5;
  const baseOpacity = (1 - 0.92 * m).toFixed(3);
  const channelOpacity = m.toFixed(3);
  const count = item.chars.length;

  for (let i = 0; i < count; i++) {
    const ch = item.chars[i];
    const ratio = count > 1 ? i / (count - 1) : 0.5;
    const dist = Math.abs(ratio - item.px);
    const local = 1 + PROXIMITY_BOOST * Math.exp(-((dist / 0.28) ** 2));

    const rx = (-BASE_SPLIT_X + dx * POINTER_PULL_X) * local * scale;
    const ry = (-BASE_SPLIT_Y + dy * POINTER_PULL_Y) * local * scale;
    const gx = (-dx * POINTER_PULL_X * 0.35) * local * scale;
    const gy = (BASE_SPLIT_Y * 1.15 - dy * POINTER_PULL_Y * 0.75) * local * scale;
    const bx = (BASE_SPLIT_X - dx * POINTER_PULL_X) * local * scale;
    const by = (-BASE_SPLIT_Y * 0.35 - dy * POINTER_PULL_Y * 0.85) * local * scale;

    ch.base.style.opacity = baseOpacity;
    ch.r.style.opacity = channelOpacity;
    ch.g.style.opacity = channelOpacity;
    ch.b.style.opacity = channelOpacity;
    ch.r.style.transform = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;
    ch.g.style.transform = `translate3d(${gx.toFixed(2)}px, ${gy.toFixed(2)}px, 0)`;
    ch.b.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0)`;
  }
}

function tick() {
  for (const item of rows) {
    if (!item.dirty && item.mix < 0.001) continue;
    item.px += (item.targetX - item.px) * DAMPING;
    item.py += (item.targetY - item.py) * DAMPING;
    renderRow(item);
    if (item.mix < 0.001 && Math.abs(item.targetX - item.px) < 0.002 && Math.abs(item.targetY - item.py) < 0.002) {
      item.mix = 0;
      renderRow(item);
      item.dirty = false;
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
