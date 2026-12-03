/**
 * Taffy band on 2D canvas.
 *
 * The band is a quadratic curve sampled from each anchor to the pull point. Per sample the
 * thickness is divided by the local strain, so the waist thins exactly where it is held,
 * and a whitening overlay plus stress ticks grow with strain. While held, the pull point
 * chases the pointer through a fast lerp; released, it is a damped spring that oscillates
 * home. The idle ripple only runs while free, so a held band holds still.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 340; // deepest pull before the band refuses to stretch further, px
const FOLLOW = 14; // how quickly the pull point chases the held pointer
const NARROWING = 2.3; // how aggressively the waist thins with strain
const SPRING_K = 130; // snap-back stiffness
const SPRING_D = 9.5; // snap-back damping; lower means more oscillation
const THICK_SHARE = 0.075; // resting band thickness as a share of viewport height
const SEG = 22; // samples per half of the band
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const ctx = stage.getContext('2d');
const stretchOut = document.querySelector('[data-stretch]');
const tensionOut = document.querySelector('[data-tension]');

let W = 1;
let H = 1;
let BASE_Y = 0;
let THICK = 40;
let anchorL = 0;
let anchorR = 0;
let glow = null;
let grabX = 0;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  stage.width = Math.round(W * dpr);
  stage.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  BASE_Y = H * 0.54;
  THICK = Math.max(30, H * THICK_SHARE);
  anchorL = W * 0.055;
  anchorR = W * 0.945;
  if (!grabX) grabX = W / 2;
  glow = ctx.createRadialGradient(W / 2, BASE_Y, 0, W / 2, BASE_Y, Math.max(W, H) * 0.75);
  glow.addColorStop(0, 'rgba(255, 106, 61, 0.08)');
  glow.addColorStop(1, 'rgba(255, 106, 61, 0)');
}
new ResizeObserver(layout).observe(stage);
layout();

let pressed = false;
let pressY = 0;
let pull = 0;
let pullV = 0;
let pullT = 0;

stage.addEventListener('pointerdown', (event) => {
  pressed = true;
  stage.setPointerCapture(event.pointerId);
  grabX = Math.min(anchorR - 90, Math.max(anchorL + 90, event.clientX));
  pressY = event.clientY;
  pullT = pull;
  event.preventDefault();
});

stage.addEventListener('pointermove', (event) => {
  if (!pressed) return;
  pullT = Math.max(-70, Math.min(MAX_PULL, event.clientY - pressY));
});

const release = () => {
  pressed = false;
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

function draw(time) {
  ctx.fillStyle = '#101216';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const px = grabX;
  const py = BASE_Y + pull;
  const strain = Math.max(0, pull / MAX_PULL);
  const amp = pressed ? 0 : Math.min(2.4, Math.abs(pullV) * 0.045 + Math.abs(pull) * 0.012);

  // Sample both halves from anchor to pull point; thickness follows local strain.
  const halves = [];
  for (const ax of [anchorL, anchorR]) {
    const cxMid = ax + (px - ax) * 0.5;
    const cyMid = BASE_Y + (py - BASE_Y) * 0.24;
    const pts = [];
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const it = 1 - t;
      const x = it * it * ax + 2 * it * t * cxMid + t * t * px;
      let y = it * it * BASE_Y + 2 * it * t * cyMid + t * t * py;
      y += Math.sin(t * 9 - time * 7) * amp * (0.25 + t);
      pts.push({ x, y, t });
    }
    halves.push(pts);
  }

  const thickness = (t) =>
    (THICK / (1 + strain * NARROWING * t)) * (1 + (Math.max(0, -pull) / MAX_PULL) * 0.35);

  // Offset each centre point along a left-to-right normal so both halves stitch cleanly.
  // The right half is stored reversed, so both edges run anchor → pull → anchor in order.
  const top = [];
  const bot = [];
  halves.forEach((pts, halfIndex) => {
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const q = pts[Math.min(pts.length - 1, i + 1)];
      const r = pts[Math.max(0, i - 1)];
      let txv = q.x - r.x;
      let tyv = q.y - r.y;
      const tl = Math.hypot(txv, tyv) || 1;
      txv /= tl;
      tyv /= tl;
      if (txv < 0) {
        txv = -txv;
        tyv = -tyv;
      }
      const nx = -tyv;
      const ny = txv;
      const half = thickness(p.t) / 2;
      const slot = halfIndex === 0 ? i : 2 * SEG - i;
      top[slot] = { x: p.x + nx * half, y: p.y + ny * half };
      bot[slot] = { x: p.x - nx * half, y: p.y - ny * half };
    }
  });

  const band = new Path2D();
  band.moveTo(top[0].x, top[0].y);
  for (let i = 1; i < top.length; i++) band.lineTo(top[i].x, top[i].y);
  for (let i = bot.length - 1; i >= 0; i--) band.lineTo(bot[i].x, bot[i].y);
  band.closePath();

  const grad = ctx.createLinearGradient(0, BASE_Y - THICK, 0, py + THICK);
  grad.addColorStop(0, '#ff8a5c');
  grad.addColorStop(0.5, '#ff5a35');
  grad.addColorStop(1, '#d8432a');
  ctx.fillStyle = grad;
  ctx.fill(band);
  if (strain > 0.02) {
    ctx.fillStyle = `rgba(255, 244, 230, ${(strain * 0.16).toFixed(3)})`;
    ctx.fill(band);
  }
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(24, 10, 6, 0.5)';
  ctx.stroke(band);

  // Sheen along the centre line.
  ctx.beginPath();
  halves.forEach((pts, index) => {
    pts.forEach((p, i) => {
      if (index > 0 && i === 0) return;
      if (index === 0 && i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
  });
  ctx.strokeStyle = 'rgba(255, 235, 220, 0.32)';
  ctx.lineWidth = Math.max(2, THICK * 0.1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Stress whitening ticks once the pull passes a third of the range.
  if (strain > 0.3) {
    ctx.strokeStyle = `rgba(255, 245, 235, ${((strain - 0.3) * 0.5).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    halves.forEach((pts) => {
      for (let i = 3; i < pts.length - 3; i += 4) {
        const p = pts[i];
        const half = thickness(p.t) / 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - half * 0.6);
        ctx.lineTo(p.x, p.y + half * 0.6);
        ctx.stroke();
      }
    });
  }

  // Anchor plates and bolts.
  for (const ax of [anchorL, anchorR]) {
    ctx.beginPath();
    ctx.roundRect(ax - 22, BASE_Y - THICK * 0.95, 44, THICK * 1.9, 9);
    ctx.fillStyle = '#272c35';
    ctx.fill();
    ctx.strokeStyle = '#3f4653';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#151920';
    for (const off of [-THICK * 0.55, THICK * 0.55]) {
      ctx.beginPath();
      ctx.arc(ax, BASE_Y + off, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Grip ring at the pull point.
  const ringA = pressed ? 0.95 : 0.3 + Math.min(0.4, Math.abs(pullV) * 0.02);
  ctx.beginPath();
  ctx.arc(px, py, 15, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(244, 241, 234, ${ringA.toFixed(2)})`;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ff5a35';
  ctx.fill();

  const straight = anchorR - anchorL;
  const arc = straight * (1 + strain * 0.42 + Math.max(0, -pull) / MAX_PULL * -0.12);
  stretchOut.textContent = `${arc.toFixed(2)}×`;
  tensionOut.textContent = `${String(Math.round(Math.min(1.2, strain) * 100)).padStart(3, '0')}%`;
}

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.032, Math.max(0.001, (now - prev) / 1000));
  prev = now;
  if (pressed) {
    pull += (pullT - pull) * (1 - Math.exp(-FOLLOW * dt));
    pullV = 0;
  } else {
    pullV += (-SPRING_K * pull - SPRING_D * pullV) * dt;
    pull += pullV * dt;
  }
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
