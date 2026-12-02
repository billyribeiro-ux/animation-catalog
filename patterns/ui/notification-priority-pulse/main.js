/**
 * High-priority notification pulse: multi-ring radial radar waves, a breathing crimson aura,
 * perimeter border modulation, and a periodic luminance sweep driven directly by wall-clock
 * phase so urgency reads clearly at any frame rate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_PERIOD = 2.1; // seconds per full priority pulse cycle
const MAX_RING_SCALE = 3.2; // maximum expansion scale of each radar ring
const AURA_MIN = 0.25; // minimum radial glow opacity between pulses
const AURA_MAX = 1.0; // peak radial glow opacity at pulse crest
const CORE_SCALE_AMP = 0.14; // breathing scale amplitude of the central priority beacon
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-alert-card]');
const aura = document.querySelector('[data-aura]');
const scan = document.querySelector('[data-scan]');
const bar = document.querySelector('[data-bar]');
const core = document.querySelector('[data-core]');
const rings = [...document.querySelectorAll('[data-ring]')];
const elapsedEl = document.querySelector('[data-elapsed]');
const pillEl = document.querySelector('[data-pill]');
const toggleBtn = document.querySelector('[data-toggle]');

let active = true;
const startSec = performance.now() / 1000;
const baseIncidentSec = 4 * 60 + 18;

toggleBtn.addEventListener('click', () => {
  active = !active;
  toggleBtn.textContent = active ? 'Acknowledge P0' : 'Re-escalate alert';
  toggleBtn.classList.toggle('muted', !active);
  pillEl.textContent = active ? 'P0 · Critical' : 'Acknowledged';
  gsap.to(card, {
    borderColor: active ? 'rgba(255, 69, 58, 0.55)' : 'rgba(255, 255, 255, 0.14)',
    duration: 0.4,
    ease: 'power2.out',
  });
});

function formatTime(totalSec) {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = Math.floor(totalSec % 60);
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function render(ms) {
  const now = ms / 1000;
  const elapsed = now - startSec;
  elapsedEl.textContent = `Active ${formatTime(baseIncidentSec + elapsed)}`;

  const phase = (elapsed % PULSE_PERIOD) / PULSE_PERIOD;
  // Asymmetric heartbeat envelope: sharp attack, smooth breathing decay.
  const wave = Math.pow(0.5 + 0.5 * Math.sin(phase * Math.PI * 2 - Math.PI * 0.35), 1.6);

  if (active) {
    // Staggered concentric rings radiate outward continuously from the beacon.
    rings.forEach((ring, index) => {
      const p = (phase + index / rings.length) % 1;
      const eased = 1 - Math.pow(1 - p, 2.2);
      const scale = 0.85 + eased * (MAX_RING_SCALE - 0.85);
      const opacity = Math.sin(p * Math.PI) * (1 - p * 0.72);
      ring.style.transform = `scale(${scale.toFixed(3)})`;
      ring.style.opacity = opacity.toFixed(3);
    });

    const auraOpacity = AURA_MIN + (AURA_MAX - AURA_MIN) * wave;
    aura.style.opacity = auraOpacity.toFixed(3);
    aura.style.transform = `scale(${(0.94 + wave * 0.14).toFixed(3)})`;

    // Horizontal shimmer sweep across the card synced to the pulse cycle.
    const scanX = -110 + phase * 220;
    scan.style.transform = `translate3d(${scanX.toFixed(1)}%, 0, 0)`;
    scan.style.opacity = (0.35 + 0.65 * Math.sin(phase * Math.PI)).toFixed(3);

    core.style.transform = `scale(${(1 + wave * CORE_SCALE_AMP).toFixed(3)})`;
    bar.style.opacity = (0.55 + 0.45 * wave).toFixed(3);
    card.style.borderColor = `rgba(255, 69, 58, ${(0.28 + 0.55 * wave).toFixed(3)})`;
    card.style.boxShadow = `0 24px 70px rgba(0, 0, 0, 0.55), 0 0 ${(18 + 34 * wave).toFixed(0)}px rgba(255, 59, 48, ${(0.12 + 0.22 * wave).toFixed(3)})`;
  } else {
    rings.forEach((ring) => { ring.style.opacity = '0'; });
    aura.style.opacity = '0.08';
    scan.style.opacity = '0';
    core.style.transform = 'scale(0.92)';
    bar.style.opacity = '0.3';
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
