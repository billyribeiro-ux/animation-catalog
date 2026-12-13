/**
 * Waist-level finder flip. Clicking the camera raises the hood onto a dim, laterally
 * reversed ground glass; a beat later the magnifier drops in and the image rights itself,
 * magnifies and brightens. One paused GSAP timeline drives the whole sequence.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOOD_POP = 0.55; // seconds for the hood lid to fold back
const GLASS_IN = 0.4; // seconds for the dim mirrored view to appear
const MAGNIFIER_AT = 1.38; // seconds after the click when the magnifier drops
const FLIP_TIME = 0.5; // seconds for the flip, magnification and brightening
// -----------------------------------------------------------------------------------------------

const camera = document.querySelector('[data-camera]');
const lid = document.querySelector('[data-lid]');
const view = document.querySelector('[data-view]');
const dimmer = document.querySelector('[data-dimmer]');
const mag = document.querySelector('[data-mag]');
const statusEl = document.querySelector('[data-status]');
const statusText = document.querySelector('[data-status-text]');
const glass = document.querySelector('[data-glass]');

// Park the magnifier above the hood in px so the drop tween matches units, and park the
// ground-glass mirror through GSAP itself: a CSS scaleX(-1) is read back as a 180° rotation,
// which would make the later scaleX flip a no-op.
gsap.set(mag, { y: -170 });
gsap.set(view, { scaleX: -1 });

// -- The harbour scene painted onto the ground glass -------------------------------------------
function cloud(cx, x, y, r) {
  cx.fillStyle = 'rgba(250, 240, 216, 0.65)';
  cx.beginPath();
  cx.arc(x, y, r * 0.42, 0, Math.PI * 2);
  cx.arc(x + r * 0.4, y - r * 0.12, r * 0.3, 0, Math.PI * 2);
  cx.arc(x - r * 0.38, y + r * 0.06, r * 0.26, 0, Math.PI * 2);
  cx.fill();
}

function paintHarbor() {
  const cx = glass.getContext('2d');
  const w = glass.width;
  const h = glass.height;
  // sky
  let g = cx.createLinearGradient(0, 0, 0, h * 0.62);
  g.addColorStop(0, '#f6dfae');
  g.addColorStop(1, '#eabb7d');
  cx.fillStyle = g;
  cx.fillRect(0, 0, w, h * 0.62);
  // sun, upper left
  g = cx.createRadialGradient(w * 0.22, h * 0.26, 6, w * 0.22, h * 0.26, w * 0.22);
  g.addColorStop(0, 'rgba(255, 250, 228, 0.95)');
  g.addColorStop(0.25, 'rgba(255, 236, 180, 0.55)');
  g.addColorStop(1, 'rgba(255, 236, 180, 0)');
  cx.fillStyle = g;
  cx.fillRect(0, 0, w, h * 0.62);
  cx.fillStyle = '#fff6da';
  cx.beginPath();
  cx.arc(w * 0.22, h * 0.26, w * 0.055, 0, Math.PI * 2);
  cx.fill();
  cloud(cx, w * 0.74, h * 0.18, w * 0.13);
  cloud(cx, w * 0.6, h * 0.3, w * 0.09);
  // gull, upper right
  cx.strokeStyle = 'rgba(60, 46, 30, 0.85)';
  cx.lineWidth = 4;
  cx.lineCap = 'round';
  cx.beginPath();
  cx.moveTo(w * 0.8, h * 0.12);
  cx.quadraticCurveTo(w * 0.825, h * 0.095, w * 0.85, h * 0.12);
  cx.moveTo(w * 0.85, h * 0.12);
  cx.quadraticCurveTo(w * 0.875, h * 0.095, w * 0.9, h * 0.12);
  cx.stroke();
  // headland on the left edge
  cx.fillStyle = '#6b4f2e';
  cx.beginPath();
  cx.moveTo(0, h * 0.44);
  cx.quadraticCurveTo(w * 0.09, h * 0.42, w * 0.13, h * 0.52);
  cx.lineTo(w * 0.13, h * 0.62);
  cx.lineTo(0, h * 0.62);
  cx.closePath();
  cx.fill();
  // sea
  g = cx.createLinearGradient(0, h * 0.62, 0, h);
  g.addColorStop(0, '#d39a58');
  g.addColorStop(0.4, '#a86e38');
  g.addColorStop(1, '#6f4722');
  cx.fillStyle = g;
  cx.fillRect(0, h * 0.62, w, h * 0.38);
  cx.strokeStyle = 'rgba(255, 232, 190, 0.3)';
  cx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = h * (0.65 + i * 0.038);
    cx.beginPath();
    cx.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) cx.lineTo(x, y + Math.sin(x * 0.03 + i) * 3);
    cx.stroke();
  }
  // boat, right of centre
  const bx = w * 0.56;
  const by = h * 0.6;
  cx.fillStyle = 'rgba(46, 30, 16, 0.3)';
  cx.beginPath();
  cx.ellipse(bx, by + h * 0.035, w * 0.075, h * 0.014, 0, 0, Math.PI * 2);
  cx.fill();
  cx.fillStyle = '#3c2c1c';
  cx.beginPath();
  cx.moveTo(bx - w * 0.075, by);
  cx.quadraticCurveTo(bx, by + h * 0.03, bx + w * 0.075, by);
  cx.lineTo(bx + w * 0.055, by + h * 0.022);
  cx.lineTo(bx - w * 0.055, by + h * 0.022);
  cx.closePath();
  cx.fill();
  cx.strokeStyle = '#4a3826';
  cx.lineWidth = 5;
  cx.beginPath();
  cx.moveTo(bx, by);
  cx.lineTo(bx, h * 0.24);
  cx.stroke();
  // mainsail right of the mast, jib left
  cx.fillStyle = '#f7ead0';
  cx.beginPath();
  cx.moveTo(bx + 4, h * 0.26);
  cx.lineTo(bx + w * 0.085, h * 0.565);
  cx.lineTo(bx + 4, h * 0.565);
  cx.closePath();
  cx.fill();
  cx.fillStyle = '#e6d3ae';
  cx.beginPath();
  cx.moveTo(bx - 4, h * 0.3);
  cx.lineTo(bx - w * 0.058, h * 0.565);
  cx.lineTo(bx - 4, h * 0.565);
  cx.closePath();
  cx.fill();
  // red pennant flying LEFT from the masthead
  cx.fillStyle = '#c0392b';
  cx.beginPath();
  cx.moveTo(bx, h * 0.24);
  cx.lineTo(bx - w * 0.052, h * 0.255);
  cx.lineTo(bx, h * 0.272);
  cx.closePath();
  cx.fill();
  // buoy and mooring posts, lower left
  cx.fillStyle = '#d35400';
  cx.beginPath();
  cx.arc(w * 0.16, h * 0.74, w * 0.014, 0, Math.PI * 2);
  cx.fill();
  cx.fillStyle = '#4a3520';
  cx.fillRect(w * 0.075, h * 0.8, w * 0.016, h * 0.14);
  cx.fillRect(w * 0.115, h * 0.84, w * 0.013, h * 0.1);
  // ground-glass treatment: dim, desaturating tint and vignette (grain lands when loaded)
  cx.fillStyle = 'rgba(34, 40, 34, 0.3)';
  cx.fillRect(0, 0, w, h);
  const vg = cx.createRadialGradient(w / 2, h / 2, h * 0.32, w / 2, h / 2, h * 0.78);
  vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vg.addColorStop(1, 'rgba(8, 10, 8, 0.5)');
  cx.fillStyle = vg;
  cx.fillRect(0, 0, w, h);
}
paintHarbor();

const noiseImg = new Image();
noiseImg.onload = () => {
  const cx = glass.getContext('2d');
  cx.globalAlpha = 0.1;
  cx.fillStyle = cx.createPattern(noiseImg, 'repeat');
  cx.fillRect(0, 0, glass.width, glass.height);
  cx.globalAlpha = 1;
};
noiseImg.src = '/assets/noise.png';

// -- The sequence -------------------------------------------------------------------------------
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
tl.to(lid, { rotationX: 106, duration: HOOD_POP }, 0.02)
  .fromTo(view, { opacity: 0 }, { opacity: 1, duration: GLASS_IN, ease: 'power1.out' }, 0.16)
  .to(mag, { y: 0, opacity: 1, duration: FLIP_TIME + 0.05, ease: 'back.out(1.25)' }, MAGNIFIER_AT)
  // the flip lives on the wrapper, the magnification on the canvas itself, so the image
  // rights itself without a horizontal stretch
  .to(view, { scaleX: 1, duration: FLIP_TIME, ease: 'power3.inOut' }, MAGNIFIER_AT)
  .to(glass, { scale: 1.18, duration: FLIP_TIME, ease: 'power3.inOut' }, MAGNIFIER_AT)
  .to(dimmer, { opacity: 0, duration: FLIP_TIME, ease: 'power2.out' }, MAGNIFIER_AT + 0.04);

const STATUS = [
  [0.001, 'Hood closed — tap the camera', ''],
  [0.5, 'Ground glass · dim, laterally reversed', 'open'],
  [MAGNIFIER_AT, 'Magnifier down · righted and bright', 'flip'],
];
let lastStatus = -1;
tl.eventCallback('onUpdate', () => {
  let s = 0;
  for (let i = 0; i < STATUS.length; i++) if (tl.time() >= STATUS[i][0]) s = i;
  if (s === lastStatus) return;
  lastStatus = s;
  statusText.textContent = STATUS[s][1];
  statusEl.className = ('status ' + STATUS[s][2]).trim();
});

let raised = false;
camera.addEventListener('click', () => {
  if (tl.isActive()) return;
  if (!raised) {
    raised = true;
    tl.play(0);
  } else {
    raised = false;
    tl.reverse();
  }
});
