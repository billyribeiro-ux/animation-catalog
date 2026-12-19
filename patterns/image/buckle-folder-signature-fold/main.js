/**
 * Buckle folder in cross-section, drawn on a 2D canvas and driven purely by the clock.
 * Every frame is a function of the loop time: the web feeds into the throat and packs
 * against the stop, the slack buckles up into the plate, three crease blades and a
 * cross-cut knife strike, and the finished eight-page signature slides out to the delivery
 * tray and rests. The gate's captures land on planned stages.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FEED_END = 1.9;   // seconds: the web finishes packing against the stop
const BUCKLE_END = 2.3; // seconds: the buckle is fully formed
const CUT_END = 2.85;   // seconds: the knives finish their strike
const FOLD_END = 3.3;   // seconds: the signature is delivered and at rest
const HOLD_END = 7.3;   // seconds: the rest hold ends
const LOOP = 7.6;       // seconds in the full cycle
const WARMUP = 0.25;    // seconds of the cycle already elapsed when the page opens
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage-chip]');
const webEl = document.querySelector('[data-web]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 8;
let H = 8;
const G = {};

const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
};

function measure() {
  G.tableY = H * 0.80;
  G.webH = H * 0.30;
  G.bandTop = G.tableY - G.webH - 4;
  G.archH = H * 0.20;
  G.R = H * 0.19;
  G.rollX = W * 0.145;
  G.x0 = G.rollX + G.R * 0.72;
  G.xg = W * 0.38;
  G.xs = W * 0.58;
  G.mouthX = G.xs - 6;
  G.mouthW = W * 0.075;
  G.hoodX = G.xs + W * 0.008;
  G.hoodW = W * 0.10;
  G.sigW = Math.max(150, W * 0.155);
  G.sigH = Math.max(190, H * 0.52);
  G.sigX = W * 0.80 - G.sigW / 2;
  G.bladeXs = [0, 1, 2].map((i) => W * (0.42 + 0.052 * i));
  G.cutX = W * 0.565;
  G.bladeLen = H * 0.22;
  G.trayX = W * 0.62;
  G.trayW = W - 30 - G.trayX;
}

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  measure();
  render(performance.now());
}

function topAt(x, a) {
  if (a <= 0 || x <= G.xg || x >= G.xs) return G.bandTop;
  const u = (x - G.xg) / (G.xs - G.xg);
  return G.bandTop - a * G.archH * Math.pow(Math.sin(Math.PI * u), 1.2);
}

function drawBand(start, end, a, t, creases, moving) {
  const span = end - start;
  if (span <= 8) return;
  const steps = 40;
  ctx.beginPath();
  ctx.moveTo(start, topAt(start, a));
  for (let i = 1; i <= steps; i++) {
    const x = start + span * (i / steps);
    ctx.lineTo(x, topAt(x, a));
  }
  for (let i = steps; i >= 0; i--) {
    const x = start + span * (i / steps);
    ctx.lineTo(x, topAt(x, a) + G.webH);
  }
  ctx.closePath();
  ctx.fillStyle = '#ebe1cb';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 20, 8, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (a > 0.05) {
    // Layered buckled paper: faint inner contours.
    ctx.strokeStyle = 'rgba(90, 64, 28, 0.14)';
    ctx.lineWidth = 1;
    for (const k of [0.3, 0.6]) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = G.xg + (G.xs - G.xg) * (i / steps);
        const y = G.bandTop - a * G.archH * k * Math.pow(Math.sin(Math.PI * (i / steps)), 1.2);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  if (moving && span > 80) {
    // Speed dashes inside the web while it runs.
    ctx.fillStyle = 'rgba(120, 95, 55, 0.25)';
    for (let i = 0; i < 3; i++) {
      const yy = G.bandTop + G.webH * (0.3 + 0.2 * i);
      const xx = start + ((t * W * 0.22 + i * W * 0.13) % (span - 60));
      ctx.fillRect(xx, yy, 44, 2);
    }
  }

  if (creases) {
    for (const bx of G.bladeXs) {
      if (bx < start + 4 || bx > end - 4) continue;
      const y0 = topAt(bx, a);
      ctx.strokeStyle = 'rgba(88, 60, 26, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, y0 + 3);
      ctx.lineTo(bx, y0 + G.webH - 3);
      ctx.stroke();
    }
    if (G.cutX > start + 4 && G.cutX < end - 4) {
      const y0 = topAt(G.cutX, a);
      ctx.strokeStyle = '#3a2a14';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(G.cutX, y0 + 2);
      ctx.lineTo(G.cutX, y0 + G.webH - 2);
      ctx.stroke();
    }
  }

  if (moving && a <= 0 && end < G.xs) {
    // The leading edge of the sheet while it feeds.
    ctx.strokeStyle = 'rgba(30, 20, 8, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(end, G.bandTop + 2);
    ctx.lineTo(end, G.bandTop + G.webH - 2);
    ctx.stroke();
  }
}

function drawRoll(scale) {
  const r = G.R * scale;
  const cy = G.bandTop + r * 0.62;
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.moveTo(G.rollX - 40, G.tableY);
  ctx.lineTo(G.rollX - 14, cy + r * 0.5);
  ctx.lineTo(G.rollX + 14, cy + r * 0.5);
  ctx.lineTo(G.rollX + 40, G.tableY);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(G.rollX, cy, r, 0, TAU);
  ctx.fillStyle = '#ebe1cb';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 14, 6, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 100, 60, 0.18)';
  ctx.lineWidth = 1.5;
  for (const k of [0.8, 0.55, 0.3]) {
    ctx.beginPath();
    ctx.arc(G.rollX, cy, r * k, 0, TAU);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(G.rollX, cy, 16, 0, TAU);
  ctx.fillStyle = '#2b2620';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(G.rollX, cy, 5, 0, TAU);
  ctx.fillStyle = '#5a4e38';
  ctx.fill();
}

function drawGuide() {
  const barY = G.bandTop - G.archH - 20;
  ctx.fillStyle = '#1f2328';
  ctx.fillRect(G.xg + 4, 0, 5, barY);
  ctx.fillRect(G.xs - 9, 0, 5, barY);
  ctx.fillStyle = '#2b3036';
  ctx.fillRect(G.xg - 10, barY, G.xs - G.xg + 20, 14);
  ctx.strokeStyle = '#454d57';
  ctx.lineWidth = 1;
  ctx.strokeRect(G.xg - 10, barY, G.xs - G.xg + 20, 14);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  for (let i = 0; i < 9; i++) {
    const x = G.xg - 4 + i * 28;
    ctx.beginPath();
    ctx.moveTo(x, barY + 12);
    ctx.lineTo(x + 10, barY + 2);
    ctx.stroke();
  }
}

function drawMouth() {
  ctx.fillStyle = '#0d0b09';
  ctx.fillRect(G.mouthX, G.bandTop - 26, G.mouthW, G.webH + 44);
  ctx.strokeStyle = '#332c22';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(G.mouthX, G.bandTop - 26, G.mouthW, G.webH + 44);
}

function drawBlades(barY, moving) {
  const left = G.bladeXs[0] - 46;
  const right = G.cutX + 12;
  ctx.fillStyle = '#39414a';
  ctx.fillRect(left, barY, right - left, 12);
  ctx.strokeStyle = '#59626d';
  ctx.lineWidth = 1;
  ctx.strokeRect(left, barY, right - left, 12);
  ctx.fillStyle = '#20242a';
  for (const bx of [left + 16, (left + right) / 2, right - 16]) {
    ctx.beginPath();
    ctx.arc(bx, barY + 6, 2.5, 0, TAU);
    ctx.fill();
  }
  for (const bx of G.bladeXs) {
    ctx.fillStyle = '#79828e';
    ctx.fillRect(bx - 2.5, barY + 12, 5, G.bladeLen);
    ctx.fillStyle = 'rgba(20, 24, 28, 0.5)';
    ctx.fillRect(bx - 2.5, barY + 12, 1.5, G.bladeLen);
  }
  ctx.fillStyle = '#57616c';
  ctx.fillRect(G.cutX - 4.5, barY + 12, 9, G.bladeLen + 8);
  if (moving) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    for (const bx of [...G.bladeXs, G.cutX]) {
      ctx.beginPath();
      ctx.moveTo(bx, barY - 46);
      ctx.lineTo(bx, barY - 6);
      ctx.stroke();
    }
  }
}

function drawSignature(prog, alpha) {
  if (alpha <= 0) return;
  const x = lerp(G.hoodX + 8, G.sigX, prog);
  const y = G.tableY - 12 - G.sigH;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(x + G.sigW / 2, G.tableY - 5, G.sigW * 0.62, 7, 0, 0, TAU);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.38 * alpha})`;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y, G.sigW, G.sigH, 7);
  ctx.fillStyle = '#f0e7d3';
  ctx.fill();
  ctx.strokeStyle = 'rgba(50, 36, 16, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const spine = ctx.createLinearGradient(x, 0, x + 46, 0);
  spine.addColorStop(0, 'rgba(84, 60, 26, 0.35)');
  spine.addColorStop(1, 'rgba(84, 60, 26, 0)');
  ctx.fillStyle = spine;
  ctx.fillRect(x + 1, y + 1, 46, G.sigH - 2);
  for (const f of [0.25, 0.5, 0.75]) {
    const cx = x + G.sigW * f;
    const gl = ctx.createLinearGradient(cx - 9, 0, cx, 0);
    gl.addColorStop(0, 'rgba(84, 58, 26, 0)');
    gl.addColorStop(1, 'rgba(84, 58, 26, 0.3)');
    ctx.fillStyle = gl;
    ctx.fillRect(cx - 9, y + 2, 9, G.sigH - 4);
    ctx.fillStyle = 'rgba(84, 58, 26, 0.62)';
    ctx.fillRect(cx - 1, y + 2, 2, G.sigH - 4);
    const gr = ctx.createLinearGradient(cx + 1, 0, cx + 10, 0);
    gr.addColorStop(0, 'rgba(84, 58, 26, 0.3)');
    gr.addColorStop(1, 'rgba(84, 58, 26, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(cx + 1, y + 2, 10, G.sigH - 4);
  }
  ctx.strokeStyle = 'rgba(90, 64, 28, 0.3)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const ex = x + G.sigW - 3 - i * 2;
    ctx.beginPath();
    ctx.moveTo(ex, y + 5);
    ctx.lineTo(ex, y + G.sigH - 5);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fillRect(x + 2, y + 1.5, G.sigW - 4, 1.5);
  ctx.restore();
}

function drawHood() {
  const top = G.tableY - 12 - G.sigH - 20;
  ctx.fillStyle = '#262b31';
  ctx.fillRect(G.hoodX, top, G.hoodW, G.tableY - top);
  ctx.strokeStyle = '#3d444d';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(G.hoodX, top, G.hoodW, G.tableY - top);
  ctx.fillStyle = '#454d57';
  ctx.fillRect(G.hoodX, top, G.hoodW, 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(G.hoodX + 14, top + 26 + i * 16, G.hoodW - 28, 3);
  }
}

function render(nowMs) {
  const t = ((nowMs / 1000) + WARMUP) % LOOP;
  let stage = 'FEED';
  let a = 0;
  let bandStart = G.x0;
  let bandEnd = G.x0;
  let barY = -H;
  let creases = false;
  let sigProg = 0;
  let sigAlpha = 0;
  let rollScale = 1;
  const fedMax = (G.xs - G.x0) / (W * 0.30);

  if (t < FEED_END) {
    stage = 'FEED';
    bandEnd = G.x0 + 40 + (G.xs - G.x0 - 40) * (t / FEED_END);
  } else if (t < BUCKLE_END) {
    stage = 'BUCKLE';
    a = smooth((t - FEED_END) / (BUCKLE_END - FEED_END));
    bandEnd = G.xs;
  } else if (t < CUT_END) {
    stage = 'CUT';
    a = 1;
    const p = (t - BUCKLE_END) / (CUT_END - BUCKLE_END);
    barY = lerp(-H * 0.2, G.bandTop + G.webH + 8 - G.bladeLen, p * p);
    creases = p > 0.9;
    bandEnd = G.xs;
  } else if (t < FOLD_END) {
    stage = 'FOLD';
    const u = (t - CUT_END) / (FOLD_END - CUT_END);
    a = 1 - smooth(Math.min(1, u / 0.55));
    barY = lerp(G.bandTop + G.webH + 8 - G.bladeLen, -H * 0.25, smooth(Math.min(1, u / 0.4)));
    creases = u < 0.8;
    bandStart = lerp(G.x0, G.xs, smooth(Math.min(1, u / 0.85)));
    bandEnd = lerp(G.xs, G.xs + W * 0.07, smooth(Math.min(1, u / 0.55)));
    sigProg = smooth(Math.max(0, Math.min(1, (t - CUT_END - 0.05) / 0.38)));
    sigAlpha = Math.min(1, sigProg * 5);
    rollScale = 1 - 0.15 * smooth(Math.min(1, u / 0.85));
  } else {
    stage = 'SET';
    sigProg = 1;
    rollScale = 0.85;
    if (t >= HOLD_END) {
      const u = (t - HOLD_END) / (LOOP - HOLD_END);
      sigAlpha = 1 - smooth(Math.min(1, u / 0.8));
      rollScale = lerp(0.85, 1, smooth(Math.min(1, u / 0.8)));
    } else {
      sigAlpha = 1;
    }
  }

  ctx.clearRect(0, 0, W, H);

  // Table, legs and delivery tray.
  ctx.fillStyle = '#24282d';
  ctx.fillRect(G.x0 - 60, G.tableY, G.xs - G.x0 + 130, 14);
  ctx.fillStyle = '#39414a';
  ctx.fillRect(G.x0 - 60, G.tableY, G.xs - G.x0 + 130, 2);
  ctx.fillStyle = '#1c1f23';
  for (const lx of [G.x0 + 40, (G.x0 + G.xs) / 2, G.xs - 20]) {
    ctx.fillRect(lx - 5, G.tableY + 14, 10, H - G.tableY - 14);
  }
  ctx.fillStyle = '#24282d';
  ctx.fillRect(G.trayX, G.tableY - 12, G.trayW, 12);
  ctx.fillStyle = '#39414a';
  ctx.fillRect(G.trayX, G.tableY - 12, G.trayW, 2);

  drawRoll(rollScale);
  drawGuide();

  // Shadow under the buckle, then the web itself.
  if (a > 0.03) {
    ctx.beginPath();
    ctx.ellipse((G.xg + G.xs) / 2, G.tableY - 3, (G.xs - G.xg) * 0.5, 5 + 9 * a, 0, 0, TAU);
    ctx.fillStyle = `rgba(0, 0, 0, ${0.3 * a})`;
    ctx.fill();
  }
  const moving = t < BUCKLE_END;
  drawBand(bandStart, bandEnd, a, t, creases, moving);
  drawMouth();
  if (barY > -H + 1) drawBlades(barY, t >= BUCKLE_END && t < CUT_END + 0.05);
  drawSignature(sigProg, sigAlpha);
  drawHood();

  stageEl.textContent = stage;
  webEl.textContent = fedMax.toFixed(2) + ' m';
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
