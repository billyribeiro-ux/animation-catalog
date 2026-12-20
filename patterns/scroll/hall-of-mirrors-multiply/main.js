/**
 * Hall of mirrors — one dancer multiplied by a swivelling gilt hall.
 *
 * A fixed canvas paints a one-point-perspective mirrored hall; a tall track gives the page
 * its scroll range. Scroll progress turns each wall pane from its fanned rest angle into
 * alignment (later panes lag behind), while the reflections' poses fan out mid-scroll and
 * converge, so the hall ends as an endless colonnade of a single figure with the deep panes
 * dimmed. Candlepoints flicker as the only idle motion, and every frame is drawn straight
 * from scroll progress, so a programmatic scrollTo lands exactly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REST_ANGLES = [0.72, -0.6, 0.66, -0.58, 0.5]; // fan angle of each rank at scroll 0, radians
const LEFT_SCALES = [0.92, 0.46, 0.24, 0.13, 0.07]; // perspective scale per rank, near first
const RIGHT_SCALES = [0.86, 0.46, 0.24, 0.13]; // the near right pane sits a little deeper
const SWIVEL_WINDOW = [0.38, 0.56]; // scroll span of the nearest pane's turn
const SWIVEL_STAGGER = 0.1; // extra scroll before each next pane begins to turn
const POSE_SPREAD = 0.55; // pose fan across the reflections at mid-scroll
const DEPTH_ALPHA = 0.75; // reflection alpha of the nearest rank
const FADE_PER_RANK = 0.82; // reflection alpha multiplied per further rank
const ACT_SPLIT = [0.38, 0.97]; // scroll points where Act II and Act III begin
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const actEl = document.querySelector('[data-act]');
const countEl = document.querySelector('[data-count]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;

function resize() {
  W = Math.max(2, canvas.clientWidth);
  H = Math.max(2, canvas.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => {
  const t = clamp01((x - a) / (b - a || 1));
  return t * t * (3 - 2 * t);
};

let progress = 0;
function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp01(window.scrollY / max) : 0;
}
window.addEventListener('scroll', () => {
  readScroll();
  render(performance.now());
});
window.addEventListener('resize', () => {
  resize();
  readScroll();
});
resize();
readScroll();

// Soft radial sprites for candle glow, drawn once and blitted every frame.
function makeSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}
const glowSprite = makeSprite(128, [
  [0, 'rgba(255,178,96,0.85)'],
  [0.4, 'rgba(255,150,60,0.28)'],
  [1, 'rgba(255,150,60,0)'],
]);

function limb(g, x1, y1, x2, y2, w1, w2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * 0.5;
  const ny = (dx / len) * 0.5;
  g.beginPath();
  g.moveTo(x1 + nx * w1, y1 + ny * w1);
  g.lineTo(x2 + nx * w2, y2 + ny * w2);
  g.lineTo(x2 - nx * w2, y2 - ny * w2);
  g.lineTo(x1 - nx * w1, y1 - ny * w1);
  g.closePath();
  g.fill();
  g.beginPath();
  g.arc(x1, y1, w1, 0, 6.2832);
  g.fill();
  g.beginPath();
  g.arc(x2, y2, w2, 0, 6.2832);
  g.fill();
}

// A stylised dancer, feet at (x, footY), height h, pose 0 (arabesque) to 1 (attitude),
// flip -1 mirrors her. Painted in the caller's fillStyle; the sash is always gilt.
function drawDancer(g, x, footY, h, pose, flip, withSash) {
  const P = (px, py) => [x + flip * px * h, footY - py * h];
  const mix = (a, b) => a + (b - a) * pose;
  const [s1x, s1y] = P(0.005, 0.48);
  const [s2x, s2y] = P(0.032, 0.25);
  const [s3x, s3y] = P(0.048, 0.02);
  const [kx, ky] = P(mix(-0.24, -0.2), mix(0.44, 0.35));
  const [tx, ty] = P(mix(-0.5, -0.3), mix(0.4, 0.235));
  const [fx, fy] = P(mix(0.15, 0.19), mix(0.83, 0.77));
  const [hx, hy] = P(mix(0.235, 0.3), mix(0.965, 0.815));
  const [bx, by] = P(mix(-0.12, -0.155), mix(0.64, 0.605));
  const [gx, gy] = P(mix(-0.21, -0.255), mix(0.555, 0.5));
  const lean = 0.02 + pose * 0.03;
  const [shx, shy] = P(lean, 0.745);
  const [wax, way] = P(lean * 0.5, 0.585);
  const [plx, ply] = P(0, 0.485);
  const [nex, ney] = P(lean + 0.01, 0.8);
  const [hdx, hdy] = P(lean + 0.03, 0.855);

  limb(g, shx, shy, plx, ply, 0.052 * h, 0.06 * h); // torso
  limb(g, s1x, s1y, s2x, s2y, 0.05 * h, 0.028 * h); // standing leg
  limb(g, s2x, s2y, s3x, s3y, 0.028 * h, 0.012 * h);
  const [toex, toey] = P(0.085, 0);
  g.beginPath();
  g.moveTo(s3x, s3y);
  g.lineTo(toex, toey);
  g.lineTo(P(0.05, 0)[0], P(0.05, 0)[1]);
  g.closePath();
  g.fill();
  limb(g, P(-0.005, 0.48)[0], P(-0.005, 0.48)[1], kx, ky, 0.05 * h, 0.026 * h); // working leg
  limb(g, kx, ky, tx, ty, 0.026 * h, 0.01 * h);
  limb(g, shx, shy, fx, fy, 0.034 * h, 0.018 * h); // front arm, raised
  limb(g, fx, fy, hx, hy, 0.018 * h, 0.01 * h);
  limb(g, P(-0.005, 0.74)[0], P(-0.005, 0.74)[1], bx, by, 0.034 * h, 0.018 * h); // back arm
  limb(g, bx, by, gx, gy, 0.018 * h, 0.01 * h);
  limb(g, shx, shy, nex, ney, 0.02 * h, 0.016 * h); // neck
  g.beginPath();
  g.arc(hdx, hdy, 0.052 * h, 0, 6.2832);
  g.fill();
  const [bux, buy] = P(lean + 0.075, 0.9);
  g.beginPath();
  g.arc(bux, buy, 0.021 * h, 0, 6.2832);
  g.fill();
  for (let i = 0; i < 5; i++) {
    // tutu: fanned petals at the hips
    const a = flip * (-0.9 + i * 0.42);
    g.save();
    g.translate(plx + Math.cos(a) * 0.085 * h, ply + Math.sin(a) * 0.03 * h + 0.014 * h);
    g.rotate(a * 0.35);
    g.beginPath();
    g.ellipse(0, 0, 0.082 * h, 0.026 * h, 0, 0, 6.2832);
    g.fill();
    g.restore();
  }
  if (withSash) {
    g.save();
    g.translate(wax, way);
    g.rotate(flip * -0.25);
    g.fillStyle = '#d9a844';
    g.fillRect(-0.035 * h, -0.011 * h, 0.07 * h, 0.022 * h);
    g.restore();
  }
}

function paneBox(scale, side) {
  const vpx = W * 0.34;
  const cx = vpx + side * W * 0.3 * scale;
  const w = H * 0.23 * scale;
  const bottom = H * (0.955 - 0.5 * (1 - scale));
  const h = H * 0.78 * scale;
  return { cx, w, bottom, top: bottom - h, h, s: scale };
}

function paneAngle(rank, p) {
  const a0 = SWIVEL_WINDOW[0] + rank * SWIVEL_STAGGER;
  return REST_ANGLES[rank] * (1 - ss(a0, a0 + (SWIVEL_WINDOW[1] - SWIVEL_WINDOW[0]), p));
}

function quadPath(g, q) {
  g.beginPath();
  g.moveTo(q[0][0], q[0][1]);
  g.lineTo(q[1][0], q[1][1]);
  g.lineTo(q[2][0], q[2][1]);
  g.lineTo(q[3][0], q[3][1]);
  g.closePath();
}

function insetQuad(q, amount) {
  const cxq = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4;
  const cyq = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
  return q.map(([qx, qy]) => {
    const dx = cxq - qx;
    const dy = cyq - qy;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(amount, d * 0.35);
    return [qx + (dx / d) * k, qy + (dy / d) * k];
  });
}

function giltQuad(g, q, s, glint, centerSide) {
  quadPath(g, q);
  g.strokeStyle = '#c9a25a';
  g.lineWidth = Math.max(1.5, 4.6 * s);
  g.stroke();
  quadPath(g, insetQuad(q, 4.5 * s));
  g.strokeStyle = 'rgba(94,64,20,0.85)';
  g.lineWidth = Math.max(1, 1.5 * s);
  g.stroke();
  g.fillStyle = '#e9c878';
  const r = Math.max(1.2, 2.4 * s);
  for (const [qx, qy] of q) {
    g.beginPath();
    g.arc(qx, qy, r, 0, 6.2832);
    g.fill();
  }
  if (glint > 0.04) {
    // candlelight catching the gilt: a bright pass along the top and the hall-side edge
    g.strokeStyle = `rgba(255,236,180,${0.75 * glint})`;
    g.lineWidth = Math.max(1, 2 * s);
    g.beginPath();
    g.moveTo(q[0][0], q[0][1]);
    g.lineTo(q[1][0], q[1][1]);
    g.stroke();
    g.beginPath();
    if (centerSide > 0) {
      g.moveTo(q[1][0], q[1][1]);
      g.lineTo(q[2][0], q[2][1]);
    } else {
      g.moveTo(q[3][0], q[3][1]);
      g.lineTo(q[2][0], q[2][1]);
    }
    g.stroke();
  }
}

let reflCount = 0;

function drawPane(scale, side, rank, p, t) {
  const pb = paneBox(scale, side);
  const ang = paneAngle(rank, p);
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  const half = pb.w / 2;
  const shift = sn * half * 0.22;
  const tilt = sn * H * 0.018;
  const xL = pb.cx + shift - half * c;
  const xR = pb.cx + shift + half * c;
  const q = [
    [xL + tilt, pb.top],
    [xR + tilt, pb.top],
    [xR - tilt * 0.4, pb.bottom],
    [xL - tilt * 0.4, pb.bottom],
  ];

  // the frame's own thickness, visible while the pane is turned
  if (Math.abs(sn) > 0.05) {
    const face = sn > 0 ? 1 : 0;
    const out = Math.abs(sn) * half * 0.5;
    const e0 = q[face === 1 ? 1 : 0];
    const e1 = q[face === 1 ? 2 : 3];
    const dir = face === 1 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(e0[0], e0[1]);
    ctx.lineTo(e0[0] + dir * out, e0[1] + H * 0.008);
    ctx.lineTo(e1[0] + dir * out, e1[1] - H * 0.008);
    ctx.lineTo(e1[0], e1[1]);
    ctx.closePath();
    ctx.fillStyle = '#6d5222';
    ctx.fill();
  }

  // glass
  const gr = ctx.createLinearGradient(0, pb.top, 0, pb.bottom);
  gr.addColorStop(0, 'rgba(130,142,176,0.94)');
  gr.addColorStop(1, 'rgba(88,100,134,0.95)');
  quadPath(ctx, q);
  ctx.save();
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.clip();

  // the reflection, compressed and tilted with the swivel
  const alpha = DEPTH_ALPHA * Math.pow(FADE_PER_RANK, rank) * (1 - 0.3 * ss(0.62, 1, p) * (rank / 4));
  if (alpha > 0.05) {
    reflCount++;
    const pose = clamp01(
      0.5 + POSE_SPREAD * ss(0.3, 0.55, p) * (1 - ss(0.62, 0.88, p)) * Math.sin(rank * 2.4 + 1.3)
    );
    ctx.save();
    ctx.translate(pb.cx + shift, pb.bottom - pb.h * 0.025);
    ctx.transform(Math.max(0.35, c), 0, -tilt / pb.h, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#181322';
    drawDancer(ctx, 0, 0, pb.h * 0.34, pose, -side, rank < 2); // fits the pane width: no limb cut by the frame
    ctx.restore();
  }

  // sheen: a candlelit band across the glass, stronger while the pane is angled
  const sheen = 0.05 + 0.11 * (Math.abs(ang) / 0.72);
  ctx.fillStyle = `rgba(255,223,158,${sheen})`;
  ctx.beginPath();
  ctx.moveTo(q[0][0] + pb.w * 0.16, q[0][1]);
  ctx.lineTo(q[0][0] + pb.w * 0.4, q[0][1]);
  ctx.lineTo(q[3][0] + pb.w * 0.4, q[3][1]);
  ctx.lineTo(q[3][0] + pb.w * 0.16, q[3][1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  giltQuad(ctx, q, scale, Math.abs(ang) / 0.72, side);
}

function drawSconce(x, y, size, t, phase) {
  const flick = 1 + 0.13 * Math.sin(t * 7 + phase) + 0.05 * Math.sin(t * 13 + phase * 2);
  // glow
  ctx.globalAlpha = 0.3 + 0.07 * Math.sin(t * 5 + phase);
  ctx.drawImage(glowSprite, x - 60 * size, y - 74 * size, 120 * size, 120 * size);
  ctx.globalAlpha = 1;
  // plate and candle
  ctx.fillStyle = '#6d5222';
  ctx.fillRect(x - 5 * size, y, 10 * size, 14 * size);
  ctx.fillStyle = '#e8dcc2';
  ctx.fillRect(x - 3.5 * size, y - 16 * size, 7 * size, 17 * size);
  // flame
  const fh = 26 * size * flick;
  const sway = Math.sin(t * 6 + phase) * 2 * size;
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(x - 5 * size, y - 16 * size);
  ctx.quadraticCurveTo(x - 6 * size + sway, y - 16 * size - fh * 0.62, x + sway, y - 16 * size - fh);
  ctx.quadraticCurveTo(x + 6 * size + sway, y - 16 * size - fh * 0.62, x + 5 * size, y - 16 * size);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.ellipse(x + sway * 0.5, y - 16 * size - fh * 0.34, 2.6 * size, fh * 0.3, 0, 0, 6.2832);
  ctx.fill();
  // its streak on the polished floor
  const floorY = H * 0.52;
  if (y < floorY) return;
  const fg = ctx.createLinearGradient(0, floorY, 0, floorY + (H - floorY) * 0.45);
  fg.addColorStop(0, `rgba(255,180,94,${0.14 * flick})`);
  fg.addColorStop(1, 'rgba(255,180,94,0)');
  ctx.fillStyle = fg;
  ctx.fillRect(x - 4 * size, floorY, 8 * size, (H - floorY) * 0.45);
}

function render(nowMs) {
  const t = nowMs / 1000;
  const p = progress;
  const vpx = W * 0.34;
  const vpy = H * 0.46;
  reflCount = 0;

  // backdrop wall
  let gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#161117');
  gr.addColorStop(0.42, '#251b19');
  gr.addColorStop(0.52, '#2b2019');
  gr.addColorStop(1, '#191009');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);

  // warm candle wash over the hall
  gr = ctx.createRadialGradient(vpx, H * 0.34, 0, vpx, H * 0.34, W * 0.52);
  gr.addColorStop(0, 'rgba(255,178,92,0.20)');
  gr.addColorStop(0.5, 'rgba(255,150,70,0.07)');
  gr.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, W, H);

  // polished floor with perspective boards
  const floorY = H * 0.52;
  gr = ctx.createLinearGradient(0, floorY, 0, H);
  gr.addColorStop(0, '#17100c');
  gr.addColorStop(0.45, '#241813');
  gr.addColorStop(1, '#2e2015');
  ctx.fillStyle = gr;
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = 'rgba(214,164,88,0.10)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(vpx + i * W * 0.22, H);
    ctx.lineTo(vpx + i * W * 0.03, floorY);
    ctx.stroke();
  }
  for (let i = 1; i < 5; i++) {
    const y = floorY + (H - floorY) * Math.pow(i / 5, 1.7);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // the far end of the hall: a tall dim mirror that answers only near the end
  const endMix = ss(0.62, 0.82, p);
  const endW = W * 0.08;
  const endH = H * 0.24;
  const endBottom = vpy + H * 0.045;
  giltQuad(
    ctx,
    [
      [vpx - endW / 2, endBottom - endH],
      [vpx + endW / 2, endBottom - endH],
      [vpx + endW / 2, endBottom],
      [vpx - endW / 2, endBottom],
    ],
    0.5,
    0,
    1
  );
  if (endMix > 0.02) {
    reflCount++;
    ctx.save();
    ctx.beginPath();
    ctx.rect(vpx - endW / 2 + 2, endBottom - endH + 2, endW - 4, endH - 4);
    ctx.clip();
    ctx.fillStyle = `rgba(122,134,170,${endMix})`; // silvered glass first, so her figure reads on it
    ctx.fillRect(vpx - endW / 2 + 2, endBottom - endH + 2, endW - 4, endH - 4);
    ctx.globalAlpha = 0.85 * endMix;
    ctx.fillStyle = '#181322';
    drawDancer(ctx, vpx, endBottom - 3, endH * 0.92, 0.5, 1, false);
    ctx.restore();
  }

  // panes, far rank first so nearer frames overlap them
  for (const side of [-1, 1]) {
    const scales = side < 0 ? LEFT_SCALES : RIGHT_SCALES;
    for (let rank = scales.length - 1; rank >= 0; rank--) {
      drawPane(scales[rank], side, rank, p, t);
    }
  }

  // sconces in the wall gaps between the panes
  const gapScales = [0.64, 0.33, 0.17];
  for (const side of [-1, 1]) {
    for (let gi = 0; gi < gapScales.length; gi++) {
      const gs = gapScales[gi];
      const x = vpx + side * W * 0.3 * gs;
      const y = H * (0.29 + 0.14 * (1 - gs));
      drawSconce(x, y, 0.55 + gs * 0.7, t, gi * 1.7 + (side > 0 ? 2.6 : 0));
    }
  }

  // the dancer: her reflection in the floor, then herself
  const dx = W * 0.39;
  const dFoot = H * 0.9;
  const dh = Math.min(H * 0.6, W * 0.34);
  const pose = clamp01(0.5 + 0.02 * Math.sin(t * 0.7));
  ctx.save();
  ctx.translate(dx, dFoot);
  ctx.scale(1, -0.45);
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#0e0a08';
  drawDancer(ctx, 0, 0, dh, pose, 1, false);
  ctx.restore();
  reflCount++;
  gr = ctx.createLinearGradient(0, dFoot, 0, dFoot + dh * 0.28);
  gr.addColorStop(0, 'rgba(30,21,16,0)');
  gr.addColorStop(1, 'rgba(30,21,16,0.85)');
  ctx.fillStyle = gr;
  ctx.fillRect(dx - dh * 0.4, dFoot, dh * 0.8, dh * 0.28);
  ctx.save();
  ctx.translate(4, -3);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#a86630';
  drawDancer(ctx, dx, dFoot, dh, pose, 1, true);
  ctx.restore();
  ctx.fillStyle = '#171009';
  drawDancer(ctx, dx, dFoot, dh, pose, 1, true);

  // panel readouts, all derived from what was drawn
  actEl.textContent =
    p < ACT_SPLIT[0] ? 'Act I — The Fan' : p < ACT_SPLIT[1] ? 'Act II — The Swivel' : 'Act III — The Colonnade';
  countEl.textContent = String(reflCount).padStart(2, '0');
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  fillEl.style.transform = `scaleX(${p})`;
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
