/**
 * Cutaway cathedral termite mound that breathes. The sky runs a full dawn-to-dusk cycle;
 * solar heat drives glowing air currents around two closed circuits — up the central
 * chimney, across the spire and down the outer conduits past the royal chamber. At dusk
 * the draft decelerates, stalls and reverses. Particle positions advance with the wall
 * clock, so the readout, the arrows and the drawing always agree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 12.4;        // seconds for one full day
const FADE = 0.7;         // seconds of fade before the day restarts
const PARTICLES = 520;    // current dashes across both circuits
const BASE_SPEED = 260;   // design px/s at full midday draft
const TRAIL = 26;         // dash length in design px
const DESIGN_W = 1280;
const DESIGN_H = 720;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const clockEl = document.querySelector('[data-clock]');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const rand = (() => {
  let s = 23;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
})();

// Closed circuits: royal chamber -> central chimney -> spire top -> conduit -> base -> nest.
const CIRCUIT_PTS = [
  [[740, 598], [752, 520], [764, 400], [763, 300], [766, 215], [769, 152], [700, 178], [640, 202], [612, 282], [600, 380], [596, 470], [601, 545], [641, 586], [692, 601]],
  [[785, 598], [772, 520], [764, 400], [763, 300], [766, 215], [769, 152], [840, 182], [905, 206], [930, 290], [942, 390], [940, 480], [934, 548], [891, 589], [836, 602]],
];
const CHANNELS = [
  { pts: CIRCUIT_PTS[0].slice(0, 6), w: 40 },
  { pts: CIRCUIT_PTS[0].slice(5), w: 22 },
  { pts: CIRCUIT_PTS[1].slice(5), w: 22 },
  { pts: [[601, 545], [641, 586], [692, 601]], w: 26 },
  { pts: [[934, 548], [891, 589], [836, 602]], w: 26 },
];

function buildCircuit(pts) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], len, c0: total });
    total += len;
  }
  return { segs, total };
}
const circuits = CIRCUIT_PTS.map(buildCircuit);

function pointAt(c, s) {
  s = ((s % c.total) + c.total) % c.total;
  for (const seg of c.segs) {
    if (s <= seg.c0 + seg.len) {
      const k = (s - seg.c0) / seg.len;
      return { x: seg.ax + (seg.bx - seg.ax) * k, y: seg.ay + (seg.by - seg.ay) * k };
    }
  }
  const seg = c.segs[c.segs.length - 1];
  return { x: seg.bx, y: seg.by };
}

const pos = new Float32Array(PARTICLES);
const mul = new Float32Array(PARTICLES);
const circ = new Uint8Array(PARTICLES);
for (let i = 0; i < PARTICLES; i++) {
  circ[i] = i % 2;
  pos[i] = rand() * circuits[circ[i]].total;
  mul[i] = 0.75 + 0.5 * rand();
}

const S = (t, a, b) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const DAY = [[0, 5.75], [3.2, 6.4], [4.4, 11.85], [6.6, 12.55], [7.4, 17.8], [12.4, 19.15]];
function hourAt(t) {
  for (let i = 1; i < DAY.length; i++) {
    if (t <= DAY[i][0]) {
      const k = (t - DAY[i - 1][0]) / (DAY[i][0] - DAY[i - 1][0]);
      return DAY[i - 1][1] + (DAY[i][1] - DAY[i - 1][1]) * k;
    }
  }
  return DAY[DAY.length - 1][1];
}
const two = (v) => String(v).padStart(2, '0');

const SUN = { mx: 250, my: 468, dx: 560, dy: 118, ex: 1205, ey: 492 };
const STARS = [];
for (let i = 0; i < 16; i++) STARS.push({ x: 40 + rand() * 1200, y: 30 + rand() * 260, r: 1 + rand() * 1.4 });

let W = 1;
let H = 1;
let U = 1;
let OX = 0;
let OY = 0;
let Q = 1;
let skyM = null;
let skyD = null;
let skyE = null;
let scene = null;
let glowC = null;
let glowA = null;
let lastMsg = '';
let lastClock = '';
let lastOpacity = 1;
let lastMs = 0;
let simT = 0;

function makeSprite(wCss, hCss, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(wCss * DPR));
  c.height = Math.max(1, Math.round(hCss * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(g);
  return c;
}

function paintSky(g, stops) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  for (const [col, at] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
}

function strokePoly(g, pts, w, color) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}

function paintScene(g) {
  const X = (x) => OX + x * U;
  const Y = (y) => OY + y * U;
  const S2 = (v) => v * U;
  // Desert pan.
  const ground = g.createLinearGradient(0, Y(660), 0, H);
  ground.addColorStop(0, '#4a2f16');
  ground.addColorStop(1, '#2b1a0b');
  g.fillStyle = ground;
  g.fillRect(0, Y(656), W, H - Y(656) + 2);
  g.fillStyle = 'rgba(214,150,84,0.5)';
  g.fillRect(0, Y(652), W, Y(662) - Y(652));
  const pebbles = [[500, 690, 8], [560, 672, 5], [640, 700, 7], [1080, 690, 6], [1150, 676, 4]];
  for (const [px, py, pr] of pebbles) {
    g.beginPath();
    g.ellipse(X(px), Y(py), S2(pr), S2(pr * 0.55), 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(30,17,8,0.8)';
    g.fill();
  }

  // Mound silhouette.
  g.beginPath();
  g.moveTo(X(430), Y(660));
  g.bezierCurveTo(X(452), Y(585), X(470), Y(520), X(492), Y(448));
  g.bezierCurveTo(X(510), Y(390), X(540), Y(388) - S2(0), X(566), Y(352));
  g.bezierCurveTo(X(590), Y(318), X(612), Y(278), X(646), Y(244));
  g.bezierCurveTo(X(678), Y(210), X(706), Y(168), X(728), Y(132));
  g.bezierCurveTo(X(744), Y(106), X(762), Y(92), X(778), Y(102));
  g.bezierCurveTo(X(796), Y(116), X(806), Y(140), X(818), Y(168));
  g.bezierCurveTo(X(838), Y(216), X(868), Y(262), X(905), Y(320));
  g.bezierCurveTo(X(944), Y(380), X(984), Y(440), X(1022), Y(508));
  g.bezierCurveTo(X(1052), Y(562), X(1082), Y(622), X(1150), Y(660));
  g.closePath();
  const mound = g.createLinearGradient(0, Y(92), 0, Y(660));
  mound.addColorStop(0, '#cf9354');
  mound.addColorStop(1, '#7d5124');
  g.fillStyle = mound;
  g.fill();
  g.strokeStyle = 'rgba(74,44,16,0.55)';
  g.lineWidth = Math.max(1.5, S2(2.5));
  g.stroke();

  // Buttress flutes on the outer wall.
  g.strokeStyle = 'rgba(64,36,12,0.16)';
  g.lineWidth = Math.max(1, S2(3));
  const flutes = [[470, 640, 500, 470], [510, 636, 548, 400], [556, 630, 596, 330], [600, 626, 648, 268], [640, 620, 690, 218], [676, 616, 722, 178], [850, 640, 900, 400], [890, 636, 950, 460], [930, 632, 1000, 520]];
  for (const [x1, y1, x2, y2] of flutes) {
    g.beginPath();
    g.moveTo(X(x1), Y(y1));
    g.quadraticCurveTo(X((x1 + x2) / 2 + 8), Y((y1 + y2) / 2), X(x2), Y(y2));
    g.stroke();
  }

  // Cutaway face.
  g.beginPath();
  g.moveTo(X(588), Y(648));
  g.bezierCurveTo(X(562), Y(540), X(566), Y(420), X(600), Y(320));
  g.bezierCurveTo(X(628), Y(240), X(668), Y(178), X(724), Y(152));
  g.bezierCurveTo(X(768), Y(132), X(816), Y(148), X(852), Y(210));
  g.bezierCurveTo(X(896), Y(286), X(928), Y(400), X(944), Y(500));
  g.bezierCurveTo(X(956), Y(578), X(936), Y(646), X(872), Y(656));
  g.bezierCurveTo(X(800), Y(666), X(640), Y(664), X(588), Y(648));
  g.closePath();
  g.fillStyle = '#97683a';
  g.fill();
  g.strokeStyle = 'rgba(96,62,28,0.8)';
  g.lineWidth = Math.max(1.5, S2(3));
  g.stroke();

  // Channels: wall pass, then dark interiors.
  for (const ch of CHANNELS) strokePoly(g, ch.pts, (ch.w + 16) * S2(1) || ch.w + 16, '#5e3d1e');
  for (const ch of CHANNELS) strokePoly(g, ch.pts, ch.w, '#221104');
  g.beginPath();
  g.ellipse(X(769), Y(148), S2(20), S2(8), 0, 0, Math.PI * 2);
  g.fillStyle = '#1a0d04';
  g.fill();

  // Royal chamber.
  g.beginPath();
  g.ellipse(X(762), Y(600), S2(92), S2(46), 0, 0, Math.PI * 2);
  g.fillStyle = '#1c0e05';
  g.fill();
  g.strokeStyle = '#5e3d1e';
  g.lineWidth = Math.max(2, S2(8));
  g.stroke();
  g.beginPath();
  g.ellipse(X(762), Y(602), S2(44), S2(20), 0, 0, Math.PI * 2);
  g.fillStyle = '#d9b78d';
  g.fill();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    g.beginPath();
    g.arc(X(762 + Math.cos(a) * 62), Y(600 + Math.sin(a) * 26), S2(3), 0, Math.PI * 2);
    g.fillStyle = '#9a6a3a';
    g.fill();
  }
  for (let i = 0; i < 8; i++) {
    g.beginPath();
    g.arc(X(742 + rand() * 40), Y(588 + rand() * 10), S2(2), 0, Math.PI * 2);
    g.fillStyle = 'rgba(232,216,184,0.6)';
    g.fill();
  }

  // Grass tufts at the base.
  for (const [gx, gy] of [[470, 655], [1130, 652]]) {
    g.strokeStyle = '#6a4a1a';
    g.lineWidth = Math.max(1, S2(2));
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(X(gx + i * 3), Y(gy));
      g.quadraticCurveTo(X(gx + i * 6), Y(gy - 12), X(gx + i * 9), Y(gy - 22));
      g.stroke();
    }
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  U = Math.min(W / DESIGN_W, H / DESIGN_H);
  OX = (W - DESIGN_W * U) / 2;
  OY = (H - DESIGN_H * U) / 2;
  Q = DPR * U;
  skyM = makeSprite(W, H, (g) => paintSky(g, [['#dcb7c4', 0], ['#f2cba2', 0.5], ['#f9cd96', 0.8]]));
  skyD = makeSprite(W, H, (g) => paintSky(g, [['#b9cfdd', 0], ['#e6e0cd', 0.55], ['#f3e5c6', 0.82]]));
  skyE = makeSprite(W, H, (g) => paintSky(g, [['#5e5480', 0], ['#a66570', 0.42], ['#ef9f66', 0.78]]));
  scene = makeSprite(W, H, paintScene);
  glowC = makeSprite(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(150,238,255,0.9)');
    r.addColorStop(1, 'rgba(150,238,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  glowA = makeSprite(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,178,96,0.85)');
    r.addColorStop(1, 'rgba(255,178,96,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
}

function drawLabels(t) {
  ctx.font = '600 14px "Inter Var", sans-serif';
  const label = (text, tx, ty, px, py) => {
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(252,243,230,0.88)';
    ctx.beginPath();
    ctx.roundRect(tx - w - 12, ty - 15, w + 20, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#3a2410';
    ctx.textAlign = 'left';
    ctx.fillText(text, tx - w - 2, ty + 4);
    ctx.strokeStyle = 'rgba(58,36,16,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx + 8, ty - 2);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#1fa7cf';
    ctx.fill();
  };
  label('central chimney', 1046, 240, 770, 258);
  label('outer conduits', 1046, 298, 935, 330);
}

function render(nowMs) {
  const dt = Math.min(0.1, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  const t = (nowMs / 1000) % LOOP;
  const fade = Math.min(1, (LOOP - t) / FADE);
  const s1 = S(t, 3.2, 4.4);
  const wE = S(t, 6.2, 7.2);
  const wM = 1 - s1;
  const wMid = Math.max(0, 1 - wM - wE);
  const F = 0.4 + 0.6 * s1 - 1.5 * S(t, 6.6, 7.4);

  simT += dt;
  const mag = Math.min(1, Math.abs(F));
  const dir = F >= 0 ? 1 : -1;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = wM;
  ctx.drawImage(skyM, 0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = wMid;
  ctx.drawImage(skyD, 0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = wE;
  ctx.drawImage(skyE, 0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = wE * (0.55 + 0.45 * Math.sin(t * 3));
  ctx.fillStyle = '#fff';
  for (const st of STARS) {
    ctx.beginPath();
    ctx.arc(OX + st.x * U, OY + st.y * U, st.r * U, 0, Math.PI * 2);
    ctx.fill();
  }
  const sx = OX + (SUN.mx + (SUN.dx - SUN.mx) * s1 + (SUN.ex - SUN.dx) * wE) * U;
  const sy = OY + (SUN.my + (SUN.dy - SUN.my) * s1 + (SUN.ey - SUN.dy) * wE) * U;
  const sr = Math.max(wM, wMid, wE);
  ctx.globalAlpha = 0.8 * sr;
  ctx.drawImage(glowA, sx - 150 * U, sy - 150 * U, 300 * U, 300 * U);
  const cr = Math.round(255 * wE + 255 * (1 - wE));
  const cg = Math.round(158 * wE + 226 * (1 - wE));
  const cb = Math.round(102 * wE + 170 * (1 - wE));
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, 42 * U, 0, Math.PI * 2);
  ctx.fillStyle = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.drawImage(scene, 0, 0, canvas.width, canvas.height);
  if (wE > 0) {
    ctx.globalAlpha = wE * 0.14;
    ctx.fillStyle = '#3a2a55';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
  }

  ctx.setTransform(Q, 0, 0, Q, OX * Q, OY * Q);
  // Royal chamber breathes.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 1.5);
  ctx.drawImage(glowA, 762 - 105, 600 - 105, 210, 210);
  // The draft.
  const alpha = 0.3 + 0.6 * mag;
  const count = Math.round(180 + 340 * mag);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(150,236,255,0.9)';
  for (let i = 0; i < count; i++) {
    const c = circuits[circ[i]];
    pos[i] = (((pos[i] + F * BASE_SPEED * mul[i] * dt) % c.total) + c.total) % c.total;
    const p1 = pointAt(c, pos[i]);
    const p2 = pointAt(c, pos[i] - dir * TRAIL * mul[i]);
    ctx.globalAlpha = alpha * 0.8;
    ctx.drawImage(glowC, p1.x - 16, p1.y - 16, 32, 32);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  drawLabels(t);

  const op = Math.round(fade * 100) / 100;
  if (op !== lastOpacity) {
    canvas.style.opacity = String(op);
    lastOpacity = op;
  }
  const h = hourAt(t);
  const clock = two(Math.floor(h)) + ':' + two(Math.floor((h % 1) * 60));
  const arrow = F > 0.15 ? '↑' : F < -0.15 ? '↓' : '·';
  const speed = (Math.abs(F) * 0.85).toFixed(1);
  const stage = t < 3.5 ? 'COOL MORNING' : t < 6.9 ? 'MIDDAY DRAFT' : 'EVENING REVERSAL';
  const msg = '· ' + arrow + ' ' + speed + ' m/s · ' + stage;
  if (msg !== lastMsg) {
    readoutEl.textContent = msg;
    lastMsg = msg;
  }
  if (clock !== lastClock) {
    clockEl.textContent = clock;
    lastClock = clock;
  }
}

layout();
render(0);
function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
new ResizeObserver(layout).observe(hero);
