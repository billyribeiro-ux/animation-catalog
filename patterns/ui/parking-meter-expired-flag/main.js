/**
 * Parking meter story. A coin drops into the throat, the dial climbs in discrete
 * five-minute ticks while the readout counts the feed, time runs the pointer back
 * to zero, and at zero the red VIOLATION flag snaps up into its window and pulses
 * until the meter resets. The needle and the head zoom are driven by SVG transform
 * attributes around the dial pivot, so the geometry can never drift.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FEED_MINUTES = 35; // minutes one coin buys
const FEED_TICKS = 7; // discrete dial steps while the coin feeds
const COUNTDOWN = 0.84; // seconds the dial takes to fall back to zero
const LOOP_HOLD = 3.3; // seconds the expired flag stays up before the reset
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const CX = 230;
const CY = 392;
const ang = (m) => -120 + (m / 60) * 240;
const pt = (r, deg) => [CX + r * Math.sin((deg * Math.PI) / 180), CY - r * Math.cos((deg * Math.PI) / 180)];

// Dial furniture: minor ticks every 5 minutes, majors with numerals every 15.
const ticksG = document.getElementById('ticks');
const labelsG = document.getElementById('labels');
for (let m = 0; m <= 60; m += 5) {
  const major = m % 15 === 0;
  const [x1, y1] = pt(major ? 90 : 97, ang(m));
  const [x2, y2] = pt(108, ang(m));
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', x1.toFixed(1));
  line.setAttribute('y1', y1.toFixed(1));
  line.setAttribute('x2', x2.toFixed(1));
  line.setAttribute('y2', y2.toFixed(1));
  line.setAttribute('stroke-width', major ? '5' : '2.5');
  line.setAttribute('stroke-linecap', 'round');
  ticksG.appendChild(line);
  if (major) {
    const [lx, ly] = pt(72, ang(m));
    const text = document.createElementNS(NS, 'text');
    text.setAttribute('x', lx.toFixed(1));
    text.setAttribute('y', (ly + 7).toFixed(1));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-size', '21');
    text.setAttribute('font-weight', '700');
    text.textContent = String(m);
    labelsG.appendChild(text);
  }
}

const meter = document.querySelector('.meter');
const head = document.getElementById('head');
const needle = document.getElementById('needle');
const paddle = document.getElementById('paddle');
const coin = document.getElementById('coin');
const readout = document.getElementById('readout');
const shown = { minutes: 0, idle: 0 };
const setReadout = (v) => {
  readout.textContent = `${String(Math.max(0, Math.round(v))).padStart(2, '0')} MIN`;
};

// Needle and head zoom live on plain proxies and are applied as SVG transform attributes
// around the dial pivot; GSAP never touches their transform styles.
const needleProxy = { rot: -120 };
const applyNeedle = () => needle.setAttribute('transform', `rotate(${needleProxy.rot} 230 392)`);
const zoomProxy = { zoom: 1 };
const applyZoom = () => head.setAttribute('transform', `translate(230 400) scale(${zoomProxy.zoom}) translate(-230 -400)`);
applyNeedle();

gsap.set(paddle, { yPercent: 112 });
gsap.set(coin, { x: 230, y: 44, opacity: 0 });

const tl = gsap.timeline({ repeat: -1 });

// The coin arrives above the throat and drops in.
tl.to(coin, { opacity: 1, duration: 0.14 }, 0.3);
tl.to(coin, { y: 148, duration: 0.5, ease: 'power2.in' }, 0.42);
tl.to(coin, { scaleX: 1.3, scaleY: 0.2, duration: 0.09, ease: 'power1.in' }, 0.94);
tl.to(coin, { opacity: 0, duration: 0.12 }, 1.0);

// The dial climbs in discrete ticks while the readout counts the feed.
const step = 1.1 / FEED_TICKS;
let t = 1.04;
for (let i = 1; i <= FEED_TICKS; i++) {
  const minutes = Math.round((FEED_MINUTES / FEED_TICKS) * i);
  tl.to(needleProxy, { rot: ang(minutes), duration: step * 0.7, ease: 'power2.out', onUpdate: applyNeedle }, t);
  tl.call(setReadout, [minutes], t + step * 0.7);
  t += step;
}

// Time runs the dial back down to zero.
tl.set(shown, { minutes: FEED_MINUTES }, 2.16);
tl.to(needleProxy, { rot: -120, duration: COUNTDOWN, ease: 'power1.in', onUpdate: applyNeedle }, 2.16);
tl.to(shown, { minutes: 0, duration: COUNTDOWN, ease: 'power1.in', onUpdate: () => setReadout(shown.minutes) }, 2.16);

// The red VIOLATION flag snaps up with a bounce.
tl.to(paddle, { yPercent: -5, duration: 0.13, ease: 'power3.in' }, 3.02);
tl.to(paddle, { yPercent: 0, duration: 0.26, ease: 'bounce.out' }, 3.15);
tl.call(() => meter.classList.add('expired'), null, 3.05);

// The expired head pushes in slightly while the flag holds.
tl.to(zoomProxy, { zoom: 1.06, duration: 1.5, ease: 'sine.inOut', onUpdate: applyZoom }, 3.3);

// Reset: flag drops, wash and readout clear, scale returns.
tl.to(paddle, { yPercent: 112, duration: 0.28, ease: 'power2.in' }, 6.3);
tl.call(() => {
  meter.classList.remove('expired');
  setReadout(0);
}, null, 6.62);
tl.set(shown, { minutes: 0 }, 6.62);
tl.to(zoomProxy, { zoom: 1, duration: 0.45, ease: 'power2.inOut', onUpdate: applyZoom }, 6.7);
tl.set(coin, { x: 230, y: 44, opacity: 0, scaleX: 1, scaleY: 1 }, 6.9);
tl.to(shown, { idle: 1, duration: 1.5, ease: 'none' }, 6.9);
