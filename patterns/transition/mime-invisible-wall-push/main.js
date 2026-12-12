/**
 * Mime invisible wall push. The outgoing page is drawn once to an offscreen canvas; on click
 * a mime leans on an invisible plane at frame centre and the page crumples and compresses
 * against it, then the performer steps through as the new page unfolds flat from the wall
 * line outward. All motion is a pose object tweened in seconds.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_AT = 0.15;  // seconds after the click when the lean and crumple start
const PRESS_TIME = 1.15; // seconds the lean and crumple take
const WIPE_AT = 1.3;    // seconds when the new page unfolds from the wall outward
const WIPE_TIME = 0.35; // seconds the unfold takes
const STEP_AT = 1.35;   // seconds when the mime steps through the plane
const STEP_TIME = 0.45; // seconds the step takes
const OUT_AT = 1.4;     // seconds when the crumple pinches away
const OUT_TIME = 0.42;  // seconds the pinch takes
const MIME_H = 0.62;    // mime height, share of the viewport height
const FLOOR = 0.88;     // floor line, share of the viewport height
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const goBtn = document.querySelector('.go');
const backBtn = document.querySelector('.back');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let planeX = 0;
let offA = null;
let spot = null;
const mime = { x0: 0, x1: 0, h: 0, footY: 0 };
const pose = { press: 0, wipe: 0, step: 0, out: 0 };
const A_INK = '#1b1712';
const A_PAPER = '#f2ede3';
const A_RUST = '#b8451a';

const plateImg = new Image();
plateImg.src = '/assets/abstract-02.jpg';
plateImg.onload = () => drawA();

function wrapText(c, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (c.measureText(test).width > maxW && line) {
      c.fillText(line, x, yy);
      line = word;
      yy += lh;
    } else {
      line = test;
    }
  }
  if (line) c.fillText(line, x, yy);
}

// The outgoing page, drawn once at full resolution.
function drawA() {
  if (!offA) return;
  const c = offA.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = A_PAPER;
  c.fillRect(0, 0, W, H);
  c.textBaseline = 'alphabetic';
  c.fillStyle = 'rgba(27,23,18,0.66)';
  c.font = '600 14px "Inter Var"';
  c.fillText('MIME STUDY · NO. 4', W * 0.06, H * 0.17);
  c.fillStyle = A_INK;
  c.font = '700 68px "Mona Sans Var"';
  c.fillText('The wall is', W * 0.06, H * 0.31);
  const w1 = c.measureText('right ').width;
  c.fillText('right', W * 0.06, H * 0.31 + 76);
  c.fillStyle = A_RUST;
  c.font = 'italic 400 58px "Lora Var"';
  c.fillText('here.', W * 0.06 + w1, H * 0.31 + 76);
  c.fillStyle = 'rgba(27,23,18,0.78)';
  c.font = '400 20px "Inter Var"';
  wrapText(
    c,
    'No bricks, no mortar — only a plane the whole page has to respect. Lean, and the paper folds against nothing at all.',
    W * 0.06,
    H * 0.52,
    W * 0.28,
    30
  );
  const x0 = W * 0.68;
  const y0 = H * 0.16;
  const pw = W * 0.26;
  const ph = H * 0.42;
  c.fillStyle = '#faf6ec';
  c.fillRect(x0 - 12, y0 - 12, pw + 24, ph + 24);
  if (plateImg.complete && plateImg.naturalWidth > 0) {
    c.drawImage(plateImg, x0, y0, pw, ph);
  }
  c.strokeStyle = 'rgba(27,23,18,0.6)';
  c.lineWidth = 2;
  c.strokeRect(x0 - 12, y0 - 12, pw + 24, ph + 24);
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  planeX = W * 0.5;
  mime.x0 = W * 0.455;
  mime.x1 = W * 0.545;
  mime.h = H * MIME_H;
  mime.footY = H * FLOOR;
  offA = document.createElement('canvas');
  offA.width = Math.round(W * DPR);
  offA.height = Math.round(H * DPR);
  drawA();
  spot = ctx.createRadialGradient(planeX, H * 0.44, 10, planeX, H * 0.44, W * 0.55);
  spot.addColorStop(0, 'rgba(255,224,186,0.16)');
  spot.addColorStop(1, 'rgba(255,224,186,0)');
}
layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawA);

function rr2(c, x, y, w, hh, r) {
  c.beginPath();
  c.roundRect(x, y, w, hh, r);
}

function seg(c, pts, lw, color) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

function drawMime(c) {
  const h = mime.h;
  const footY = mime.footY;
  const press = pose.press * (1 - pose.step * 0.9);
  const walking = pose.step > 0.01 && pose.step < 0.99;
  const swing = walking ? Math.sin(pose.step * Math.PI * 4) * h * 0.085 : 0;
  const bob = walking ? Math.abs(Math.sin(pose.step * Math.PI * 4)) * 5 : 0;
  const px = mime.x0 + (mime.x1 - mime.x0) * pose.step;
  const lw = h * 0.058;
  const ink = '#17131c';
  const shirt = '#f6f2e7';
  const stripe = '#28304e';
  const skin = '#f8f4ea';
  const hipY = footY - h * 0.46;
  const shY = footY - h * 0.77;
  const hipX = px - press * h * 0.015;
  const shX = px + press * h * 0.1;
  const by = bob;

  const frontFoot = { x: px + h * (0.07 + press * 0.05) + swing, y: footY };
  const backFoot = { x: px - h * (0.07 + press * 0.09) - swing, y: footY };
  for (const [foot, dir] of [[frontFoot, 1], [backFoot, -1]]) {
    const knee = { x: (hipX + foot.x) / 2 + dir * h * 0.02, y: (hipY + footY) / 2 };
    // Light rim under the dark legs so they keep their shape on the dark second page.
    seg(c, [[hipX, hipY - by], [knee.x, knee.y], [foot.x, foot.y]], lw * 1.15 + 4, 'rgba(255,255,255,0.22)');
    seg(c, [[hipX, hipY - by], [knee.x, knee.y], [foot.x, foot.y]], lw * 1.15, ink);
  }
  for (const foot of [frontFoot, backFoot]) {
    rr2(c, foot.x - lw * 1.1 - 2, footY - lw * 0.55 - 2, lw * 2.6 + 4, lw * 1.1 + 4, lw * 0.5 + 2);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    c.fill();
    rr2(c, foot.x - lw * 1.1, footY - lw * 0.55, lw * 2.6, lw * 1.1, lw * 0.5);
    c.fillStyle = ink;
    c.fill();
  }

  const tl2 = Math.hypot(shX - hipX, shY - hipY) + 8;
  const ang = Math.atan2(shX - hipX, hipY - shY);
  c.save();
  c.translate(hipX, hipY - by);
  c.rotate(ang);
  const tw = h * 0.155;
  rr2(c, -tw / 2, -tl2, tw, tl2 + 6, tw * 0.4);
  c.fillStyle = shirt;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = ink;
  c.stroke();
  c.save();
  rr2(c, -tw / 2, -tl2, tw, tl2 + 6, tw * 0.4);
  c.clip();
  c.fillStyle = stripe;
  for (let sy = -tl2 + 10; sy < -4; sy += h * 0.055) {
    c.fillRect(-tw / 2, sy, tw, h * 0.024);
  }
  c.restore();
  c.restore();

  for (const side of [-1, 1]) {
    const rx = px + side * h * 0.075;
    const ry = hipY - by + h * 0.03;
    const wxT = planeX - side * 5;
    const wyT = shY - by + h * (side > 0 ? 0.03 : 0.11);
    const wx = rx + (wxT - rx) * press;
    const wy = ry + (wyT - ry) * press;
    const elbow = { x: (shX + wx) / 2 + side * h * 0.05 * (1 - press * 0.6), y: (shY - by + wy) / 2 + h * 0.03 };
    seg(c, [[shX, shY - by], [elbow.x, elbow.y], [wx, wy]], lw * 1.3, ink);
    seg(c, [[shX, shY - by], [elbow.x, elbow.y], [wx, wy]], lw * 0.85, shirt);
    c.beginPath();
    c.arc(wx, wy, lw * 0.72, 0, 7);
    c.fillStyle = skin;
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = ink;
    c.stroke();
  }

  const headR = h * 0.072;
  const hx0 = shX + h * 0.012;
  const hy0 = shY - by - headR * 0.9;
  c.beginPath();
  c.arc(hx0, hy0, headR, 0, 7);
  c.fillStyle = skin;
  c.fill();
  c.lineWidth = 2.6;
  c.strokeStyle = ink;
  c.stroke();
  c.save();
  c.translate(hx0 - headR * 0.15, hy0 - headR * 0.85);
  c.rotate(-0.16);
  c.beginPath();
  c.ellipse(0, 0, headR * 1.05, headR * 0.55, 0, 0, 7);
  c.fillStyle = stripe;
  c.fill();
  c.beginPath();
  c.arc(0, -headR * 0.55, headR * 0.13, 0, 7);
  c.fill();
  c.restore();
  c.strokeStyle = ink;
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(hx0 + headR * 0.28, hy0 - headR * 0.22);
  c.lineTo(hx0 + headR * 0.62, hy0 - headR * 0.26);
  c.stroke();
  c.beginPath();
  c.arc(hx0 + headR * 0.34, hy0 + headR * 0.22, headR * 0.24, 0.35, Math.PI - 0.55);
  c.stroke();
}

function render() {
  ctx.clearRect(0, 0, W, H);
  const pileAlpha = 1 - pose.out;
  const leftB = W * 0.51 * (1 - pose.wipe);
  const rightB = W * (1 - 0.51 * (1 - pose.wipe));
  // Stage wings visible where the crumpling page no longer reaches.
  if (pose.press > 0.02 && pose.wipe < 0.999) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, Math.min(leftB, planeX), H);
    ctx.rect(Math.max(rightB, planeX), 0, W - Math.max(rightB, planeX), H);
    ctx.clip();
    ctx.fillStyle = '#191420';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,235,210,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, H * FLOOR);
    ctx.lineTo(W, H * FLOOR);
    ctx.stroke();
    ctx.restore();
  }
  // The outgoing page, crumpling toward the unseen plane.
  if (pileAlpha > 0.01) {
    ctx.globalAlpha = pileAlpha;
    const press = pose.press;
    const cf = (1 - 0.86 * press) * (1 - 0.92 * pose.out);
    const N = 16;
    const sw = planeX / N;
    for (let half = 0; half < 2; half++) {
      for (let i = 0; i < N; i++) {
        const wob = 1 + press * (0.2 * Math.sin(i * 2.1 + half * 1.7) + 0.1 * Math.sin(i * 4.7));
        const dw = sw * cf * wob;
        const dist = half === 0 ? planeX - (i + 1) * sw : i * sw;
        const dx = half === 0 ? planeX - dist * cf - dw : planeX + dist * cf;
        const dy = Math.sin(i * 1.3 + half * 2.2) * press * 10;
        const sx = (half === 0 ? i * sw : planeX + i * sw) * DPR;
        ctx.drawImage(offA, sx, 0, sw * DPR, H * DPR, dx, dy, dw + 0.6, H);
      }
    }
    if (press > 0.05) {
      for (let half = 0; half < 2; half++) {
        let d = 0;
        for (let i = N - 1; i >= 0; i--) {
          const wob = 1 + press * (0.2 * Math.sin(i * 2.1 + half * 1.7) + 0.1 * Math.sin(i * 4.7));
          const dw = sw * cf * wob;
          const x0 = half === 0 ? planeX - d - dw : planeX + d;
          const a = press * (i % 2 === 0 ? 0.22 : 0.12);
          ctx.fillStyle = i % 2 === 0 ? `rgba(24,14,8,${a})` : `rgba(255,250,240,${a * 0.6})`;
          ctx.fillRect(x0, 0, dw + 0.6, H);
          d += dw;
        }
      }
      if (press > 0.5) {
        ctx.strokeStyle = `rgba(20,10,6,${(press - 0.5) * 0.8 * (1 - pose.out)})`;
        ctx.lineWidth = 2.5;
        for (const offC of [-52, -20, 22, 54]) {
          ctx.beginPath();
          for (let y = 0; y <= H; y += 24) {
            const xx = planeX + offC + Math.sin(y * 0.02 + offC) * 6;
            if (y === 0) ctx.moveTo(xx, y);
            else ctx.lineTo(xx, y);
          }
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  drawMime(ctx);
}

const tl = gsap.timeline({ paused: true });
tl.to('.go', { autoAlpha: 0, duration: 0.22, ease: 'power1.out' }, 0.02);
tl.to(pose, { press: 1, duration: PRESS_TIME, ease: 'power1.inOut' }, PRESS_AT);
tl.to('.viewB', { clipPath: 'inset(0% 0% 0% 0%)', duration: WIPE_TIME, ease: 'power2.out' }, WIPE_AT);
tl.to(pose, { wipe: 1, duration: WIPE_TIME, ease: 'power2.out' }, WIPE_AT);
tl.to(pose, { step: 1, duration: STEP_TIME, ease: 'power1.inOut' }, STEP_AT);
tl.to(pose, { out: 1, duration: OUT_TIME, ease: 'power1.in' }, OUT_AT);
tl.to('.back', { autoAlpha: 1, duration: 0.25, ease: 'power1.out' }, 1.6);

goBtn.addEventListener('click', () => {
  if (tl.progress() === 0) tl.play(0);
});
backBtn.addEventListener('click', () => {
  if (tl.progress() === 1) tl.reverse();
});

function frame() {
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
