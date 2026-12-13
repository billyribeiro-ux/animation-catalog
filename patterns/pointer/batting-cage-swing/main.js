/**
 * Batting cage, night session. The machine loops pitches in from the left on a fixed
 * rhythm; a click loads and swings the bat. The bat's commit is fixed at CONTACT_T after
 * the click: when the timing puts a live pitch at the plate at that instant the ball is
 * met in flight, otherwise the machine quick-pitches the feeder ball to arrive exactly on
 * the swing. Contact converts the ball to a ballistic homer with an amber tracer that
 * carries it over the cage net, and the chips score the timing (sweet spot, squared up,
 * quick pitch) with a distance.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PITCH_PERIOD = 2.6; // seconds between ambient pitches
const PITCH_TRAVEL = 1.15; // seconds from chute to plate
const FIRST_PITCH = 0.9; // seconds after load, first release
const COIL_END = 0.32; // seconds after the click that the load finishes
const CONTACT_T = 0.66; // seconds after the click that the bat head crosses the plate
const FOLLOW_END = 1.08; // end of the follow-through
const RETURN_END = 1.8; // bat back at rest
const SWEET_WIN = 0.07; // +/- seconds that scores a sweet spot
const SQUARED_WIN = 0.16; // +/- seconds that squares it up; beyond this the machine feeds
const HOMER_VX = 0.24; // launch speed, fraction of frame width per second
const HOMER_VY = -1.16; // launch speed, fraction of frame height per second
const HOMER_G = 1.5; // gravity, fraction of frame height per second squared
const TRAIL_LIFE = 0.95; // seconds the tracer stays behind the ball
const FLASH_LIFE = 0.5; // seconds of the contact ring
const HOLD_AT_BAT = 0.16; // seconds the ball sits on the bat before it breaks away
// ----------------------------------------------------------------------------------------------

const MOUTH = { x: 0.19, y: 0.575 }; // machine chute mouth
const PLATE = { x: 0.62, y: 0.585 }; // contact point, front of the plate
const PIVOT = { x: 0.735, y: 0.425 }; // batter's hands
const BAT_LEN = 0.155; // fraction of frame width

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const hitsChip = document.querySelector('[data-hits]');
const pitchChip = document.querySelector('[data-pitch]');
const statusChip = document.querySelector('[data-status]');
const btn = document.querySelector('.swing-btn');
const btnIn = btn.querySelector('.swing-btn-in');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let W = 1;
let H = 1;
let DPR = 1;
let bg = null;
let NOW = 0;
let lastSwing = -99;
let nextRelease = FIRST_PITCH;
let hits = 0;
let pitches = 0;
let shakeT0 = -99;
const balls = [];
const ghosts = [];
const flashes = [];

const easeOutCubic = (x) => 1 - (1 - x) ** 3;
const easeInCubic = (x) => x * x * x;
const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
const easeInOutQuad = (x) => (x < 0.5 ? 2 * x * x : 1 - ((2 * x - 2) ** 2) / 2);

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  buildBg();
}

function glow(g, cx, cy, radius, rgb, a) {
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, radius);
  gr.addColorStop(0, `rgba(${rgb},${a})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

function drawMachineBg(b) {
  b.fillStyle = '#101826';
  b.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  b.lineWidth = 1;
  b.fillRect(0.088 * W, 0.66 * H, 0.012 * W, 0.055 * H);
  b.fillRect(0.135 * W, 0.66 * H, 0.012 * W, 0.055 * H);
  b.beginPath();
  b.roundRect(0.075 * W, 0.545 * H, 0.082 * W, 0.125 * H, 10);
  b.fill();
  b.stroke();
  b.beginPath();
  b.moveTo(0.093 * W, 0.478 * H);
  b.lineTo(0.147 * W, 0.478 * H);
  b.lineTo(0.138 * W, 0.548 * H);
  b.lineTo(0.102 * W, 0.548 * H);
  b.closePath();
  b.fill();
  b.stroke();
  b.fillRect(0.155 * W, 0.566 * H, 0.038 * W, 0.018 * H);
  for (const wx of [0.1, 0.138]) {
    b.beginPath();
    b.arc(wx * W, 0.632 * H, 0.019 * W, 0, Math.PI * 2);
    b.fillStyle = '#1c2636';
    b.fill();
    b.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    b.stroke();
    b.fillStyle = 'rgba(255, 179, 71, 0.85)';
    b.beginPath();
    b.arc(wx * W, 0.632 * H, 2.6, 0, Math.PI * 2);
    b.fill();
  }
}

function buildBg() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  const sky = b.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0c1320');
  sky.addColorStop(0.55, '#152230');
  sky.addColorStop(1, '#1a2836');
  b.fillStyle = sky;
  b.fillRect(0, 0, W, H);
  glow(b, W * 0.3, -H * 0.12, W * 0.55, '255, 214, 140', 0.1);
  glow(b, W * 0.88, -H * 0.02, W * 0.5, '150, 185, 255', 0.08);

  const top = H * 0.2;
  const ground = H * 0.72;
  const band = ground - top;

  // chain-link lattice
  b.save();
  b.beginPath();
  b.rect(0, top, W, band);
  b.clip();
  b.strokeStyle = 'rgba(150, 175, 205, 0.15)';
  b.lineWidth = 1;
  b.beginPath();
  const s = 14;
  for (let x = -band; x < W; x += s) {
    b.moveTo(x, ground);
    b.lineTo(x + band, top);
  }
  for (let x = 0; x < W + band; x += s) {
    b.moveTo(x, top);
    b.lineTo(x - band, ground);
  }
  b.stroke();
  b.restore();

  // posts and rails
  b.fillStyle = 'rgba(120, 145, 175, 0.4)';
  for (let x = 0.07 * W; x < W; x += 0.14 * W) b.fillRect(x - 2, top, 4, band);
  b.fillStyle = 'rgba(190, 210, 235, 0.5)';
  b.fillRect(0, top - 2, W, 3);
  b.fillStyle = 'rgba(190, 210, 235, 0.28)';
  b.fillRect(0, ground - 1, W, 2);

  // distant lights along the fence base
  for (let x = 0.04 * W; x < W; x += 0.062 * W) {
    b.fillStyle = `rgba(255, 205, 140, ${0.22 + 0.16 * Math.abs(Math.sin(x * 0.013))})`;
    b.beginPath();
    b.arc(x, ground - 4, 1.6, 0, Math.PI * 2);
    b.fill();
  }

  // turf with mow bands
  const turf = b.createLinearGradient(0, ground, 0, H);
  turf.addColorStop(0, '#17321f');
  turf.addColorStop(1, '#0a1c11');
  b.fillStyle = turf;
  b.fillRect(0, ground, W, H - ground);
  const cuts = [0, 0.1, 0.26, 0.48, 0.75, 1];
  b.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let i = 1; i < cuts.length; i += 2) {
    b.fillRect(0, ground + cuts[i - 1] * (H - ground), W, (cuts[i] - cuts[i - 1]) * (H - ground));
  }

  // chalk batter's box and the plate
  b.strokeStyle = 'rgba(238, 240, 235, 0.4)';
  b.lineWidth = 2;
  b.beginPath();
  b.moveTo(0.555 * W, 0.8 * H);
  b.lineTo(0.735 * W, 0.8 * H);
  b.lineTo(0.7 * W, 0.716 * H);
  b.lineTo(0.585 * W, 0.716 * H);
  b.closePath();
  b.stroke();

  b.fillStyle = 'rgba(245, 245, 240, 0.75)';
  const cx0 = 0.615 * W;
  const cy0 = 0.745 * H;
  const pw = 0.016 * W;
  const ph = 0.02 * H;
  b.beginPath();
  b.moveTo(cx0 - pw, cy0 - ph);
  b.lineTo(cx0 + pw, cy0 - ph);
  b.lineTo(cx0 + pw, cy0 + ph * 0.2);
  b.lineTo(cx0, cy0 + ph);
  b.lineTo(cx0 - pw, cy0 + ph * 0.2);
  b.closePath();
  b.fill();

  drawMachineBg(b);

  const vg = b.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.52, H * 1.05);
  vg.addColorStop(0, 'rgba(4, 8, 14, 0)');
  vg.addColorStop(1, 'rgba(4, 8, 14, 0.45)');
  b.fillStyle = vg;
  b.fillRect(0, 0, W, H);
}

function feederLoaded(t) {
  return !balls.some((bl) => bl.kind === 'pitch' && (t - bl.t0) / bl.travel < 0.25);
}

function batAngle(p) {
  const stance = -68 + (reduced ? 0 : 4 * Math.sin(NOW * 1.1));
  if (p < 0 || p >= RETURN_END) return stance;
  if (p < COIL_END) return -68 + 28 * easeOutCubic(p / COIL_END);
  if (p < CONTACT_T) return -40 - 178 * easeInCubic((p - COIL_END) / (CONTACT_T - COIL_END));
  if (p < FOLLOW_END) return -218 - 34 * easeOutQuad((p - CONTACT_T) / (FOLLOW_END - CONTACT_T));
  return -252 + 184 * easeInOutQuad((p - FOLLOW_END) / (RETURN_END - FOLLOW_END));
}

function handShift(p) {
  if (p < 0 || p >= RETURN_END) return 0;
  if (p < COIL_END) return 0.008 * easeOutCubic(p / COIL_END);
  if (p < CONTACT_T) return 0.008 - 0.028 * ((p - COIL_END) / (CONTACT_T - COIL_END));
  if (p < FOLLOW_END) return -0.02;
  return -0.02 * (1 - easeInOutQuad((p - FOLLOW_END) / (RETURN_END - FOLLOW_END)));
}

function drawSeams(px, py, r, angle) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.strokeStyle = '#cf4a3f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-r * 0.55, 0, r * 0.8, -1.05, 1.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(r * 0.55, 0, r * 0.8, Math.PI - 1.05, Math.PI + 1.05);
  ctx.stroke();
  ctx.restore();
}

function drawBatter() {
  const p = NOW - lastSwing;
  const th = (batAngle(p) * Math.PI) / 180;
  const hx = (PIVOT.x + handShift(p)) * W;
  const hy = PIVOT.y * H;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = '#0a101c';
  ctx.lineWidth = W * 0.023;
  ctx.beginPath();
  ctx.moveTo(0.768 * W, 0.528 * H);
  ctx.lineTo(0.742 * W, 0.66 * H);
  ctx.lineTo(0.752 * W, 0.79 * H);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.787 * W, 0.528 * H);
  ctx.lineTo(0.809 * W, 0.66 * H);
  ctx.lineTo(0.779 * W, 0.79 * H);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0.752 * W, 0.792 * H);
  ctx.lineTo(0.728 * W, 0.792 * H);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.779 * W, 0.792 * H);
  ctx.lineTo(0.757 * W, 0.792 * H);
  ctx.stroke();

  ctx.strokeStyle = '#0d1524';
  ctx.lineWidth = W * 0.054;
  ctx.beginPath();
  ctx.moveTo(0.778 * W, 0.525 * H);
  ctx.lineTo(0.772 * W, 0.352 * H);
  ctx.stroke();

  ctx.fillStyle = '#0d1524';
  ctx.beginPath();
  ctx.arc(0.789 * W, 0.263 * H, 0.03 * H, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d2c47';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0.762 * W, 0.253 * H);
  ctx.lineTo(0.792 * W, 0.246 * H);
  ctx.stroke();

  const L = BAT_LEN * W;
  const tx = hx + Math.cos(th) * L;
  const ty = hy + Math.sin(th) * L;
  const pxn = -Math.sin(th);
  const pyn = Math.cos(th);
  const wK = 4;
  const wH = 8.5;
  ctx.fillStyle = '#3d2f1e';
  ctx.beginPath();
  ctx.moveTo(hx + pxn * wK, hy + pyn * wK);
  ctx.lineTo(tx + pxn * wH, ty + pyn * wH);
  ctx.arc(tx, ty, wH, th + Math.PI / 2, th - Math.PI / 2, true);
  ctx.lineTo(hx - pxn * wK, hy - pyn * wK);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a4630';
  ctx.beginPath();
  ctx.arc(tx, ty, wH * 0.92, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0d1524';
  ctx.lineWidth = W * 0.016;
  ctx.beginPath();
  ctx.moveTo(0.772 * W, 0.356 * H);
  ctx.quadraticCurveTo(0.746 * W, 0.392 * H, hx, hy);
  ctx.stroke();
  ctx.strokeStyle = '#0d1524';
  ctx.beginPath();
  ctx.moveTo(0.786 * W, 0.364 * H);
  ctx.quadraticCurveTo(0.768 * W, 0.418 * H, hx, hy);
  ctx.stroke();
}

function drawPitchBall(b, t) {
  const s = (t - b.t0) / b.travel;
  let x;
  let y;
  let alpha = 1;
  if (s <= 1) {
    x = 0.19 + s * (PLATE.x - 0.19);
    y = 0.575 + 0.012 * Math.sin(Math.PI * s);
  } else {
    const e = s - 1;
    x = PLATE.x + e * 0.07;
    y = PLATE.y + e * e * 0.9;
    alpha = Math.max(0, 1 - e / 0.12);
  }
  const px = x * W;
  const py = y * H;
  const r = Math.max(7, H * 0.0146);
  ctx.globalAlpha = alpha;
  const sm = b.quick ? 46 : 26;
  const gr = ctx.createLinearGradient(px - sm, py, px, py);
  gr.addColorStop(0, 'rgba(240, 240, 235, 0)');
  gr.addColorStop(1, 'rgba(240, 240, 235, 0.38)');
  ctx.fillStyle = gr;
  ctx.fillRect(px - sm, py - 2, sm, 4);
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fillStyle = '#f1eee5';
  ctx.fill();
  drawSeams(px, py, r, b.spin + t * (b.quick ? 14 : 9));
  ctx.globalAlpha = 1;
}

function drawHomer(b, t) {
  const pts = b.trail;
  for (let i = 1; i < pts.length; i++) {
    const a = Math.max(0, 1 - (t - pts[i].t) / TRAIL_LIFE);
    ctx.strokeStyle = `rgba(255, 179, 71, ${(a * a * 0.9).toFixed(3)})`;
    ctx.lineWidth = 0.5 + 3.8 * a;
    ctx.beginPath();
    ctx.moveTo(pts[i - 1].x * W, pts[i - 1].y * H);
    ctx.lineTo(pts[i].x * W, pts[i].y * H);
    ctx.stroke();
  }
  const px = b.x * W;
  const py = b.y * H;
  const r = Math.max(7, H * 0.0146);
  ctx.fillStyle = 'rgba(255, 190, 110, 0.16)';
  ctx.beginPath();
  ctx.arc(px, py, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fillStyle = '#f1eee5';
  ctx.fill();
  drawSeams(px, py, r, b.spin + t * 11);
}

function drawGhosts(t) {
  for (let i = ghosts.length - 1; i >= 0; i--) {
    const g = ghosts[i];
    const fade = 1 - (t - g.t0) / 0.6;
    if (fade <= 0) {
      ghosts.splice(i, 1);
      continue;
    }
    const pts = g.pts;
    for (let j = 1; j < pts.length; j++) {
      const k = j / pts.length;
      ctx.strokeStyle = `rgba(255, 179, 71, ${(fade * 0.55 * k).toFixed(3)})`;
      ctx.lineWidth = 0.5 + 2.4 * k;
      ctx.beginPath();
      ctx.moveTo(pts[j - 1].x * W, pts[j - 1].y * H);
      ctx.lineTo(pts[j].x * W, pts[j].y * H);
      ctx.stroke();
    }
  }
}

function drawFlashes(t) {
  for (let i = flashes.length - 1; i >= 0; i--) {
    const a = (t - flashes[i].t0) / FLASH_LIFE;
    if (a >= 1) {
      flashes.splice(i, 1);
      continue;
    }
    const e = easeOutQuad(a);
    const px = PLATE.x * W;
    const py = PLATE.y * H;
    ctx.strokeStyle = `rgba(255, 214, 150, ${((1 - a) * 0.85).toFixed(3)})`;
    ctx.lineWidth = 3.5 * (1 - a) + 0.6;
    ctx.beginPath();
    ctx.arc(px, py, 18 + 150 * e, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 232, 185, ${((1 - a) * 0.9).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, 2 + 10 * (1 - a), 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2 * (1 - a) + 0.5;
    for (let k = 0; k < 6; k++) {
      const ang = (k * Math.PI) / 3 + 0.3;
      const r0 = 14 + 40 * e;
      const r1 = r0 + 26 * e;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(ang) * r0, py + Math.sin(ang) * r0);
      ctx.lineTo(px + Math.cos(ang) * r1, py + Math.sin(ang) * r1);
      ctx.stroke();
    }
  }
}

function toHomer(b, t) {
  const q = b.quality;
  balls.splice(balls.indexOf(b), 1);
  const vy = q === 'SWEET SPOT' ? -1.24 : q === 'SQUARED UP' ? HOMER_VY : -1.08;
  balls.push({
    kind: 'homer',
    t0: t,
    x0: PLATE.x,
    y0: PLATE.y,
    vx: HOMER_VX,
    vy,
    spin: b.spin,
    trail: [{ x: PLATE.x, y: PLATE.y, t }],
  });
  hits += 1;
  hitsChip.textContent = `HIT ${String(hits).padStart(2, '0')}`;
  const dist =
    q === 'SWEET SPOT'
      ? 424 + Math.floor(Math.random() * 22)
      : q === 'SQUARED UP'
        ? 392 + Math.floor(Math.random() * 22)
        : 356 + Math.floor(Math.random() * 22);
  statusChip.textContent = `${dist} FT · ${q}`;
  flashes.push({ t0: t });
  if (!reduced) shakeT0 = t;
}

function update(t) {
  if (t >= nextRelease) {
    balls.push({ kind: 'pitch', t0: t, travel: PITCH_TRAVEL, quick: false, spin: Math.random() * 6 });
    pitches += 1;
    pitchChip.textContent = `PITCH ${String(pitches).padStart(2, '0')}`;
    statusChip.textContent = 'IN THE AIR';
    nextRelease = t + PITCH_PERIOD;
  }
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    if (b.kind === 'pitch') {
      if (b.hitAt && t >= b.hitAt) {
        toHomer(b, t);
        continue;
      }
      if ((t - b.t0) / b.travel > 1.12) balls.splice(i, 1);
    } else {
      const dt = t - b.t0;
      const te = Math.max(0, dt - HOLD_AT_BAT);
      b.x = b.x0 + b.vx * te;
      b.y = b.y0 + b.vy * te + 0.5 * HOMER_G * te * te;
      const last = b.trail[b.trail.length - 1];
      if (!last || Math.abs(b.x - last.x) * W + Math.abs(b.y - last.y) * H > 3) {
        b.trail.push({ x: b.x, y: b.y, t });
      }
      while (b.trail.length && t - b.trail[0].t > TRAIL_LIFE) b.trail.shift();
      if (dt > 1.85 + HOLD_AT_BAT || b.x > 1.05) {
        ghosts.push({ pts: b.trail.slice(), t0: t });
        balls.splice(i, 1);
      }
    }
  }
}

function draw(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!reduced && t - shakeT0 < 0.28) {
    const a = (1 - (t - shakeT0) / 0.28) * 4;
    ctx.translate((Math.random() - 0.5) * a * 2, (Math.random() - 0.5) * a * 2);
  }
  ctx.drawImage(bg, 0, 0, W, H);

  ctx.fillStyle = `rgba(255, 179, 71, ${(0.45 + 0.4 * Math.sin(t * 2.4)).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(0.083 * W, 0.56 * H, 3, 0, Math.PI * 2);
  ctx.fill();

  if (feederLoaded(t)) {
    ctx.beginPath();
    ctx.arc(MOUTH.x * W, MOUTH.y * H, Math.max(7, H * 0.0146), 0, Math.PI * 2);
    ctx.fillStyle = '#f1eee5';
    ctx.fill();
  }

  drawBatter();
  drawGhosts(t);
  for (const b of balls) if (b.kind === 'homer') drawHomer(b, t);
  for (const b of balls) if (b.kind === 'pitch') drawPitchBall(b, t);
  drawFlashes(t);
}

function swing() {
  const t = NOW;
  if (t - lastSwing < RETURN_END - 0.3) return;
  lastSwing = t;
  let best = null;
  let bestD = Infinity;
  for (const b of balls) {
    if (b.kind !== 'pitch' || b.hitAt) continue;
    const d = b.t0 + b.travel - (t + CONTACT_T);
    if (Math.abs(d) < Math.abs(bestD)) {
      bestD = d;
      best = b;
    }
  }
  if (best && Math.abs(bestD) <= SQUARED_WIN) {
    best.hitAt = t + CONTACT_T;
    best.quality = Math.abs(bestD) <= SWEET_WIN ? 'SWEET SPOT' : 'SQUARED UP';
  } else {
    balls.push({
      kind: 'pitch',
      t0: t,
      travel: CONTACT_T,
      quick: true,
      spin: Math.random() * 6,
      hitAt: t + CONTACT_T,
      quality: 'QUICK PITCH',
    });
    pitches += 1;
    pitchChip.textContent = `PITCH ${String(pitches).padStart(2, '0')}`;
    statusChip.textContent = 'FEEDING THE PLATE';
  }
  btnIn.classList.remove('pop');
  void btnIn.offsetWidth;
  btnIn.classList.add('pop');
}

btn.addEventListener('click', (e) => {
  e.stopPropagation();
  swing();
});
hero.addEventListener('pointerdown', () => swing());
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    swing();
  }
});

new ResizeObserver(layout).observe(hero);
layout();
update(0);
draw(0);

const clock0 = performance.now();
function frame(ms) {
  NOW = (ms - clock0) / 1000;
  update(NOW);
  draw(NOW);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
