/**
 * Candy floss spun cloud. A striped paper cone rocks at centre; on click pink sugar floss
 * wraps it in fast orbits, strands accumulating into a huge glossy cloud that blankets the
 * frame; the view swaps beneath, then the whole floss lifts off in one pink sheet with
 * trailing wisps back at the stand. Orbiting streaks accumulate on an offscreen canvas.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRANDS = 720;   // sugar strands in the cloud
const GROW_DUR = 0.46; // seconds of spinning up to a full cloud
const SWAP_AT = 0.48;  // seconds, the view swap beneath the cloud
const LIFT_AT = 0.5;   // seconds, the sheet starts lifting off
const LIFT_DUR = 0.68; // seconds to carry the sheet out of frame
const SPIN = 2.2;      // base radians per second of the orbits
const SQUASH = 0.86;   // vertical squash of the cloud ellipse
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const button = document.querySelector('[data-action]');
const state = { grow: 0, lift: 0 };
let W = 2;
let H = 2;
let acc = document.createElement('canvas');
let accCtx = acc.getContext('2d');

const TONES = ['#f7b8cf', '#f39abf', '#fdd7e4', '#f688b0', '#e97ba6'];
const strands = [];
for (let i = 0; i < STRANDS; i++) {
  const rf = 0.12 + Math.sqrt((i % 97) / 97) * 1.1 + ((i * 13) % 5) * 0.008;
  strands.push({
    rf,
    ph: ((i * 47) % 100) / 100 * Math.PI * 2,
    spd: 1.2 + ((i * 29) % 100) / 100 * 2,
    wob: ((i * 7) % 10) + 4,
    tone: i % 16 === 0 ? '#fff7fa' : TONES[i % TONES.length],
    th: 1 + (i % 3),
    born: Math.min(1, Math.max(0, (rf - 0.12) / 1.05)),
    px: 0,
    py: 0,
    drawn: false,
  });
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  acc.width = canvas.width;
  acc.height = canvas.height;
  accCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function drawCone(x, y, now, g) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(now * (3 + g * 4)) * 0.14);
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.quadraticCurveTo(-30, 20, -46, -22);
  ctx.lineTo(46, -22);
  ctx.quadraticCurveTo(30, 20, 0, 74);
  ctx.closePath();
  ctx.fillStyle = '#f4f1ea';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#e0452f';
  for (let i = -4; i < 5; i++) {
    ctx.save();
    ctx.translate(i * 22, 0);
    ctx.rotate(0.5);
    ctx.fillRect(-5, -70, 10, 150);
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(40, 20, 10, 0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  const g = state.grow;
  const l = state.lift;
  const cx = W / 2;
  const cy = H / 2;
  ctx.lineCap = 'round';

  if (g <= 0 && l <= 0) {
    // a small living wisp while the stand idles
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 26; i++) {
      const a = now * 1.6 + i * 0.6;
      const rr = 40 + (i % 5) * 12;
      ctx.fillStyle = TONES[i % TONES.length];
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr, cy - 30 + Math.sin(a) * rr * SQUASH, 5 - (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawCone(cx, cy + 10, now, 0);
    return;
  }

  const maxR = Math.hypot(W, H) * 0.62 * Math.min(1, Math.pow(g, 0.75));
  const fade = 1 - l;
  for (const s of strands) {
    if (s.born > g || fade <= 0.03) {
      s.drawn = false;
      continue;
    }
    const r = s.rf * maxR * (l > 0 ? Math.max(0.05, 1 - l * 0.96) : 1);
    const ang = s.ph + now * s.spd * SPIN;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r * SQUASH + Math.sin(now * 3 + s.ph) * s.wob * fade;
    if (s.drawn) {
      if (l <= 0) {
        accCtx.globalAlpha = 0.5;
        accCtx.strokeStyle = s.tone;
        accCtx.lineWidth = s.th;
        accCtx.beginPath();
        accCtx.moveTo(s.px, s.py);
        accCtx.lineTo(x, y);
        accCtx.stroke();
      } else {
        ctx.globalAlpha = 0.3 * fade;
        ctx.strokeStyle = s.tone;
        ctx.lineWidth = s.th;
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    s.px = x;
    s.py = y;
    s.drawn = true;
  }
  ctx.globalAlpha = 1;

  if (l > 0) {
    ctx.drawImage(acc, 30 * l, -l * H * 1.02);
  } else if (g > 0) {
    ctx.drawImage(acc, 0, 0);
  }
  drawCone(cx, cy + 10, now, g);
}

function frame(ms) {
  draw(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

let busy = false;
let forward = true;
button.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  accCtx.clearRect(0, 0, W, H);
  state.grow = 0;
  state.lift = 0;
  for (const s of strands) s.drawn = false;
  const showEl = forward ? viewB : viewA;
  const hideEl = forward ? viewA : viewB;
  const tl = gsap.timeline({
    onComplete() {
      state.grow = 0;
      state.lift = 0;
      busy = false;
      forward = !forward;
      button.textContent = forward ? 'Spin the floss' : 'Spin it back';
    },
  });
  tl.to(state, { grow: 1, duration: GROW_DUR, ease: 'power2.out' }, 0);
  tl.set(showEl, { autoAlpha: 1 }, SWAP_AT);
  tl.set(hideEl, { autoAlpha: 0 }, SWAP_AT);
  tl.to(state, { lift: 1, duration: LIFT_DUR, ease: 'power1.inOut' }, LIFT_AT);
});
