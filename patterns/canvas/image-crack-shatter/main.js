/**
 * Image Crack & Shatter.
 *
 * Builds an exact gap-free radial-concentric fracture mesh around an impact origin. First,
 * stress cracks race outward with specular bevel highlights; then each polygonal shard detaches
 * with deterministic radial impulse, 2.5D tumbling foreshortening and lift-scaled drop shadows,
 * revealing a recessed secondary plate beneath. Click anywhere on the plate to strike a new origin.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RAYS = 14; // radial fracture lines radiating from the impact center
const RINGS = 4; // concentric shatter rings from core to frame edge
const CRACK_DURATION = 1.35; // seconds spent propagating stress cracks before bursting
const SHATTER_DURATION = 2.6; // seconds shards explode and tumble outward
const REFORM_DURATION = 1.25; // seconds shards glide back into place for the next loop
const WARMUP = 0.55; // seconds already elapsed when the page opens
const BURST_SPEED = 145; // px/s radial explosion speed of inner shards
const GRAVITY = 120; // px/s^2 downward pull during flight
const TOP_SRC = '/assets/abstract-07.jpg';
const UNDER_SRC = '/assets/abstract-04.jpg';
// ---------------------------------------------------------------------------------------------

const CYCLE = CRACK_DURATION + SHATTER_DURATION + REFORM_DURATION;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const stateOut = document.querySelector('[data-state]');
const strikeBtn = document.querySelector('[data-strike]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const plate = { x: 0, y: 0, w: 1, h: 1 };
const impact = { u: 0.56, v: 0.46 };

let topCanvas = null;
let underCanvas = null;
let topImgRef = null;
let underImgRef = null;
let shards = [];
let crackEdges = [];
let epoch = performance.now() / 1000 - WARMUP;
let seedBase = 31991;

function makeRng(s) {
  let st = s;
  return () => {
    st = (st * 16807) % 2147483647;
    return (st - 1) / 2147483646;
  };
}

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function renderCoverCanvas(img, w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const cx = c.getContext('2d');
  const scale = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  cx.drawImage(img, (c.width - dw) * 0.5, (c.height - dh) * 0.5, dw, dh);
  return c;
}

// Ray from (ox, oy) at angle `a` intersected with rectangle [0, w] x [0, h].
function intersectRect(ox, oy, a, w, h) {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  let t = Infinity;
  if (dx > 1e-6) t = Math.min(t, (w - ox) / dx);
  else if (dx < -1e-6) t = Math.min(t, -ox / dx);
  if (dy > 1e-6) t = Math.min(t, (h - oy) / dy);
  else if (dy < -1e-6) t = Math.min(t, -oy / dy);
  return { x: ox + dx * t, y: oy + dy * t, dist: t };
}

function buildFractureMesh() {
  const w = plate.w;
  const h = plate.h;
  const ox = impact.u * w;
  const oy = impact.v * h;
  const rand = makeRng(seedBase);

  // Combine jittered radial angles with the exact angles to the 4 plate corners so shards tile cleanly.
  const angles = [];
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2 + (rand() - 0.5) * (Math.PI / RAYS) * 0.62;
    angles.push(((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
  }
  const corners = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  for (const [cx, cy] of corners) {
    const a = Math.atan2(cy - oy, cx - ox);
    const norm = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    // Avoid near-duplicate rays right next to a corner.
    if (angles.every((ex) => Math.abs(Math.atan2(Math.sin(ex - norm), Math.cos(ex - norm))) > 0.08)) {
      angles.push(norm);
    } else {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < angles.length; i++) {
        const d = Math.abs(Math.atan2(Math.sin(angles[i] - norm), Math.cos(angles[i] - norm)));
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      angles[best] = norm;
    }
  }
  angles.sort((a, b) => a - b);

  // Sample vertices along each ray for concentric irregular rings.
  const rayPts = angles.map((a) => {
    const hit = intersectRect(ox, oy, a, w, h);
    const pts = [{ x: ox, y: oy, r: 0 }];
    for (let k = 1; k < RINGS; k++) {
      const frac = Math.pow(k / RINGS, 1.15) * (0.86 + rand() * 0.24);
      const jitterA = a + (rand() - 0.5) * 0.07;
      const d = Math.min(hit.dist * 0.94, hit.dist * frac);
      const px = Math.max(0, Math.min(w, ox + Math.cos(jitterA) * d));
      const py = Math.max(0, Math.min(h, oy + Math.sin(jitterA) * d));
      pts.push({ x: px, y: py, r: k / RINGS });
    }
    pts.push({ x: hit.x, y: hit.y, r: 1 });
    return pts;
  });

  shards = [];
  crackEdges = [];
  const count = rayPts.length;
  const maxDist = Math.hypot(w, h);

  // Collect radial and ring crack segments for the pre-shatter fracture propagation phase.
  for (let i = 0; i < count; i++) {
    const cur = rayPts[i];
    const nxt = rayPts[(i + 1) % count];
    for (let k = 0; k < RINGS; k++) {
      crackEdges.push({
        x0: cur[k].x,
        y0: cur[k].y,
        x1: cur[k + 1].x,
        y1: cur[k + 1].y,
        start: (k / RINGS) * 0.65,
        end: ((k + 1) / RINGS) * 0.88,
        major: true,
      });
      if (k > 0) {
        crackEdges.push({
          x0: cur[k].x,
          y0: cur[k].y,
          x1: nxt[k].x,
          y1: nxt[k].y,
          start: (k / RINGS) * 0.72 + 0.12,
          end: (k / RINGS) * 0.72 + 0.34,
          major: false,
        });
      }
    }
  }

  // Build convex polygonal shards between adjacent rays and rings.
  for (let i = 0; i < count; i++) {
    const cur = rayPts[i];
    const nxt = rayPts[(i + 1) % count];
    for (let k = 0; k < RINGS; k++) {
      const poly =
        k === 0
          ? [cur[0], cur[1], nxt[1]]
          : [cur[k], cur[k + 1], nxt[k + 1], nxt[k]];

      let cx = 0;
      let cy = 0;
      for (const p of poly) {
        cx += p.x;
        cy += p.y;
      }
      cx /= poly.length;
      cy /= poly.length;

      const dx = cx - ox;
      const dy = cy - oy;
      const dist = Math.hypot(dx, dy);
      const radial = Math.min(1, dist / (maxDist * 0.65));
      const ang = Math.atan2(dy, dx);
      // Inner shards burst faster and lift higher than outer perimeter shards.
      const impulse = BURST_SPEED * (1.28 - radial * 0.58) * (0.78 + rand() * 0.45);
      shards.push({
        poly,
        cx,
        cy,
        radial,
        delay: radial * 0.36 + rand() * 0.1,
        vx: Math.cos(ang) * impulse + (rand() - 0.5) * 32,
        vy: Math.sin(ang) * impulse - 34 + (rand() - 0.5) * 32,
        spin: (rand() - 0.5) * 2.9,
        tiltRate: 1.4 + rand() * 2.4,
        tiltPhase: rand() * Math.PI,
        liftRate: 0.6 + (1 - radial) * 0.8 + rand() * 0.4,
      });
    }
  }
  // Sort so foreground core shards draw on top of outer trailing shards.
  shards.sort((a, b) => b.radial - a.radial);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 920;
  const aspect = 1.6;
  if (side) {
    const availW = width * 0.51;
    const availH = height * 0.72;
    let w = availW;
    let h = w / aspect;
    if (h > availH) {
      h = availH;
      w = h * aspect;
    }
    plate.w = Math.round(w);
    plate.h = Math.round(h);
    plate.x = Math.round(width * 0.42 + (availW - w) * 0.5);
    plate.y = Math.round((height - h) * 0.5);
  } else {
    const w = width * 0.86;
    const h = Math.min(height * 0.48, w / aspect);
    plate.w = Math.round(h * aspect);
    plate.h = Math.round(h);
    plate.x = Math.round((width - plate.w) * 0.5);
    plate.y = Math.round(height - plate.h - 28);
  }

  if (topImgRef && underImgRef) {
    topCanvas = renderCoverCanvas(topImgRef, plate.w, plate.h);
    underCanvas = renderCoverCanvas(underImgRef, plate.w, plate.h);
    buildFractureMesh();
  }
}

function drawBackdrop() {
  ctx.fillStyle = '#ece8e0';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural registration lines on the gallery wall.
  ctx.strokeStyle = 'rgba(22, 20, 18, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(plate.x - 24, plate.y + 0.5);
  ctx.lineTo(plate.x + plate.w + 24, plate.y + 0.5);
  ctx.moveTo(plate.x - 24, plate.y + plate.h + 0.5);
  ctx.lineTo(plate.x + plate.w + 24, plate.y + plate.h + 0.5);
  ctx.moveTo(plate.x + 0.5, plate.y - 24);
  ctx.lineTo(plate.x + 0.5, plate.y + plate.h + 24);
  ctx.moveTo(plate.x + plate.w + 0.5, plate.y - 24);
  ctx.lineTo(plate.x + plate.w + 0.5, plate.y + plate.h + 24);
  ctx.stroke();

  // Recessed shadow mount + revealed secondary study plate inside the frame.
  ctx.fillStyle = '#181614';
  ctx.fillRect(plate.x - 6, plate.y - 6, plate.w + 12, plate.h + 12);
  if (underCanvas) {
    ctx.drawImage(underCanvas, plate.x, plate.y, plate.w, plate.h);
    // Subtle dark inner vignette so shattered foreground shards pop sharply against the cavity.
    ctx.fillStyle = 'rgba(14, 13, 12, 0.28)';
    ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  }
}

function render(now) {
  drawBackdrop();
  if (!topCanvas || shards.length === 0) return;

  const elapsed = Math.max(0, now - epoch);
  const local = elapsed % CYCLE;
  const { x, y, w, h } = plate;

  if (local < CRACK_DURATION) {
    // Phase 1: Impact shock and progressive spiderweb cracking across the intact plate.
    const u = local / CRACK_DURATION;
    if (stateOut) stateOut.textContent = 'FRACTURE';

    const shake = u < 0.25 ? Math.sin(u * 90) * (1 - u / 0.25) * 4 : 0;
    ctx.save();
    ctx.translate(x + shake, y + shake * 0.6);
    ctx.drawImage(topCanvas, 0, 0, w, h);

    // Draw fracture fissures: dark crack line + bright specular bevel edge.
    ctx.lineCap = 'round';
    for (let i = 0; i < crackEdges.length; i++) {
      const e = crackEdges[i];
      if (u <= e.start) continue;
      const t = Math.min(1, (u - e.start) / (e.end - e.start));
      const ex = e.x0 + (e.x1 - e.x0) * t;
      const ey = e.y0 + (e.y1 - e.y0) * t;

      ctx.strokeStyle = 'rgba(15, 13, 12, 0.82)';
      ctx.lineWidth = e.major ? 2.1 : 1.3;
      ctx.beginPath();
      ctx.moveTo(e.x0, e.y0);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = e.major ? 1.15 : 0.8;
      ctx.beginPath();
      ctx.moveTo(e.x0 + 1.2, e.y0 - 1);
      ctx.lineTo(ex + 1.2, ey - 1);
      ctx.stroke();
    }

    // Bright impact stress core right at the strike point.
    const ox = impact.u * w;
    const oy = impact.v * h;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox, oy, 4 + u * 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Phase 2 & 3: Explosive shatter outward, then elastic reassembly into the frame.
  let flightT;
  if (local < CRACK_DURATION + SHATTER_DURATION) {
    flightT = local - CRACK_DURATION;
    if (stateOut) stateOut.textContent = 'SHATTER';
  } else {
    const r = (local - CRACK_DURATION - SHATTER_DURATION) / REFORM_DURATION;
    const ease = 1 - r * r * (3 - 2 * r);
    flightT = SHATTER_DURATION * ease;
    if (stateOut) stateOut.textContent = 'REFORM';
  }

  for (let i = 0; i < shards.length; i++) {
    const s = shards[i];
    const dt = Math.max(0, flightT - s.delay);
    // Gentle air drag keeps shattered facets gracefully suspended across the canvas.
    const dragT = dt * (1 - Math.min(0.42, dt * 0.14));
    const tx = s.vx * dragT;
    const ty = s.vy * dragT + 0.5 * GRAVITY * dragT * dragT;
    const rot = s.spin * dragT;
    const lift = Math.min(1, dragT * s.liftRate);
    const scale = 1 + lift * 0.1;
    const tilt = Math.cos(dragT * s.tiltRate + s.tiltPhase * Math.min(1, dragT * 2));
    const squash = 1 - (1 - Math.max(0.32, Math.abs(tilt))) * Math.min(1, dragT * 1.8);

    const drawX = x + s.cx + tx;
    const drawY = y + s.cy + ty;

    // Cast shadow offset proportional to shard elevation.
    if (lift > 0.02) {
      ctx.save();
      ctx.translate(drawX + 6 + lift * 22, drawY + 10 + lift * 28);
      ctx.rotate(rot);
      ctx.scale(scale, scale * squash);
      ctx.beginPath();
      const p0 = s.poly[0];
      ctx.moveTo(p0.x - s.cx, p0.y - s.cy);
      for (let k = 1; k < s.poly.length; k++) {
        ctx.lineTo(s.poly[k].x - s.cx, s.poly[k].y - s.cy);
      }
      ctx.closePath();
      ctx.fillStyle = `rgba(22, 18, 15, ${(0.24 * lift).toFixed(3)})`;
      ctx.fill();
      ctx.restore();
    }

    // Textured glass shard with specular highlight flash and crisp edge bevel.
    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.rotate(rot);
    ctx.scale(scale, scale * squash);
    ctx.beginPath();
    const p0 = s.poly[0];
    ctx.moveTo(p0.x - s.cx, p0.y - s.cy);
    for (let k = 1; k < s.poly.length; k++) {
      ctx.lineTo(s.poly[k].x - s.cx, s.poly[k].y - s.cy);
    }
    ctx.closePath();
    ctx.save();
    ctx.clip();
    ctx.drawImage(topCanvas, -s.cx, -s.cy, w, h);

    // Specular reflection glint as the shard rotates through the light angle.
    const glint = Math.pow(Math.max(0, Math.sin(dragT * s.tiltRate + s.tiltPhase)), 4) * lift;
    if (glint > 0.04) {
      ctx.fillStyle = `rgba(255, 252, 245, ${(glint * 0.45).toFixed(3)})`;
      ctx.fillRect(-w, -h, w * 2, h * 2);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();
  }
}

function strikeAt(u, v) {
  impact.u = Math.max(0.16, Math.min(0.84, u));
  impact.v = Math.max(0.16, Math.min(0.84, v));
  seedBase = (seedBase + 7919) % 2147483647;
  buildFractureMesh();
  epoch = performance.now() / 1000 - 0.1;
}

strikeBtn.addEventListener('click', () => strikeAt(0.32 + Math.random() * 0.36, 0.3 + Math.random() * 0.4));
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const u = (e.clientX - rect.left - plate.x) / plate.w;
  const v = (e.clientY - rect.top - plate.y) / plate.h;
  if (u >= 0 && u <= 1 && v >= 0 && v <= 1) strikeAt(u, v);
  else strikeAt(0.56, 0.46);
});

new ResizeObserver(layout).observe(hero);
layout();

Promise.all([loadImg(TOP_SRC), loadImg(UNDER_SRC)]).then(([topImg, underImg]) => {
  topImgRef = topImg;
  underImgRef = underImg;
  layout();
  render(performance.now() / 1000);
});

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
