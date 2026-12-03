/**
 * Skew Velocity Marquee: horizontal pointer velocity drives real-time skewX tilt
 * and scrolling acceleration across three counter-flowing typographic marquee bands,
 * settling smoothly back to idle cruise via exponential velocity decay.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 64; // px/s gentle idle marquee drift
const VEL_BOOST = 0.42; // multiplier converting pointer horizontal speed into extra marquee speed
const MAX_SKEW = 20; // maximum skewX angle in degrees under a fast horizontal sweep
const SKEW_GAIN = 0.015; // degrees of skew per px/s of horizontal pointer velocity
const VEL_DECAY = 1.45; // exponential decay rate (lower = longer inertial glide after a sweep)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const topTrack = document.querySelector('[data-track="top"]');
const midTrack = document.querySelector('[data-track="mid"]');
const botTrack = document.querySelector('[data-track="bot"]');
const skewEl = document.querySelector('[data-skew]');
const velEl = document.querySelector('[data-vel]');
const dirEl = document.querySelector('[data-dir]');
const meterFill = document.querySelector('[data-meter]');

const tracks = [
  { el: topTrack, dir: 1, offset: 0, span: 1, skewSign: -0.75 },
  { el: midTrack, dir: -1, offset: 0, span: 1, skewSign: 1 },
  { el: botTrack, dir: 1, offset: 0, span: 1, skewSign: -0.75 },
];

function measure() {
  for (const item of tracks) {
    const first = item.el.firstElementChild;
    item.span = Math.max(1, first ? first.getBoundingClientRect().width : 600);
  }
}

let prevX = null;
let prevMoveTime = performance.now();
let velocity = 0; // smoothed signed horizontal velocity (px/s)
let currentSkew = 0;

stage.addEventListener('pointermove', (event) => {
  const now = performance.now();
  if (prevX !== null) {
    const dt = Math.max(0.008, (now - prevMoveTime) / 1000);
    const dx = event.clientX - prevX;
    if (Math.abs(dx) > 0.25) {
      const instant = Math.max(-2400, Math.min(2400, dx / dt));
      // Blend strongly toward new directional impulse so rapid sweeps register cleanly.
      velocity = velocity * 0.42 + instant * 0.72;
      velocity = Math.max(-2200, Math.min(2200, velocity));
    }
  }
  prevX = event.clientX;
  prevMoveTime = now;
});

stage.addEventListener('pointerleave', () => {
  prevX = null;
});

new ResizeObserver(measure).observe(stage);
document.fonts.ready.then(measure);
measure();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Exponential inertial decay toward idle cruise.
  velocity *= Math.exp(-VEL_DECAY * dt);
  if (Math.abs(velocity) < 1) velocity = 0;

  const targetSkew = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, -velocity * SKEW_GAIN));
  currentSkew += (targetSkew - currentSkew) * (1 - Math.exp(-10 * dt));

  const boost = Math.abs(velocity) * VEL_BOOST;
  const flowSign = Math.abs(velocity) > 60 ? Math.sign(velocity) : 1;

  for (let i = 0; i < tracks.length; i++) {
    const item = tracks[i];
    const speed = (BASE_SPEED + boost) * item.dir * (i === 1 ? flowSign : -flowSign);
    item.offset = (item.offset + speed * dt) % item.span;
    if (item.offset > 0) item.offset -= item.span;
    gsap.set(item.el, {
      x: item.offset,
      skewX: currentSkew * item.skewSign,
    });
  }

  // Update telemetry and bidirectional velocity gauge.
  const signedSkew = `${currentSkew >= 0 ? '+' : '-'}${Math.abs(currentSkew).toFixed(1).padStart(4, '0')}°`;
  const signedVel = `${velocity >= 0 ? '+' : '-'}${String(Math.round(Math.abs(velocity))).padStart(4, '0')} px/s`;
  skewEl.textContent = signedSkew;
  velEl.textContent = signedVel;
  dirEl.textContent =
    Math.abs(velocity) < 40 ? 'IDLE CRUISE' : velocity > 0 ? 'SWEEP RIGHT →' : '← SWEEP LEFT';

  const ratio = Math.min(1, Math.abs(velocity) / 1400);
  const pct = ratio * 50;
  if (velocity >= 0) {
    meterFill.style.left = '50%';
    meterFill.style.width = `${pct.toFixed(2)}%`;
  } else {
    meterFill.style.left = `${(50 - pct).toFixed(2)}%`;
    meterFill.style.width = `${pct.toFixed(2)}%`;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
