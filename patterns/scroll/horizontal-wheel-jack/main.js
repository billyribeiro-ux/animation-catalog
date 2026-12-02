/**
 * Horizontal wheel jack. A sticky reel travels sideways in step with the page scroll, so the
 * scroll bar, keyboard, touch and window.scrollTo all drive it. Wheel input over the stage is
 * captured instead: each notch feeds a target that the page glides to with inertia, and at
 * either end the wheel is handed back to the page after a short hold, so momentum that
 * carried the reel to its end does not spill into the next section.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the reel lags behind the scroll position
const WHEEL_GAIN = 1; // px of scroll per px of wheel delta
const GLIDE = 7; // per second: how quickly the page eases to the wheel's target
const EDGE_HOLD = 260; // ms the wheel is kept at an end after momentum carried the reel there
const LINE = 16; // px per line when a browser reports wheel deltas in lines
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('.jack');
const stage = document.querySelector('[data-stage]');
const reel = document.querySelector('[data-reel]');
const panels = [...reel.children];
const lamp = document.querySelector('[data-lamp]');
const lampText = document.querySelector('[data-lamp-text]');
const indexLabel = document.querySelector('[data-index]');
const fill = document.querySelector('[data-fill]');

// target is where the wheel wants the page; current is where it is right now. The glide in
// the ticker moves current toward target and writes it to the scroll position.
const state = { progress: 0, target: window.scrollY, current: window.scrollY, written: -1, startAt: -Infinity, endAt: -Infinity };

const maxScroll = () => document.scrollingElement.scrollHeight - window.innerHeight;
const pad = (n) => String(n).padStart(2, '0');
// How far the reel must travel: from its first panel to its last, plus the end padding.
const last = panels[panels.length - 1];
const run = () => last.offsetLeft + last.offsetWidth + parseFloat(getComputedStyle(reel).paddingLeft) - stage.clientWidth;

function hud() {
  const { progress } = state;
  const atStart = progress <= 0.001;
  const atEnd = progress >= 0.999;
  lamp.dataset.state = atStart || atEnd ? 'released' : 'captured';
  lampText.textContent = atStart ? 'Wheel free · scroll down' : atEnd ? 'Wheel released ↓' : 'Wheel captured → reel';
  // The panel nearest the centre of the stage names the index.
  const centre = progress * run() + stage.clientWidth / 2;
  const nearest = panels.reduce((best, panel, index) => {
    const distance = Math.abs(panel.offsetLeft + panel.offsetWidth / 2 - centre);
    return index === 0 || distance < best.distance ? { index, distance } : best;
  }, { index: 0, distance: 0 }).index;
  indexLabel.textContent = `${pad(nearest + 1)} / ${pad(panels.length)}`;
  fill.style.transform = `scaleX(${progress.toFixed(4)})`;
}

ScrollTrigger.create({
  trigger: section,
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  invalidateOnRefresh: true,
  animation: gsap.to(reel, { x: () => -run(), ease: 'none' }),
  onRefresh(self) {
    state.progress = self.progress;
    hud();
  },
  onUpdate(self) {
    state.progress = self.progress;
    hud();
  },
});

// Wheel deltas come as pixels, lines or pages depending on the browser; reduce them to pixels
// and follow whichever axis the pointer moved most.
function wheelDelta(event) {
  const unit = event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? window.innerHeight : 1;
  return (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * unit;
}

stage.addEventListener(
  'wheel',
  (event) => {
    const delta = wheelDelta(event);
    const forward = delta > 0;
    // At an end the wheel goes back to the page, unless momentum has only just carried the
    // reel there: that momentum is swallowed so it does not drag the next section in.
    const arrived = performance.now() - (forward ? state.endAt : state.startAt);
    const atEdge = forward ? state.progress >= 0.999 : state.progress <= 0.001;
    if (atEdge && arrived > EDGE_HOLD) return;
    event.preventDefault();
    state.target = gsap.utils.clamp(0, maxScroll(), state.target + delta * WHEEL_GAIN);
  },
  { passive: false },
);

// The glide: an exponential ease toward the target, written to the real scroll position so
// ScrollTrigger, history and the scroll bar all agree on where the page is.
const sectionEnd = () => section.offsetTop + section.offsetHeight - window.innerHeight;
gsap.ticker.add((time, deltaMS) => {
  if (state.target === state.current) return;
  state.current += (state.target - state.current) * (1 - Math.exp((-GLIDE * deltaMS) / 1000));
  if (Math.abs(state.target - state.current) < 0.5) state.current = state.target;
  state.written = state.current;
  window.scrollTo(0, state.current);
  const now = performance.now();
  if (state.current >= sectionEnd() - 0.5) state.endAt = now;
  if (state.current <= 0.5) state.startAt = now;
});

// Anyone else who moves the page (scroll bar, keyboard, touch, a script) takes over.
window.addEventListener(
  'scroll',
  () => {
    const y = window.scrollY;
    if (Math.abs(y - state.written) > 1) {
      state.target = y;
      state.current = y;
    }
  },
  { passive: true },
);
