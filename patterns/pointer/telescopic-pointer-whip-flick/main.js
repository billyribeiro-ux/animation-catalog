/**
 * Telescopic Pointer Whip Flick.
 *
 * A chrome telescopic lecture pointer anchored at the lower-right corner extends with a
 * spring-damped whip flick toward the cursor, flexing along its graduated stainless sections
 * with overshoot wobble as its scarlet tip taps chart data nodes and ripples each target.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 5; // graduated chrome telescoping tubes beyond the knurled handle
const EXT_STIFFNESS = 115; // axial extension spring stiffness
const EXT_DAMPING = 10.5; // axial damping (lower = more extension overshoot)
const WHIP_STIFFNESS = 92; // transverse flexural whip spring stiffness
const WHIP_DAMPING = 3.2; // transverse damping (lets overshoot wobble linger visibly)
const RIPPLE_LIFE = 1.9; // seconds each target tap ripple expands across the chart
const REST_LEN = 148; // collapsed pointer length in px when resting
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const extEl = document.querySelector('[data-ext]');
const nodeEl = document.querySelector('[data-node]');
const valEl = document.querySelector('[data-val]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Chart data nodes positioned cleanly inside the lecture board.
// Q2 sits at (0.30, 0.70) and Q4 sits at (0.50, 0.50) so both hover stops land squarely on data.
const NODES = [
  { id: 'Q1', label: '34.6 dB', value: 0.34, nx: 0.16, ny: 0.75 },
  { id: 'Q2', label: '46.2 dB', value: 0.46, nx: 0.30, ny: 0.70 },
  { id: 'Q3', label: '61.8 dB', value: 0.62, nx: 0.40, ny: 0.60 },
  { id: 'Q4', label: '78.4 dB', value: 0.78, nx: 0.50, ny: 0.50 },
  { id: 'Q5', label: '68.9 dB', value: 0.69, nx: 0.64, ny: 0.56 },
  { id: 'Q6', label: '89.1 dB', value: 0.89, nx: 0.78, ny: 0.41 },
];

const ripples = [];
let activeNodeIndex = -1;

// Physics state for the telescopic pointer
const ptr = {
  engaged: false,
  pivotX: 0.91,
  pivotY: 0.91,
  targetX: 0.83,
  targetY: 0.80,
  angle: -2.42,
  angleVel: 0,
  length: REST_LEN,
  lengthVel: 0,
  whipBend: 0, // transverse flexural deflection at the tip (px)
  whipVel: 0,
  lastTipX: 0,
  lastTipY: 0,
};

let lastTime = 0;

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(1, Math.round(rect.width));
  height = Math.max(1, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function triggerTap(nodeIndex, nowSec) {
  const node = NODES[nodeIndex];
  if (!node) return;
  activeNodeIndex = nodeIndex;
  // Spawn 3 staggered concentric shockwave ripples
  for (let i = 0; i < 3; i++) {
    ripples.push({
      x: node.nx * width,
      y: node.ny * height,
      born: nowSec + i * 0.14,
      maxR: 92 + i * 32,
      nodeIndex,
    });
  }
  nodeEl.textContent = node.id;
  nodeEl.dataset.accent = 'true';
  valEl.textContent = node.label;
  valEl.dataset.accent = 'true';
}

function findNearestNode(px, py) {
  let bestIdx = -1;
  let bestDist = Infinity;
  for (let i = 0; i < NODES.length; i++) {
    const nx = NODES[i].nx * width;
    const ny = NODES[i].ny * height;
    const d = Math.hypot(px - nx, py - ny);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestDist < 110 ? bestIdx : -1;
}

function drawChart(nowSec) {
  const bx = width * 0.05;
  const by = height * 0.21;
  const bw = width * 0.90;
  const bh = height * 0.72;

  // Presentation board frame
  ctx.fillStyle = '#151920';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, bw, bh);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  for (let r = 1; r <= 5; r++) {
    const gy = by + (bh * r) / 6;
    ctx.beginPath();
    ctx.moveTo(bx, gy);
    ctx.lineTo(bx + bw, gy);
    ctx.stroke();
  }
  for (let c = 1; c < 10; c++) {
    const gx = bx + (bw * c) / 10;
    ctx.beginPath();
    ctx.moveTo(gx, by);
    ctx.lineTo(gx, by + bh);
    ctx.stroke();
  }

  // Baseline axis
  const baseLineY = by + bh * 0.86;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(bx + 32, baseLineY);
  ctx.lineTo(bx + bw - 32, baseLineY);
  ctx.stroke();

  // Vertical bars behind each data node
  const barW = Math.max(28, width * 0.038);
  for (let i = 0; i < NODES.length; i++) {
    const n = NODES[i];
    const x = n.nx * width;
    const y = n.ny * height;
    const isHit = i === activeNodeIndex;

    // Bar fill
    const barGrad = ctx.createLinearGradient(0, y, 0, baseLineY);
    if (isHit) {
      barGrad.addColorStop(0, 'rgba(255, 107, 74, 0.42)');
      barGrad.addColorStop(1, 'rgba(255, 107, 74, 0.04)');
    } else {
      barGrad.addColorStop(0, 'rgba(130, 155, 190, 0.2)');
      barGrad.addColorStop(1, 'rgba(130, 155, 190, 0.02)');
    }
    ctx.fillStyle = barGrad;
    ctx.fillRect(x - barW * 0.5, y, barW, baseLineY - y);

    // Bar top cap
    ctx.fillStyle = isHit ? '#ff6b4a' : 'rgba(180, 198, 224, 0.35)';
    ctx.fillRect(x - barW * 0.5, y, barW, 2.5);

    // X-axis label
    ctx.fillStyle = isHit ? '#ff9d85' : '#7f8b9c';
    ctx.font = '600 12px "Inter Var", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(n.id, x, baseLineY + 22);
  }

  // Connecting trend polyline
  ctx.beginPath();
  for (let i = 0; i < NODES.length; i++) {
    const x = NODES[i].nx * width;
    const y = NODES[i].ny * height;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(220, 230, 245, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Concentric tap ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    const age = nowSec - rp.born;
    if (age < 0) continue;
    if (age > RIPPLE_LIFE) {
      ripples.splice(i, 1);
      continue;
    }
    const p = age / RIPPLE_LIFE;
    const easeOut = 1 - Math.pow(1 - p, 2.6);
    const radius = 14 + easeOut * rp.maxR;
    const alpha = (1 - p) * 0.78;

    ctx.beginPath();
    ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 118, 84, ${alpha})`;
    ctx.lineWidth = 2.6 * (1 - p * 0.65);
    ctx.stroke();
  }

  // Circular data target nodes & value tags
  for (let i = 0; i < NODES.length; i++) {
    const n = NODES[i];
    const x = n.nx * width;
    const y = n.ny * height;
    const isHit = i === activeNodeIndex;

    // Outer target ring
    ctx.beginPath();
    ctx.arc(x, y, isHit ? 15 : 10, 0, Math.PI * 2);
    ctx.fillStyle = isHit ? 'rgba(255, 107, 74, 0.22)' : 'rgba(20, 25, 34, 0.9)';
    ctx.fill();
    ctx.strokeStyle = isHit ? '#ff6b4a' : 'rgba(190, 206, 228, 0.55)';
    ctx.lineWidth = isHit ? 2.2 : 1.5;
    ctx.stroke();

    // Inner core dot
    ctx.beginPath();
    ctx.arc(x, y, isHit ? 5.5 : 3.8, 0, Math.PI * 2);
    ctx.fillStyle = isHit ? '#fff3ee' : '#cfd9e8';
    ctx.fill();

    // Data readout pill above node
    const tagY = y - (isHit ? 28 : 22);
    ctx.font = isHit
      ? '600 13px ui-monospace, SFMono-Regular, Menlo, monospace'
      : '500 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    if (isHit) {
      const tw = ctx.measureText(n.label).width + 18;
      ctx.fillStyle = 'rgba(255, 107, 74, 0.18)';
      ctx.strokeStyle = 'rgba(255, 107, 74, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x - tw * 0.5, tagY - 14, tw, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffeae4';
      ctx.fillText(n.label, x, tagY + 1);
    } else {
      ctx.fillStyle = '#9aa6b8';
      ctx.fillText(n.label, x, tagY);
    }
  }
}

function drawTelescopicPointer() {
  const px = ptr.pivotX * width;
  const py = ptr.pivotY * height;
  const dirX = Math.cos(ptr.angle);
  const dirY = Math.sin(ptr.angle);
  const perpX = -dirY;
  const perpY = dirX;

  const totalLen = Math.max(REST_LEN * 0.85, ptr.length);
  const handleLen = 104;
  const teleLen = Math.max(20, totalLen - handleLen);

  // Helper to evaluate point along the flexing antenna spine (0 = pivot, 1 = tip)
  const spineAt = (s) => {
    const dist = s * totalLen;
    // Handle stays rigid; distal chrome sections flex quadratically with whipBend
    const flexFactor = s <= handleLen / totalLen ? 0 : Math.pow((s - handleLen / totalLen) / (1 - handleLen / totalLen), 1.85);
    const bend = ptr.whipBend * flexFactor;
    return {
      x: px + dirX * dist + perpX * bend,
      y: py + dirY * dist + perpY * bend,
    };
  };

  // Soft cast shadow onto the lecture board
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const pt = spineAt(i / 16);
    if (i === 0) ctx.moveTo(pt.x + 8, pt.y + 16);
    else ctx.lineTo(pt.x + 8, pt.y + 16);
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Faint whip motion-arc echo when flexing strongly
  if (Math.abs(ptr.whipBend) > 4) {
    ctx.save();
    for (const ghostMult of [0.45, 0.85]) {
      ctx.beginPath();
      for (let i = 3; i <= 16; i++) {
        const s = i / 16;
        const dist = s * totalLen;
        const flexFactor = Math.pow(Math.max(0, (s - handleLen / totalLen) / (1 - handleLen / totalLen)), 1.85);
        const gx = px + dirX * dist + perpX * (ptr.whipBend * (1 + ghostMult * 0.42) * flexFactor);
        const gy = py + dirY * dist + perpY * (ptr.whipBend * (1 + ghostMult * 0.42) * flexFactor);
        if (i === 3) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.strokeStyle = `rgba(210, 224, 244, ${Math.min(0.24, Math.abs(ptr.whipBend) * 0.005 * (1.2 - ghostMult))})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw the 5 graduated chrome telescoping tubes from tip-ward or base-ward
  for (let seg = 0; seg < SEGMENTS; seg++) {
    const s0 = (handleLen + (teleLen * seg) / SEGMENTS) / totalLen;
    const s1 = (handleLen + (teleLen * (seg + 1)) / SEGMENTS) / totalLen;
    const p0 = spineAt(s0);
    const p1 = spineAt(s1);
    const segAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
    const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y) + 1.5;
    const radius = 5.6 - seg * 0.85; // progressively thinner chrome sections

    ctx.save();
    ctx.translate(p0.x, p0.y);
    ctx.rotate(segAngle);

    // Metallic chrome cylinder gradient perpendicular to the shaft
    const chromeGrad = ctx.createLinearGradient(0, -radius, 0, radius);
    chromeGrad.addColorStop(0, '#4c5460');
    chromeGrad.addColorStop(0.22, '#f5f8fc');
    chromeGrad.addColorStop(0.45, '#b6c2d2');
    chromeGrad.addColorStop(0.76, '#586270');
    chromeGrad.addColorStop(1, '#262b33');

    ctx.fillStyle = chromeGrad;
    ctx.fillRect(0, -radius, segLen, radius * 2);

    // Stepped chrome collar joint at the start of each section
    ctx.fillStyle = '#1e232b';
    ctx.fillRect(-1.5, -(radius + 1.1), 4, (radius + 1.1) * 2);
    ctx.fillStyle = '#e2e9f2';
    ctx.fillRect(2.2, -(radius + 0.6), 2, (radius + 0.6) * 2);

    ctx.restore();
  }

  // Draw the knurled dark grip handle at the base
  const hEnd = spineAt(handleLen / totalLen);
  const hAngle = Math.atan2(hEnd.y - py, hEnd.x - px);
  const handleR = 8.4;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(hAngle);

  const gripGrad = ctx.createLinearGradient(0, -handleR, 0, handleR);
  gripGrad.addColorStop(0, '#2e343d');
  gripGrad.addColorStop(0.3, '#525b68');
  gripGrad.addColorStop(0.65, '#1c2026');
  gripGrad.addColorStop(1, '#0d1014');

  ctx.fillStyle = gripGrad;
  ctx.beginPath();
  ctx.roundRect(-12, -handleR, handleLen + 14, handleR * 2, 5);
  ctx.fill();

  // Knurling ridges on handle
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let k = 8; k < handleLen - 14; k += 6) {
    ctx.beginPath();
    ctx.moveTo(k, -handleR + 1.5);
    ctx.lineTo(k, handleR - 1.5);
    ctx.stroke();
  }

  // Brass-chrome ferrule ring at handle front
  ctx.fillStyle = '#d9dee6';
  ctx.fillRect(handleLen - 6, -handleR - 0.5, 8, (handleR + 0.5) * 2);
  ctx.restore();

  // Scarlet-anodized spherical lecture tip
  const tip = spineAt(1);
  ptr.lastTipX = tip.x;
  ptr.lastTipY = tip.y;

  const tipGrad = ctx.createRadialGradient(tip.x - 2.2, tip.y - 2.2, 1, tip.x, tip.y, 7.5);
  tipGrad.addColorStop(0, '#ffd4c7');
  tipGrad.addColorStop(0.38, '#ff5c38');
  tipGrad.addColorStop(1, '#8c1d09');

  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 6.8, 0, Math.PI * 2);
  ctx.fillStyle = tipGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function stepPhysics(dt) {
  const px = ptr.pivotX * width;
  const py = ptr.pivotY * height;
  const tx = ptr.targetX * width;
  const ty = ptr.targetY * height;

  const desiredAngle = Math.atan2(ty - py, tx - px);
  const desiredLen = ptr.engaged ? Math.hypot(tx - px, ty - py) : REST_LEN;

  if (reduced) {
    ptr.angle = desiredAngle;
    ptr.length += (desiredLen - ptr.length) * 0.25;
    ptr.whipBend = 0;
    return;
  }

  // Shortest angular delta
  let dAngle = desiredAngle - ptr.angle;
  while (dAngle > Math.PI) dAngle -= Math.PI * 2;
  while (dAngle < -Math.PI) dAngle += Math.PI * 2;

  // Angular spring with crisp snap
  const angAcc = dAngle * 140 - ptr.angleVel * 14;
  ptr.angleVel += angAcc * dt;
  ptr.angle += ptr.angleVel * dt;

  // Axial telescoping extension spring (overshoots on rapid flick)
  const lenAcc = (desiredLen - ptr.length) * EXT_STIFFNESS - ptr.lengthVel * EXT_DAMPING;
  ptr.lengthVel += lenAcc * dt;
  ptr.length += ptr.lengthVel * dt;

  // Flexural whip bend excited by angular & axial acceleration
  const whipExcite = -ptr.angleVel * (ptr.length * 0.19) + (ptr.lengthVel * 0.045);
  const whipAcc = (whipExcite - ptr.whipBend) * WHIP_STIFFNESS - ptr.whipVel * WHIP_DAMPING;
  ptr.whipVel += whipAcc * dt;
  ptr.whipBend += ptr.whipVel * dt;
  ptr.whipBend = Math.max(-72, Math.min(72, ptr.whipBend));
}

function frame(nowMs) {
  const nowSec = nowMs / 1000;
  const rawDt = lastTime ? Math.min(0.05, Math.max(0.001, nowSec - lastTime)) : 0.016;
  lastTime = nowSec;

  // Integrate in small sub-steps for stable spring physics even under slow software frames
  const steps = Math.max(1, Math.ceil(rawDt / 0.012));
  const subDt = rawDt / steps;
  for (let s = 0; s < steps; s++) stepPhysics(subDt);

  ctx.clearRect(0, 0, width, height);
  drawChart(nowSec);
  drawTelescopicPointer();

  const maxReach = Math.hypot(width * 0.78, height * 0.56);
  const extPct = Math.min(100, Math.max(18, Math.round((ptr.length / maxReach) * 100)));
  extEl.textContent = `${extPct}%`;

  requestAnimationFrame(frame);
}

function onPointerMove(e) {
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const nx = Math.max(0.08, Math.min(0.88, px / rect.width));
  const ny = Math.max(0.24, Math.min(0.88, py / rect.height));

  const prevTx = ptr.targetX * width;
  const prevTy = ptr.targetY * height;
  const jump = Math.hypot(px - prevTx, py - prevTy);

  ptr.engaged = true;
  ptr.targetX = nx;
  ptr.targetY = ny;

  // Inject whip impulse on fast flicks
  if (!reduced && jump > 22) {
    const sign = py < prevTy ? 1 : -1;
    ptr.whipVel += sign * Math.min(540, jump * 1.45);
    ptr.lengthVel += Math.min(620, jump * 1.1);
  }

  const nearest = findNearestNode(px, py);
  if (nearest !== -1 && nearest !== activeNodeIndex) {
    triggerTap(nearest, performance.now() / 1000);
  }
}

stage.addEventListener('pointerenter', onPointerMove);
stage.addEventListener('pointermove', onPointerMove);
stage.addEventListener('pointerleave', () => {
  ptr.engaged = false;
  ptr.targetX = 0.83;
  ptr.targetY = 0.80;
});

window.addEventListener('resize', resize);

resize();
frame(performance.now());
