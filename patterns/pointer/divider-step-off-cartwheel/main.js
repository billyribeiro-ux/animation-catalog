/**
 * Drafting divider cartwheel. A click springs the divider open to a set span, tips it over,
 * and walks it down the baseline in equal arcs — a tick at every landing, pacing the bays of
 * the facade elevation drawn above.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAN = 150;      // reference px between the tips: one facade bay
const CLOSED = 26;     // tip distance while the divider waits
const HOME = 690;      // standing spot, in the open right of the copy block
const SET_MS = 240;    // span-opening snap before the first tumble
const TUMBLE_MS = 330; // duration of one cartwheel step
const RUN = 3;         // tumbles in one click's run
const LEG = 385;       // leg length at reference scale
const FALL = 1.745;    // radians tipped over before rocking back up (~100 degrees)
const PILASTERS = [0.207, 0.324, 0.441, 0.559, 0.676, 0.793, 0.91]; // facade axis, of width
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const copyEl = document.querySelector('.copy');
const ctx = canvas.getContext('2d');
const spansOut = document.querySelector('[data-spans]');
const lastOut = document.querySelector('[data-last]');

const PERSIMMON = '#c4501e';

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let u = 1;
let groundY = 1;

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(W / 1280, H / 720);
  groundY = H * 0.78;
}
layout();
window.addEventListener('resize', layout);

const easeOutBack = (t) => { const c = 1.70158; const p = t - 1; return 1 + (c + 1) * p ** 3 + c * p * p; };
const easeInCubic = (t) => t * t * t;
const easeInOut = (t) => t * t * (3 - 2 * t);
const tipSpan = (span) => Math.sqrt(Math.max(LEG * LEG - (span * span) / 4, 2500));

function rotateAround(px, py, x, y, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const dx = x - px;
  const dy = y - py;
  return [px + dx * c - dy * s, py + dx * s + dy * c];
}

// Divider state. X positions are reference px along the baseline; heights are px above it.
let refL = HOME - CLOSED / 2;
let refR = HOME + CLOSED / 2;
let standing = true;
let steps = [];
let stepIndex = 0;
let stepAt = 0;
let baseL = refL;
let baseR = refR;
let ticks = [];
let arcs = [];

function buildRun() {
  const list = [];
  let here = (refL + refR) / 2;
  while (here > HOME + SPAN * 0.4) {
    list.push({ kind: 'tumble', dur: TUMBLE_MS, dir: -1 });
    here -= SPAN;
  }
  list.push({ kind: 'set', dur: SET_MS, dir: 1 });
  for (let i = 0; i < RUN; i += 1) list.push({ kind: 'tumble', dur: TUMBLE_MS, dir: 1 });
  return list;
}

stage.addEventListener('click', () => {
  if (!standing) return;
  steps = buildRun();
  stepIndex = 0;
  stepAt = 0;
  baseL = refL;
  baseR = refR;
  standing = false;
});

function beginStep(index) {
  stepIndex = index;
  stepAt = 0;
  baseL = refL;
  baseR = refR;
}

function completeStep(step, now) {
  if (step.kind === 'set') {
    const mid = (baseL + baseR) / 2;
    refL = mid - SPAN / 2;
    refR = mid + SPAN / 2;
    ticks = [refL, refR];
  } else {
    const pivot = step.dir > 0 ? baseR : baseL;
    const land = pivot + step.dir * SPAN;
    refL = Math.min(pivot, land);
    refR = Math.max(pivot, land);
    ticks.push(land);
    arcs.push({ pivot, born: now });
    if (arcs.length > 4) arcs.shift();
  }
  const inches = Math.round(ticks[ticks.length - 1]);
  spansOut.textContent = String(ticks.length).padStart(2, '0');
  lastOut.textContent = `${Math.floor(inches / 12)}′–${inches % 12}″`;
}

function advance(now, dt) {
  if (standing) return;
  stepAt += dt * 1000;
  while (stepAt >= steps[stepIndex].dur) {
    stepAt -= steps[stepIndex].dur;
    completeStep(steps[stepIndex], now);
    const next = stepIndex + 1;
    if (next >= steps.length) {
      standing = true;
      steps = [];
      return;
    }
    beginStep(next);
  }
}

// Current pose in reference units. Feet: [x, height]; hinge: [x, height].
function currentPose() {
  if (standing) {
    const mid = (refL + refR) / 2;
    return {
      feet: [[refL, 0], [refR, 0]],
      hinge: [mid, tipSpan(refR - refL)],
      pivot: null,
      tumbling: false,
    };
  }
  const step = steps[stepIndex];
  const s = Math.min(1, stepAt / step.dur);
  if (step.kind === 'set') {
    const span = CLOSED + (SPAN - CLOSED) * Math.min(1, easeOutBack(s));
    const mid = (baseL + baseR) / 2;
    return {
      feet: [[mid - span / 2, 0], [mid + span / 2, 0]],
      hinge: [mid, tipSpan(span)],
      pivot: null,
      tumbling: false,
    };
  }
  const dir = step.dir;
  const pivot = dir > 0 ? baseR : baseL;
  const swing0 = dir > 0 ? baseL : baseR;
  const h0 = tipSpan(SPAN);
  const hx0 = (baseL + baseR) / 2;
  if (s < 0.55) {
    const ang = -FALL * easeInCubic(s / 0.55) * dir;
    return {
      feet: [[pivot, 0], rotateAround(pivot, 0, swing0, 0, ang)],
      hinge: rotateAround(pivot, 0, hx0, h0, ang),
      pivot,
      tumbling: true,
    };
  }
  const q = easeInOut((s - 0.55) / 0.45);
  const swingF = rotateAround(pivot, 0, swing0, 0, -FALL * dir);
  const hingeF = rotateAround(pivot, 0, hx0, h0, -FALL * dir);
  const land = pivot + dir * SPAN;
  const bulge = Math.sin(q * Math.PI) * 30;
  const swing = [
    swingF[0] + (land - swingF[0]) * q,
    swingF[1] * (1 - q) + bulge,
  ];
  const iq = 1 - q;
  const hinge = [
    iq * iq * hingeF[0] + 2 * iq * q * (pivot + dir * 240) + q * q * (pivot + dir * SPAN / 2),
    iq * iq * hingeF[1] + 2 * iq * q * 260 + q * q * h0,
  ];
  const hop = q > 0.55 ? Math.sin(((q - 0.55) / 0.45) * Math.PI) * 12 : 0;
  return { feet: [[pivot, hop], swing], hinge, pivot, tumbling: true };
}

function drawSweep(pivotRef, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = PERSIMMON;
  ctx.lineWidth = 1.6 * u;
  ctx.setLineDash([6 * u, 8 * u]);
  ctx.beginPath();
  ctx.ellipse(pivotRef * (W / 1280), groundY, SPAN * (W / 1280), SPAN * u, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawFacade() {
  const left = W * 0.155;
  const right = W * 0.95;  ctx.strokeStyle = 'rgba(140, 122, 86, 0.6)';
  ctx.lineWidth = 1.2 * u;
  // cornice band and architrave
  ctx.fillStyle = 'rgba(214, 199, 164, 0.5)';
  ctx.fillRect(left, H * 0.24, right - left, H * 0.035);
  ctx.strokeRect(left, H * 0.24, right - left, H * 0.035);
  ctx.beginPath();
  ctx.moveTo(left, H * 0.3);
  ctx.lineTo(right, H * 0.3);
  ctx.stroke();
  const tops = PILASTERS.map((f) => f * W);
  // windows between neighbouring pilasters
  for (let i = 0; i + 1 < tops.length; i++) {
    const x1 = tops[i] + 20 * u;
    const x2 = tops[i + 1] - 20 * u;
    const y1 = H * 0.38;
    const y2 = H * 0.58;
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    ctx.beginPath();
    ctx.moveTo((x1 + x2) / 2, y1);
    ctx.lineTo((x1 + x2) / 2, y2);
    ctx.moveTo(x1, (y1 + y2) / 2);
    ctx.lineTo(x2, (y1 + y2) / 2);
    ctx.stroke();
  }
  // pilasters
  for (const px of tops) {
    ctx.beginPath();
    ctx.moveTo(px - 9 * u, groundY);
    ctx.lineTo(px - 9 * u, H * 0.3);
    ctx.moveTo(px + 9 * u, groundY);
    ctx.lineTo(px + 9 * u, H * 0.3);
    ctx.moveTo(px - 13 * u, H * 0.3);
    ctx.lineTo(px + 13 * u, H * 0.3);
    ctx.stroke();
  }
}

// Masked margin behind the copy block: sheet colour plus the drafting grid, laid over the
// facade so no cornice, pilaster or bay line runs under the type.
function drawCopyClear() {
  const r = copyEl.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return;
  const pad = 18 * u;
  const x = r.left - pad;
  const y = r.top - pad * 0.8;
  const w = r.width + pad * 2;
  const h = r.height + pad * 1.6;
  ctx.fillStyle = '#f3edda';
  ctx.fillRect(x, y, w, h);
  // re-lay the faint grid inside the clearing so the texture continues
  ctx.strokeStyle = 'rgba(90, 76, 48, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 24 * u; gx < W; gx += 24 * u) {
    if (gx < x || gx > x + w) continue;
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
  }
  for (let gy = 24 * u; gy < H; gy += 24 * u) {
    if (gy < y || gy > y + h) continue;
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
  }
  ctx.stroke();
}

function drawTicks() {
  ctx.textAlign = 'center';
  for (let i = 0; i < ticks.length; i += 1) {
    const x = ticks[i] * (W / 1280);
    ctx.strokeStyle = PERSIMMON;
    ctx.lineWidth = 2.4 * u;
    ctx.beginPath();
    ctx.moveTo(x, groundY - 16 * u);
    ctx.lineTo(x, groundY + 10 * u);
    ctx.stroke();
    ctx.fillStyle = '#a03d15';
    ctx.font = `600 ${Math.round(10 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(String(i + 1), x, groundY - 24 * u);
  }
  ctx.strokeStyle = 'rgba(160, 61, 21, 0.55)';
  ctx.fillStyle = 'rgba(160, 61, 21, 0.75)';
  ctx.lineWidth = 1.2 * u;
  ctx.font = `500 ${Math.round(10 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  for (let i = 0; i + 1 < ticks.length; i += 1) {
    const a = ticks[i] * (W / 1280) + 12 * u;
    const b = ticks[i + 1] * (W / 1280) - 12 * u;
    const y = groundY + 26 * u;
    ctx.beginPath();
    ctx.moveTo(a, y);
    ctx.lineTo(b, y);
    ctx.moveTo(a + 7 * u, y - 4 * u);
    ctx.lineTo(a, y);
    ctx.lineTo(a + 7 * u, y + 4 * u);
    ctx.moveTo(b - 7 * u, y - 4 * u);
    ctx.lineTo(b, y);
    ctx.lineTo(b - 7 * u, y + 4 * u);
    ctx.stroke();
    ctx.fillText('12′–6″', (a + b) / 2, y + 16 * u);
  }
}

function drawLeg(top, foot, index, t) {
  const dx = foot.x - top.x;
  const dy = foot.y - top.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const wTop = 7 * u;
  const wBot = 2 * u;
  const grad = ctx.createLinearGradient(top.x, top.y, foot.x, foot.y);
  grad.addColorStop(0, '#e8edf2');
  grad.addColorStop(0.45, '#9aa3ad');
  grad.addColorStop(1, '#4a515b');
  ctx.beginPath();
  ctx.moveTo(top.x + nx * wTop, top.y + ny * wTop);
  ctx.lineTo(foot.x + nx * wBot, foot.y + ny * wBot);
  ctx.lineTo(foot.x - nx * wBot, foot.y - ny * wBot);
  ctx.lineTo(top.x - nx * wTop, top.y - ny * wTop);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(top.x + nx * wTop * 0.5, top.y + ny * wTop * 0.5);
  ctx.lineTo(foot.x + nx * wBot * 0.6, foot.y + ny * wBot * 0.6);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  // a glint travelling down the steel
  const g = (t / 2.8 + index * 0.5) % 1;
  ctx.beginPath();
  ctx.arc(top.x + dx * g, top.y + dy * g, 2.6 * u, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();
}

function drawDivider(pose, t) {
  const hinge = { x: pose.hinge[0] * (W / 1280), y: groundY - pose.hinge[1] * u };
  const feet = pose.feet.map((f) => ({ x: f[0] * (W / 1280), y: groundY - f[1] * u }));
  ctx.fillStyle = 'rgba(60, 48, 26, 0.10)';
  ctx.beginPath();
  ctx.ellipse((feet[0].x + feet[1].x) / 2, groundY + 7 * u, 64 * u, 7 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  feet.forEach((foot, i) => drawLeg(hinge, foot, i, t));
  // needles
  for (const foot of feet) {
    const dx = foot.x - hinge.x;
    const dy = foot.y - hinge.y;
    const len = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = '#2b3138';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(foot.x, foot.y);
    ctx.lineTo(foot.x + (dx / len) * 12 * u, foot.y + (dy / len) * 12 * u);
    ctx.stroke();
  }
  // hinge knuckle, screw slot and lifting loop (the loop points away from the feet)
  const midx = (feet[0].x + feet[1].x) / 2;
  const midy = (feet[0].y + feet[1].y) / 2;
  let ax = hinge.x - midx;
  let ay = hinge.y - midy;
  const alen = Math.hypot(ax, ay) || 1;
  ax /= alen;
  ay /= alen;
  ctx.beginPath();
  ctx.arc(hinge.x, hinge.y, 12 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#3a414b';
  ctx.fill();
  ctx.strokeStyle = '#cfd6dd';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  const slot = t * 0.5;
  ctx.beginPath();
  ctx.moveTo(hinge.x - 5 * u * Math.cos(slot), hinge.y - 5 * u * Math.sin(slot));
  ctx.lineTo(hinge.x + 5 * u * Math.cos(slot), hinge.y + 5 * u * Math.sin(slot));
  ctx.strokeStyle = 'rgba(220, 228, 235, 0.8)';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(hinge.x + ax * 17 * u, hinge.y + ay * 17 * u, 5.5 * u, 0, Math.PI * 2);
  ctx.strokeStyle = '#565e69';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();
}

function draw(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#f3edda';
  ctx.fillRect(0, 0, W, H);
  // faint drafting grid
  ctx.strokeStyle = 'rgba(90, 76, 48, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 24 * u; x < W; x += 24 * u) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 24 * u; y < H; y += 24 * u) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
  // sheet border
  ctx.strokeStyle = 'rgba(111, 98, 71, 0.6)';
  ctx.lineWidth = 1.6 * u;
  ctx.strokeRect(20 * u, 20 * u, W - 40 * u, H - 40 * u);
  ctx.strokeStyle = 'rgba(111, 98, 71, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(30 * u, 30 * u, W - 60 * u, H - 60 * u);

  drawFacade();
  drawCopyClear();

  ctx.strokeStyle = '#4a4234';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(24 * u, groundY);
  ctx.lineTo(W - 24 * u, groundY);
  ctx.stroke();

  for (const arc of arcs) {
    drawSweep(arc.pivot, Math.max(0, 1 - (now - arc.born) / 1400) * 0.3);
  }
  const pose = currentPose();
  if (pose.tumbling) drawSweep(pose.pivot, 0.35);

  drawDivider(pose, t);
  drawTicks();

  // the click invitation ripple breathes only on the untouched sheet, so a settled stop
  // never shows a loose ring between the ticks
  if (standing && ticks.length === 0) {
    ctx.beginPath();
    ctx.arc((refL + refR) / 2 * (W / 1280), groundY, (17 + 4 * Math.sin(t * 2.6)) * u, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(196, 80, 30, 0.4)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
  }
}

// Advance the run in fixed wall-clock sub-steps, so the choreography keeps its real timing
// even when the browser only paints a few frames per second.
let prev = performance.now();
let acc = 0;
function frame(now) {
  acc += Math.min(0.25, (now - prev) / 1000);
  prev = now;
  const h = 1 / 120;
  let guard = 0;
  while (acc >= h && guard < 40) {
    advance(now, h);
    acc -= h;
    guard += 1;
  }
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
