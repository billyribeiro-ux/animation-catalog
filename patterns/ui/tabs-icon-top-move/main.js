/**
 * Tabs with an icon moving above the active tab.
 *
 * A floating emblem sits on a rail directly above the tab list. Selecting a tab launches the
 * emblem along a shallow arc with velocity tilt, swaps its inner SVG glyph at the apex, sweeps
 * a soft ground beam across the tabs, and transitions the active content panel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE_DURATION = 1.75; // seconds for the overhead icon to glide to the newly active tab
const ARC_HEIGHT = 24; // pixels the icon lifts above the rail at mid-flight
const TILT_DEG = 14; // degrees the icon banks toward its direction of travel
const MOVE_EASE = 'power2.inOut'; // horizontal travel curve across the overhead rail
const PANEL_SHIFT = 28; // pixels incoming/outgoing panel content glides horizontally
// ---------------------------------------------------------------------------------------------

const ICONS = [
  // Brief: compass / document
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/></svg>',
  // Compose: layers
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>',
  // Grade: aperture / sliders
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M14.31 8l5.74 9.94"/><path d="M9.69 8h11.48"/><path d="M7.38 12l5.74-9.94"/><path d="M9.69 16L3.95 6.06"/><path d="M14.31 16H2.83"/></svg>',
  // Deliver: send / rocket box
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
];

const wrap = document.querySelector('[data-tabs-wrap]');
const iconEl = document.querySelector('[data-icon]');
const glyphEl = document.querySelector('[data-glyph]');
const beamEl = document.querySelector('[data-beam]');
const tabs = [...document.querySelectorAll('[data-tab]')];
const panels = [...document.querySelectorAll('[data-panel]')];

let activeIndex = 0;
let activeTimeline = null;

function targetCenterX(index) {
  const wrapRect = wrap.getBoundingClientRect();
  const tabRect = tabs[index].getBoundingClientRect();
  return tabRect.left - wrapRect.left + tabRect.width / 2;
}

function placeImmediately(index) {
  const center = targetCenterX(index);
  gsap.set(iconEl, { x: center - iconEl.offsetWidth / 2, y: 0, rotation: 0, scale: 1 });
  gsap.set(beamEl, { x: center - beamEl.offsetWidth / 2, opacity: 1 });
  glyphEl.innerHTML = ICONS[index];
  panels.forEach((panel, idx) => {
    gsap.set(panel, { autoAlpha: idx === index ? 1 : 0, x: 0 });
  });
}

function selectTab(nextIndex) {
  if (nextIndex === activeIndex) return;
  if (activeTimeline) activeTimeline.kill();

  const prevIndex = activeIndex;
  const dir = nextIndex > prevIndex ? 1 : -1;
  activeIndex = nextIndex;

  tabs.forEach((tab, idx) => {
    const isNow = idx === nextIndex;
    tab.classList.toggle('is-active', isNow);
    tab.setAttribute('aria-selected', String(isNow));
  });
  panels.forEach((panel, idx) => {
    panel.classList.toggle('is-active', idx === nextIndex);
  });

  const endCenter = targetCenterX(nextIndex);
  const iconX = endCenter - iconEl.offsetWidth / 2;
  const beamX = endCenter - beamEl.offsetWidth / 2;
  const half = MOVE_DURATION * 0.5;
  const outgoing = panels[prevIndex];
  const incoming = panels[nextIndex];

  gsap.set(incoming, { autoAlpha: 0, x: dir * PANEL_SHIFT });

  const tl = gsap.timeline();
  // Smooth horizontal glide across the overhead track
  tl.to(iconEl, { x: iconX, duration: MOVE_DURATION, ease: MOVE_EASE }, 0);
  tl.to(beamEl, { x: beamX, duration: MOVE_DURATION, ease: MOVE_EASE }, 0);

  // Parabolic lift + directional banking tilt, landing with a soft touch-down
  tl.to(iconEl, { y: -ARC_HEIGHT, rotation: dir * TILT_DEG, scale: 1.08, duration: half, ease: 'power2.out' }, 0);
  tl.to(iconEl, { y: 0, rotation: 0, scale: 1, duration: half, ease: 'back.out(1.7)' }, half);

  // Swap the icon glyph quickly before the apex so the airborne badge stays crisp mid-flight
  const swapAt = MOVE_DURATION * 0.36;
  tl.to(glyphEl, { scale: 0.35, opacity: 0, rotation: dir * 35, duration: MOVE_DURATION * 0.12, ease: 'power2.in' }, swapAt - MOVE_DURATION * 0.12);
  tl.call(() => {
    glyphEl.innerHTML = ICONS[nextIndex];
  }, null, swapAt);
  tl.fromTo(
    glyphEl,
    { scale: 0.35, opacity: 0, rotation: -dir * 35 },
    { scale: 1, opacity: 1, rotation: 0, duration: MOVE_DURATION * 0.18, ease: 'back.out(2)' },
    swapAt,
  );

  // Separate outgoing exit and incoming entrance so panel headlines never overlap mid-flight
  tl.to(outgoing, { autoAlpha: 0, x: -dir * PANEL_SHIFT, duration: MOVE_DURATION * 0.3, ease: 'power2.in' }, 0.04);
  tl.to(incoming, { autoAlpha: 1, x: 0, duration: MOVE_DURATION * 0.48, ease: 'power3.out' }, MOVE_DURATION * 0.4);

  activeTimeline = tl;
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectTab(index));
});

window.addEventListener('resize', () => {
  if (activeTimeline && activeTimeline.isActive()) activeTimeline.progress(1);
  placeImmediately(activeIndex);
});

placeImmediately(0);
