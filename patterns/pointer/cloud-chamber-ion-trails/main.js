/**
 * Cloud chamber ion trails. The cursor carries a shielded radium source through a dark,
 * cold chamber. Fat fuzzy alpha tracks condense a thumb's width out of the source and die
 * at a bright head, thin betas curl further out, and every few seconds a cosmic muon rules
 * a straight line across the glass. Tracks condense along their path, hang in the vapour,
 * then evaporate — hold the pointer still and a forest grows around the source. Before the
 * pointer arrives the source waits in its wall holder, still spitting faint betas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ALPHA_EVERY = 0.07; // seconds between alpha tracks while the source is in hand
const BETA_EVERY = 0.085; // seconds between betas while the source is in hand
const IDLE_ALPHA_EVERY = 0.3; // seconds between alphas while the source sits parked
const IDLE_BETA_EVERY = 0.18; // seconds between betas while the source sits parked
const MUON_EVERY = 3.4; // average seconds between cosmic muons
const ALPHA_RANGE = [70, 130]; // how far an alpha flies before it dies at its bright head
const BETA_RANGE = [170, 330]; // how far a beta curls
const GROW_SPEED = 430; // px per second along a track while it condenses
const HOLD = 1.8; // seconds a finished track hangs before it evaporates
const FADE = 1.6; // seconds a track takes to evaporate
const FOLLOW = 10; // how stiffly the source chases the cursor, per second
const PARK = { x: 250, y: 425 }; // the wall holder the source sits in before pickup
const COPY = { x0: 48, y0: 40, x1: 510, y1: 285 }; // the copy block: no track, curl or glow may enter it
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipTotal = document.querySelector('[data-total]');
const chipAlpha = document.querySelector('[data-alpha]');
const chipBeta = document.querySelector('[data-beta]');
const chipMuon = document.querySelector('[data-muon]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function makeSprite(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const fuzz = makeSprite(64, 'rgba(224,238,255,1)', 'rgba(224,238,255,0)');
const droplet = makeSprite(24, 'rgba(238,246,255,1)', 'rgba(238,246,255,0)');
const hazeSprite = makeSprite(256, 'rgba(196,216,240,0.6)', 'rgba(196,216,240,0)');

let backdrop = null;
let haze = [];

function buildStatic() {
  backdrop = document.createElement('canvas');
  backdrop.width = Math.max(1, Math.round(W * DPR));
  backdrop.height = Math.max(1, Math.round(H * DPR));
  const g = backdrop.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1e2938');
  sky.addColorStop(0.55, '#141c27');
  sky.addColorStop(1, '#0b0f15');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  const lift = g.createRadialGradient(W * 0.52, H * 0.44, 40, W * 0.52, H * 0.44, Math.max(W, H) * 0.62);
  lift.addColorStop(0, 'rgba(102,134,176,0.16)');
  lift.addColorStop(1, 'rgba(102,134,176,0)');
  g.fillStyle = lift;
  g.fillRect(0, 0, W, H);

  const lid = g.createLinearGradient(0, 0, 0, H * 0.24);
  lid.addColorStop(0, 'rgba(255,213,168,0.12)');
  lid.addColorStop(1, 'rgba(255,213,168,0)');
  g.fillStyle = lid;
  g.fillRect(0, 0, W, H * 0.24);

  // the cold plate below, with its bright top edge
  const plate = g.createLinearGradient(0, H - 170, 0, H);
  plate.addColorStop(0, 'rgba(8,11,16,0)');
  plate.addColorStop(0.45, 'rgba(8,11,16,0.6)');
  plate.addColorStop(1, 'rgba(5,8,12,0.95)');
  g.fillStyle = plate;
  g.fillRect(0, H - 170, W, 170);
  g.fillStyle = 'rgba(170,198,230,0.28)';
  g.fillRect(0, H - 170, W, 1);

  // two faint reflections in the glass front
  g.save();
  g.transform(1, 0, -0.38, 1, 0, 0);
  g.globalAlpha = 0.05;
  g.fillStyle = '#dfe9f6';
  g.fillRect(W * 0.22, -80, 54, H * 1.6);
  g.globalAlpha = 0.03;
  g.fillRect(W * 0.4, -80, 20, H * 1.6);
  g.restore();

  // chamber rim
  g.strokeStyle = 'rgba(146,170,200,0.42)';
  g.lineWidth = 2;
  g.strokeRect(18, 18, W - 36, H - 36);
  g.strokeStyle = 'rgba(146,170,200,0.12)';
  g.lineWidth = 1;
  g.strokeRect(25, 25, W - 50, H - 50);

  haze = [];
  for (let i = 0; i < 11; i++) {
    haze.push({
      u: Math.random(),
      v: 0.74 + Math.random() * 0.26,
      s: 230 + Math.random() * 250,
      ph: Math.random() * Math.PI * 2,
      sp: 0.05 + Math.random() * 0.09,
      a: 0.05 + Math.random() * 0.055,
    });
  }
}

// --- tracks -----------------------------------------------------------------------------------

const tracks = [];
let alphaClock = 0;
let betaClock = 0;
let idleAlphaClock = 0;
let idleBetaClock = 0;
let muonClock = 1.6;
let nAlpha = 0;
let nBeta = 0;
let nMuon = 0;

function buildPath(x, y, angle, segLen, segs, wander, curlChance, curlStrength) {
  const pts = [{ x, y }];
  const cum = [0];
  let a = angle;
  let cx = x;
  let cy = y;
  let curl = 0;
  let curlLeft = 0;
  for (let i = 0; i < segs; i++) {
    if (curlLeft <= 0 && Math.random() < curlChance) {
      curl = (Math.random() < 0.5 ? -1 : 1) * curlStrength;
      curlLeft = 4 + Math.random() * 9;
    }
    curlLeft -= 1;
    a += (Math.random() - 0.5) * wander + curl;
    cx += Math.cos(a) * segLen;
    cy += Math.sin(a) * segLen;
    pts.push({ x: cx, y: cy });
    cum.push(cum[cum.length - 1] + segLen);
  }
  return { pts, cum, total: cum[cum.length - 1] };
}

function emitAngle() {
  // the canister is shielded on top: the spray fans down and across
  return (0.19 + Math.random() * 0.62) * Math.PI;
}

function spawnAlpha(x, y, brightness = 1) {
  const range = ALPHA_RANGE[0] + Math.random() * (ALPHA_RANGE[1] - ALPHA_RANGE[0]);
  const path = buildPath(x, y, emitAngle(), 6, Math.max(2, Math.round(range / 6)), 0.12, 0.02, 0);
  tracks.push({ kind: 'a', ...path, age: 0, width: 4.5 + Math.random() * 2, life: brightness * (0.85 + Math.random() * 0.3) });
  nAlpha += 1;
}

function spawnBeta(x, y, brightness = 1) {
  const range = BETA_RANGE[0] + Math.random() * (BETA_RANGE[1] - BETA_RANGE[0]);
  const path = buildPath(x, y, emitAngle(), 5, Math.max(4, Math.round(range / 5)), 0.18, 0.07, 0.3);
  tracks.push({ kind: 'b', ...path, age: 0, life: brightness * (0.7 + Math.random() * 0.4) });
  nBeta += 1;
}

function spawnMuon() {
  // one whole streak at once, inner edge to inner edge, always clear of the copy block
  const m = 26;
  if (Math.random() < 0.7) {
    // steep: top edge down to the bottom edge, on the right half of the chamber
    const drift = (Math.random() - 0.5) * 0.3 * (H - m * 2);
    const x0 = W * 0.56 + Math.random() * Math.max(0, W * 0.36 - Math.abs(drift));
    tracks.push({
      kind: 'm',
      pts: [
        { x: x0, y: m },
        { x: Math.max(m, Math.min(W - m, x0 + drift)), y: H - m },
      ],
      cum: [0, Math.hypot(drift, H - m * 2)],
      total: Math.hypot(drift, H - m * 2),
      age: 0,
      life: 1,
    });
  } else {
    // shallow: left edge to right edge across the low half, under the copy block
    const y0 = H * 0.58 + Math.random() * H * 0.28;
    const y1 = y0 + (Math.random() - 0.5) * 0.24 * (W - m * 2);
    tracks.push({
      kind: 'm',
      pts: [
        { x: m, y: y0 },
        { x: W - m, y: Math.max(H * 0.45, Math.min(H - m - 6, y1)) },
      ],
      cum: [0, Math.hypot(W - m * 2, y1 - y0)],
      total: Math.hypot(W - m * 2, y1 - y0),
      age: 0,
      life: 1,
    });
  }
  nMuon += 1;
}

function headPoint(tr, grown) {
  const { pts, cum } = tr;
  for (let i = 1; i < pts.length; i++) {
    if (cum[i] >= grown) {
      const seg = cum[i] - cum[i - 1];
      const f = seg > 0 ? (grown - cum[i - 1]) / seg : 0;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f };
    }
  }
  return pts[pts.length - 1];
}

function stampSegment(tr, ax, ay, bx, by, startT, fade) {
  const segLen = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.round(segLen / 4));
  for (let s = 0; s < steps; s++) {
    const f = (s + 0.5) / steps;
    const x = ax + (bx - ax) * f;
    const y = ay + (by - ay) * f;
    const t = Math.min(1, startT + (f * segLen) / tr.total);
    if (tr.kind === 'a') {
      const peak = 0.5 + 1.15 * t; // Bragg peak: an alpha brightens as it dies
      const size = tr.width * (2.6 + 1.4 * t);
      ctx.globalAlpha = fade * tr.life * (0.22 + 0.3 * t);
      ctx.drawImage(fuzz, x - size / 2, y - size / 2, size, size);
      ctx.globalAlpha = fade * tr.life * (0.5 + 0.45 * t);
      const d = 5 + 4.5 * t;
      ctx.drawImage(droplet, x - d / 2, y - d / 2, d, d);
    } else {
      ctx.globalAlpha = fade * tr.life * 0.2;
      ctx.drawImage(droplet, x - 1.7, y - 1.7, 3.4, 3.4);
    }
  }
}

function drawTrack(tr) {
  const fade = tr.age > HOLD ? Math.max(0, 1 - (tr.age - HOLD) / FADE) : 1;
  if (fade <= 0.01) return;
  const grown = Math.min(tr.total, tr.age * GROW_SPEED);
  const { pts, cum } = tr;

  if (tr.kind === 'm') {
    // a muon rules its whole line at once: no growing head, never a hanging stub
    const a = fade * Math.min(1, tr.age / 0.08);
    ctx.strokeStyle = 'rgba(214,232,255,1)';
    ctx.globalAlpha = a * 0.16;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.stroke();
    ctx.globalAlpha = a * 0.85;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.stroke();
    return;
  }

  if (tr.kind === 'b') {
    ctx.globalAlpha = fade * tr.life * 0.16;
    ctx.strokeStyle = 'rgba(214,232,255,1)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
  }
  let i = 1;
  while (i < pts.length && cum[i] <= grown) {
    if (tr.kind === 'b') ctx.lineTo(pts[i].x, pts[i].y);
    else stampSegment(tr, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, cum[i - 1] / tr.total, fade);
    i += 1;
  }
  if (i < pts.length && grown > cum[i - 1]) {
    const seg = cum[i] - cum[i - 1];
    const f = seg > 0 ? (grown - cum[i - 1]) / seg : 0;
    const ex = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f;
    const ey = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f;
    if (tr.kind === 'b') ctx.lineTo(ex, ey);
    else stampSegment(tr, pts[i - 1].x, pts[i - 1].y, ex, ey, cum[i - 1] / tr.total, fade);
  }
  if (tr.kind === 'b') {
    ctx.stroke();
    ctx.globalAlpha = fade * tr.life * 0.85;
    ctx.lineWidth = 1.8;
    ctx.stroke(); // same path again as a bright thin core
  }
  // the growing tip glows while the track condenses
  if (grown < tr.total) {
    const head = headPoint(tr, grown);
    ctx.globalAlpha = fade * 0.9;
    ctx.drawImage(droplet, head.x - 4.5, head.y - 4.5, 9, 9);
  }
}

// --- the source ---------------------------------------------------------------------------------

function keepClearOfCopy(x, y) {
  // the source never enters the copy block: it waits just below it or just to the right of it
  const mx = 50;
  const my = 50;
  if (x > COPY.x0 - mx && x < COPY.x1 + mx && y > COPY.y0 - my && y < COPY.y1 + my) {
    if (COPY.y1 + my - y <= COPY.x1 + mx - x) return { x, y: COPY.y1 + my };
    return { x: COPY.x1 + mx, y };
  }
  return null;
}

let pointer = null;
let sx = PARK.x;
let sy = PARK.y;

function drawHolder() {
  ctx.strokeStyle = 'rgba(160,182,210,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PARK.x - 74, PARK.y + 32);
  ctx.lineTo(PARK.x + 74, PARK.y + 32);
  ctx.lineTo(PARK.x + 74, PARK.y - 42);
  ctx.stroke();
}

function drawSource(t) {
  const lean = pointer ? Math.max(-0.3, Math.min(0.3, (pointer.x - sx) * 0.003)) : 0;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(lean);
  const halo = 250 + Math.sin(t * 2.1) * 18;
  // the halo dims smoothly as the source nears the copy block, so its glow never meets the edge
  let hf = 1;
  if (sx < COPY.x1 + 60) hf = Math.min(hf, Math.max(0, (sy - (COPY.y1 + 14)) / 110));
  if (sy < COPY.y1 + 60) hf = Math.min(hf, Math.max(0, (sx - (COPY.x1 + 14)) / 110));
  hf *= hf;
  ctx.globalAlpha = 0.3 * hf;
  ctx.drawImage(fuzz, -halo / 2, -halo / 2 - 10, halo, halo);
  ctx.globalAlpha = 1;
  const bodyGrad = ctx.createLinearGradient(0, -24, 0, 30);
  bodyGrad.addColorStop(0, '#a08148');
  bodyGrad.addColorStop(1, '#5c4a29');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-40, -20, 80, 50, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(28,22,12,0.85)';
  ctx.fillRect(-28, -30, 56, 15);
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 0.9;
    ctx.drawImage(droplet, -17 + i * 17 - 6, -36, 12, 12);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// --- frame loop ---------------------------------------------------------------------------------

let last = 0;

function frame(nowMs) {
  const t = nowMs / 1000; // one clock, converted to seconds once, here
  const dt = Math.min(0.08, Math.max(0.001, t - last));
  last = t;

  const home = (pointer && keepClearOfCopy(pointer.x, pointer.y)) || pointer || PARK;
  const k = 1 - Math.exp(-FOLLOW * dt);
  sx += (home.x - sx) * k;
  sy += (home.y - sy) * k;
  const here = keepClearOfCopy(sx, sy);
  if (here) {
    sx = here.x;
    sy = here.y;
  }

  if (pointer) {
    alphaClock += dt;
    betaClock += dt;
    while (alphaClock >= ALPHA_EVERY) {
      alphaClock -= ALPHA_EVERY;
      spawnAlpha(sx, sy + 2);
    }
    while (betaClock >= BETA_EVERY) {
      betaClock -= BETA_EVERY;
      spawnBeta(sx, sy - 4);
    }
  } else {
    idleAlphaClock += dt;
    idleBetaClock += dt;
    while (idleAlphaClock >= IDLE_ALPHA_EVERY) {
      idleAlphaClock -= IDLE_ALPHA_EVERY;
      spawnAlpha(PARK.x, PARK.y + 2, 0.9);
    }
    while (idleBetaClock >= IDLE_BETA_EVERY) {
      idleBetaClock -= IDLE_BETA_EVERY;
      spawnBeta(PARK.x, PARK.y - 10, 0.95);
    }
  }
  muonClock -= dt;
  if (muonClock <= 0) {
    spawnMuon();
    muonClock = MUON_EVERY * (0.4 + Math.random() * 1.2);
  }

  for (let i = tracks.length - 1; i >= 0; i--) {
    tracks[i].age += dt;
    if (tracks[i].age > HOLD + FADE) tracks.splice(i, 1);
  }

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(backdrop, 0, 0, W, H);
  for (const blob of haze) {
    const x = blob.u * W + Math.sin(t * blob.sp * 6 + blob.ph) * 44;
    const y = blob.v * H;
    ctx.globalAlpha = blob.a;
    ctx.drawImage(hazeSprite, x - blob.s / 2, y - blob.s / 2, blob.s, blob.s);
  }
  // the subject draws everywhere except inside the copy block: tracks clip at its edge
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.rect(COPY.x0 - 10, COPY.y0 - 20, COPY.x1 - COPY.x0 + 20, COPY.y1 - COPY.y0 + 30);
  ctx.clip('evenodd');
  for (const tr of tracks) drawTrack(tr);
  if (!pointer) drawHolder();
  drawSource(t);
  ctx.restore();
  ctx.globalAlpha = 1;

  chipTotal.textContent = String(nAlpha + nBeta + nMuon).padStart(4, '0');
  chipAlpha.textContent = String(nAlpha).padStart(3, '0');
  chipBeta.textContent = String(nBeta).padStart(3, '0');
  chipMuon.textContent = String(nMuon).padStart(3, '0');

  requestAnimationFrame(frame);
}

function resize() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildStatic();
}

window.addEventListener('pointermove', (event) => {
  pointer = { x: event.clientX, y: event.clientY };
});
new ResizeObserver(resize).observe(stage);
resize();

// the chamber was already running before anyone picked the source up:
// backdate a full parked rosette so the very first look shows it alive
for (let a = 0.15; a < 2.6; a += IDLE_ALPHA_EVERY) {
  spawnAlpha(PARK.x, PARK.y + 2, 0.9);
  tracks[tracks.length - 1].age = a;
}
for (let b = 0.1; b < 2.6; b += IDLE_BETA_EVERY) {
  spawnBeta(PARK.x, PARK.y - 10, 0.95);
  tracks[tracks.length - 1].age = b;
}
spawnMuon();
tracks[tracks.length - 1].age = 0.5;

requestAnimationFrame(frame);
