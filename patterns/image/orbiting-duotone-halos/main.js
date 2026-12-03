/**
 * Orbiting duotone halos: pre-renders monochrome, cyan, and amber separation plates onto
 * offscreen canvases and orbits the cyan and amber ghost plates tightly around the crisp
 * monochrome centerpiece until they lock into exact registration on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the orbit lags behind scroll
const ORBIT_RADIUS = 46; // initial orbit radius in CSS pixels
const ORBIT_TURNS = 1.15; // full revolutions before locking into registration
const TILT_DEG = 2.6; // subtle opposite plate tilt at maximum offset
const HALO_ALPHA = 0.72; // peak visibility of the cyan and amber ghost plates
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const radiusEl = document.querySelector('[data-radius]');
const phaseEl = document.querySelector('[data-phase]');
const cyanEl = document.querySelector('[data-cyan]');
const amberEl = document.querySelector('[data-amber]');
const statusEl = document.querySelector('[data-status]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PLATE_W = 540;
const PLATE_H = 350;

let width = 1;
let height = 1;
let ready = false;

const monoPlate = document.createElement('canvas');
const cyanPlate = document.createElement('canvas');
const amberPlate = document.createElement('canvas');
[monoPlate, cyanPlate, amberPlate].forEach((c) => {
  c.width = PLATE_W;
  c.height = PLATE_H;
});

function buildPlates(img) {
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxAspect = PLATE_W / PLATE_H;
  let dw = PLATE_W;
  let dh = PLATE_H;
  if (boxAspect > imgAspect) dh = PLATE_W / imgAspect;
  else dw = PLATE_H * imgAspect;
  const dx = (PLATE_W - dw) * 0.5;
  const dy = (PLATE_H - dh) * 0.5;

  // Base monochrome high-contrast plate.
  const mCtx = monoPlate.getContext('2d');
  mCtx.drawImage(img, dx, dy, dw, dh);
  const srcData = mCtx.getImageData(0, 0, PLATE_W, PLATE_H);
  const monoOut = mCtx.createImageData(PLATE_W, PLATE_H);
  const cyanOut = cyanPlate.getContext('2d').createImageData(PLATE_W, PLATE_H);
  const amberOut = amberPlate.getContext('2d').createImageData(PLATE_W, PLATE_H);

  const s = srcData.data;
  for (let i = 0; i < s.length; i += 4) {
    const lum = (0.299 * s[i] + 0.587 * s[i + 1] + 0.114 * s[i + 2]) / 255;
    const boosted = Math.max(0, Math.min(1, (lum - 0.5) * 1.28 + 0.52));
    const g = Math.round(boosted * 255);

    monoOut.data[i] = g;
    monoOut.data[i + 1] = g;
    monoOut.data[i + 2] = Math.round(g * 0.98);
    monoOut.data[i + 3] = 255;

    cyanOut.data[i] = Math.round(boosted * 32);
    cyanOut.data[i + 1] = Math.round(boosted * 224);
    cyanOut.data[i + 2] = Math.round(boosted * 246);
    cyanOut.data[i + 3] = 255;

    amberOut.data[i] = Math.round(boosted * 252);
    amberOut.data[i + 1] = Math.round(boosted * 162);
    amberOut.data[i + 2] = Math.round(boosted * 48);
    amberOut.data[i + 3] = 255;
  }

  mCtx.putImageData(monoOut, 0, 0);
  cyanPlate.getContext('2d').putImageData(cyanOut, 0, 0);
  amberPlate.getContext('2d').putImageData(amberOut, 0, 0);
  ready = true;
  render();
}

const sourceImg = new Image();
sourceImg.onload = () => buildPlates(sourceImg);
sourceImg.src = '/assets/abstract-03.jpg';

const state = { progress: 0 };

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render();
}

function drawRegistrationMark(x, y, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.moveTo(x - 12, y);
  ctx.lineTo(x + 12, y);
  ctx.moveTo(x, y - 12);
  ctx.lineTo(x, y + 12);
  ctx.stroke();
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, width, height);

  const p = state.progress;
  // Ease out the orbit radius so halos circle briskly then settle cleanly into lock.
  const radiusEase = 1 - p * p * (3 - 2 * p);
  const r = ORBIT_RADIUS * radiusEase;
  const angle = -0.35 + p * ORBIT_TURNS * Math.PI * 2;
  const cx = width * 0.5;
  const cy = height * 0.5;

  const scaleFit = Math.min((width - 130) / PLATE_W, (height - 110) / PLATE_H, 1.15);
  const pw = PLATE_W * scaleFit;
  const ph = PLATE_H * scaleFit;

  const cyanX = Math.cos(angle) * r;
  const cyanY = Math.sin(angle) * r * 0.72;
  const amberX = -cyanX;
  const amberY = -cyanY;
  const tiltRad = ((TILT_DEG * radiusEase) * Math.PI) / 180;
  const haloOpacity = HALO_ALPHA * (0.28 + 0.72 * radiusEase) * (1 - Math.max(0, (p - 0.92) / 0.08));

  // Faint orbital guide ring.
  if (r > 1.5) {
    ctx.save();
    ctx.strokeStyle = 'rgba(243, 241, 236, 0.14)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r + pw * 0.5, r * 0.72 + ph * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (ready) {
    // Crisp monochrome centerpiece.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.drawImage(monoPlate, -pw * 0.5, -ph * 0.5, pw, ph);
    ctx.strokeStyle = p > 0.94 ? 'rgba(243, 241, 236, 0.75)' : 'rgba(243, 241, 236, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
    ctx.restore();

    // Orbiting cyan and amber ghost halos using additive screen blend.
    if (haloOpacity > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = haloOpacity;

      ctx.save();
      ctx.translate(cx + cyanX, cy + cyanY);
      ctx.rotate(tiltRad);
      ctx.drawImage(cyanPlate, -pw * 0.5, -ph * 0.5, pw, ph);
      ctx.strokeStyle = 'rgba(51, 215, 236, 0.75)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.restore();

      ctx.save();
      ctx.translate(cx + amberX, cy + amberY);
      ctx.rotate(-tiltRad);
      ctx.drawImage(amberPlate, -pw * 0.5, -ph * 0.5, pw, ph);
      ctx.strokeStyle = 'rgba(245, 159, 60, 0.75)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
      ctx.restore();

      ctx.restore();
    }
  }

  // Corner registration targets showing exact lock convergence.
  const cornerX = pw * 0.5 + 16;
  const cornerY = ph * 0.5 + 16;
  drawRegistrationMark(cx - cornerX + cyanX * 0.65, cy - cornerY + cyanY * 0.65, '#33d7ec', 0.85);
  drawRegistrationMark(cx - cornerX + amberX * 0.65, cy - cornerY + amberY * 0.65, '#f59f3c', 0.85);
  drawRegistrationMark(cx + cornerX + cyanX * 0.65, cy + cornerY + cyanY * 0.65, '#33d7ec', 0.85);
  drawRegistrationMark(cx + cornerX + amberX * 0.65, cy + cornerY + amberY * 0.65, '#f59f3c', 0.85);

  const deg = Math.round(((p * ORBIT_TURNS * 360) % 360));
  radiusEl.textContent = `${r.toFixed(1)} px`;
  phaseEl.textContent = `${String(deg).padStart(3, '0')}°`;
  cyanEl.textContent = `${cyanX >= 0 ? '+' : ''}${Math.round(cyanX)}, ${cyanY >= 0 ? '+' : ''}${Math.round(cyanY)}`;
  amberEl.textContent = `${amberX >= 0 ? '+' : ''}${Math.round(amberX)}, ${amberY >= 0 ? '+' : ''}${Math.round(amberY)}`;
  statusEl.textContent = p > 0.94 ? 'REGISTERED · LOCKED' : p > 0.4 ? 'CONVERGING · ORBIT' : 'ORBIT · OFFSET';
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
