/**
 * Overscroll elastic. The page is a sheet in front of two coloured strips. When the wheel
 * pushes past the top or bottom edge, the sheet is pulled away from that edge and scaled about
 * it, so the content stretches like rubber and the strip behind shows through. When the wheel
 * stops, the sheet springs back on an elastic ease. Native rubber-banding is switched off so
 * the two never fight; every wheel event that is not a pull keeps native scrolling.
 */
import gsap from 'gsap';
import { Observer } from 'gsap/Observer';

gsap.registerPlugin(Observer);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 170; // px the sheet travels at full stretch
const GAIN = 0.9; // wheel pixels to pull pixels before resistance
const RESIST = 0.55; // how much the pull stiffens near MAX_PULL (0 = none)
const STRETCH = 2; // scale = 1 + pull / (viewport height × STRETCH); larger is subtler
const FOLLOW = 0.45; // seconds the sheet takes to catch up with the wheel
const RELEASE = 1.5; // seconds the spring-back lasts
const RELEASE_EASE = 'elastic.out(1, 0.42)';
const HOLD = 1; // seconds the Sync pull holds before it springs back
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const edges = { top: document.querySelector('[data-edge="top"]'), bottom: document.querySelector('[data-edge="bottom"]') };
const label = document.querySelector('[data-sync-label]');
const badge = document.querySelector('[data-badge]');
const state = { pull: 0, edge: 'top' };
const clamp = gsap.utils.clamp(0, MAX_PULL);
let target = 0;
let active = false;

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

// Scaling about the anchored viewport edge moves the free edge by half the pull, so half the
// pull is what shows of the strip behind, while everything in between stretches.
function render() {
  const { pull, edge } = state;
  const top = edge === 'top';
  const shown = clamp(pull) / 50;
  sheet.style.transformOrigin = `50% ${top ? window.innerHeight : window.scrollY}px`;
  sheet.style.transform = `translateY(${top ? pull : -pull}px) scaleY(${1 + pull / (window.innerHeight * STRETCH)})`;
  edges.top.style.setProperty('--show', top ? shown : 0);
  edges.bottom.style.setProperty('--show', top ? 0 : shown);
}

function release() {
  if (!active) return;
  active = false;
  target = 0;
  gsap.to(state, { pull: 0, duration: RELEASE, ease: RELEASE_EASE, overwrite: true, onUpdate: render });
}

Observer.create({
  target: window,
  type: 'wheel',
  preventDefault: true,
  onStopDelay: 0.15,
  // Wheel events are consumed only while a pull is under way, or when the wheel pushes past
  // an edge. Everything else is ignored here and keeps native scrolling. The Observer also
  // reports plain scroll events through the same handlers, so those are turned away first.
  ignoreCheck(event) {
    if (event.type !== 'wheel') return true;
    if (active) return false;
    const y = window.scrollY;
    return !(y <= 0 ? event.deltaY < 0 : y >= maxScroll() - 1 && event.deltaY > 0);
  },
  onChange(self) {
    if (self.event.type !== 'wheel') return;
    if (!active) {
      active = true;
      state.edge = window.scrollY <= 0 ? 'top' : 'bottom';
      state.pull = target = 0;
    }
    const toward = state.edge === 'top' ? -self.event.deltaY : self.event.deltaY;
    target = clamp(target + toward * GAIN * (1 - (RESIST * target) / MAX_PULL));
    if (target === 0 && toward < 0) return release(); // the reader changed their mind
    gsap.to(state, { pull: target, duration: FOLLOW, ease: 'power2.out', overwrite: true, onUpdate: render });
  },
  onStop: release,
});

// The Sync button runs the same pull at the top edge for readers without a wheel or trackpad.
document.querySelector('[data-sync]').addEventListener('click', () => {
  if (active) return;
  const start = window.scrollY > 0 ? 0.5 : 0;
  const timeline = gsap.timeline();
  if (start) {
    const back = { y: window.scrollY };
    timeline.to(back, { y: 0, duration: 0.5, ease: 'power2.inOut', onUpdate: () => window.scrollTo(0, back.y) });
  }
  timeline
    .call(() => {
      active = true;
      state.edge = 'top';
      state.pull = 0;
    }, null, start)
    .to(state, { pull: MAX_PULL, duration: 0.5, ease: 'power3.out', onUpdate: render }, start)
    .to(state, { pull: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)', onUpdate: render }, start + 0.5 + HOLD)
    .call(() => {
      active = false;
    }, null, start + 1.2 + HOLD)
    .call(() => {
      label.textContent = 'Up to date';
      badge.hidden = true;
    }, null, start + 0.5 + HOLD);
});
