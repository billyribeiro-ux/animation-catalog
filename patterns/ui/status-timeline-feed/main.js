/**
 * Vertical deployment timeline that draws its connecting SVG rail downward with DrawSVG
 * while status nodes pulse outward, settle into their state color, and reveal each event row.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENT_DURATION = 1.05; // seconds to draw the connecting rail between consecutive nodes
const PULSE_DURATION = 0.72; // seconds for each node's radar pulse ring
const HOLD_DURATION = 2.4; // seconds the completed timeline holds before looping
// ---------------------------------------------------------------------------------------------

const railActive = document.querySelector('[data-rail-active]');
const events = [...document.querySelectorAll('[data-event]')];
const statusTag = document.querySelector('[data-status-tag]');
const replayBtn = document.querySelector('[data-replay]');

let tl = null;
let beaconTween = null;

function setInitial() {
  if (tl) tl.kill();
  if (beaconTween) beaconTween.kill();

  statusTag.textContent = 'Rolling out · 1 / 5';
  statusTag.classList.remove('is-complete');

  gsap.set(railActive, { drawSVG: '0% 6%' });

  events.forEach((ev, idx) => {
    const dot = ev.querySelector('[data-dot]');
    const ring = ev.querySelector('[data-ring]');
    const color = ev.dataset.color || '#2563eb';
    if (idx === 0) {
      gsap.set(ev, { opacity: 1, x: 0 });
      gsap.set(dot, { backgroundColor: color, scale: 1 });
      gsap.set(ring, { borderColor: color, scale: 0.7, opacity: 0 });
    } else {
      gsap.set(ev, { opacity: 0.24, x: 14 });
      gsap.set(dot, { backgroundColor: '#cbd5e1', scale: 0.85 });
      gsap.set(ring, { borderColor: color, scale: 0.7, opacity: 0 });
    }
  });
}

function playTimeline() {
  setInitial();

  tl = gsap.timeline({
    repeat: -1,
    repeatDelay: HOLD_DURATION,
    onRepeat: setInitial,
  });

  // Node 0 pulse right away so the initial frontier is alive.
  const firstRing = events[0].querySelector('[data-ring]');
  tl.fromTo(
    firstRing,
    { scale: 0.7, opacity: 0.85 },
    { scale: 2.1, opacity: 0, duration: PULSE_DURATION, ease: 'power2.out', immediateRender: false },
    0.05
  );

  const stops = events.length - 1;
  for (let i = 1; i < events.length; i++) {
    const start = (i - 1) * SEGMENT_DURATION + 0.15;
    const pct = Math.round((i / stops) * 100);
    const ev = events[i];
    const dot = ev.querySelector('[data-dot]');
    const ring = ev.querySelector('[data-ring]');
    const color = ev.dataset.color || '#2563eb';

    // Draw the vertical rail segment down to this node.
    tl.to(
      railActive,
      { drawSVG: `0% ${pct}%`, duration: SEGMENT_DURATION * 0.72, ease: 'power2.inOut' },
      start
    );

    const hit = start + SEGMENT_DURATION * 0.65;
    tl.call(() => {
      if (i === events.length - 1) {
        statusTag.textContent = 'Release Live · 5 / 5';
        statusTag.classList.add('is-complete');
      } else {
        statusTag.textContent = `Rolling out · ${i + 1} / ${events.length}`;
      }
    }, null, hit);

    tl.to(
      dot,
      { backgroundColor: color, scale: 1.25, duration: 0.22, ease: 'back.out(2.5)' },
      hit
    )
      .to(dot, { scale: 1, duration: 0.22, ease: 'power2.out' }, hit + 0.22)
      .fromTo(
        ring,
        { scale: 0.7, opacity: 0.9 },
        { scale: 2.2, opacity: 0, duration: PULSE_DURATION, ease: 'power2.out', immediateRender: false },
        hit
      )
      .to(
        ev,
        { opacity: 1, x: 0, duration: 0.42, ease: 'power3.out' },
        hit
      );
  }
}

replayBtn.addEventListener('click', playTimeline);
playTimeline();
