/**
 * Beaver Dam Pond Rise.
 *
 * A self-running 2D canvas simulation of a woodland stream in an alder valley. Driven by a
 * wall-clock loop in seconds, a beaver drags and packs bark-umber branches across the
 * channel while the teal pond rises behind the growing dam until overflow spills cleanly
 * at the right end, with a staff-gauge depth readout rising along the waterline.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUILD_SEC = 3.1; // seconds from first branches to full dam and deep pond
const HOLD_SEC = 2.6; // seconds the full dam and running overflow spill hold
const RESET_SEC = 0.7; // seconds to ease back to the free stream for the next cycle
const MIN_DEPTH_M = 0.26; // free-stream depth in meters
const MAX_DEPTH_M = 1.48; // full-pond depth behind the finished dam in meters
const BRANCH_COUNT = 44; // interwoven bark-umber branches forming the dam
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const LOOP_SEC = BUILD_SEC + HOLD_SEC + RESET_SEC;

let width = 0;
let height = 0;
let startMs = performance.now();

function makeRng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Precompute interwoven dam branches ordered bottom-to-top
const branchRng = makeRng(209);
const BRANCHES = Array.from({ length: BRANCH_COUNT }, (_, idx) => {
  const layer = idx / (BRANCH_COUNT - 1);
  return {
    layer,
    xOff: (branchRng() - 0.5) * 0.76,
    len: 0.42 + branchRng() * 0.48,
    angle: (branchRng() - 0.5) * 0.62,
    thick: 3.5 + branchRng() * 4.5,
    tone: branchRng(),
    hasFork: branchRng() > 0.55,
  };
});

// Precompute alder trees along the distant right and far-left valley ridges
const treeRng = makeRng(521);
const TREES = [
  // Far left behind stream
  { x: 0.04, y: 0.54, s: 0.85 },
  { x: 0.11, y: 0.51, s: 0.72 },
  // Center-right ridge (clear of upper-left headline)
  { x: 0.56, y: 0.37, s: 0.92 },
  { x: 0.65, y: 0.34, s: 1.08 },
  { x: 0.74, y: 0.36, s: 0.95 },
  { x: 0.83, y: 0.32, s: 1.15 },
  { x: 0.92, y: 0.35, s: 1.02 },
  { x: 0.98, y: 0.38, s: 0.88 },
].map((t) => ({
  ...t,
  hueShift: treeRng(),
  clusters: Array.from({ length: 5 }, () => ({
    ox: (treeRng() - 0.5) * 52,
    oy: -24 - treeRng() * 54,
    r: 20 + treeRng() * 18,
  })),
}));

// Precompute pebbles along streambed
const pebbleRng = makeRng(883);
const PEBBLES = Array.from({ length: 36 }, () => ({
  x: pebbleRng(),
  y: pebbleRng(),
  rx: 4 + pebbleRng() * 8,
  ry: 2 + pebbleRng() * 3.5,
  tone: pebbleRng(),
}));

function drawAlderTree(t) {
  const tx = t.x * width;
  const ty = t.y * height;
  const sc = t.s * Math.min(1.15, width / 1180);

  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(sc, sc);

  // Bark-umber trunk
  ctx.strokeStyle = '#533824';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(3, -18, 0, -48);
  ctx.stroke();

  // Alder gold canopy clusters
  const palette = ['#b78a2f', '#cca03c', '#dbaf4c', '#987226'];
  t.clusters.forEach((c, ci) => {
    ctx.beginPath();
    ctx.arc(c.ox, c.oy, c.r, 0, Math.PI * 2);
    ctx.fillStyle = palette[(ci + (t.hueShift > 0.5 ? 1 : 0)) % palette.length];
    ctx.fill();
  });
  ctx.restore();
}

function drawBeaver(bx, by, facing, swimPhase, carryingBranch) {
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(facing, 1);

  // Water ripple under beaver
  ctx.beginPath();
  ctx.ellipse(0, 11, 34, 6, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(232, 244, 242, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Flat scaly paddle tail
  ctx.save();
  ctx.translate(-22, 5);
  ctx.rotate(Math.sin(swimPhase) * 0.14 - 0.12);
  ctx.beginPath();
  ctx.ellipse(-10, 0, 14, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#362417';
  ctx.fill();
  ctx.restore();

  // Rounded bark-umber body
  ctx.beginPath();
  ctx.ellipse(-2, 2, 22, 13, -0.05, 0, Math.PI * 2);
  ctx.fillStyle = '#5d3b23';
  ctx.fill();

  // Lighter shoulder highlight
  ctx.beginPath();
  ctx.ellipse(1, -2, 14, 7, -0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#754d30';
  ctx.fill();

  // Head
  ctx.beginPath();
  ctx.ellipse(18, -3, 10.5, 8.5, 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#5a3922';
  ctx.fill();

  // Small ear & dark eye
  ctx.beginPath();
  ctx.arc(14, -10, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#472c1a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(21, -5, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = '#18100a';
  ctx.fill();

  // Dragged branch held in teeth
  if (carryingBranch) {
    ctx.strokeStyle = '#3f2818';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(25, -1);
    ctx.lineTo(54, -9);
    ctx.moveTo(42, -5.5);
    ctx.lineTo(51, 2);
    ctx.stroke();
  }

  ctx.restore();
}

function render(nowMs) {
  const elapsedSec = (nowMs - startMs) / 1000;
  const loopT = reduced ? BUILD_SEC + 0.5 : elapsedSec % LOOP_SEC;

  let build = 0;
  if (loopT <= BUILD_SEC) {
    build = smoothstep(0, BUILD_SEC, loopT);
  } else if (loopT <= BUILD_SEC + HOLD_SEC) {
    build = 1;
  } else {
    build = 1 - smoothstep(BUILD_SEC + HOLD_SEC, LOOP_SEC, loopT);
  }

  // Slight floor so first frame at ~0.35s already shows first branches laid
  const damFrac = Math.max(0.08, build);
  const pondRise = smoothstep(0.12, 0.94, damFrac);
  const spillFrac = smoothstep(0.76, 1.0, damFrac);

  // 1. Golden-cream woodland sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.56);
  skyGrad.addColorStop(0, '#f3ecdd');
  skyGrad.addColorStop(0.55, '#eadcc3');
  skyGrad.addColorStop(1, '#dec9a4');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Distant rolling alder hills
  ctx.beginPath();
  ctx.moveTo(0, height * 0.56);
  ctx.quadraticCurveTo(width * 0.24, height * 0.49, width * 0.52, height * 0.41);
  ctx.quadraticCurveTo(width * 0.78, height * 0.34, width, height * 0.39);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fillStyle = '#c5ad74';
  ctx.fill();

  // Alder trees along the valley ridge
  TREES.forEach(drawAlderTree);

  // Midground mossy woodland bank
  const bankTopL = height * 0.57;
  const bankTopR = height * 0.48;
  ctx.beginPath();
  ctx.moveTo(0, bankTopL);
  ctx.bezierCurveTo(width * 0.28, height * 0.55, width * 0.58, height * 0.5, width, bankTopR);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  const bankGrad = ctx.createLinearGradient(0, bankTopR, 0, height);
  bankGrad.addColorStop(0, '#7c824a');
  bankGrad.addColorStop(0.45, '#596339');
  bankGrad.addColorStop(1, '#3e4228');
  ctx.fillStyle = bankGrad;
  ctx.fill();

  // Channel geometry
  const bedY = height * 0.855;
  const damCenterX = width * 0.62;
  const damBaseW = Math.min(180, width * 0.14);
  const damMaxH = height * 0.27;
  const damCurrentH = damMaxH * (0.14 + damFrac * 0.86);
  const damCrestY = bedY - damCurrentH;

  // Upstream pond waterline climbs from shallow stream to near-crest
  const lowWaterY = bedY - height * 0.055;
  const highWaterY = bedY - damMaxH * 0.92;
  const waterY = lowWaterY - (lowWaterY - highWaterY) * pondRise;

  // Downstream tailwater stays low and rises slightly when overflow spills
  const downWaterY = bedY - height * (0.048 + spillFrac * 0.025);

  // 3. Excavated channel & earthy bank cut
  ctx.fillStyle = '#4e3927';
  ctx.fillRect(0, bedY - 4, width, height - bedY + 4);

  // 4. Upstream pond water body (rich pond teal)
  const pondRightX = damCenterX;
  const pondGrad = ctx.createLinearGradient(0, waterY, 0, bedY);
  pondGrad.addColorStop(0, '#469b9c');
  pondGrad.addColorStop(0.35, '#25767b');
  pondGrad.addColorStop(1, '#144c52');
  ctx.fillStyle = pondGrad;
  ctx.fillRect(0, waterY, pondRightX, bedY - waterY + 2);

  // Shimmering alder-gold reflections on pond surface
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waterY, pondRightX - 18, bedY - waterY);
  ctx.clip();
  const tSec = nowMs / 1000;
  for (let i = 0; i < 11; i++) {
    const ry = waterY + 10 + i * ((bedY - waterY - 14) / 11);
    const waveX = Math.sin(tSec * 2.2 + i * 1.4) * 14;
    const rx = width * (0.06 + ((i * 19) % 44) * 0.01) + waveX;
    const rw = 46 + (i % 4) * 26;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(218, 178, 86, 0.22)' : 'rgba(220, 244, 242, 0.2)';
    ctx.fillRect(rx, ry, rw, 2.5);
  }
  ctx.restore();

  // Crisp pond surface meniscus highlight
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  for (let x = 0; x <= pondRightX; x += 24) {
    const wy = waterY + Math.sin(x * 0.025 - tSec * 3.2) * 1.6;
    ctx.lineTo(x, wy);
  }
  ctx.strokeStyle = '#cde8e6';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 5. Downstream stream channel
  const downGrad = ctx.createLinearGradient(0, downWaterY, 0, bedY);
  downGrad.addColorStop(0, '#3e9294');
  downGrad.addColorStop(1, '#175258');
  ctx.fillStyle = downGrad;
  ctx.fillRect(damCenterX, downWaterY, width - damCenterX, bedY - downWaterY + 2);

  // Downstream current streaks
  ctx.strokeStyle = 'rgba(232, 246, 245, 0.45)';
  ctx.lineWidth = 1.8;
  for (let s = 0; s < 5; s++) {
    const sx =
      damCenterX +
      damBaseW * 0.42 +
      (((tSec * 95 + s * 84) % (width - damCenterX - 40)));
    const sy = downWaterY + 7 + (s % 3) * 8;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 28, sy);
    ctx.stroke();
  }

  // 6. Beaver swimming / hauling branches
  const swimPhase = tSec * 6.5;
  if (damFrac < 0.92) {
    // Hauling cycle: swims from left bank toward dam crest with a branch
    const haulCycle = (loopT * 1.15) % 1;
    const goingToDam = haulCycle < 0.72;
    const u = goingToDam ? haulCycle / 0.72 : (haulCycle - 0.72) / 0.28;
    const bx = goingToDam
      ? width * 0.28 + u * (damCenterX - damBaseW * 0.46 - width * 0.28)
      : damCenterX - damBaseW * 0.46 - u * (damCenterX - damBaseW * 0.46 - width * 0.3);
    const by = waterY + 2 + Math.sin(swimPhase) * 2;
    drawBeaver(bx, by, goingToDam ? 1 : -1, swimPhase, goingToDam);
  } else {
    // Pond full: beaver patrols calmly in the deep basin
    const bx = width * 0.37 + Math.sin(tSec * 0.9) * 28;
    const by = waterY + 3 + Math.sin(tSec * 3) * 1.8;
    drawBeaver(bx, by, Math.cos(tSec * 0.9) >= 0 ? 1 : -1, swimPhase, false);
  }

  // 7. Interwoven bark-umber beaver dam
  ctx.save();
  // Mud-packed core mound behind the sticks
  ctx.beginPath();
  ctx.moveTo(damCenterX - damBaseW * 0.56, bedY + 2);
  ctx.quadraticCurveTo(
    damCenterX - damBaseW * 0.24,
    damCrestY - 4,
    damCenterX + damBaseW * 0.04,
    damCrestY + 4
  );
  ctx.quadraticCurveTo(
    damCenterX + damBaseW * 0.36,
    damCrestY + damCurrentH * 0.32,
    damCenterX + damBaseW * 0.62,
    bedY + 2
  );
  ctx.closePath();
  ctx.fillStyle = '#482f1d';
  ctx.fill();

  // Individual laid branches up to current damFrac
  const visibleBranches = Math.max(4, Math.round(BRANCH_COUNT * damFrac));
  for (let i = 0; i < visibleBranches; i++) {
    const b = BRANCHES[i];
    const by = bedY - b.layer * damCurrentH * 0.96 - 4;
    const widthAtLayer = damBaseW * (1.06 - b.layer * 0.48);
    const bx = damCenterX + b.xOff * widthAtLayer * 0.55;
    const halfLen = (b.len * widthAtLayer) * 0.52;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(b.angle);
    ctx.strokeStyle =
      b.tone > 0.66 ? '#764f31' : b.tone > 0.33 ? '#5a3a23' : '#3d2515';
    ctx.lineWidth = b.thick;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-halfLen, 0);
    ctx.lineTo(halfLen, 0);
    if (b.hasFork) {
      ctx.moveTo(halfLen * 0.25, 0);
      ctx.lineTo(halfLen * 0.72, -b.thick * 1.9);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 8. Overflow spillway cascading over the right-end notch of the full dam
  if (spillFrac > 0.02) {
    const notchX = damCenterX + damBaseW * 0.16;
    const notchY = damCrestY + 6;
    const landX = damCenterX + damBaseW * 0.68;

    ctx.save();
    // Main teal waterfall arc
    ctx.beginPath();
    ctx.moveTo(notchX - 10, notchY);
    ctx.quadraticCurveTo(notchX + 46, notchY + 12, landX + 12, downWaterY + 3);
    ctx.lineTo(landX - 18, downWaterY + 3);
    ctx.quadraticCurveTo(notchX + 20, notchY + 24, notchX - 14, notchY + 10);
    ctx.closePath();
    ctx.fillStyle = `rgba(68, 166, 168, ${(0.88 * spillFrac).toFixed(3)})`;
    ctx.fill();

    // Animated white-water foam ribbons along the spill
    ctx.strokeStyle = `rgba(238, 248, 247, ${(0.86 * spillFrac).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let f = 0; f < 4; f++) {
      const phase = (tSec * 2.4 + f * 0.25) % 1;
      const fx = notchX + (landX - notchX) * phase;
      const fy =
        notchY +
        (downWaterY - notchY) * (phase * phase) +
        (f - 1.5) * 3;
      ctx.beginPath();
      ctx.moveTo(fx - 6, fy - 4);
      ctx.lineTo(fx + 5, fy + 6);
      ctx.stroke();
    }

    // Plunge pool splash foam puffs
    ctx.fillStyle = `rgba(240, 250, 249, ${(0.84 * spillFrac).toFixed(3)})`;
    for (let p = 0; p < 6; p++) {
      const px = landX - 14 + p * 8 + Math.sin(tSec * 8 + p) * 2.5;
      const py = downWaterY + Math.cos(tSec * 7 + p * 1.3) * 2.5;
      const pr = (4 + (p % 3) * 2.2) * spillFrac;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 9. Streambed cross-section & pebbles
  ctx.fillStyle = '#3d2a1b';
  ctx.fillRect(0, bedY, width, height - bedY);
  PEBBLES.forEach((pb) => {
    const px = pb.x * width;
    const py = bedY + 10 + pb.y * Math.max(20, height - bedY - 18);
    ctx.beginPath();
    ctx.ellipse(px, py, pb.rx, pb.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = pb.tone > 0.5 ? '#6d5740' : '#53412f';
    ctx.fill();
  });

  // 10. Staff gauge & floating depth readout following the waterline
  const gaugeX = width * 0.14;
  const gaugeTopY = highWaterY - 22;
  ctx.save();
  // Wooden gauge post planted in pond bed
  ctx.fillStyle = '#f6efe0';
  ctx.strokeStyle = '#3e2718';
  ctx.lineWidth = 2;
  ctx.fillRect(gaugeX - 5, gaugeTopY, 10, bedY - gaugeTopY + 8);
  ctx.strokeRect(gaugeX - 5, gaugeTopY, 10, bedY - gaugeTopY + 8);

  // Gauge ticks
  ctx.strokeStyle = '#3e2718';
  ctx.lineWidth = 1.5;
  for (let m = 0; m <= 3; m++) {
    const ty = bedY - (m / 3) * (bedY - highWaterY);
    ctx.beginPath();
    ctx.moveTo(gaugeX - 5, ty);
    ctx.lineTo(gaugeX + 5, ty);
    ctx.stroke();
  }

  // Floating depth pill tracking waterY
  const depthM = MIN_DEPTH_M + (MAX_DEPTH_M - MIN_DEPTH_M) * pondRise;
  const pillX = gaugeX + 16;
  const pillY = waterY - 17;
  const pillW = 132;
  const pillH = 34;

  // Pointer triangle touching gauge at waterY
  ctx.beginPath();
  ctx.moveTo(gaugeX + 7, waterY);
  ctx.lineTo(pillX, waterY - 6);
  ctx.lineTo(pillX, waterY + 6);
  ctx.closePath();
  ctx.fillStyle = '#241910';
  ctx.fill();

  // Pill body
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 7);
  ctx.fillStyle = '#241910';
  ctx.fill();
  ctx.strokeStyle = '#d9ae4e';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '600 10px "Inter Var", Inter, system-ui, sans-serif';
  ctx.fillStyle = '#d9ae4e';
  ctx.fillText('DEPTH', pillX + 10, waterY);

  ctx.textAlign = 'right';
  ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#f8f3e8';
  ctx.fillText(`${depthM.toFixed(2)} m`, pillX + pillW - 10, waterY);
  ctx.restore();
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, rect.width || window.innerWidth);
  height = Math.max(200, rect.height || window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  render(performance.now());
}

function loop(nowMs) {
  render(nowMs);
  if (!reduced) requestAnimationFrame(loop);
}

resize();
window.addEventListener('resize', resize);
document.fonts.ready.then(() => {
  startMs = performance.now();
  render(startMs);
  if (!reduced) requestAnimationFrame(loop);
});
