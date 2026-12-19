/**
 * Drop tower, driven entirely by scroll. Every mark on the page — the ring's height, the
 * ratchet pawl, the crown clamps, the fall streaks, the brake glow — is a pure function of
 * scroll progress, so the winch, the crown hold and the brake catch sit exactly where the
 * scroll leaves them and the gauges always agree with the drawing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;   // scroll track height, in viewports
const TOWER_M = 58;     // rail length from the platform to the crown, in metres
const CLICKS = 9;       // ratchet clicks from the brake run to the crown
const START_CLICK = 4;  // click the ring stands on when the page opens
const WINCH_END = 0.4;  // progress where the ring reaches the crown
const HOLD_END = 0.58;  // progress where the crown hold lets go
const FALL_END = 0.84;  // progress where the ring reaches the brake run
const BRAKE_END = 0.96; // progress where the brakes have it fully caught
const DROP_KMH = 119;   // top speed of the fall, shown on the gauge
const WINCH_KMH = 5;    // winch climb speed, shown on the gauge
const RIDERS = 10;      // seats on the ring
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const heightEl = document.querySelector('[data-height]');
const speedEl = document.querySelector('[data-speed]');
const stateEl = document.querySelector('[data-state]');

const TAU = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let U = 1;

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.6, Math.min(1.35, Math.min(W / 1280, H / 720)));
}
resize();
window.addEventListener('resize', resize);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const outCubic = (t) => 1 - (1 - t) ** 3;

function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(11);
const STARS = Array.from({ length: 46 }, () => ({ x: rnd(), y: rnd() * 0.55, r: 0.6 + rnd() * 1.3, a: 0.3 + rnd() * 0.5 }));
const SPARKS = Array.from({ length: 6 }, () => ({ ang: rnd() * TAU, dist: 0.3 + rnd() * 0.7 }));
const SHIRTS = ['#e0a63c', '#c8574b', '#4d8f8a', '#b8b0a0', '#8f6bab'];

function draw(p) {
  const tx = Math.round(W * 0.68);
  const yTop = H * 0.1;
  const yBase = H * 0.885;
  const rx = 150 * U;
  const ry = 44 * U;
  const ySeat = yBase - ry - 10 * U;      // ring centre seated in the brake run
  const yCrown = yTop + ry + 4 * U;       // ring centre at the crown
  const clickH = (ySeat - yCrown) / CLICKS;

  // Ride state: one pure function of progress.
  let gy = ySeat;
  let kmh = 0;
  let state = 'BRAKES CAUGHT';
  let winching = false;
  let fallT = 0;
  let brakeT = 0;
  let holdA = 0;
  if (p < WINCH_END) {
    winching = true;
    const click = Math.round(START_CLICK + (CLICKS - START_CLICK) * (p / WINCH_END));
    gy = ySeat - click * clickH;
    kmh = WINCH_KMH;
    state = 'WINCHING';
  } else if (p < HOLD_END) {
    gy = yCrown;
    holdA = clamp(Math.min((p - WINCH_END) / 0.04, (HOLD_END + 0.03 - p) / 0.04), 0, 1);
    state = 'CROWN · HOLDING';
  } else if (p < FALL_END) {
    fallT = (p - HOLD_END) / (FALL_END - HOLD_END);
    gy = lerp(yCrown, ySeat - 26 * U, fallT ** 2);
    kmh = DROP_KMH * fallT;
    state = 'FREEFALL';
  } else if (p < BRAKE_END) {
    brakeT = (p - FALL_END) / (BRAKE_END - FALL_END);
    gy = lerp(ySeat - 26 * U, ySeat, outCubic(brakeT));
    kmh = DROP_KMH * (1 - brakeT);
    state = 'BRAKES CATCHING';
  }
  const glowA = brakeT;
  const streakA = fallT > 0 ? clamp(1 - brakeT * 2.4, 0, 1) * 0.9 : 0;
  const sparkA = brakeT > 0 ? clamp((brakeT - 0.3) / 0.3, 0, 1) * clamp((0.985 - p) / 0.03, 0, 1) : 0;
  const armsUp = p > HOLD_END;

  // Sky, dusk glow and stars.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a0d1c');
  sky.addColorStop(0.55, '#181631');
  sky.addColorStop(0.82, '#33203c');
  sky.addColorStop(1, '#4b2a38');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const dusk = ctx.createRadialGradient(tx, yBase, 10, tx, yBase, H * 0.55);
  dusk.addColorStop(0, 'rgba(255, 140, 80, 0.16)');
  dusk.addColorStop(1, 'rgba(255, 140, 80, 0)');
  ctx.fillStyle = dusk;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#cfd6e6';
  STARS.forEach((s) => {
    ctx.globalAlpha = s.a;
    ctx.beginPath();
    ctx.arc(s.x * W, s.y * H, s.r * U, 0, TAU);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // Ferris wheel silhouette on the left of the tower.
  const wx = W * 0.44;
  const wy = yBase - 96 * U;
  const wr = 62 * U;
  ctx.strokeStyle = '#443454';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.arc(wx, wy, wr, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr);
    ctx.stroke();
    ctx.fillStyle = '#54406a';
    ctx.beginPath();
    ctx.arc(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, 2.5 * U, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(wx - 14 * U, yBase);
  ctx.lineTo(wx, wy);
  ctx.lineTo(wx + 14 * U, yBase);
  ctx.stroke();

  // Ground and fairground tents.
  ctx.fillStyle = '#0f0b14';
  ctx.fillRect(0, yBase, W, H - yBase);
  [[0.06, 90], [0.17, 70], [0.8, 84], [0.88, 66]].forEach(([fx, fw]) => {
    const bx = fx * W;
    const bw = fw * U;
    const bh = 46 * U;
    ctx.fillStyle = '#1a1224';
    ctx.strokeStyle = '#2c1f36';
    ctx.lineWidth = 1.5 * U;
    ctx.beginPath();
    ctx.moveTo(bx, yBase);
    ctx.lineTo(bx, yBase - bh);
    ctx.lineTo(bx + bw / 2, yBase - bh - 22 * U);
    ctx.lineTo(bx + bw, yBase - bh);
    ctx.lineTo(bx + bw, yBase);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffc06a';
    ctx.beginPath();
    ctx.arc(bx + bw / 2, yBase - bh - 26 * U, 2.2 * U, 0, TAU);
    ctx.fill();
  });

  // Boarding platform.
  ctx.fillStyle = '#241d2e';
  ctx.fillRect(tx - 130 * U, yBase, 260 * U, 9 * U);
  ctx.strokeStyle = '#3a3148';
  ctx.lineWidth = 1.5 * U;
  ctx.strokeRect(tx - 130 * U, yBase, 260 * U, 9 * U);

  // Tower: rails, braces, brake bank.
  ctx.fillStyle = '#5b6883';
  ctx.fillRect(tx - 37 * U, yTop, 7 * U, yBase - yTop);
  ctx.fillRect(tx + 30 * U, yTop, 7 * U, yBase - yTop);
  ctx.fillStyle = '#8b98b4';
  ctx.fillRect(tx - 37 * U, yTop, 2 * U, yBase - yTop);
  ctx.fillRect(tx + 30 * U, yTop, 2 * U, yBase - yTop);
  ctx.strokeStyle = '#414d66';
  ctx.lineWidth = 2.5 * U;
  const step = 62 * U;
  for (let y = yTop + step; y < yBase - 10; y += step) {
    ctx.beginPath();
    ctx.moveTo(tx - 34 * U, y - step);
    ctx.lineTo(tx + 34 * U, y);
    ctx.moveTo(tx + 34 * U, y - step);
    ctx.lineTo(tx - 34 * U, y);
    ctx.moveTo(tx - 34 * U, y);
    ctx.lineTo(tx + 34 * U, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b4a34';
  ctx.fillRect(tx - 9 * U, yBase - 118 * U, 18 * U, 118 * U);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 1.5 * U;
  for (let y = yBase - 104 * U; y < yBase; y += 14 * U) {
    ctx.beginPath();
    ctx.moveTo(tx - 9 * U, y);
    ctx.lineTo(tx + 9 * U, y);
    ctx.stroke();
  }

  // Ratchet teeth on the left rail; the engaged one lights up while winching.
  const engaged = Math.round((ySeat - gy) / clickH);
  for (let k = 0; k <= CLICKS; k++) {
    const yk = ySeat - k * clickH;
    ctx.fillStyle = winching && k === engaged ? '#eebc55' : '#6d7a94';
    ctx.beginPath();
    ctx.moveTo(tx - 30 * U, yk + 5 * U);
    ctx.lineTo(tx - 22 * U, yk);
    ctx.lineTo(tx - 30 * U, yk - 5 * U);
    ctx.closePath();
    ctx.fill();
  }

  // Riders: back of the ring first, then the tower passes in front of them.
  const rider = (i, back) => {
    const a = (i / RIDERS) * TAU;
    const px = tx + (rx - 6 * U) * Math.cos(a);
    const py = gy + (ry - 4 * U) * Math.sin(a);
    const stretch = p > HOLD_END && p < BRAKE_END ? 1.3 : 1;
    const bodyH = 15 * U * stretch;
    ctx.save();
    ctx.globalAlpha = back ? 0.6 : 1;
    ctx.strokeStyle = '#20242e';
    ctx.lineWidth = 2.5 * U;
    ctx.beginPath();
    ctx.moveTo(px - 3 * U, py + 3 * U + bodyH);
    ctx.lineTo(px - 5 * U, py + 9 * U + bodyH);
    ctx.moveTo(px + 3 * U, py + 3 * U + bodyH);
    ctx.lineTo(px + 5 * U, py + 9 * U + bodyH);
    ctx.stroke();
    ctx.fillStyle = SHIRTS[i % SHIRTS.length];
    ctx.beginPath();
    ctx.roundRect(px - 4.5 * U, py + 3 * U, 9 * U, bodyH, 4 * U);
    ctx.fill();
    ctx.strokeStyle = '#e2b48d';
    ctx.lineWidth = 2 * U;
    ctx.beginPath();
    if (armsUp) {
      ctx.moveTo(px - 4 * U, py + 8 * U);
      ctx.lineTo(px - 10 * U, py - 2 * U);
      ctx.moveTo(px + 4 * U, py + 8 * U);
      ctx.lineTo(px + 10 * U, py - 2 * U);
    } else {
      ctx.moveTo(px - 4 * U, py + 8 * U);
      ctx.lineTo(px - 8 * U, py + 14 * U);
      ctx.moveTo(px + 4 * U, py + 8 * U);
      ctx.lineTo(px + 8 * U, py + 14 * U);
    }
    ctx.stroke();
    ctx.fillStyle = '#e2b48d';
    ctx.beginPath();
    ctx.arc(px, py + U, 4.5 * U, 0, TAU);
    ctx.fill();
    ctx.restore();
  };
  for (let i = 6; i < RIDERS; i++) rider(i, true);

  // Ring: back half behind the tower, front half over it.
  ctx.strokeStyle = '#7e2f26';
  ctx.lineWidth = 13 * U;
  ctx.beginPath();
  ctx.ellipse(tx, gy, rx, ry, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.fillStyle = '#241c26';
  ctx.beginPath();
  ctx.ellipse(tx, gy, rx - 12 * U, ry - 8 * U, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#c14e3a';
  ctx.lineWidth = 13 * U;
  ctx.beginPath();
  ctx.ellipse(tx, gy, rx, ry, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#e8dbc4';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.ellipse(tx, gy, rx - 8 * U, ry - 5 * U, 0, 0, Math.PI);
  ctx.stroke();
  for (let i = 0; i < 6; i++) rider(i, false);

  // Sliding yoke on the rails, crown clamps while holding.
  ctx.fillStyle = '#8b98b4';
  ctx.fillRect(tx - 37 * U, gy - 55 * U, 74 * U, 6 * U);
  ctx.strokeStyle = '#8b98b4';
  ctx.lineWidth = 3 * U;
  ctx.beginPath();
  ctx.moveTo(tx - 20 * U, gy - 49 * U);
  ctx.lineTo(tx - 20 * U, gy - ry);
  ctx.moveTo(tx + 20 * U, gy - 49 * U);
  ctx.lineTo(tx + 20 * U, gy - ry);
  ctx.stroke();
  if (winching) ctx.fillRect(tx - rx, gy - 10 * U, rx - 30 * U, 6 * U);
  if (holdA > 0.02) {
    ctx.globalAlpha = holdA;
    ctx.fillStyle = '#eebc55';
    ctx.fillRect(tx - 37 * U, gy - 60 * U, 17 * U, 12 * U);
    ctx.fillRect(tx + 20 * U, gy - 60 * U, 17 * U, 12 * U);
    ctx.globalAlpha = 1;
  }

  // Brake calipers, heat glow and sparks at the catch.
  if (brakeT > 0) {
    ctx.globalAlpha = clamp(brakeT * 3, 0, 1);
    ctx.fillStyle = '#3b4152';
    ctx.fillRect(tx - 30 * U, gy - 9 * U, 21 * U, 18 * U);
    ctx.fillRect(tx + 9 * U, gy - 9 * U, 21 * U, 18 * U);
    ctx.fillStyle = `rgba(255, 150, 60, ${0.8 * glowA})`;
    ctx.fillRect(tx - 9 * U, gy - 5 * U, 18 * U, 10 * U);
    ctx.globalAlpha = 1;
    const gg = ctx.createRadialGradient(tx, gy, 4 * U, tx, gy, 70 * U);
    gg.addColorStop(0, `rgba(255, 166, 74, ${0.5 * glowA})`);
    gg.addColorStop(1, 'rgba(255, 166, 74, 0)');
    ctx.fillStyle = gg;
    ctx.fillRect(tx - 80 * U, gy - 80 * U, 160 * U, 160 * U);
    if (sparkA > 0.02) {
      ctx.fillStyle = `rgba(255, 208, 138, ${sparkA})`;
      SPARKS.forEach((s) => {
        const d = (6 + s.dist * 26) * U;
        ctx.beginPath();
        ctx.arc(tx + Math.cos(s.ang) * d, gy + Math.sin(s.ang) * d * 0.5, 1.8 * U, 0, TAU);
        ctx.fill();
      });
    }
  }

  // Fall streaks above the ring, fading as the brakes bite.
  if (streakA > 0.02) {
    for (let i = 0; i < 7; i++) {
      const sx = tx + (i - 3) * 40 * U;
      const len = (26 + ((i * 37) % 5) * 9) * U * (0.5 + fallT);
      ctx.strokeStyle = `rgba(255, 214, 170, ${0.32 * streakA})`;
      ctx.lineWidth = 3.5 * U;
      ctx.beginPath();
      ctx.moveTo(sx, gy - 58 * U);
      ctx.lineTo(sx, gy - 58 * U - len);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 240, 214, ${0.55 * streakA})`;
      ctx.lineWidth = 1.2 * U;
      ctx.beginPath();
      ctx.moveTo(sx, gy - 58 * U);
      ctx.lineTo(sx, gy - 58 * U - len);
      ctx.stroke();
    }
  }

  // Crown cap and beacon.
  ctx.fillStyle = '#1d2230';
  ctx.strokeStyle = '#39435c';
  ctx.lineWidth = 1.5 * U;
  ctx.beginPath();
  ctx.moveTo(tx - 56 * U, yTop);
  ctx.lineTo(tx - 44 * U, yTop - 26 * U);
  ctx.lineTo(tx + 44 * U, yTop - 26 * U);
  ctx.lineTo(tx + 56 * U, yTop);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#39435c';
  ctx.beginPath();
  ctx.moveTo(tx, yTop - 26 * U);
  ctx.lineTo(tx, yTop - 40 * U);
  ctx.stroke();
  const lamp = ctx.createRadialGradient(tx, yTop - 44 * U, 1, tx, yTop - 44 * U, 16 * U);
  lamp.addColorStop(0, 'rgba(255, 180, 94, 0.9)');
  lamp.addColorStop(1, 'rgba(255, 180, 94, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(tx - 16 * U, yTop - 60 * U, 32 * U, 32 * U);
  ctx.fillStyle = '#ffb45e';
  ctx.beginPath();
  ctx.arc(tx, yTop - 44 * U, 4 * U, 0, TAU);
  ctx.fill();

  // Metre scale beside the tower.
  ctx.font = `500 ${Math.round(11 * U)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let m = 10; m <= 50; m += 10) {
    const ym = ySeat - (m / TOWER_M) * (ySeat - yCrown);
    ctx.strokeStyle = '#4a5570';
    ctx.lineWidth = 1.2 * U;
    ctx.beginPath();
    ctx.moveTo(tx + rx + 14 * U, ym);
    ctx.lineTo(tx + rx + 26 * U, ym);
    ctx.stroke();
    ctx.fillStyle = '#98a3ba';
    ctx.fillText(`${m} m`, tx + rx + 32 * U, ym);
  }
  ctx.fillStyle = '#c8a06a';
  ctx.fillText(`${TOWER_M} m`, tx + rx + 32 * U, yCrown);

  // Gauges: derived from the same geometry the scene is drawn from.
  const metres = clamp((ySeat - gy) / (ySeat - yCrown), 0, 1) * TOWER_M;
  heightEl.textContent = `${String(Math.round(metres)).padStart(2, '0')} m`;
  speedEl.textContent = `${String(Math.round(kmh)).padStart(3, '0')} km/h`;
  stateEl.textContent = state;
}

function frame() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  draw(max > 0 ? clamp(window.scrollY / max, 0, 1) : 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
