/**
 * Tabs with a progress line filling under the active tab.
 *
 * Each tab holds the stage for TAB_DURATION seconds while a glowing progress bar and subtle wash
 * sweep across its bottom edge, advancing automatically to the next tab when complete. Clicking
 * any tab jumps immediately to it and restarts its progress from zero. Driven from wall-clock
 * timestamps so timing stays accurate at any frame rate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TAB_DURATION = 1.9; // seconds the progress line takes to fill under the active tab
const WARMUP = 0.35; // seconds already elapsed on the first tab when the page opens
const PANEL_TRANSITION = 0.45; // seconds for the panel crossfade on tab switch
const IMAGE_ZOOM = 0.08; // subtle zoom scale added to the active panel visual over its cycle
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('[data-tab]')];
const panels = [...document.querySelectorAll('[data-panel]')];
const clockEl = document.querySelector('[data-clock]');

const fills = tabs.map((t) => t.querySelector('[data-fill]'));
const washes = tabs.map((t) => t.querySelector('[data-wash]'));
const pcts = tabs.map((t) => t.querySelector('[data-pct]'));
const mediaFills = panels.map((p) => p.querySelector('[data-media-fill]'));
const mediaReadouts = panels.map((p) => p.querySelector('[data-media-readout]'));
const images = panels.map((p) => p.querySelector('[data-img]'));

let activeIndex = -1;
let cycleOriginMs = performance.now() - WARMUP * 1000;

function showPanel(index, instant = false) {
  const prev = activeIndex;
  activeIndex = index;

  tabs.forEach((tab, idx) => {
    const isNow = idx === index;
    tab.classList.toggle('is-active', isNow);
    tab.setAttribute('aria-selected', String(isNow));
    if (!isNow) {
      gsap.set(fills[idx], { scaleX: 0 });
      gsap.set(washes[idx], { scaleX: 0 });
      pcts[idx].textContent = '0%';
    }
  });

  panels.forEach((panel, idx) => {
    panel.classList.toggle('is-active', idx === index);
    if (instant) {
      gsap.set(panel, { autoAlpha: idx === index ? 1 : 0, y: 0 });
    } else if (idx === prev) {
      gsap.to(panel, { autoAlpha: 0, y: -12, duration: PANEL_TRANSITION * 0.7, ease: 'power2.in', overwrite: true });
    } else if (idx === index) {
      gsap.fromTo(panel, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: PANEL_TRANSITION, ease: 'power3.out', overwrite: true });
    } else {
      gsap.set(panel, { autoAlpha: 0 });
    }
  });
}

function update() {
  const elapsedSec = Math.max(0, (performance.now() - cycleOriginMs) / 1000);
  const totalSteps = Math.floor(elapsedSec / TAB_DURATION);
  const index = totalSteps % tabs.length;
  const progress = (elapsedSec % TAB_DURATION) / TAB_DURATION;

  if (index !== activeIndex) {
    showPanel(index, activeIndex === -1);
  }

  const pctText = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
  gsap.set(fills[index], { scaleX: progress });
  gsap.set(washes[index], { scaleX: progress });
  pcts[index].textContent = `${Math.round(progress * 100)}%`;

  gsap.set(mediaFills[index], { scaleX: progress });
  mediaReadouts[index].textContent = pctText;
  gsap.set(images[index], { scale: 1 + progress * IMAGE_ZOOM });

  clockEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(tabs.length).padStart(2, '0')} · ${pctText}`;
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    cycleOriginMs = performance.now() - index * TAB_DURATION * 1000;
    showPanel(index, false);
    update();
  });
});

update();
gsap.ticker.add(update);
