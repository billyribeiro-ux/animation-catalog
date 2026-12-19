/**
 * Blotting-paper absorb and lift. A glossy flood of ink swallows the print on the plate; a
 * click drops the blotting pad onto the plate, the paper drinks the ink through its mottled
 * face, and the pad lifts away to the right leaving the photograph crisp. The pad is one
 * object: the same precomputed mottle pattern saturates from park, through the press, to the
 * stained pad at rest, and the readout reports the same saturation the drawing shows.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_MS = 380;  // ms for the pad to drop onto the plate
const ABSORB_MS = 520; // ms the pad drinks while pressed
const LIFT_MS = 350;   // ms for the pad to lift away to its rest
const SETTLE_MS = 650; // ms for the damp haze to dry after the lift
const BLOBS = 120;     // mottle marks precomputed on the pad
// ---------------------------------------------------------------------------------------------

const T_DOWN = PRESS_MS;
const T_ABSORB = T_DOWN + ABSORB_MS;
const T_LIFT = T_ABSORB + LIFT_MS;
const T_END = T_LIFT + SETTLE_MS;

const PARK = { x: 965, y: 118, w: 225, h: 152, tilt: 0.16 };
const PRESS = { x: 658, y: 384, w: 225, h: 152, tilt: 0.01 };
const REST = { x: 1000, y: 160, w: 225, h: 152, tilt: -0.14 };
const PLATE = { x: 400, y: 300, w: 740, h: 320 };

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let S = 1;
let OX = 0;
let OY = 0;

const photo = new Image();
photo.src = '/assets/abstract-05.jpg';
photo.onload = () => {
  if (t0 === null) draw(-1);
};

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(20261218);
const blobs = [];
for (let i = 0; i < BLOBS; i++) {
  blobs.push({
    u: 0.06 + rng() * 0.88,
    v: 0.08 + rng() * 0.84,
    rx: 7 + rng() * 22,
    ry: 5 + rng() * 14,
    rot: rng() * Math.PI,
    t0: rng() * 0.72,
    a: 0.12 + rng() * 0.3,
    tone: rng() < 0.4 ? '#3a4470' : '#232b4d',
  });
}
const fibers = [];
for (let i = 0; i < 44; i++) {
  fibers.push({ u: rng(), v: rng(), l: 10 + rng() * 26, rot: rng() * Math.PI });
}
const streaks = [];
for (let i = 0; i < 9; i++) {
  streaks.push({
    x: 60 + rng() * 620,
    y: 30 + rng() * 260,
    len: 60 + rng() * 160,
    a: 0.05 + rng() * 0.09,
    k: rng() * 0.5 - 0.25,
  });
}

function size() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(W / 1280, H / 720);
  OX = (W - 1280 * S) / 2;
  OY = (H - 720 * S) / 2;
}

const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

function pose(t) {
  let a;
  let b;
  let u;
  if (t < T_DOWN) {
    a = PARK;
    b = PRESS;
    u = ease(Math.max(0, t) / PRESS_MS);
  } else if (t < T_ABSORB) {
    a = PRESS;
    b = PRESS;
    u = 0;
  } else if (t < T_LIFT) {
    a = PRESS;
    b = REST;
    u = ease((t - T_ABSORB) / LIFT_MS);
  } else {
    a = REST;
    b = REST;
    u = 0;
  }
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    w: a.w + (b.w - a.w) * u,
    h: a.h + (b.h - a.h) * u,
    tilt: a.tilt + (b.tilt - a.tilt) * u,
  };
}

function drawPad(p, sat) {
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
  ctx.rotate(p.tilt);
  ctx.fillStyle = 'rgba(40,32,20,0.20)';
  ctx.beginPath();
  ctx.roundRect(-p.w / 2 + 8, -p.h / 2 + 12, p.w, p.h, 12);
  ctx.fill();
  ctx.fillStyle = '#f6f1e6';
  ctx.beginPath();
  ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 12);
  ctx.fill();
  ctx.strokeStyle = '#d9d0bd';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,138,112,0.35)';
  ctx.lineWidth = 1;
  fibers.forEach((f) => {
    ctx.beginPath();
    ctx.moveTo((f.u - 0.5) * p.w, (f.v - 0.5) * p.h);
    ctx.lineTo(
      (f.u - 0.5) * p.w + Math.cos(f.rot) * f.l,
      (f.v - 0.5) * p.h + Math.sin(f.rot) * f.l
    );
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(179,157,126,0.9)';
  ctx.font = '600 11px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BLOTTER — No. 4', -p.w / 2 + 14, p.h / 2 - 12);
  if (sat > 0) {
    ctx.fillStyle = `rgba(35,43,77,${0.14 * sat})`;
    ctx.beginPath();
    ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 12);
    ctx.fill();
    blobs.forEach((b) => {
      if (sat <= b.t0) return;
      const a = b.a * Math.min(1, (sat - b.t0) / (1 - b.t0));
      ctx.save();
      ctx.translate((b.u - 0.5) * p.w, (b.v - 0.5) * p.h);
      ctx.rotate(b.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = b.tone;
      ctx.beginPath();
      ctx.ellipse(0, 0, b.rx, b.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// t is ms since the click; t < 0 is the flooded state before it.
function draw(t) {
  const sat = t < T_DOWN ? 0 : t < T_ABSORB ? (t - T_DOWN) / ABSORB_MS : 1;
  const flood = t < T_DOWN ? 1 : t < T_ABSORB ? 1 - 0.92 * sat : 0;
  const damp = t > T_LIFT ? Math.max(0, 1 - (t - T_LIFT) / SETTLE_MS) : 0;
  const liftP = t < T_ABSORB ? 0 : t < T_LIFT ? (t - T_ABSORB) / LIFT_MS : 1;
  const p = pose(t);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(S, S);

  // Desk.
  ctx.fillStyle = '#ece5d8';
  ctx.fillRect(0, 0, 1280, 720);
  const sh = ctx.createRadialGradient(640, 380, 200, 640, 380, 800);
  sh.addColorStop(0, 'rgba(255,255,255,0.05)');
  sh.addColorStop(1, 'rgba(90,78,58,0.14)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = 'rgba(120,108,88,0.5)';
  ctx.lineWidth = 1.5;
  [
    [310, 232],
    [1180, 60],
    [250, 620],
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy);
    ctx.lineTo(cx + 9, cy);
    ctx.moveTo(cx, cy - 9);
    ctx.lineTo(cx, cy + 9);
    ctx.stroke();
  });
  ctx.save();
  ctx.translate(232, 694);
  ctx.rotate(-0.07);
  ctx.fillStyle = '#c9962e';
  ctx.beginPath();
  ctx.roundRect(-52, -5, 92, 10, 3);
  ctx.fill();
  ctx.fillStyle = '#e8d5b0';
  ctx.beginPath();
  ctx.moveTo(40, -5);
  ctx.lineTo(54, 0);
  ctx.lineTo(40, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a3428';
  ctx.beginPath();
  ctx.moveTo(-52, -5);
  ctx.lineTo(-60, 0);
  ctx.lineTo(-52, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Plate tray and print.
  ctx.fillStyle = 'rgba(40,32,20,0.16)';
  ctx.beginPath();
  ctx.roundRect(PLATE.x - 2, PLATE.y + 6, PLATE.w + 16, PLATE.h + 16, 10);
  ctx.fill();
  ctx.fillStyle = '#2e2a24';
  ctx.beginPath();
  ctx.roundRect(PLATE.x - 8, PLATE.y - 8, PLATE.w + 16, PLATE.h + 16, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (photo.complete && photo.naturalWidth > 0) {
    const cov = Math.max(PLATE.w / photo.naturalWidth, PLATE.h / photo.naturalHeight);
    const dw = photo.naturalWidth * cov;
    const dh = photo.naturalHeight * cov;
    ctx.save();
    ctx.beginPath();
    ctx.rect(PLATE.x, PLATE.y, PLATE.w, PLATE.h);
    ctx.clip();
    ctx.drawImage(
      photo,
      PLATE.x + (PLATE.w - dw) / 2,
      PLATE.y + (PLATE.h - dh) / 2,
      dw,
      dh
    );
    ctx.restore();
  }
  if (damp > 0) {
    [
      [PLATE.x + 70, PLATE.y + 60],
      [PLATE.x + PLATE.w - 90, PLATE.y + PLATE.h - 70],
    ].forEach(([hx, hy]) => {
      const hg = ctx.createRadialGradient(hx, hy, 10, hx, hy, 120);
      hg.addColorStop(0, `rgba(40,48,84,${0.15 * damp})`);
      hg.addColorStop(1, 'rgba(40,48,84,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(hx - 120, hy - 120, 240, 240);
    });
  }

  // The ink flood, thinning as the paper drinks.
  if (flood > 0.01) {
    const inset = 6 + 30 * sat;
    ctx.fillStyle = `rgba(24,30,54,${0.94 * flood})`;
    ctx.beginPath();
    ctx.roundRect(PLATE.x + inset, PLATE.y + inset, PLATE.w - inset * 2, PLATE.h - inset * 2, 18);
    ctx.fill();
    ctx.strokeStyle = `rgba(90,100,150,${0.55 * flood})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(PLATE.x + inset, PLATE.y + inset, PLATE.w - inset * 2, PLATE.h - inset * 2, 18);
    ctx.clip();
    ctx.lineCap = 'round';
    streaks.forEach((s) => {
      ctx.strokeStyle = `rgba(255,255,255,${s.a * flood})`;
      ctx.lineWidth = 10 + s.a * 60;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.len, s.y + s.len * s.k + 40);
      ctx.stroke();
    });
    ctx.restore();
  }

  // Glossy halo of ink squeezed out around the pressed pad.
  if (t >= T_DOWN && t < T_LIFT && sat < 1) {
    const haloA = 0.5 * (1 - sat * 0.75) * (1 - liftP);
    ctx.fillStyle = `rgba(26,32,58,${haloA})`;
    ctx.beginPath();
    ctx.roundRect(p.x - 14, p.y - 14, p.w + 28, p.h + 28, 20);
    ctx.fill();
  }

  drawPad(p, sat);

  // Status chip: the percentage is the same saturation the pad shows.
  const pct = Math.round(sat * 100);
  let status;
  let accent;
  if (t < 0) {
    status = 'FLOODED · GLOSS WET';
    accent = '#9fb0e8';
  } else if (t < T_DOWN) {
    status = 'DROPPING — PAD LOWERING';
    accent = '#9fb0e8';
  } else if (t < T_ABSORB) {
    status = 'PRESSING · INK WICKING';
    accent = '#c9d2f2';
  } else if (t < T_LIFT) {
    status = 'LIFTING — PLATE SHOWING';
    accent = '#c9d2f2';
  } else {
    status = 'LIFTED · PLATE CRISP';
    accent = '#9ec78f';
  }
  ctx.fillStyle = 'rgba(38,32,25,0.92)';
  ctx.beginPath();
  ctx.roundRect(396, 646, 752, 38, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '600 15px Inter, sans-serif';
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.fillText(status, 416, 671);
  drawTabular(
    `PAPER SATURATION ${String(pct).padStart(3, '0')}%`,
    1130,
    671,
    '600 15px Inter, sans-serif',
    '#e8ddc8',
    'right'
  );

  ctx.restore();
}

// Digits share one advance so the readout never shivers.
function drawTabular(text, x, y, font, color, align) {
  ctx.font = font;
  ctx.textAlign = 'left';
  const w0 = ctx.measureText('0').width;
  let total = 0;
  for (const ch of text) total += /\d/.test(ch) ? w0 : ctx.measureText(ch).width;
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  ctx.fillStyle = color;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += /\d/.test(ch) ? w0 : ctx.measureText(ch).width;
  }
}

let t0 = null;
let raf = 0;
function loop(now) {
  const t = now - t0;
  if (t >= T_END) {
    draw(T_END);
    raf = 0;
    return;
  }
  draw(t);
  raf = requestAnimationFrame(loop);
}
canvas.addEventListener('pointerdown', () => {
  t0 = performance.now();
  if (!raf) raf = requestAnimationFrame(loop);
});

window.addEventListener('resize', () => {
  size();
  if (t0 === null) draw(-1);
});
document.fonts.ready.then(() => {
  if (t0 === null) draw(-1);
});
size();
draw(-1);
