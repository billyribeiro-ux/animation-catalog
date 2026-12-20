/**
 * Crevasse ladder crossing. The alpine scene is a pure function of scroll progress:
 * at the top of the page the aluminum ladder is bridged over the gash with the party at
 * the rim, mid-scroll a climber is out on the rungs with the rails flexing under the
 * load, and at the end the climber stands on the far side with the rope coiled and the
 * route running on toward the seracs.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;   // scroll track height, in viewport heights
const LADDER_X0 = 520;  // near end of the ladder, design units on a 1280 x 720 stage
const LADDER_X1 = 1120; // far end of the ladder
const RIM_Y = 470;      // snowfield rim on both sides of the gash
const RUNGS = 11;       // rungs in the ladder
const SAG_BASE = 6;     // unloaded flex at midspan, design px
const SAG_LOAD = 32;    // extra flex directly under the climber, design px
const WALK_X0 = 566;    // walking line starts here
const WALK_X1 = 1087;   // walking line ends here
const CROSS_IN = 0.16;  // progress when the climber steps onto the ladder
const CROSS_OUT = 0.84; // progress when the climber steps off on the far side
const SPAN_M = 14;      // ladder span in metres, shown by the readout
const FIGURE = 3.0;     // scale of the climber
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const readoutEl = document.querySelector('[data-readout]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));

let dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(2, Math.round(window.innerWidth * dpr));
  canvas.height = Math.max(2, Math.round(window.innerHeight * dpr));
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max <= 0 ? 1 : clamp01(window.scrollY / max);
}

function line(x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

// Deterministic scenery, laid out once in design units.
let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const SERACS = [];
for (let x = -40; x < 1320; ) {
  const w = 130 + rnd() * 190;
  const top = 40 + rnd() * 160;
  SERACS.push([
    [x, 434],
    [x + w * (0.12 + rnd() * 0.14), top + 36 + rnd() * 40],
    [x + w * (0.34 + rnd() * 0.2), top + rnd() * 26],
    [x + w * (0.6 + rnd() * 0.16), top + 20 + rnd() * 36],
    [x + w * 0.94, 434],
  ]);
  x += w * (0.52 + rnd() * 0.26);
}
const FLECKS = [];
for (let i = 0; i < 42; i++) FLECKS.push([rnd() * 1280, rnd() * 420, 0.6 + rnd() * 1.5, 0.25 + rnd() * 0.35]);
const SASTRUGI = [];
for (let i = 0; i < 7; i++) {
  SASTRUGI.push([20 + rnd() * 240, 490 + rnd() * 200, 80 + rnd() * 130, 6 + rnd() * 10, 1]);
}
for (let i = 0; i < 3; i++) {
  SASTRUGI.push([1095 + rnd() * 55, 490 + rnd() * 180, 45 + rnd() * 70, 5 + rnd() * 8, 0]);
}

function sagAt(x, cx, loaded) {
  const t = clamp01((x - LADDER_X0) / (LADDER_X1 - LADDER_X0));
  const bow = Math.sin(Math.PI * t);
  const g = loaded ? Math.exp(-(((x - cx) / 95) ** 2)) : 0;
  return bow * (SAG_BASE + SAG_LOAD * g);
}

const railY = (x, cx, loaded) => RIM_Y - 7 + sagAt(x, cx, loaded);

function head(x, y, r) {
  ctx.fillStyle = '#e0aa80';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2f4f6';
  ctx.beginPath();
  ctx.arc(x, y - r * 0.18, r, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#22303c';
  ctx.fillRect(x - r * 0.7, y - r * 0.26, r * 1.5, r * 0.44);
}

function standCheck(x, g) {
  const s = FIGURE;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#33404d';
  ctx.lineWidth = 7 * s;
  line(x - 8 * s, g - 6 * s, x - 5 * s, g - 30 * s);
  line(x - 5 * s, g - 30 * s, x - 3 * s, g - 56 * s);
  line(x + 6 * s, g - 6 * s, x + 3 * s, g - 30 * s);
  line(x + 3 * s, g - 30 * s, x + 1 * s, g - 56 * s);
  ctx.fillStyle = '#232a33';
  ctx.fillRect(x - 16 * s, g - 7 * s, 12 * s, 7 * s);
  ctx.fillRect(x + 2 * s, g - 7 * s, 12 * s, 7 * s);
  ctx.fillStyle = '#3d4854';
  ctx.beginPath();
  ctx.roundRect(x - 20 * s, g - 82 * s, 14 * s, 30 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = '#d6452e';
  ctx.lineWidth = 15 * s;
  line(x - 3 * s, g - 56 * s, x + 2 * s, g - 86 * s);
  ctx.lineWidth = 6 * s;
  line(x + 2 * s, g - 82 * s, x + 14 * s, g - 64 * s);
  line(x + 14 * s, g - 64 * s, x + 24 * s, g - 52 * s);
  ctx.fillStyle = '#22303c';
  ctx.beginPath();
  ctx.arc(x + 25 * s, g - 51 * s, 3.2 * s, 0, Math.PI * 2);
  ctx.fill();
  head(x + 4 * s, g - 96 * s, 8.2 * s);
}

function crawl(cx, ry) {
  const s = FIGURE;
  ctx.lineCap = 'round';
  const hipX = cx - 24 * s;
  const hipY = ry - 13 * s;
  const shX = cx + 8 * s;
  const shY = ry - 20 * s;
  ctx.strokeStyle = '#33404d';
  ctx.lineWidth = 6.5 * s;
  line(hipX, hipY, cx - 42 * s, ry - 15 * s);
  line(cx - 42 * s, ry - 15 * s, cx - 55 * s, ry - 4 * s);
  line(hipX, hipY, cx - 12 * s, ry - 6 * s);
  ctx.fillStyle = '#232a33';
  ctx.fillRect(cx - 61 * s, ry - 8 * s, 13 * s, 6 * s);
  ctx.fillRect(cx - 17 * s, ry - 8 * s, 12 * s, 6 * s);
  ctx.strokeStyle = '#d6452e';
  ctx.lineWidth = 14 * s;
  line(hipX, hipY, shX, shY);
  ctx.fillStyle = '#3d4854';
  ctx.beginPath();
  ctx.roundRect(cx - 14 * s, ry - 36 * s, 24 * s, 14 * s, 5 * s);
  ctx.fill();
  ctx.lineWidth = 5.5 * s;
  line(shX, shY, cx + 24 * s, ry - 9 * s);
  ctx.strokeStyle = '#b93a24';
  line(shX, shY + 3 * s, cx + 16 * s, ry - 7 * s);
  ctx.fillStyle = '#22303c';
  ctx.beginPath();
  ctx.arc(cx + 26 * s, ry - 8 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  head(cx + 16 * s, ry - 19 * s, 7.4 * s);
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = 2.2;
  line(cx, ry - 8 * s, cx, ry + 2 * s);
}

function standFar(x, g, arrive) {
  const s = FIGURE;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#33404d';
  ctx.lineWidth = 7 * s;
  line(x - 7 * s, g - 6 * s, x - 4 * s, g - 30 * s);
  line(x - 4 * s, g - 30 * s, x - 2 * s, g - 56 * s);
  line(x + 7 * s, g - 6 * s, x + 4 * s, g - 30 * s);
  line(x + 4 * s, g - 30 * s, x + 2 * s, g - 56 * s);
  ctx.fillStyle = '#232a33';
  ctx.fillRect(x - 15 * s, g - 7 * s, 12 * s, 7 * s);
  ctx.fillRect(x + 3 * s, g - 7 * s, 12 * s, 7 * s);
  ctx.fillStyle = '#3d4854';
  ctx.beginPath();
  ctx.roundRect(x - 19 * s, g - 82 * s, 14 * s, 30 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = '#d6452e';
  ctx.lineWidth = 15 * s;
  line(x - 2 * s, g - 56 * s, x + 3 * s, g - 86 * s);
  ctx.lineWidth = 6 * s;
  line(x + 3 * s, g - 82 * s, x + 13 * s, g - 42 * s);
  line(x + 3 * s, g - 82 * s, x + 22 * s, g - 58 * s);
  ctx.strokeStyle = '#5d6873';
  ctx.lineWidth = 3.4 * s;
  line(x + 22 * s, g - 58 * s, x + 26 * s, g - 4 * s);
  line(x + 18 * s, g - 60 * s, x + 34 * s, g - 56 * s);
  head(x + 5 * s, g - 96 * s, 8.2 * s);
  const k = (0.35 + 0.65 * arrive) * s;
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = arrive;
    ctx.beginPath();
    ctx.ellipse(x - 9 * s, g - 6 * s - i * 2.2 * s, (12 - i * 3.2) * k, (5.5 - i * 1.4) * k, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawScene(p) {
  ctx.setTransform((dpr * window.innerWidth) / 1280, 0, 0, (dpr * window.innerHeight) / 720, 0, 0);
  const onLadder = p >= CROSS_IN && p < CROSS_OUT;
  const q = clamp01((p - CROSS_IN) / (CROSS_OUT - CROSS_IN));
  const cx = WALK_X0 + q * (WALK_X1 - WALK_X0);
  const arrive = clamp01((p - CROSS_OUT) / (1 - CROSS_OUT));
  const farX = 1132 + arrive * 22;

  // Sky with a low warm band at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, 434);
  sky.addColorStop(0, '#7fa7c9');
  sky.addColorStop(0.6, '#c6dce9');
  sky.addColorStop(1, '#f2e4cf');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 434);

  // Seracs: faceted ice towers along the horizon.
  for (const pts of SERACS) {
    ctx.fillStyle = '#eaf2f8';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#bdd2e4';
    ctx.beginPath();
    ctx.moveTo(pts[2][0], pts[2][1]);
    ctx.lineTo(pts[3][0], pts[3][1]);
    ctx.lineTo(pts[4][0], pts[4][1]);
    ctx.lineTo(pts[4][0], 434);
    ctx.lineTo(pts[2][0], 434);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 182, 210, 0.5)';
    ctx.lineWidth = 1.5;
    line(pts[2][0], pts[2][1], pts[2][0] + 8, 434);
  }
  const haze = ctx.createLinearGradient(0, 300, 0, 434);
  haze.addColorStop(0, 'rgba(230, 238, 244, 0)');
  haze.addColorStop(1, 'rgba(238, 240, 240, 0.75)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 300, 1280, 134);

  // Distant snow plain between the seracs and the rim.
  ctx.fillStyle = '#e4ecf3';
  ctx.fillRect(0, 434, 1280, 36);

  // The crevasse: a narrowing slot of impossible blue.
  const depth = ctx.createLinearGradient(0, 470, 0, 720);
  depth.addColorStop(0, '#6ea6df');
  depth.addColorStop(0.3, '#3b6cc0');
  depth.addColorStop(0.62, '#1a3f96');
  depth.addColorStop(1, '#071a4e');
  ctx.fillStyle = depth;
  ctx.beginPath();
  ctx.moveTo(548, 470);
  ctx.lineTo(596, 720);
  ctx.lineTo(1032, 720);
  ctx.lineTo(1080, 470);
  ctx.closePath();
  ctx.fill();
  const glowDeep = ctx.createRadialGradient(814, 690, 10, 814, 690, 250);
  glowDeep.addColorStop(0, 'rgba(46, 104, 205, 0.42)');
  glowDeep.addColorStop(1, 'rgba(46, 104, 205, 0)');
  ctx.fillStyle = glowDeep;
  ctx.fillRect(566, 500, 500, 220);
  ctx.strokeStyle = 'rgba(8, 24, 72, 0.35)';
  ctx.lineWidth = 2;
  for (const [y0, dip] of [[524, 16], [574, 22], [628, 26]]) {
    ctx.beginPath();
    ctx.moveTo(566, y0);
    ctx.quadraticCurveTo(814, y0 + dip, 1062, y0 - 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(3, 10, 34, 0.55)';
  ctx.beginPath();
  ctx.moveTo(1066, 470);
  ctx.lineTo(1032, 720);
  ctx.lineTo(1008, 720);
  ctx.lineTo(1044, 470);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(152, 192, 235, 0.3)';
  ctx.beginPath();
  ctx.moveTo(556, 470);
  ctx.lineTo(596, 720);
  ctx.lineTo(620, 720);
  ctx.lineTo(580, 470);
  ctx.closePath();
  ctx.fill();

  // Snowfields either side of the gash.
  const nearField = ctx.createLinearGradient(0, 470, 0, 720);
  nearField.addColorStop(0, '#f2f6f9');
  nearField.addColorStop(1, '#dfe8f0');
  ctx.fillStyle = nearField;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(548, 470);
  ctx.lineTo(596, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  const farField = ctx.createLinearGradient(0, 470, 0, 720);
  farField.addColorStop(0, '#eef3f7');
  farField.addColorStop(1, '#e2eaf2');
  ctx.fillStyle = farField;
  ctx.beginPath();
  ctx.moveTo(1080, 470);
  ctx.lineTo(1280, 470);
  ctx.lineTo(1280, 720);
  ctx.lineTo(1032, 720);
  ctx.closePath();
  ctx.fill();

  // Wind-carved snow and blue shadow pooled at the lips.
  ctx.strokeStyle = 'rgba(178, 198, 218, 0.6)';
  ctx.lineWidth = 2;
  for (const [sx, sy, sw, sh, echo] of SASTRUGI) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + sw * 0.5, sy - sh, sx + sw, sy + 2);
    ctx.stroke();
    if (!echo) continue;
    ctx.beginPath();
    ctx.moveTo(sx + 150, sy + 26);
    ctx.quadraticCurveTo(sx + 150 + sw * 0.4, sy + 26 - sh * 0.7, sx + 150 + sw * 0.6, sy + 26);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(96, 140, 196, 0.22)';
  ctx.beginPath();
  ctx.ellipse(576, 482, 112, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1052, 482, 102, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b8f96';
  ctx.beginPath();
  ctx.arc(486, 486, 5, 0, Math.PI * 2);
  ctx.arc(512, 494, 3.5, 0, Math.PI * 2);
  ctx.arc(1150, 500, 4, 0, Math.PI * 2);
  ctx.fill();

  // Snow lips overhanging the slot.
  ctx.strokeStyle = '#f8fbfd';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(542, 470);
  ctx.lineTo(590, 718);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1086, 470);
  ctx.lineTo(1038, 718);
  ctx.stroke();
  ctx.fillStyle = '#eef5fa';
  for (const [lx, ly, w, h] of [[560, 486, 18, 14], [586, 560, 15, 12], [1064, 502, 16, 13], [1052, 590, 14, 11]]) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + w, ly + 4);
    ctx.lineTo(lx + 4, ly + h);
    ctx.closePath();
    ctx.fill();
  }

  // The crossing rope: rigged across, tied to the climber, finally coiled.
  const coilX = farX - 9 * FIGURE;
  const ropeEndX = p >= CROSS_OUT ? coilX : 1090;
  const ropeEndY = p >= CROSS_OUT ? 461 : 464;
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(504, 464);
  ctx.quadraticCurveTo((504 + ropeEndX) / 2, 492 + (onLadder ? 6 : 0), ropeEndX, ropeEndY);
  ctx.stroke();
  ctx.strokeStyle = '#6a7480';
  ctx.lineWidth = 3;
  line(500, 470, 506, 452);
  line(1084, 470, 1090, 452);

  // The aluminum ladder, flexing under the climber.
  for (const [off, col, wid] of [[-7, '#aeb9c3', 8], [7, '#96a2ad', 8], [-4, '#8d99a4', 2.4]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = wid;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = LADDER_X0 + t * (LADDER_X1 - LADDER_X0);
      const y = RIM_Y + off + sagAt(x, cx, onLadder);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < RUNGS; i++) {
    const x = LADDER_X0 + ((i + 0.6) / RUNGS) * (LADDER_X1 - LADDER_X0);
    const sag = sagAt(x, cx, onLadder);
    ctx.strokeStyle = '#cfd6dc';
    ctx.lineWidth = 6.5;
    line(x, RIM_Y - 9 + sag, x, RIM_Y + 9 + sag);
    ctx.strokeStyle = '#7d8a94';
    ctx.lineWidth = 2.2;
    line(x + 3.4, RIM_Y - 9 + sag, x + 3.4, RIM_Y + 9 + sag);
  }
  ctx.fillStyle = '#8d99a4';
  ctx.fillRect(LADDER_X0 - 4, RIM_Y - 16, 8, 32);
  ctx.fillRect(LADDER_X1 - 4, RIM_Y - 16, 8, 32);

  // Route wands beyond the far rim.
  for (const [wx, wh, fs] of [[1230, 66, 16], [1262, 50, 13]]) {
    ctx.strokeStyle = '#7a6a52';
    ctx.lineWidth = 3;
    line(wx, 470, wx, 470 - wh);
    ctx.fillStyle = '#e0762e';
    ctx.beginPath();
    ctx.moveTo(wx, 470 - wh);
    ctx.lineTo(wx + fs, 470 - wh + 6);
    ctx.lineTo(wx, 470 - wh + 12);
    ctx.closePath();
    ctx.fill();
  }

  // The climber: at the rim, out on the rungs, then on the far side.
  if (p < CROSS_IN) {
    standCheck(552 + clamp01(p / CROSS_IN) * 14, 470);
  } else if (p < CROSS_OUT) {
    crawl(cx, railY(cx, cx, true));
  } else {
    standFar(farX, 470, arrive);
  }

  // Wind flecks.
  ctx.fillStyle = '#ffffff';
  for (const [fx, fy, fr, fa] of FLECKS) {
    ctx.globalAlpha = fa;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Readouts, derived from the same values that place the climber.
  if (p < CROSS_IN) {
    statusEl.textContent = 'Ladder set';
    readoutEl.textContent = `0.0 m of ${SPAN_M}`;
  } else if (p < CROSS_OUT) {
    statusEl.textContent = 'Crossing';
    readoutEl.textContent = `${(q * SPAN_M).toFixed(1)} m of ${SPAN_M}`;
  } else {
    statusEl.textContent = 'Far side · coiled';
    readoutEl.textContent = `${SPAN_M.toFixed(1)} m — clear`;
  }
  pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fillEl.style.transform = `scaleX(${p})`;
}

let last = -1;
function frame() {
  const p = progress();
  if (p !== last) {
    drawScene(p);
    last = p;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  resize();
  last = -1;
});
resize();
requestAnimationFrame(frame);
