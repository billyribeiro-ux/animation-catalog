/**
 * Conic radar beam wipe: sweeps a 360-degree conic mask clockwise around the viewport center
 * to paint the incoming view in its wake, paired with a glowing phosphor leading needle,
 * trailing conic afterglow, and range reticles.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.9; // seconds for a full 360-degree radar revolution
const TRAIL_ARC = 48; // degrees of glowing phosphor cone trailing behind the beam
const START_ANGLE = -90; // starting compass angle in degrees (-90 = 9 o'clock)
const EASE = 'power2.inOut'; // rotational sweep easing curve
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const rings = document.querySelector('[data-rings]');
const glow = document.querySelector('[data-glow]');
const needle = document.querySelector('[data-needle]');
const hub = document.querySelector('[data-hub]');
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const labels = ['Sweep to South Chart', 'Sweep to North Basin'];
let current = 0;
let activeTimeline = null;
const sweep = { deg: 0, beamAlpha: 0 };

// Show view 0 at rest without masking.
gsap.set(views[0], { zIndex: 2, visibility: 'visible' });
gsap.set(views[1], { zIndex: 1, visibility: 'hidden' });

function setMask(el, deg) {
  const edge = Math.min(360, deg + 1.2);
  const mask = `conic-gradient(from ${START_ANGLE}deg at 50% 50%, #000 0deg, #000 ${deg.toFixed(2)}deg, transparent ${edge.toFixed(2)}deg)`;
  el.style.maskImage = mask;
  el.style.webkitMaskImage = mask;
}

function clearMask(el) {
  el.style.maskImage = 'none';
  el.style.webkitMaskImage = 'none';
}

function renderRadar(incoming) {
  const deg = sweep.deg;
  setMask(incoming, deg);

  const trailStart = START_ANGLE + deg - TRAIL_ARC;
  glow.style.background = `conic-gradient(from ${trailStart.toFixed(2)}deg at 50% 50%, transparent 0deg, rgba(66, 245, 194, 0.06) ${(TRAIL_ARC * 0.45).toFixed(1)}deg, rgba(66, 245, 194, 0.38) ${(TRAIL_ARC - 1.5).toFixed(1)}deg, rgba(184, 255, 240, 0.85) ${TRAIL_ARC}deg, transparent ${(TRAIL_ARC + 0.8).toFixed(1)}deg)`;
  glow.style.opacity = sweep.beamAlpha.toFixed(3);
  rings.style.opacity = (sweep.beamAlpha * 0.85).toFixed(3);
  needle.style.opacity = sweep.beamAlpha.toFixed(3);
  hub.style.opacity = sweep.beamAlpha.toFixed(3);
  needle.style.transform = `rotate(${(START_ANGLE + deg - 90).toFixed(2)}deg)`;
}

function runRadarSweep() {
  if (activeTimeline) activeTimeline.kill();

  const outgoing = views[current];
  const next = current === 0 ? 1 : 0;
  const incoming = views[next];
  current = next;
  label.textContent = labels[current];

  clearMask(outgoing);
  gsap.set(outgoing, { zIndex: 1, visibility: 'visible' });
  gsap.set(incoming, { zIndex: 3, visibility: 'visible' });

  sweep.deg = 0;
  sweep.beamAlpha = 0;
  renderRadar(incoming);

  activeTimeline = gsap.timeline({
    onComplete() {
      clearMask(incoming);
      gsap.set(outgoing, { zIndex: 1, visibility: 'hidden' });
      gsap.set(incoming, { zIndex: 2, visibility: 'visible' });
      glow.style.opacity = '0';
      rings.style.opacity = '0';
      needle.style.opacity = '0';
      hub.style.opacity = '0';
      activeTimeline = null;
    },
  });

  activeTimeline.to(
    sweep,
    {
      deg: 360,
      duration: DURATION,
      ease: EASE,
      onUpdate: () => renderRadar(incoming),
    },
    0,
  );

  // Fade the phosphor beam in sharply at start and out smoothly at the 360-degree completion.
  activeTimeline.to(sweep, { beamAlpha: 1, duration: 0.18, ease: 'power2.out' }, 0);
  activeTimeline.to(sweep, { beamAlpha: 0, duration: 0.28, ease: 'power2.in' }, DURATION - 0.28);
}

trigger.addEventListener('click', runRadarSweep);
