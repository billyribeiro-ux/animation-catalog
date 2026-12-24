/**
 * Hologram plate, laser reveal.
 *
 * A dark archive room. The glass plate stands blank in the white work light; a laser on a
 * rail sweeps across it as the page scrolls, and the recording — a wireframe boat on the
 * projector rings — is painted only where the beam has passed, each stroke coloured by a
 * magenta-gold phase that shifts as the scene slowly turns about its vertical axis. Every
 * drawn thing is a pure function of scroll progress, so the three stops land on the three
 * beats: beam entering, scene half formed, scene whole and recorded.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PLATE = { x: 0.47, y: 0.125, w: 0.483, h: 0.75 }; // glass plate, viewport fractions
const SCAN_END = 0.82; // scroll progress when the beam reaches the far edge
const EXIT_SPAN = 0.13; // scroll progress over which the beam slides out and dies
const YAW0 = 10; // scene rotation, degrees, at the first stop
const YAW1 = 58; // scene rotation, degrees, at the last stop
const SCALE = 165; // pixels per model unit
const TILT = 0.34; // tilt of the scene toward the viewer, radians
const FADE_PX = 52; // softness of the reveal edge behind the beam, px
const TRACK_VH = 620; // height of the scroll track, vh
// ---------------------------------------------------------------------------------------------

const MAGENTA = [255, 84, 216];
const GOLD = [255, 198, 92];
const CYAN = [124, 240, 255];
const COS_T = Math.cos(TILT);
const SIN_T = Math.sin(TILT);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const scanEl = document.querySelector('[data-scan]');
const yawEl = document.querySelector('[data-yaw]');
const stateEl = document.querySelector('[data-state]');

let W = 2;
let H = 2;
let DPR = 1;

function resize() {
  W = Math.max(8, canvas.clientWidth);
  H = Math.max(8, canvas.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// --- the recorded model: a small boat on the projector rings ----------------------------------
const SEGS = [];
function seg(a, b) {
  SEGS.push([a, b]);
}
function box(x0, x1, y0, y1, z0, z1) {
  const c = [
    [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
    [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
  ];
  const e = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (const [a, b] of e) seg(c[a], c[b]);
}
box(-1, 1, 0.10, 0.42, -0.30, 0.30); // hull
seg([-1, 0.26, -0.30], [1, 0.26, -0.30]); // rub rail, far side
seg([-1, 0.26, 0.30], [1, 0.26, 0.30]); // rub rail, near side
seg([-1, 0.10, 0], [1, 0.10, 0]); // keel
box(-0.55, 0.25, 0.42, 0.80, -0.20, 0.20); // deck cabin
box(0.32, 0.50, 0.80, 1.00, -0.09, 0.09); // funnel
seg([-0.55, 0.42, 0], [-0.55, 1.55, 0]); // mast
seg([-0.55, 0.76, 0], [-1.38, 0.76, 0]); // boom
seg([-0.55, 1.55, 0], [-1.38, 0.76, 0]); // mainsail leech
seg([-0.55, 1.55, 0], [0.92, 0.44, 0]); // forestay
seg([0.92, 0.44, 0], [-0.55, 0.44, 0]); // foresail foot
seg([-0.55, 1.55, 0], [-0.86, 1.46, 0]); // pennant
seg([-0.86, 1.46, 0], [-0.86, 1.34, 0]);
seg([1, 0.42, 0], [1.32, 0.3, 0]); // bowsprit
for (const r of [1.5, 1.08, 0.66]) {
  const n = 44;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    seg([Math.cos(a0) * r, -0.12, Math.sin(a0) * r], [Math.cos(a1) * r, -0.12, Math.sin(a1) * r]);
  }
}
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  seg([Math.cos(a) * 0.66, -0.12, Math.sin(a) * 0.66], [Math.cos(a) * 1.5, -0.12, Math.sin(a) * 1.5]);
}

const SUBS = 8; // pieces each segment is split into for the scan reveal
const PASSES = [
  { w: 4.4, a: 0.2 },
  { w: 2.0, a: 0.62 },
];

function mix(c1, c2, t) {
  return [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];
}

// Project one point of a segment at parameter t: yaw about the vertical axis, then tilt.
function project(a, b, t, cyw, syw, cx0, cy0) {
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  const z = a[2] + (b[2] - a[2]) * t;
  const rx = x * cyw + z * syw;
  const rz = -x * syw + z * cyw;
  const ry = y * COS_T - rz * SIN_T;
  return [cx0 + rx * SCALE, cy0 + ry * SCALE];
}

function line(x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function drawBench(px, py, ph, done) {
  const my = py + ph * 0.5;
  // plinth under the plate
  ctx.fillStyle = '#0d1416';
  ctx.beginPath();
  ctx.roundRect(px - 20, py + ph + 8, Math.max(40, PLATE.w * W + 40), 16, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 210, 200, 0.14)';
  ctx.fillRect(px - 20, py + ph + 8, Math.max(40, PLATE.w * W + 40), 1.5);
  // laser emitter on its rail
  ctx.fillStyle = '#111b1d';
  ctx.beginPath();
  ctx.roundRect(px - 66, my - 26, 30, 52, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 200, 190, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(px - 66, my - 26, 30, 52, 5);
  ctx.stroke();
  ctx.fillStyle = done ? 'rgba(120, 255, 190, 0.95)' : 'rgba(120, 255, 190, 0.7)';
  ctx.beginPath();
  ctx.arc(px - 36, my, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = done ? '#57e6a2' : '#e8b64f';
  ctx.beginPath();
  ctx.arc(px - 51, my - 16, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 180, 175, 0.15)';
  ctx.lineWidth = 2;
  line(px - 36, my + 34, px + PLATE.w * W, my + 34);
}

function streak(x, y, w, h, a) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)');
  g.addColorStop(0.5, `rgba(255, 255, 255, ${a})`);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

function drawGlass(px, py, pw, ph) {
  // the white work light from above, under which the plate is blank
  const cone = ctx.createLinearGradient(0, Math.max(0, py - 130), 0, py + ph);
  cone.addColorStop(0, 'rgba(220, 240, 235, 0.10)');
  cone.addColorStop(1, 'rgba(220, 240, 235, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(px + pw * 0.42, 0);
  ctx.lineTo(px + pw * 0.58, 0);
  ctx.lineTo(px + pw * 1.05, py + ph);
  ctx.lineTo(px - pw * 0.05, py + ph);
  ctx.closePath();
  ctx.fill();
  // glass interior
  const g = ctx.createLinearGradient(0, py, 0, py + ph);
  g.addColorStop(0, 'rgba(214, 236, 230, 0.055)');
  g.addColorStop(0.5, 'rgba(214, 236, 230, 0.028)');
  g.addColorStop(1, 'rgba(214, 236, 230, 0.06)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 8);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px + 2, py + 2, pw - 4, ph - 4, 7);
  ctx.clip();
  streak(px + pw * 0.16, py, pw * 0.17, ph, 0.045);
  streak(px + pw * 0.56, py, pw * 0.08, ph, 0.03);
  ctx.restore();
  ctx.strokeStyle = 'rgba(220, 244, 236, 0.32)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 8);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220, 244, 236, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(px + 7, py + 7, pw - 14, ph - 14, 5);
  ctx.stroke();
}

function drawScene(px, py, pw, ph, cx0, cy0, yaw, beamX, bp) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(px + 8, py + 8, pw - 16, ph - 16);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  // soft rainbow wash over the revealed band
  if (bp > 0.01 && beamX > px + 8) {
    const wgr = ctx.createLinearGradient(px, 0, Math.max(px + 1, beamX), 0);
    wgr.addColorStop(0, 'rgba(255, 84, 216, 0.055)');
    wgr.addColorStop(1, 'rgba(255, 198, 92, 0.045)');
    ctx.fillStyle = wgr;
    ctx.globalAlpha = Math.min(1, bp * 3);
    ctx.fillRect(px + 8, py + 8, Math.min(beamX, px + pw - 8) - (px + 8), ph - 16);
    ctx.globalAlpha = 1;
  }
  const cyw = Math.cos(yaw);
  const syw = Math.sin(yaw);
  for (let i = 0; i < SEGS.length; i++) {
    const a = SEGS[i][0];
    const b = SEGS[i][1];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const phase = 0.5 + 0.5 * Math.sin(mid[1] * 2.3 + mid[0] * 0.85 + yaw * 2.0);
    const col = i % 13 === 5 ? CYAN : mix(MAGENTA, GOLD, phase);
    const stroke = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
    for (const pass of PASSES) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = pass.w;
      for (let j = 0; j < SUBS; j++) {
        const q0 = project(a, b, j / SUBS, cyw, syw, cx0, cy0);
        const q1 = project(a, b, (j + 1) / SUBS, cyw, syw, cx0, cy0);
        const alpha = Math.min(1, Math.max(0, (beamX - (q0[0] + q1[0]) / 2) / FADE_PX));
        if (alpha < 0.03) continue;
        ctx.globalAlpha = alpha * pass.a;
        ctx.beginPath();
        ctx.moveTo(q0[0], q0[1]);
        ctx.lineTo(q1[0], q1[1]);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawBeam(px, py, pw, ph, beamX, a) {
  const my = py + ph * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px - 40, py + 4, pw + 150, ph - 8);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const band = ctx.createLinearGradient(beamX - 18, 0, beamX + 18, 0);
  band.addColorStop(0, 'rgba(110, 255, 180, 0)');
  band.addColorStop(0.5, `rgba(110, 255, 180, ${0.16 * a})`);
  band.addColorStop(1, 'rgba(110, 255, 180, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(beamX - 18, py + 6, 36, ph - 12);
  ctx.strokeStyle = `rgba(120, 255, 190, ${0.32 * a})`;
  ctx.lineWidth = 7;
  line(beamX, py + 10, beamX, py + ph - 10);
  ctx.strokeStyle = `rgba(234, 255, 242, ${0.95 * a})`;
  ctx.lineWidth = 2.2;
  line(beamX, py + 10, beamX, py + ph - 10);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(110, 255, 180, ${0.3 * a})`;
  ctx.lineWidth = 1.4;
  line(px - 36, my, Math.min(beamX, px), my);
  ctx.restore();
}

function drawBrackets(px, py, pw, ph) {
  const L = 26;
  const o = 10;
  ctx.strokeStyle = 'rgba(160, 220, 200, 0.5)';
  ctx.lineWidth = 2;
  const cs = [
    [px - o, py - o, 1, 1],
    [px + pw + o, py - o, -1, 1],
    [px - o, py + ph + o, 1, -1],
    [px + pw + o, py + ph + o, -1, -1],
  ];
  for (const [x, y, sx, sy] of cs) {
    ctx.beginPath();
    ctx.moveTo(x + sx * L, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * L);
    ctx.stroke();
  }
}

function draw(p) {
  const px = PLATE.x * W;
  const py = PLATE.y * H;
  const pw = PLATE.w * W;
  const ph = PLATE.h * H;
  const bp = Math.min(1, p / SCAN_END);
  const exit = Math.min(1, Math.max(0, (p - SCAN_END) / EXIT_SPAN));
  const beamA = 1 - exit;
  const beamX = px + pw * bp;
  const yaw = ((YAW0 + (YAW1 - YAW0) * p) * Math.PI) / 180;
  const cx0 = px + pw * 0.5;
  const cy0 = py + ph * 0.58;
  const done = bp >= 1;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#06080a';
  ctx.fillRect(0, 0, W, H);
  const room = ctx.createRadialGradient(cx0, py + ph * 0.4, 0, cx0, py + ph * 0.4, Math.max(W, H) * 0.75);
  room.addColorStop(0, 'rgba(24, 34, 34, 0.5)');
  room.addColorStop(1, 'rgba(24, 34, 34, 0)');
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(150, 170, 168, 0.10)';
  ctx.fillRect(0, H * 0.9, W, 1);

  drawBench(px, py, ph, done);
  drawGlass(px, py, pw, ph);
  drawScene(px, py, pw, ph, cx0, cy0, yaw, beamX, bp);
  if (beamA > 0.03) drawBeam(px, py, pw, ph, beamX, beamA);
  drawBrackets(px, py, pw, ph);

  scanEl.textContent = `${String(Math.round(bp * 100)).padStart(3, '0')}%`;
  yawEl.textContent = `${String(Math.round(YAW0 + (YAW1 - YAW0) * p)).padStart(3, '0')}°`;
  const state = done ? 'RECORDED' : 'RECORDING';
  stateEl.textContent = state;
  stateEl.dataset.state = state;
}

function progress() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

let last = -1;
function frame() {
  const p = progress();
  if (p !== last) {
    last = p;
    draw(p);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  resize();
  draw(last);
});
resize();
requestAnimationFrame(frame);
