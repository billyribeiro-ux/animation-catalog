/**
 * Dome port over-under split. Scrolling dips a dome port past the waterline: the frame starts
 * dry, a curved meniscus rises, and the last stop is a split view — sky and island above, the
 * underside of the surface as a mirror band, then turquoise grading into deep blue with a
 * turtle, kelp and rocks below. Everything is a pure function of scroll progress, so the page
 * settles the moment the scroll stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 260;   // scroll track height in viewport heights
const LINE_START = 800; // waterline y (design px) with the port dry
const LINE_END = 388;   // waterline y at the end of the dip
const HORIZON = 330;    // horizon y of the above-water scene
const MIRROR_H = 92;    // height of the mirrored surface band
const DIP_MAX = 41;     // cm of dip the readout reports at the last stop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let S = 1;
let OX = 0;
let OY = 0;

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(7);
const glitter = [];
for (let i = 0; i < 74; i++) {
  glitter.push({ x: 60 + rng() * 1160, y: 338 + rng() * 372, w: 6 + rng() * 18, a: 0.05 + rng() * 0.11 });
}
for (let i = 0; i < 16; i++) {
  glitter.push({ x: 826 + rng() * 110, y: 340 + rng() * 180, w: 5 + rng() * 12, a: 0.14 + rng() * 0.18 });
}
const birds = [
  [210, 140, 26],
  [272, 158, 20],
  [332, 128, 16],
];
const rays = [
  [300, 36, 0.07],
  [520, 58, 0.05],
  [760, 26, 0.07],
  [1000, 46, 0.05],
];
const fishP = [
  [500, 660, 13],
  [562, 692, 10],
  [842, 662, 12],
  [922, 700, 9],
  [600, 640, 8],
  [982, 652, 14],
];
const bubbles = [
  [766, 506, 4],
  [776, 488, 3],
  [760, 470, 5],
  [770, 452, 3],
  [762, 434, 4],
];
const ISLAND = [
  [440, HORIZON],
  [496, 288],
  [558, 298],
  [612, 270],
  [682, 284],
  [722, HORIZON],
];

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

// The waterline bends: the dome's meniscus bulges up at the centre of the frame.
function lineYAt(lineY, x) {
  const t = x / 1280;
  return lineY + 10 - 52 * t * (1 - t);
}

function underwaterPath(lineY) {
  const path = new Path2D();
  path.moveTo(0, lineYAt(lineY, 0));
  path.quadraticCurveTo(640, lineY - 16, 1280, lineYAt(lineY, 1280));
  path.lineTo(1280, 724);
  path.lineTo(0, 724);
  path.closePath();
  return path;
}

function drawTurtle() {
  ctx.save();
  ctx.translate(770, 525);
  ctx.rotate(-0.16);
  ctx.fillStyle = '#122f36';
  ctx.beginPath();
  ctx.moveTo(38, 16);
  ctx.quadraticCurveTo(96, 42, 120, 64);
  ctx.quadraticCurveTo(84, 58, 34, 34);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-44, 18);
  ctx.quadraticCurveTo(-86, 40, -102, 52);
  ctx.quadraticCurveTo(-70, 44, -40, 30);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(64, -18, 15, 11, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#04181c';
  ctx.beginPath();
  ctx.arc(72, -22, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#173f45';
  ctx.beginPath();
  ctx.ellipse(0, 0, 54, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0c2e34';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 38, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,235,240,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -2, 52, 31, 0, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
}

// Digits share one advance so the readout never shivers.
function drawTabular(text, x, y, font, color) {
  ctx.font = font;
  ctx.textAlign = 'left';
  const w0 = ctx.measureText('0').width;
  let total = 0;
  for (const ch of text) total += /\d/.test(ch) ? w0 : ctx.measureText(ch).width;
  let cx = x;
  ctx.fillStyle = color;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += /\d/.test(ch) ? w0 : ctx.measureText(ch).width;
  }
}

function draw(p) {
  const q = p * p * (3 - 2 * p);
  const lineY = LINE_START + (LINE_END - LINE_START) * q;
  const dip = Math.round(((LINE_START - lineY) / (LINE_START - LINE_END)) * DIP_MAX);

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(S, S);

  // Sky and sun.
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#9ccadd');
  sky.addColorStop(0.72, '#dcedea');
  sky.addColorStop(1, '#f6e8c4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, HORIZON + 1);
  const sg = ctx.createRadialGradient(880, 262, 10, 880, 262, 130);
  sg.addColorStop(0, 'rgba(255,240,205,0.55)');
  sg.addColorStop(1, 'rgba(255,240,205,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(750, 132, 260, 260);
  ctx.beginPath();
  ctx.arc(880, 262, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#fff4d6';
  ctx.fill();

  // Birds.
  ctx.strokeStyle = '#4a6a76';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  birds.forEach(([bx, by, bw]) => {
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2, by + 4);
    ctx.quadraticCurveTo(bx - bw / 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + bw / 4, by - 4, bx + bw / 2, by + 4);
    ctx.stroke();
  });

  // Island and lighthouse on the horizon.
  ctx.fillStyle = '#33505e';
  ctx.beginPath();
  ctx.moveTo(ISLAND[0][0], ISLAND[0][1]);
  for (let i = 1; i < ISLAND.length; i++) ctx.lineTo(ISLAND[i][0], ISLAND[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#243a44';
  ctx.fillRect(605, 236, 14, 36);
  ctx.beginPath();
  ctx.moveTo(603, 236);
  ctx.lineTo(621, 236);
  ctx.lineTo(612, 226);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(612, 243, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd9a0';
  ctx.fill();

  // Sea seen from above, with sun glitter.
  const sea = ctx.createLinearGradient(0, HORIZON, 0, 720);
  sea.addColorStop(0, '#9fc6cf');
  sea.addColorStop(1, '#33798e');
  ctx.fillStyle = sea;
  ctx.fillRect(0, HORIZON, 1280, 720 - HORIZON);
  ctx.fillStyle = 'rgba(255,246,220,1)';
  glitter.forEach((g) => {
    ctx.globalAlpha = g.a;
    ctx.fillRect(g.x, g.y, g.w, 2);
  });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON);
  ctx.lineTo(1280, HORIZON);
  ctx.stroke();

  // Everything under the meniscus.
  ctx.save();
  ctx.clip(underwaterPath(lineY));
  const wg = ctx.createLinearGradient(0, lineY, 0, 720);
  wg.addColorStop(0, '#2fb9cd');
  wg.addColorStop(0.45, '#0e5d7e');
  wg.addColorStop(1, '#051f36');
  ctx.fillStyle = wg;
  ctx.fillRect(0, lineY - 20, 1280, 744 - lineY + 20);

  // God rays leaning away from the sun.
  rays.forEach(([rx, rw, ra]) => {
    ctx.fillStyle = `rgba(255,255,255,${ra})`;
    ctx.beginPath();
    ctx.moveTo(rx - rw / 2, lineY + 4);
    ctx.lineTo(rx + rw / 2, lineY + 4);
    ctx.lineTo(rx + rw / 2 - 80, 720);
    ctx.lineTo(rx - rw / 2 - 80, 720);
    ctx.closePath();
    ctx.fill();
  });

  // The underside of the surface as a mirror band.
  const band = ctx.createLinearGradient(0, lineY, 0, lineY + MIRROR_H);
  band.addColorStop(0, 'rgba(224,242,246,0.62)');
  band.addColorStop(0.5, 'rgba(180,226,234,0.30)');
  band.addColorStop(1, 'rgba(160,215,224,0.05)');
  ctx.fillStyle = band;
  ctx.fillRect(0, lineY, 1280, MIRROR_H);
  ctx.fillStyle = 'rgba(29,58,70,0.30)';
  ctx.beginPath();
  ISLAND.forEach(([ix, iy], i) => {
    const ry = lineYAt(lineY, ix) + (HORIZON - iy) * 0.82;
    if (i === 0) ctx.moveTo(ix, ry);
    else ctx.lineTo(ix, ry);
  });
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(29,58,70,0.34)';
  ctx.fillRect(605, lineYAt(lineY, 612), 14, 26);
  ctx.fillStyle = 'rgba(255,233,196,0.32)';
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(856 + (i % 2) * 14, lineYAt(lineY, 870) + 6 + i * 11, 18 - (i % 3) * 4, 3);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const ry = lineY + 14 + i * 17;
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 32) {
      const yy = ry + Math.sin(x * 0.02 + i * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Rocks and kelp.
  ctx.fillStyle = '#051d2c';
  ctx.beginPath();
  ctx.ellipse(350, 726, 120, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#07283a';
  ctx.beginPath();
  ctx.ellipse(540, 734, 92, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#051d2c';
  ctx.beginPath();
  ctx.ellipse(1050, 730, 150, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0d3d33';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  [
    [300, 566, 26],
    [356, 592, -22],
    [1076, 580, 30],
  ].forEach(([kx, ky, ksw]) => {
    ctx.beginPath();
    ctx.moveTo(kx, 722);
    ctx.quadraticCurveTo(kx + ksw * 0.4, 660, kx + ksw, ky);
    ctx.stroke();
    ctx.fillStyle = 'rgba(16,74,58,0.9)';
    for (let i = 1; i <= 4; i++) {
      const u = i / 4;
      const lx = kx + ksw * (0.4 * (1 - u) * u * 2 + u * u);
      const ly = 722 + (ky - 722) * u;
      ctx.beginPath();
      ctx.ellipse(lx + 8, ly, 13, 6, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Fish.
  ctx.fillStyle = '#0a2c3e';
  fishP.forEach(([fx, fy, fs]) => {
    ctx.beginPath();
    ctx.ellipse(fx, fy, fs, fs * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - fs, fy);
    ctx.lineTo(fx - fs - 8, fy - 6);
    ctx.lineTo(fx - fs - 8, fy + 6);
    ctx.closePath();
    ctx.fill();
  });

  drawTurtle();

  // Bubbles rising toward the surface.
  ctx.strokeStyle = 'rgba(220,245,248,0.4)';
  ctx.lineWidth = 1.5;
  bubbles.forEach(([bx, by, br]) => {
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();

  // The waterline itself: glow stroke, then the bright meniscus.
  ctx.beginPath();
  ctx.moveTo(0, lineYAt(lineY, 0));
  ctx.quadraticCurveTo(640, lineY - 16, 1280, lineYAt(lineY, 1280));
  ctx.strokeStyle = 'rgba(230,250,250,0.30)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(230,250,250,0.95)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Housing vignette and bezel ring at the corners.
  const v = ctx.createRadialGradient(640, 360, 300, 640, 360, 760);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(3,12,18,0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = 'rgba(10,22,28,0.45)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(640, 360, 700, 0, Math.PI * 2);
  ctx.stroke();

  // Dip readout: derived from the waterline the frame shows.
  const label = dip < 1 ? 'PORT DRY' : dip >= DIP_MAX - 1 ? 'OVER-UNDER' : 'LINE RISING';
  ctx.fillStyle = 'rgba(4,24,38,0.85)';
  ctx.beginPath();
  ctx.roundRect(930, 56, 306, 42, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,245,248,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawTabular(
    `DIP ${String(dip).padStart(3, '0')} CM · ${label}`,
    952,
    83,
    '600 15px Inter, sans-serif',
    '#dff4f8'
  );
  ctx.restore();
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

let lastP = -1;
function tick() {
  const p = progress();
  if (p !== lastP) {
    lastP = p;
    draw(p);
  }
}

window.addEventListener('scroll', tick, { passive: true });
window.addEventListener('resize', () => {
  size();
  tick();
});
document.fonts.ready.then(tick);
size();
tick();
