/**
 * Concert hall sightline study, drawn on canvas as a pure function of scroll progress.
 * The house fills row by row while a fan of sightline cones from the stage tests each
 * row of seats: a cone is red while the line from the stage grazes a filled head in
 * front of its seat, and turns green once the rake lifts the floor enough to clear it.
 * At the end of the scroll the house is full, every cone is green and the conductor
 * holds his bow.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;   // scroll track height, in viewport heights
const ROWS = 7;         // rows of seats in the section
const ROW_X0 = 400;     // first row, design units on a 1280 x 720 stage
const ROW_DX = 105;     // distance between rows
const FLOOR_Y = 692;    // flat floor line of the stalls
const RAKE_RISE = 46;   // design px each row lifts at the full rake
const RAKE_BY = 0.8;    // scroll progress at which the rake is fully corrected
const FILL_START = 5;   // rows already seated when the page opens
const HEAD_DROP = 110;  // seated head centre above its step
const HEAD_R = 12;      // head radius
const FOCUS = { x: 205, y: 547 }; // the sight point: the cellist's head on stage
const BLOCK_MARGIN = 2; // clearance in design px a sightline needs over a head
const BOW_AT = 0.84;    // progress when the conductor starts to bow
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const seatedEl = document.querySelector('[data-seated]');
const blockedEl = document.querySelector('[data-blocked]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const CLOTH = ['#a85656', '#54809a', '#c09a58', '#689a5e', '#9670aa', '#b87c44', '#54788c', '#a84450'];
const SKIN = ['#d9a67a', '#c98d62', '#e0b48c', '#b97f58', '#d3a075', '#c2885e', '#e6bd96', '#cd9268'];
const SEAT_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function line(x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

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

function seatedFigure(x, sy, i) {
  // shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 8, sy + 4, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // stall seat back
  ctx.fillStyle = '#8a3644';
  ctx.beginPath();
  ctx.roundRect(x - 22, sy - 54, 44, 50, 7);
  ctx.fill();
  // legs: thigh forward over the tread, shin down the riser face
  ctx.strokeStyle = '#241a20';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  line(x + 6, sy - 32, x + 34, sy - 28);
  line(x + 34, sy - 28, x + 31, sy + 19);
  line(x + 31, sy + 19, x + 42, sy + 20);
  // torso and arm in brighter cloth
  ctx.strokeStyle = CLOTH[i % CLOTH.length];
  ctx.lineWidth = 23;
  line(x - 4, sy - 42, x - 3, sy - 100);
  ctx.lineWidth = 12;
  line(x - 3, sy - 92, x + 18, sy - 58);
  // head
  const hy = sy - HEAD_DROP;
  ctx.fillStyle = SKIN[i % SKIN.length];
  ctx.beginPath();
  ctx.arc(x + 1, hy, HEAD_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1216';
  ctx.beginPath();
  ctx.arc(x + 1, hy - 2, HEAD_R, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();
}

function conductor(bow) {
  const px = 95;
  const py = 604;
  const k = 2.35;
  const hipX = px;
  const hipY = py - 40 * k;
  const a = bow * 0.72;
  const shX = hipX + Math.sin(a) * 40 * k;
  const shY = hipY - Math.cos(a) * 40 * k;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#15151d';
  ctx.lineWidth = 17;
  line(hipX - 5, hipY, px - 18, py);
  line(hipX + 5, hipY, px + 18, py);
  ctx.strokeStyle = '#101018';
  ctx.lineWidth = 32;
  line(hipX, hipY + 19, hipX + Math.sin(a) * 52, hipY + 19 - Math.cos(a) * 52);
  ctx.strokeStyle = '#181822';
  ctx.lineWidth = 34;
  line(hipX, hipY, shX, shY);
  const hx1 = hipX + Math.sin(a) * 46 * k - 14 * k * (1 - bow);
  const hy1 = hipY - Math.cos(a) * 46 * k - 18 * k * (1 - bow);
  const hx2 = hipX + Math.sin(a) * 44 * k + 16 * k * (1 - bow) + 10 * k * bow;
  const hy2 = hipY - Math.cos(a) * 44 * k + 6 * k * (1 - bow) + 4 * k * bow;
  ctx.lineWidth = 12;
  line(shX, shY, hx1, hy1);
  line(shX, shY, hx2, hy2);
  const dx = hx2 - shX;
  const dy = hy2 - shY;
  const dl = Math.hypot(dx, dy) || 1;
  ctx.strokeStyle = '#e8dcc8';
  ctx.lineWidth = 4.2;
  line(hx2, hy2, hx2 + (dx / dl) * 38, hy2 + (dy / dl) * 38);
  const hX = shX + Math.sin(a + 0.25) * 35;
  const hY = shY - Math.cos(a + 0.25) * 35;
  ctx.fillStyle = '#e0aa80';
  ctx.beginPath();
  ctx.arc(hX, hY, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8d8de';
  ctx.beginPath();
  ctx.arc(hX, hY - 5, 18, Math.PI, Math.PI * 2);
  ctx.fill();
}

function cellist() {
  const fx = FOCUS.x;
  const fy = FOCUS.y;
  // chair
  ctx.fillStyle = '#241318';
  ctx.fillRect(fx - 21, fy + 42, 45, 7);
  ctx.fillRect(fx - 18, fy + 49, 5, 32);
  ctx.fillRect(fx + 16, fy + 49, 5, 32);
  // body leaning into the cello
  ctx.strokeStyle = '#2a2028';
  ctx.lineWidth = 21;
  ctx.lineCap = 'round';
  line(fx - 7, fy + 73, fx + 3, fy + 21);
  // cello
  ctx.fillStyle = '#7a4a26';
  ctx.beginPath();
  ctx.ellipse(fx + 12, fy + 24, 23, 33, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2a14';
  ctx.lineWidth = 7;
  line(fx + 19, fy - 3, fx + 38, fy - 80);
  ctx.fillStyle = '#2a180c';
  ctx.beginPath();
  ctx.arc(fx + 7, fy + 21, 2.8, 0, Math.PI * 2);
  ctx.arc(fx + 17, fy + 28, 2.8, 0, Math.PI * 2);
  ctx.fill();
  // bow arm and bow
  ctx.strokeStyle = '#2a2028';
  ctx.lineWidth = 9;
  line(fx, fy + 31, fx - 28, fy - 3);
  ctx.strokeStyle = '#c9b8a0';
  ctx.lineWidth = 3.5;
  line(fx - 35, fy - 10, fx + 42, fy + 10);
  // head, the sight point of the whole study
  ctx.fillStyle = '#d9a67a';
  ctx.beginPath();
  ctx.arc(fx, fy, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath();
  ctx.arc(fx, fy - 2, 15, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 230, 216, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(fx, fy, 8, 0, Math.PI * 2);
  ctx.stroke();
}

function drawScene(p) {
  ctx.setTransform((dpr * window.innerWidth) / 1280, 0, 0, (dpr * window.innerHeight) / 720, 0, 0);
  const rakeF = Math.min(1, p / RAKE_BY);
  const fillRows = Math.min(ROWS, FILL_START + Math.round(p * (ROWS - FILL_START)));
  const bow = clamp01((p - BOW_AT) / (1 - BOW_AT));

  const xs = [];
  const stepY = [];
  const hc = [];
  const htop = [];
  for (let i = 0; i < ROWS; i++) {
    const x = ROW_X0 + ROW_DX * i;
    const sy = FLOOR_Y - RAKE_RISE * rakeF * i;
    xs.push(x);
    stepY.push(sy);
    hc.push(sy - HEAD_DROP);
    htop.push(sy - HEAD_DROP - HEAD_R);
  }

  // Honest sightline test: a cone is blocked while a filled head in front of the seat
  // stands above the line from the stage to that row's head.
  const blocked = [];
  let blockedCount = 0;
  for (let i = 0; i < fillRows; i++) {
    let b = false;
    for (let j = 0; j < i; j++) {
      const lineY = FOCUS.y + ((hc[i] - FOCUS.y) * (xs[j] - FOCUS.x)) / (xs[i] - FOCUS.x);
      if (htop[j] < lineY + BLOCK_MARGIN) {
        b = true;
        break;
      }
    }
    blocked.push(b);
    if (b) blockedCount++;
  }

  // Hall air: walls lifted bright enough that the rows read without a zoom.
  const wall = ctx.createLinearGradient(0, 0, 0, 720);
  wall.addColorStop(0, '#46202e');
  wall.addColorStop(1, '#2a1420');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1280, 720);

  // Ceiling line, acoustic panels and the balcony front with warm house lights.
  ctx.fillStyle = '#6a4634';
  ctx.fillRect(0, 90, 1280, 3);
  for (let k = 0; k < 6; k++) {
    const px2 = 408 + k * 108;
    ctx.fillStyle = '#3c2028';
    ctx.strokeStyle = 'rgba(240, 214, 170, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px2, 44);
    ctx.lineTo(px2 + 56, 18);
    ctx.lineTo(px2 + 78, 26);
    ctx.lineTo(px2 + 22, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#4a2830';
  ctx.fillRect(378, 58, 902, 32);
  ctx.strokeStyle = 'rgba(216, 162, 74, 0.35)';
  ctx.lineWidth = 2;
  line(378, 58, 1280, 58);
  ctx.strokeStyle = 'rgba(122, 82, 64, 0.7)';
  ctx.lineWidth = 2;
  for (let bx = 402; bx <= 1272; bx += 24) line(bx, 64, bx, 86);
  for (let lx = 424; lx <= 1200; lx += 96) {
    const glow = ctx.createRadialGradient(lx, 52, 2, lx, 52, 16);
    glow.addColorStop(0, 'rgba(255, 214, 150, 0.75)');
    glow.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 16, 36, 32, 32);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(lx, 52, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Back wall of the house with its plaque and sconces.
  ctx.fillStyle = '#3c1c26';
  ctx.fillRect(1080, 96, 200, 624);
  ctx.strokeStyle = 'rgba(122, 82, 64, 0.5)';
  ctx.lineWidth = 2;
  for (const wx of [1135, 1195, 1252]) line(wx, 100, wx, 640);
  ctx.fillStyle = '#4a2830';
  ctx.fillRect(1118, 344, 134, 46);
  ctx.strokeStyle = 'rgba(216, 162, 74, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(1118, 344, 134, 46);
  ctx.fillStyle = '#c9a27a';
  ctx.font = '600 16px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GRÜNAU SAAL', 1185, 367);
  for (const sx of [1115, 1252]) {
    const glow = ctx.createRadialGradient(sx, 298, 2, sx, 298, 26);
    glow.addColorStop(0, 'rgba(255, 214, 150, 0.85)');
    glow.addColorStop(1, 'rgba(255, 214, 150, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 26, 272, 52, 52);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(sx, 298, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stage shell: wood panelling and angled reflector boards over the performers.
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#3a2011' : '#472815';
    ctx.fillRect(i * 52.3, 96, 52.3, 532);
  }
  for (let i = 0; i < 5; i++) {
    const rx = 42 + i * 62;
    ctx.fillStyle = '#8a6a45';
    ctx.strokeStyle = 'rgba(240, 214, 170, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx, 168);
    ctx.lineTo(rx + 48, 142);
    ctx.lineTo(rx + 62, 154);
    ctx.lineTo(rx + 14, 180);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Proscenium column and the platform.
  ctx.fillStyle = '#4a2a1e';
  ctx.fillRect(366, 96, 12, 532);
  ctx.fillStyle = '#7a4628';
  ctx.fillRect(0, 628, 378, 10);
  ctx.fillStyle = '#45231a';
  ctx.fillRect(0, 638, 378, 54);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fillRect(0, 682, 378, 10);
  // Warm stage light.
  const stageGlow = ctx.createRadialGradient(190, 420, 30, 190, 420, 400);
  stageGlow.addColorStop(0, 'rgba(255, 190, 110, 0.22)');
  stageGlow.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = stageGlow;
  ctx.fillRect(0, 96, 420, 596);

  // The raked stalls floor, lit by the house lights so it reads apart from the hall air.
  ctx.fillStyle = '#4c2434';
  ctx.beginPath();
  ctx.moveTo(378, FLOOR_Y);
  for (let i = 0; i < ROWS; i++) {
    ctx.lineTo(xs[i] - 34, stepY[i]);
    ctx.lineTo(xs[i] + 46, stepY[i]);
  }
  ctx.lineTo(1080, 720);
  ctx.lineTo(378, 720);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7d5240';
  ctx.lineWidth = 3;
  for (let i = 0; i < ROWS; i++) line(xs[i] - 34, stepY[i], xs[i] + 46, stepY[i]);
  ctx.fillStyle = '#b08a72';
  ctx.font = '600 13px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let i = 0; i < ROWS; i++) ctx.fillText(SEAT_LABELS[i], xs[i] + 4, stepY[i] + 19);

  // The fan of sightline cones, under the figures.
  for (let i = 0; i < fillRows; i++) {
    const col = blocked[i] ? '224, 84, 60' : '96, 200, 120';
    ctx.fillStyle = `rgba(${col}, 0.2)`;
    ctx.beginPath();
    ctx.moveTo(FOCUS.x, FOCUS.y);
    ctx.lineTo(xs[i] - 12, hc[i]);
    ctx.lineTo(xs[i] + 12, hc[i]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${col}, 0.75)`;
    ctx.lineWidth = 3;
    line(FOCUS.x, FOCUS.y, xs[i], hc[i]);
    ctx.beginPath();
    ctx.arc(xs[i], hc[i], 19, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Seats and audience: the house fills row by row.
  for (let i = 0; i < ROWS; i++) {
    if (i < fillRows) {
      seatedFigure(xs[i], stepY[i], i);
    } else {
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#6a3040';
      ctx.beginPath();
      ctx.roundRect(xs[i] - 16, stepY[i] - 46, 32, 42, 6);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // The stage: cellist at the sight point, podium and conductor.
  cellist();
  ctx.fillStyle = '#33241c';
  ctx.fillRect(56, 602, 78, 36);
  ctx.fillStyle = '#4a3422';
  ctx.fillRect(56, 602, 78, 6);
  conductor(bow);

  // Readouts, derived from the same values the drawing shows.
  seatedEl.textContent = `${String(fillRows).padStart(2, '0')}/${String(ROWS).padStart(2, '0')}`;
  blockedEl.textContent = String(blockedCount).padStart(2, '0');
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
