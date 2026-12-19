/**
 * Carnival ring toss. A click throws a volley of three rope hoops from the barker's
 * hand: each hoop arcs over the straw-bale rack on a bezier, drops onto a bottleneck,
 * rattles the glass and seats, then glows as a prize while a banner drops in. Every
 * position on screen is a pure function of the wall clock and the time of the last
 * toss, so the three captured frames land on planned stages of the volley.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RELEASES = [0.08, 0.32, 0.56]; // seconds after the click when each hoop leaves the hand
const FLIGHT = 0.52; // seconds a hoop spends in the air
const WINDUP = 0.22; // seconds of backswing ahead of each release
const RATTLE_T = 0.55; // seconds a bottle keeps rattling after the hit
const BANNER_AT = 1.1; // seconds after the click when the prize banner drops
const BANNER_SLIDE = 0.14; // seconds the banner takes to drop in
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.booth');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const seatVal = document.querySelector('[data-seat]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let glow = null;
let bulb = null;
let straws = [];
let folds = [];
let skyGrad = null;
let vignGrad = null;
let tossT = null; // wall-clock second of the last click

const nowS = () => performance.now() / 1000;
const lerp = (a, b, k) => a + (b - a) * k;

function makeGlow(inner, mid) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(48, 48, 2, 48, 48, 46);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.3, mid);
  grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  return c;
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  glow = makeGlow('rgba(255, 208, 110, 0.9)', 'rgba(255, 170, 60, 0.28)');
  bulb = makeGlow('rgba(255, 233, 176, 0.85)', 'rgba(255, 200, 120, 0.22)');
  straws = [];
  folds = [];
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 150; i++) {
    straws.push({ x: rnd(), y: rnd(), a: rnd() * Math.PI, c: rnd() > 0.5 });
  }
  for (let x = 0.36; x < 0.99; x += 0.052) {
    folds.push(x + rnd() * 0.02);
  }
  skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.3);
  skyGrad.addColorStop(0, '#1d0f26');
  skyGrad.addColorStop(1, '#311428');
  vignGrad = ctx.createRadialGradient(W * 0.54, H * 0.42, Math.min(W, H) * 0.25, W * 0.54, H * 0.42, Math.max(W, H) * 0.78);
  vignGrad.addColorStop(0, 'rgba(8, 4, 10, 0)');
  vignGrad.addColorStop(1, 'rgba(8, 4, 10, 0.55)');
}

const BOTTLE_X = [0.505, 0.61, 0.715];

function bottleAt(i) {
  const bx = BOTTLE_X[i] * W;
  const baseY = 0.498 * H;
  const bodyW = 0.052 * W;
  const bodyH = 0.145 * H;
  const neckW = 0.016 * W;
  const neckH = 0.058 * H;
  return {
    bx,
    baseY,
    bodyW,
    bodyH,
    neckW,
    neckH,
    seatY: baseY - bodyH + 0.01 * H,
    lipY: baseY - bodyH - neckH,
  };
}

function seatedCount(te) {
  if (tossT === null) return 0;
  let n = 0;
  for (const r of RELEASES) if (te > r + FLIGHT) n++;
  return n;
}

function handRingIndex(te) {
  if (tossT === null) return 0;
  for (let i = 0; i < 3; i++) {
    if (te > RELEASES[i] - 0.26 && te < RELEASES[i]) return i;
  }
  return -1;
}

function handRingBase() {
  return { x: 0.796 * W, y: 0.66 * H };
}

function flightPos(i, p, hand) {
  const b = bottleAt(i);
  const apex = { x: b.bx, y: 0.145 * H };
  if (p < 0.7) {
    const q = p / 0.7;
    const c = { x: lerp(hand.x, b.bx, 0.45), y: 0.075 * H };
    const u = 1 - q;
    return {
      x: u * u * hand.x + 2 * u * q * c.x + q * q * apex.x,
      y: u * u * hand.y + 2 * u * q * c.y + q * q * apex.y,
    };
  }
  const p2 = (p - 0.7) / 0.3;
  return { x: b.bx, y: lerp(apex.y, b.seatY, p2 * p2) };
}

function hoopShape(p) {
  const q = Math.min(p, 0.7) / 0.7;
  const p2 = p < 0.7 ? 0 : (p - 0.7) / 0.3;
  const s = 1 - 0.12 * Math.sin(Math.PI * q) * (p < 0.7 ? 1 : 1 - p2 * 0.85);
  const ryF = p < 0.7 ? 0.62 : lerp(0.62, 0.86, p2);
  const rot = -0.18 + p2 * 0.3;
  return { s, ryF, rot };
}

function drawRing(x, y, rx, ry, rot, alpha, glowA) {
  if (rx <= 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (glowA > 0) {
    ctx.globalAlpha = alpha * glowA;
    ctx.drawImage(glow, -rx * 2.2, -ry * 2.8, rx * 4.4, ry * 5.6);
  }
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = Math.max(3, rx * 0.36);
  ctx.stroke();
  ctx.strokeStyle = '#d9a05b';
  ctx.lineWidth = Math.max(2, rx * 0.28);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122, 79, 40, 0.85)';
  ctx.lineWidth = Math.max(1.5, rx * 0.11);
  const n = 14;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rx * 0.84, Math.sin(a) * ry * 0.84);
    ctx.lineTo(Math.cos(a + 0.35) * rx, Math.sin(a + 0.35) * ry);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBottle(i, t, te) {
  const b = bottleAt(i);
  let shake = 0;
  if (tossT !== null) {
    const rt = te - (RELEASES[i] + FLIGHT - 0.04);
    if (rt > 0 && rt < RATTLE_T) shake = 0.12 * Math.exp(-4.5 * rt) * Math.sin(20 * rt);
  }
  // shadow on the crate
  ctx.fillStyle = 'rgba(20, 8, 4, 0.32)';
  ctx.beginPath();
  ctx.ellipse(b.bx, b.baseY + 2, b.bodyW * 0.62, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(b.bx, b.baseY);
  ctx.rotate(shake);
  const bw = b.bodyW;
  const bh = b.bodyH;
  const nw = b.neckW;
  const nh = b.neckH;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.5, -3);
  ctx.lineTo(-bw * 0.5, -bh * 0.6);
  ctx.bezierCurveTo(-bw * 0.5, -bh * 0.88, -nw * 0.5 - 1, -bh * 0.9, -nw * 0.5, -bh * 0.99);
  ctx.lineTo(-nw * 0.5, -bh - nh * 0.82);
  ctx.lineTo(-nw * 0.62, -bh - nh);
  ctx.lineTo(nw * 0.62, -bh - nh);
  ctx.lineTo(nw * 0.5, -bh - nh * 0.82);
  ctx.lineTo(nw * 0.5, -bh * 0.99);
  ctx.bezierCurveTo(nw * 0.5 + 1, -bh * 0.9, bw * 0.5, -bh * 0.88, bw * 0.5, -bh * 0.6);
  ctx.lineTo(bw * 0.5, -3);
  ctx.quadraticCurveTo(bw * 0.5, 0, bw * 0.5 - 3, 0);
  ctx.lineTo(-bw * 0.5 + 3, 0);
  ctx.quadraticCurveTo(-bw * 0.5, 0, -bw * 0.5, -3);
  ctx.closePath();
  ctx.fillStyle = '#1e5640';
  ctx.fill();
  ctx.strokeStyle = '#123527';
  ctx.lineWidth = Math.max(1.5, bw * 0.05);
  ctx.stroke();
  const shimmer = 0.4 + 0.25 * Math.sin(t * 1.3 + i * 2.2);
  ctx.fillStyle = `rgba(214, 245, 224, ${shimmer.toFixed(3)})`;
  ctx.fillRect(-bw * 0.3, -bh * 0.56, Math.max(2, bw * 0.1), bh * 0.42);
  ctx.fillRect(-nw * 0.5 + 1, -bh - nh * 0.6, 1.5, nh * 0.4);
  ctx.restore();
}

function capsule(x1, y1, x2, y2, w, fill, edge) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = edge;
  ctx.lineWidth = w + 3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

const FINGERS_GRIP = [
  [-0.03, -0.018, -0.046, -0.052],
  [-0.016, -0.026, -0.032, -0.068],
  [-0.002, -0.028, -0.014, -0.08],
  [0.012, -0.026, 0.004, -0.074],
];
const FINGERS_OPEN = [
  [-0.032, -0.02, -0.044, -0.062],
  [-0.014, -0.028, -0.018, -0.076],
  [0.004, -0.028, 0.006, -0.078],
  [0.02, -0.022, 0.03, -0.058],
];

function drawHand(t, te) {
  let dx = 0;
  let da = 0;
  if (tossT !== null) {
    for (const r of RELEASES) {
      const a = te - (r - WINDUP);
      if (a > 0 && a < WINDUP) {
        const k = Math.sin((a / WINDUP) * Math.PI);
        dx -= 0.02 * W * k;
        da -= 0.14 * k;
      }
      const b2 = te - r;
      if (b2 > 0 && b2 < 0.18) {
        const k = 1 - b2 / 0.18;
        dx += 0.026 * W * k * k;
        da += 0.1 * k;
      }
    }
  }
  const hx = 0.8 * W + dx;
  const hy = 0.735 * H;
  const held = handRingIndex(te);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(da);
  // forearm with cuff, ending inside the frame
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8f2d2a';
  ctx.lineWidth = 0.05 * W;
  ctx.beginPath();
  ctx.moveTo(0.02 * W, 0.02 * H);
  ctx.lineTo(0.085 * W, 0.17 * H);
  ctx.stroke();
  ctx.strokeStyle = '#f3e2c2';
  ctx.lineWidth = 0.054 * W;
  ctx.beginPath();
  ctx.moveTo(0.046 * W, 0.088 * H);
  ctx.lineTo(0.056 * W, 0.108 * H);
  ctx.stroke();
  // held ring, behind the fingers
  if (held >= 0) {
    drawRing(-0.004 * W, -0.072 * H, 0.046 * W, 0.046 * W * 0.6, -0.18, 1, 0);
  }
  // palm
  ctx.save();
  ctx.rotate(-0.35);
  ctx.fillStyle = '#e6ac74';
  ctx.strokeStyle = '#5d3420';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.03 * W, 0.026 * H, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(160, 96, 52, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0.002 * W, 0.01 * H, 0.02 * W, 0.011 * H, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // fingers and thumb
  const fingers = held >= 0 ? FINGERS_GRIP : FINGERS_OPEN;
  for (const f of fingers) {
    capsule(f[0] * W, f[1] * H, f[2] * W, f[3] * H, 0.015 * W, '#e6ac74', '#5d3420');
  }
  capsule(0.026 * W, -0.004 * H, 0.014 * W, -0.044 * H, 0.018 * W, '#e6ac74', '#5d3420');
  ctx.restore();
}

function drawSceneStatic() {
  // sky
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H * 0.3);
  // curtain wall with folds
  ctx.fillStyle = '#40161f';
  ctx.fillRect(0, H * 0.13, W, H * 0.59);
  for (const fx of folds) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(fx * W, H * 0.13, 0.026 * W, H * 0.59);
    ctx.fillStyle = 'rgba(255, 180, 120, 0.05)';
    ctx.fillRect(fx * W + 0.026 * W, H * 0.13, 0.014 * W, H * 0.59);
  }
  // counter front and top
  ctx.fillStyle = '#6e4a2c';
  ctx.fillRect(0, H * 0.8, W, H * 0.2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let x = 0.04; x < 1; x += 0.17) ctx.fillRect(x * W, H * 0.8, 0.012 * W, H * 0.2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, H * 0.94, W, H * 0.06);
  ctx.fillStyle = '#b9834e';
  ctx.fillRect(0, H * 0.72, W, H * 0.08);
  ctx.fillStyle = 'rgba(60, 30, 10, 0.35)';
  ctx.fillRect(0, H * 0.72, W, 3);
  for (let x = 0.04; x < 1; x += 0.085) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.fillRect(x * W, H * 0.72, 2, H * 0.08);
  }
  // straw bale
  ctx.fillStyle = '#e3b54a';
  ctx.strokeStyle = '#a8781f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(0.4 * W, H * 0.565, 0.46 * W, H * 0.155, 12);
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0.4 * W, H * 0.565, 0.46 * W, H * 0.155, 12);
  ctx.clip();
  for (const s of straws) {
    const sx = (0.4 + s.x * 0.46) * W;
    const sy = (0.565 + s.y * 0.155) * H;
    ctx.strokeStyle = s.c ? 'rgba(255, 236, 170, 0.55)' : 'rgba(176, 128, 38, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(s.a) * 0.016 * W, sy + Math.sin(s.a) * 0.016 * W);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(168, 120, 31, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0.4 * W, H * 0.605);
  ctx.lineTo(0.86 * W, H * 0.605);
  ctx.moveTo(0.4 * W, H * 0.65);
  ctx.lineTo(0.86 * W, H * 0.65);
  ctx.stroke();
  ctx.restore();
  // crate
  ctx.fillStyle = '#7c4f2c';
  ctx.strokeStyle = '#46281a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(0.455 * W, H * 0.495, 0.32 * W, H * 0.075, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(0.455 * W, H * 0.52, 0.32 * W, 2);
  ctx.fillRect(0.455 * W, H * 0.545, 0.32 * W, 2);
  ctx.fillStyle = '#5e3a20';
  ctx.fillRect(0.455 * W, H * 0.495, 0.022 * W, H * 0.075);
  ctx.fillRect(0.753 * W, H * 0.495, 0.022 * W, H * 0.075);
}

function drawCanopy(t) {
  const step = 0.052 * W;
  for (let x = 0; x < W + step; x += step) {
    const k = Math.round(x / step);
    ctx.fillStyle = k % 2 === 0 ? '#b3362e' : '#f2dfc0';
    ctx.fillRect(x, 0, step, H * 0.115);
    ctx.beginPath();
    ctx.arc(x + step / 2, H * 0.115, step * 0.5, 0, Math.PI);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, 0, W, H * 0.012);
  // bulb string
  const p0 = { x: 0.36 * W, y: 0.165 * H };
  const pc = { x: 0.675 * W, y: 0.245 * H };
  const p1 = { x: 0.985 * W, y: 0.18 * H };
  ctx.strokeStyle = '#1c0d14';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(pc.x, pc.y, p1.x, p1.y);
  ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const q = 0.06 + 0.88 * (k / 7);
    const u = 1 - q;
    const bx = u * u * p0.x + 2 * u * q * pc.x + q * q * p1.x;
    const by = u * u * p0.y + 2 * u * q * pc.y + q * q * p1.y;
    const pulse = 0.65 + 0.35 * Math.sin(t * 2 + k * 1.7);
    ctx.globalAlpha = pulse;
    ctx.drawImage(bulb, bx - 0.026 * W, by - 0.026 * W, 0.052 * W, 0.052 * W);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(2.5, 0.0045 * W), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBanner(te) {
  if (tossT === null) return;
  if (seatedCount(te) < 3) return;
  const bt = te - BANNER_AT;
  if (bt <= 0) return;
  const k = Math.min(1, bt / BANNER_SLIDE);
  const c1 = 1.70158;
  const e = 1 + (c1 + 1) * ((k - 1) ** 3) + c1 * ((k - 1) ** 2);
  const y = lerp(0.135 * H, 0.245 * H, e);
  const sway = 0.03 * Math.sin(bt * 2.4);
  ctx.save();
  ctx.translate(0.615 * W, y);
  ctx.rotate(sway);
  const bw = 0.23 * W;
  const bh = 0.058 * H;
  ctx.strokeStyle = 'rgba(24, 12, 20, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.3, -bh / 2);
  ctx.lineTo(-bw * 0.3, -bh / 2 - 0.02 * H);
  ctx.moveTo(bw * 0.3, -bh / 2);
  ctx.lineTo(bw * 0.3, -bh / 2 - 0.02 * H);
  ctx.stroke();
  ctx.fillStyle = '#c0392b';
  ctx.strokeStyle = '#f8e9cf';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe9c2';
  ctx.font = `700 ${Math.round(0.034 * H)}px "Mona Sans Var", "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRIZE!', 0, 1);
  ctx.restore();
}

function render(t) {
  const te = tossT === null ? -1 : t - tossT;
  ctx.clearRect(0, 0, W, H);
  drawSceneStatic();

  // bottles (with rattle after each hit)
  for (let i = 0; i < 3; i++) drawBottle(i, t, te);

  // spare rings leaning on the bale until their turn comes
  const LEAN = [
    { x: 0.818, y: 0.556, rot: 0.1 },
    { x: 0.792, y: 0.578, rot: -0.07 },
  ];
  for (let i = 1; i < 3; i++) {
    const gone = tossT !== null && te > RELEASES[i] - 0.26;
    if (gone) continue;
    const L = LEAN[i - 1];
    drawRing(L.x * W, L.y * H, 0.036 * W, 0.036 * W * 0.4, L.rot, 1, 0);
  }

  // seated rings with prize glow
  for (let i = 0; i < 3; i++) {
    if (tossT === null || te <= RELEASES[i] + FLIGHT) continue;
    const b = bottleAt(i);
    const rx = b.bodyW * 0.58;
    const gp = 0.5 + 0.3 * Math.sin(t * 2.6 + i * 2.1);
    drawRing(b.bx, b.seatY, rx, rx * 0.42, 0, 1, gp);
  }

  // hoops in flight, with motion streaks
  if (tossT !== null) {
    const hand = handRingBase();
    for (let i = 0; i < 3; i++) {
      const ft = te - RELEASES[i];
      if (ft <= 0 || ft >= FLIGHT) continue;
      const p = ft / FLIGHT;
      for (const pair of [[0.14, 0.1], [0.07, 0.22]]) {
        const pb = p - pair[0];
        if (pb <= 0) continue;
        const q = flightPos(i, pb, hand);
        const sh = hoopShape(pb);
        drawRing(q.x, q.y, 0.043 * W * sh.s, 0.043 * W * sh.s * sh.ryF, sh.rot, pair[1], 0);
      }
      const pos = flightPos(i, p, hand);
      const sh = hoopShape(p);
      drawRing(pos.x, pos.y, 0.043 * W * sh.s, 0.043 * W * sh.s * sh.ryF, sh.rot, 1, 0);
    }
  }

  drawCanopy(t);
  drawBanner(te);
  drawHand(t, te);

  ctx.fillStyle = vignGrad;
  ctx.fillRect(0, 0, W, H);

  seatVal.textContent = `${seatedCount(te)} / 3`;
}

stage.addEventListener('pointerdown', () => {
  tossT = nowS();
});

function frame() {
  render(nowS());
  requestAnimationFrame(frame);
}

layout();
render(nowS());
requestAnimationFrame(frame);
new ResizeObserver(layout).observe(stage);
window.addEventListener('resize', layout);
