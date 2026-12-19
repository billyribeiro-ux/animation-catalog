/**
 * The Amber Gate — a self-running door-knocker rite.
 *
 * The brass ring lifts and holds, falls and bounces twice on the iron strike plate (still
 * swinging after the second hit), then the door swings ajar and warm interior light spills
 * over torchlit stone. The wall and the door are prerendered once; ring, flames, light and
 * impacts are drawn per frame as a pure function of a clock that starts when the fonts are
 * ready, so any instant can be captured exactly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LIFT_AT = 0.4;    // s, ring starts to rise
const LIFT_END = 0.85;  // s, ring fully lifted
const HOLD_UNTIL = 1.75;// s, ring holds lifted before the fall
const HIT_1 = 1.92;     // s, first strike on the plate
const HIT_2 = 2.32;     // s, second, smaller strike
const DOOR_AT = 2.9;    // s, door starts to open
const DOOR_SPAN = 0.65; // s, door travel to its crack
const DOOR_GAP = 54;    // design px of the crack
const RING_LIFT = -52;  // deg, lifted ring angle
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (k) => k * k * (3 - 2 * k);
const rand = (seed) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

let W = 1, H = 1, u = 1, dw = 1280, dh = 720;
let margin = 280, doorW = 720, doorH = 712, kx = 360, ky = 313;
let wallCv = null, doorCv = null;
let t0 = null;

const sconces = () => [[margin * 0.5, 470], [dw - margin * 0.5, 200]];

/* Ring angle keyed by hand: lift, hold, fall, two bounces, damped swing to rest. */
const KNOCK = [
  [0.0, 0], [LIFT_AT, 0], [LIFT_END, RING_LIFT], [HOLD_UNTIL, RING_LIFT],
  [HIT_1, 3], [2.15, -22], [HIT_2, 2], [2.52, -12], [2.68, 1],
  [2.9, -6], [3.1, 1], [3.32, -2], [3.58, 0],
];
function ringAngle(t) {
  if (t <= 0) return 0;
  for (let i = 1; i < KNOCK.length; i++) {
    const [t1, v1] = KNOCK[i];
    const [t0s, v0] = KNOCK[i - 1];
    if (t <= t1) return v0 + (v1 - v0) * smooth((t - t0s) / (t1 - t0s));
  }
  return 0;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  u = Math.min(W / 1280, H / 720);
  dw = W / u;
  dh = H / u;
  doorW = clamp(dw * 0.56, 500, 820);
  margin = (dw - doorW) / 2;
  doorH = dh - 8;
  kx = doorW / 2;
  ky = doorH * 0.44;
  wallCv = buildWall();
  doorCv = buildDoor();
}

function makeLayer(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * u * DPR));
  cv.height = Math.max(1, Math.round(h * u * DPR));
  const g = cv.getContext('2d');
  g.setTransform(u * DPR, 0, 0, u * DPR, 0, 0);
  return [cv, g];
}

function buildWall() {
  const [cv, g] = makeLayer(dw, dh);
  // mortar base
  g.fillStyle = '#17110c';
  g.fillRect(0, 0, dw, dh);
  // stone courses
  const r = rand(11);
  const rh = 62;
  for (let row = 0; row * rh < dh + rh; row++) {
    let x = -((row % 2) * 72) - 60;
    while (x < dw + 60) {
      const bw = 118 + r() * 112;
      const y = row * rh;
      const l = 13 + r() * 5;
      g.fillStyle = `hsl(27 16% ${l}%)`;
      g.fillRect(x + 2, y + 2, bw - 4, rh - 4);
      g.fillStyle = 'rgba(255,214,160,0.05)';
      g.fillRect(x + 2, y + 2, bw - 4, 3);
      g.fillStyle = 'rgba(0,0,0,0.24)';
      g.fillRect(x + 2, y + rh - 5, bw - 4, 3);
      x += bw;
    }
  }
  // door recess
  g.fillStyle = '#140d06';
  g.fillRect(margin - 16, 0, doorW + 32, dh);
  g.fillStyle = '#2e2620';
  g.fillRect(margin - 16, 0, doorW + 32, 20);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillRect(margin - 16, 20, doorW + 32, 6);
  // torch sconce hardware (left sconce sits low, clear of the headline copy)
  for (const [sx, sy] of sconces()) {
    g.strokeStyle = '#191310';
    g.lineWidth = 6;
    g.beginPath(); g.moveTo(sx, sy + 38); g.lineTo(sx, sy + 6); g.stroke();
    g.fillStyle = '#221a14';
    g.beginPath(); g.ellipse(sx, sy, 17, 11, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0f0b08';
    g.lineWidth = 3;
    g.beginPath(); g.ellipse(sx, sy, 17, 11, 0, 0, Math.PI * 2); g.stroke();
  }
  // baked torch pools + vignette + copy scrim
  for (const [sx, sy] of sconces()) {
    const gl = g.createRadialGradient(sx, sy, 0, sx, sy, 190);
    gl.addColorStop(0, 'rgba(255,176,84,0.10)');
    gl.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = gl;
    g.fillRect(sx - 190, sy - 190, 380, 380);
  }
  const vg = g.createRadialGradient(dw / 2, dh * 0.52, dh * 0.3, dw / 2, dh * 0.52, dh * 1.05);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(8,5,3,0.55)');
  g.fillStyle = vg;
  g.fillRect(0, 0, dw, dh);
  const sg = g.createLinearGradient(0, 0, margin * 0.92, 0);
  sg.addColorStop(0, 'rgba(14,9,6,0.66)');
  sg.addColorStop(1, 'rgba(14,9,6,0)');
  g.fillStyle = sg;
  g.fillRect(0, 0, margin * 0.92, dh);
  return cv;
}

function patina(g, x, y, rx, ry, al, rot) {
  for (let i = 3; i >= 1; i--) {
    g.fillStyle = `rgba(96,152,128,${al * (i / 4)})`;
    g.beginPath();
    g.ellipse(x, y, (rx * i) / 3, (ry * i) / 3, rot, 0, Math.PI * 2);
    g.fill();
  }
}

function buildDoor() {
  const [cv, g] = makeLayer(doorW, doorH);
  // planks
  const n = 7;
  const pw = doorW / n;
  const r = rand(29);
  for (let i = 0; i < n; i++) {
    const x = i * pw;
    const l = 33 + r() * 6;
    const pg = g.createLinearGradient(x, 0, x + pw, 0);
    pg.addColorStop(0, `hsl(31 38% ${l - 6}%)`);
    pg.addColorStop(0.5, `hsl(32 42% ${l}%)`);
    pg.addColorStop(1, `hsl(30 36% ${l - 8}%)`);
    g.fillStyle = pg;
    g.fillRect(x, 0, pw, doorH);
    g.strokeStyle = 'rgba(52,32,14,0.4)';
    g.lineWidth = 1.4;
    for (let k = 0; k < 3; k++) {
      const gx = x + pw * (0.25 + 0.25 * k);
      g.beginPath();
      for (let y = 0; y <= doorH; y += 26) {
        const wob = Math.sin(y * 0.02 + i * 3 + k * 7) * 3;
        if (y === 0) g.moveTo(gx + wob, y);
        else g.lineTo(gx + wob, y);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(20,10,4,0.5)';
    g.fillRect(x - 0.8, 0, 1.6, doorH);
  }
  // iron bands
  [0.24, 0.8].forEach((f) => {
    const y = doorH * f;
    const bg = g.createLinearGradient(0, y, 0, y + 18);
    bg.addColorStop(0, '#4b4b54');
    bg.addColorStop(0.5, '#33333b');
    bg.addColorStop(1, '#1e1e24');
    g.fillStyle = bg;
    g.fillRect(6, y, doorW - 12, 18);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(6, y, doorW - 12, 2);
    for (let bx = 30; bx < doorW - 20; bx += 64) {
      g.fillStyle = '#15151a';
      g.beginPath(); g.arc(bx, y + 9, 3.4, 0, Math.PI * 2); g.fill();
    }
  });
  // iron studs
  for (const col of [44, doorW - 44]) {
    for (let y = 84; y < doorH - 46; y += 96) {
      const rg = g.createRadialGradient(col - 3, y - 3, 1, col, y, 10);
      rg.addColorStop(0, '#6a6a74');
      rg.addColorStop(0.55, '#3c3c44');
      rg.addColorStop(1, '#191920');
      g.fillStyle = rg;
      g.beginPath(); g.arc(col, y, 9.5, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = 1;
      g.stroke();
    }
  }
  // strap hinges (left)
  [0.16, 0.58].forEach((f) => {
    const y = doorH * f;
    g.fillStyle = '#26262d';
    g.beginPath(); g.roundRect(0, y - 13, 158, 26, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.fillRect(0, y - 13, 158, 3);
    for (const hx of [40, 86, 132]) {
      g.fillStyle = '#111116';
      g.beginPath(); g.arc(hx, y, 3.6, 0, Math.PI * 2); g.fill();
    }
  });
  drawPlate(g);
  drawLion(g);
  return cv;
}

function drawPlate(g) {
  const py = ky + 208;
  const pg = g.createLinearGradient(0, py, 0, py + 36);
  pg.addColorStop(0, '#565060');
  pg.addColorStop(0.5, '#403a48');
  pg.addColorStop(1, '#242030');
  g.fillStyle = pg;
  g.beginPath(); g.roundRect(kx - 50, py, 100, 36, 7); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = 1.4;
  g.stroke();
  for (const sxx of [kx - 36, kx + 36]) {
    g.fillStyle = '#15151a';
    g.beginPath(); g.arc(sxx, py + 18, 3.4, 0, Math.PI * 2); g.fill();
  }
}

function drawLion(g) {
  const cx = kx;
  const my = ky - 58;
  // mane: petal blobs + core
  g.fillStyle = '#6b4b18';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath();
    g.arc(cx + Math.cos(a) * 104, my + Math.sin(a) * 104, 37, 0, Math.PI * 2);
    g.fill();
  }
  const mg = g.createRadialGradient(cx, my, 30, cx, my, 130);
  mg.addColorStop(0, '#8a6524');
  mg.addColorStop(1, '#5a3e12');
  g.fillStyle = mg;
  g.beginPath(); g.arc(cx, my, 118, 0, Math.PI * 2); g.fill();
  // face
  const fy = ky - 62;
  const fg = g.createLinearGradient(0, fy - 95, 0, fy + 95);
  fg.addColorStop(0, '#e3b45c');
  fg.addColorStop(0.6, '#c1923c');
  fg.addColorStop(1, '#8a6420');
  g.fillStyle = fg;
  g.beginPath(); g.ellipse(cx, fy, 86, 96, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(cx - 56, fy + 30, 40, 44, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(cx + 56, fy + 30, 40, 44, 0, 0, Math.PI * 2); g.fill();
  // ears
  for (const s of [-1, 1]) {
    g.fillStyle = '#6b4b18';
    g.beginPath(); g.arc(cx + 74 * s, fy - 104, 24, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4a3410';
    g.beginPath(); g.arc(cx + 74 * s, fy - 104, 12, 0, Math.PI * 2); g.fill();
  }
  // angled brows
  g.fillStyle = '#5a3e12';
  for (const s of [-1, 1]) {
    g.save();
    g.translate(cx + 30 * s, fy - 54);
    g.rotate(0.2 * s);
    g.beginPath(); g.roundRect(-23, -7, 46, 13, 6); g.fill();
    g.restore();
  }
  // eyes
  for (const s of [-1, 1]) {
    g.fillStyle = '#f6e8c4';
    g.beginPath(); g.ellipse(cx + 30 * s, fy - 34, 15, 8, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#241505';
    g.beginPath(); g.arc(cx + 30 * s, fy - 33, 5.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.arc(cx + 32 * s, fy - 36, 1.8, 0, Math.PI * 2); g.fill();
  }
  // nose
  g.fillStyle = '#4e3410';
  g.beginPath();
  g.moveTo(cx - 27, fy + 8);
  g.quadraticCurveTo(cx, fy - 6, cx + 27, fy + 8);
  g.quadraticCurveTo(cx + 20, fy + 34, cx, fy + 40);
  g.quadraticCurveTo(cx - 20, fy + 34, cx - 27, fy + 8);
  g.fill();
  // muzzle bumps
  g.fillStyle = '#d9aa52';
  g.beginPath(); g.arc(cx - 22, fy + 52, 15, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(cx + 22, fy + 52, 15, 0, Math.PI * 2); g.fill();
  // mouth bar the ring hangs from, and its collar
  g.fillStyle = '#3e2a0c';
  g.beginPath(); g.roundRect(cx - 36, fy + 64, 72, 15, 7); g.fill();
  g.fillStyle = 'rgba(255,230,170,0.25)';
  g.fillRect(cx - 36, fy + 64, 72, 3);
  g.fillStyle = '#3e2a0c';
  g.beginPath(); g.arc(cx, ky + 16, 8, 0, Math.PI * 2); g.fill();
  // whisker dots
  g.fillStyle = '#4e3410';
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      g.beginPath(); g.arc(cx + 50 * s, fy + 40 + k * 11, 2.4, 0, Math.PI * 2); g.fill();
    }
  }
  // verdigris patina + drips
  patina(g, cx - 96, my + 62, 30, 18, 0.3, 0.5);
  patina(g, cx + 78, my - 84, 20, 13, 0.22, -0.3);
  patina(g, cx - 6, my + 118, 26, 14, 0.2, 0.1);
  g.fillStyle = 'rgba(96,150,128,0.16)';
  g.beginPath(); g.roundRect(cx - 98, my + 78, 7, 46, 4); g.fill();
  g.beginPath(); g.roundRect(cx + 84, my + 70, 6, 34, 3); g.fill();
}

function drawRing(t, doorX) {
  const a = (ringAngle(t) * Math.PI) / 180;
  ctx.save();
  ctx.translate(doorX + kx, 8 + ky + 16);
  ctx.rotate(a);
  const tg = ctx.createLinearGradient(-95, -40, 95, 190);
  tg.addColorStop(0, '#f2d189');
  tg.addColorStop(0.45, '#c89a48');
  tg.addColorStop(1, '#7c5a1e');
  ctx.strokeStyle = tg;
  ctx.lineWidth = 20;
  ctx.beginPath(); ctx.ellipse(0, 88, 86, 90, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,10,0.5)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(0, 88, 80, 84, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,236,180,0.9)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 88, 92, 96, 0, -2.4, -1.1); ctx.stroke();
  ctx.strokeStyle = 'rgba(96,152,128,0.4)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(0, 88, 86, 90, 0, 0.5, 1.3); ctx.stroke();
  ctx.restore();
}

function flameShape(x, y, s, ph) {
  const layers = [
    [9, '#c34e12', 54],
    [6, '#e8891f', 40],
    [3.4, '#ffd873', 26],
  ];
  for (const [w, c, h0] of layers) {
    const h = h0 * s;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 1.15, y - h * 0.5, x + Math.sin(ph * 5) * 2, y - h);
    ctx.quadraticCurveTo(x + w * 1.15, y - h * 0.5, x + w, y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFlames(t) {
  for (const [sx, sy] of sconces()) {
    const ph = sy === 200 ? 2.1 : 0;
    const fl = Math.sin(t * 9 + ph) * 0.5 + Math.sin(t * 23 + ph * 2) * 0.3;
    const gl = ctx.createRadialGradient(sx, sy, 0, sx, sy, 130);
    gl.addColorStop(0, `rgba(255,176,84,${0.22 + 0.05 * fl})`);
    gl.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(sx - 130, sy - 130, 260, 260);
    flameShape(sx, sy, 1 + fl * 0.12, ph + t * 3);
  }
}

function drawSpill(t, p) {
  const rx = margin + doorW - DOOR_GAP * p;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const wg = ctx.createLinearGradient(rx, 0, rx + dw * 0.32, 0);
  wg.addColorStop(0, `rgba(255,196,116,${0.42 * p})`);
  wg.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.moveTo(rx, 64);
  ctx.lineTo(rx, dh);
  ctx.lineTo(rx + dw * 0.34 * p + 30, dh);
  ctx.lineTo(rx + dw * 0.2 * p + 24, 64);
  ctx.closePath();
  ctx.fill();
  const cg = ctx.createLinearGradient(rx, 0, rx + DOOR_GAP * p, 0);
  cg.addColorStop(0, `rgba(255,236,190,${0.85 * p})`);
  cg.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = cg;
  ctx.fillRect(rx, 8, DOOR_GAP * p, dh - 8);
  // dust motes riding the beam
  for (let i = 0; i < 14; i++) {
    const life = (t * 0.1 + i * 0.137) % 1;
    const mx = rx + 6 + ((i * 97) % 100) / 100 * (dw * 0.22 * p + 6);
    const my = dh * 0.9 - life * dh * 0.72;
    ctx.globalAlpha = 0.16 + 0.3 * Math.sin(life * Math.PI);
    ctx.fillStyle = '#ffe0aa';
    ctx.beginPath(); ctx.arc(mx, my, 1.4 + ((i * 7) % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function render(nowMs) {
  if (t0 === null) return;
  const t = (nowMs - t0) / 1000;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(wallCv, 0, 0, W, H);
  ctx.setTransform(u * DPR, 0, 0, u * DPR, 0, 0);

  const p = smooth(clamp((t - DOOR_AT) / DOOR_SPAN, 0, 1));
  if (p > 0.002) {
    const gg = ctx.createRadialGradient(margin + doorW - 8, dh * 0.45, 8, margin + doorW - 8, dh * 0.45, doorW * 1.05);
    gg.addColorStop(0, 'rgba(255,226,168,0.95)');
    gg.addColorStop(0.3, 'rgba(255,178,92,0.7)');
    gg.addColorStop(0.65, 'rgba(128,70,22,0.5)');
    gg.addColorStop(1, 'rgba(30,14,4,0.15)');
    ctx.fillStyle = gg;
    ctx.fillRect(margin - 16, 0, doorW + 32, dh);
  }

  let shake = 0;
  let flash = 0;
  for (const h of [HIT_1, HIT_2]) {
    const d = t - h;
    if (d > 0 && d < 0.7) {
      flash = Math.max(flash, Math.exp(-d * 7));
      shake += Math.exp(-d * 6) * Math.sin(d * 44) * 3;
    }
  }
  const doorX = margin - DOOR_GAP * p + shake;
  ctx.save();
  ctx.beginPath();
  ctx.rect(margin - 2, 0, doorW + 44, dh);
  ctx.clip();
  ctx.drawImage(doorCv, doorX, 8, doorW, doorH);
  ctx.restore();

  if (flash > 0.02) {
    const py = ky + 208 + 8;
    ctx.fillStyle = `rgba(255,214,150,${flash * 0.5})`;
    ctx.beginPath(); ctx.roundRect(doorX + kx - 50, py, 100, 36, 7); ctx.fill();
    ctx.strokeStyle = `rgba(255,190,110,${flash * 0.7})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(doorX + kx, py + 18, 30 + (1 - flash) * 40, 10 + (1 - flash) * 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawRing(t, doorX);
  if (p > 0.002) drawSpill(t, p);
  drawFlames(t);
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
document.fonts.ready.then(() => {
  layout();
  t0 = performance.now();
  render(t0);
  requestAnimationFrame(frame);
});
