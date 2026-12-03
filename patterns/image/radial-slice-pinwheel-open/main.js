/**
 * Radial slice pinwheel open: eight triangular pie wedges expand in radius and angular span
 * while unwinding from a subtle spiral twist on scroll to unveil a circular gallery plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLICES = 8; // number of radial pie wedges
const SCRUB = 0.65; // seconds the pinwheel lags behind scroll
const START_RADIUS = 0.44; // initial wedge length fraction of full plate radius
const START_ARC_SHARE = 0.42; // initial angular width share of each 45-degree sector
const TWIST_DEG = 38; // initial spiral pinwheel rotation that unwinds to 0 degrees
const STAGGER = 0.12; // slight radial stagger across the eight blades
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const openEl = document.querySelector('[data-open]');
const twistEl = document.querySelector('[data-twist]');
const stateEl = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let imgReady = false;

const photo = new Image();
photo.onload = () => {
  imgReady = true;
  render();
};
photo.src = '/assets/abstract-02.jpg';

const state = { progress: 0 };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

function drawCoverCircle(cx, cy, r) {
  const size = r * 2;
  const imgAspect = photo.naturalWidth / Math.max(1, photo.naturalHeight);
  let dw = size;
  let dh = size;
  if (imgAspect > 1) dw = size * imgAspect;
  else dh = size / imgAspect;
  ctx.drawImage(photo, cx - dw * 0.5, cy - dh * 0.5, dw, dh);
}

function render() {
  ctx.clearRect(0, 0, width, height);

  const p = state.progress;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.min(width, height) * 0.44;
  const sector = (Math.PI * 2) / SLICES;

  // Outer brass compass ring and subtle radial index ticks.
  ctx.save();
  ctx.strokeStyle = 'rgba(217, 182, 124, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR + 18, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(217, 182, 124, 0.14)';
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < SLICES; i++) {
    const a = i * sector - Math.PI * 0.5;
    ctx.strokeStyle = 'rgba(217, 182, 124, 0.28)';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (maxR + 10), cy + Math.sin(a) * (maxR + 10));
    ctx.lineTo(cx + Math.cos(a) * (maxR + 24), cy + Math.sin(a) * (maxR + 24));
    ctx.stroke();
  }
  ctx.restore();

  // Dark matte well behind the opening pinwheel.
  ctx.save();
  ctx.fillStyle = '#131318';
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (imgReady) {
    if (p > 0.992) {
      // Seamless full circular gallery plate at lock.
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.clip();
      drawCoverCircle(cx, cy, maxR);
      ctx.restore();
    } else {
      const span = 1 - STAGGER;
      for (let i = 0; i < SLICES; i++) {
        const delay = (i / SLICES) * STAGGER;
        const local = Math.max(0, Math.min(1, (p - delay) / span));
        const eased = local < 0.5 ? 2 * local * local : 1 - ((-2 * local + 2) ** 2) / 2;

        const r = maxR * (START_RADIUS + (1 - START_RADIUS) * eased);
        const arcW = sector * (START_ARC_SHARE + (1 - START_ARC_SHARE) * eased) + 0.012 * eased;
        const twist = ((TWIST_DEG * (1 - eased)) * Math.PI) / 180;
        const baseAngle = i * sector - Math.PI * 0.5 + twist;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, baseAngle, baseAngle + arcW);
        ctx.closePath();
        ctx.clip();

        // Subtle zoom settle inside the revealing circular plate.
        const imgScale = 1.12 - 0.12 * eased;
        ctx.translate(cx, cy);
        ctx.scale(imgScale, imgScale);
        ctx.translate(-cx, -cy);
        drawCoverCircle(cx, cy, maxR);
        ctx.restore();

        // Crisp brass highlight edge on each pinwheel blade while opening.
        const edgeAlpha = (1 - eased) * 0.65;
        if (edgeAlpha > 0.02) {
          ctx.save();
          ctx.strokeStyle = `rgba(217, 182, 124, ${edgeAlpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, r, baseAngle, baseAngle + arcW);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  // Center pivot jewel fades out as the circular plate locks cleanly.
  const hubAlpha = Math.max(0, 1 - Math.max(0, (p - 0.78) / 0.22));
  if (hubAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = hubAlpha;
    ctx.fillStyle = '#0c0c0f';
    ctx.strokeStyle = '#d9b67c';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Outer bezel stroke intensifies at full reveal.
  ctx.save();
  ctx.strokeStyle = `rgba(217, 182, 124, ${(0.28 + 0.55 * p).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const openPct = Math.round(34 + 66 * p);
  const remainTwist = Math.round(TWIST_DEG * (1 - p));
  openEl.textContent = `${openPct}%`;
  twistEl.textContent = `${remainTwist > 0 ? '+' : ''}${remainTwist}°`;
  stateEl.textContent = p > 0.94 ? 'FULL PLATE' : p > 0.35 ? 'UNFURLING' : 'PINWHEEL';
}

resize();
new ResizeObserver(resize).observe(stage);

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate: render,
}, 0);
