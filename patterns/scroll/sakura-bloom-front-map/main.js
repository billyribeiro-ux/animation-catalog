// Blossom front on a paper map of Japan. Scroll advances the isophane front from Kyushu
// north to Hokkaido: coasts flush pink behind it, station seals open as it passes, and the
// dated ticks keep the readout honest. Every mark is a pure function of scroll progress.

// --- Tunables ---------------------------------------------------------------------------------
const FRONT_SOUTH = 66; // map y of the front at scroll 0 (Kyushu)
const FRONT_NORTH = 8; // map y of the front at scroll 1 (past Hokkaido)
const FRONT_SOFT = 5; // map units of soft edge behind the front line
const SEAL_LEAD = 2; // a seal opens when the front is this close, in map units
const MAP_TOP = 4; // map space spans y MAP_TOP..MAP_BOTTOM
const MAP_BOTTOM = 74;
const SEED = 4;
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipA = document.querySelector('[data-chip-a]');
const chipB = document.querySelector('[data-chip-b]');
const fill = document.querySelector('[data-fill]');
const SANS = 'Inter, ui-sans-serif, system-ui, sans-serif';

let W = 1;
let H = 1;
let unit = 1;
let S = 1; // px per 100 map units
let ox = 0;
let oy = 0;
function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.min(1.3, Math.max(0.7, Math.min(W / 1280, H / 720)));
  const panelW = Math.min(W * 0.27, 384);
  const mapX0 = 0.035 * W + panelW + 0.025 * W;
  const mapX1 = W - 0.035 * W;
  const mapY0 = 0.045 * H;
  const mapY1 = 0.95 * H;
  const bw = Math.max(60, mapX1 - mapX0);
  const bh = Math.max(60, mapY1 - mapY0);
  S = (100 * Math.min(bw, bh)) / (MAP_BOTTOM - MAP_TOP);
  ox = mapX0 + (bw - (70 * S) / 100) / 2 - 24 * (S / 100);
  oy = mapY0 + (bh - (70 * S) / 100) / 2 - MAP_TOP * (S / 100);
}
resize();
window.addEventListener('resize', resize);

const X = (mx) => ox + (mx * S) / 100;
const Y = (my) => oy + (my * S) / 100;
const L = (mu) => (mu * S) / 100;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN'];
const CUM = [0, 31, 59, 90, 120, 151, 181];
const ANCHORS = [
  [66, 79], [58, 87], [50, 95], [42, 103], [34, 111], [26, 119], [18, 126], [8, 134],
];
function dateForY(y) {
  let i = 0;
  while (i < ANCHORS.length - 2 && y < ANCHORS[i + 1][0]) i++;
  const t = clamp((ANCHORS[i][0] - y) / (ANCHORS[i][0] - ANCHORS[i + 1][0]), 0, 1);
  const day = Math.round(lerp(ANCHORS[i][1], ANCHORS[i + 1][1], t));
  let m = 0;
  while (m < 5 && day > CUM[m + 1]) m++;
  return `${MONTHS[m]} ${String(day - CUM[m]).padStart(2, '0')}`;
}
const latForY = (y) => 44 - (y - 20) * 0.25;

const HONSHU = [[36, 62], [41, 57], [47, 54], [53, 51], [59, 48], [64, 45], [68, 41], [72, 37], [75, 32], [78, 27], [81, 21]];
const HOKKAIDO = [[73, 17], [78, 9], [84, 11], [85, 16], [80, 20.5], [74, 20.5]];
const STATIONS = [
  ['Kagoshima', 33, 68, 'right'],
  ['Fukuoka', 33.5, 61.5, 'right'],
  ['Kyoto', 52.5, 50.5, 'right'],
  ['Tokyo', 68, 41, 'right'],
  ['Sendai', 76.4, 30.2, 'left'],
  ['Sapporo', 79, 14, 'left'],
];
const ISO = [[58, 'MAR 28'], [50, 'APR 05'], [42, 'APR 13'], [34, 'APR 21'], [26, 'APR 29'], [18, 'MAY 06']];

function inPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// blossom dots: three rows along the Honshu band, fields on Kyushu, Shikoku and Hokkaido
const DOTS = [];
for (let i = 0; i < HONSHU.length - 1; i++) {
  const ax = HONSHU[i][0];
  const ay = HONSHU[i][1];
  const bx = HONSHU[i + 1][0];
  const by = HONSHU[i + 1][1];
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.9);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    for (const off of [-2.3, 0, 2.3]) {
      DOTS.push({
        x: lerp(ax, bx, t) + (rnd() - 0.5) * 1.6,
        y: lerp(ay, by, t) + off + (rnd() - 0.5) * 1.2,
        r: 0.26 + rnd() * 0.22,
        c: rnd() < 0.75 ? '#ef93b4' : '#d86d9d',
      });
    }
  }
}
for (let i = 0; i < 30; i++) {
  const a = rnd() * Math.PI * 2;
  const rr = Math.sqrt(rnd()) * 4.4;
  DOTS.push({ x: 31 + Math.cos(a) * rr, y: 66 + Math.sin(a) * rr * 0.9, r: 0.26 + rnd() * 0.22, c: rnd() < 0.75 ? '#ef93b4' : '#d86d9d' });
}
for (let i = 0; i < 16; i++) {
  const a = rnd() * Math.PI * 2;
  const rr = Math.sqrt(rnd());
  DOTS.push({ x: 47 + Math.cos(a) * 4.2 * rr, y: 58.5 + Math.sin(a) * 2.1 * rr, r: 0.26 + rnd() * 0.22, c: rnd() < 0.75 ? '#ef93b4' : '#d86d9d' });
}
for (let gx = 73.5; gx < 85.5; gx += 1.4) {
  for (let gy = 8.5; gy < 21; gy += 1.4) {
    const jx = gx + (rnd() - 0.5);
    const jy = gy + (rnd() - 0.5);
    if (inPoly(jx, jy, HOKKAIDO)) DOTS.push({ x: jx, y: jy, r: 0.26 + rnd() * 0.22, c: rnd() < 0.75 ? '#ef93b4' : '#d86d9d' });
  }
}
const SEA = Array.from({ length: 42 }, () => ({ u: rnd(), v: rnd() }));

function smoothPath(path, pts) {
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    path.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  path.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
}

function draw(p) {
  ctx.fillStyle = '#efe4cd';
  ctx.fillRect(0, 0, W, H);
  const frontY = FRONT_SOUTH + (FRONT_NORTH - FRONT_SOUTH) * p;

  // sea texture and graticule
  ctx.strokeStyle = 'rgba(140, 118, 86, 0.28)';
  ctx.lineWidth = 1.2;
  for (const d of SEA) {
    const x = X(24 + d.u * 70);
    const y = Y(MAP_TOP + d.v * 70);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 12 * unit, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(122, 104, 76, 0.2)';
  ctx.lineWidth = 1;
  for (const gx of [30, 50, 70, 90]) {
    ctx.beginPath();
    ctx.moveTo(X(gx), Y(MAP_TOP));
    ctx.lineTo(X(gx), Y(MAP_BOTTOM));
    ctx.stroke();
  }

  // latitude ticks and labels on the west edge
  ctx.font = `600 ${Math.round(10 * unit)}px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (const pair of [[20, '44°N'], [40, '39°N'], [60, '34°N']]) {
    ctx.strokeStyle = 'rgba(122, 104, 76, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(X(24) - 12 * unit, Y(pair[0]));
    ctx.lineTo(X(24) - 3, Y(pair[0]));
    ctx.stroke();
    ctx.fillStyle = 'rgba(110, 92, 64, 0.9)';
    ctx.fillText(pair[1], X(24) - 48 * unit, Y(pair[0]) + 3.5);
  }

  // islands: ink coast over paper fill
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const hp = new Path2D();
  smoothPath(hp, HONSHU);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(S / 100, S / 100);
  ctx.strokeStyle = '#4c4232';
  ctx.lineWidth = 7 + 3 / (S / 100);
  ctx.stroke(hp);
  ctx.strokeStyle = '#fffaf0';
  ctx.lineWidth = 7;
  ctx.stroke(hp);
  ctx.restore();
  ctx.fillStyle = '#4c4232';
  ctx.beginPath();
  ctx.arc(X(31), Y(66), L(5.8), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(X(31), Y(66), L(5.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c4232';
  ctx.beginPath();
  ctx.ellipse(X(47), Y(58.5), L(5.6), L(3.1), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.ellipse(X(47), Y(58.5), L(5.1), L(2.6), 0, 0, Math.PI * 2);
  ctx.fill();
  const hk = new Path2D();
  hk.moveTo(HOKKAIDO[0][0], HOKKAIDO[0][1]);
  for (let i = 1; i < HOKKAIDO.length; i++) hk.lineTo(HOKKAIDO[i][0], HOKKAIDO[i][1]);
  hk.closePath();
  ctx.fillStyle = '#fffaf0';
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(S / 100, S / 100);
  ctx.fill(hk);
  ctx.strokeStyle = '#4c4232';
  ctx.lineWidth = 2.5 / (S / 100);
  ctx.stroke(hk);
  ctx.restore();

  // dashed isophanes with their dated ticks
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 1.3;
  ctx.font = `600 ${Math.round(10 * unit)}px ${SANS}`;
  for (const iso of ISO) {
    ctx.strokeStyle = 'rgba(122, 104, 76, 0.5)';
    ctx.beginPath();
    ctx.moveTo(X(24), Y(iso[0]));
    ctx.lineTo(X(94), Y(iso[0]));
    ctx.stroke();
    ctx.fillStyle = 'rgba(110, 92, 64, 0.95)';
    ctx.fillText(iso[1], X(25), Y(iso[0]) - 6);
  }
  ctx.setLineDash([]);

  // soft botanical wash trailing south of the advancing front line
  const fyPx = Y(frontY);
  const washBottom = Math.min(Y(MAP_BOTTOM), fyPx + L(12));
  if (washBottom > fyPx) {
    const wash = ctx.createLinearGradient(0, fyPx, 0, washBottom);
    wash.addColorStop(0, 'rgba(214, 95, 154, 0.22)');
    wash.addColorStop(0.45, 'rgba(239, 147, 180, 0.11)');
    wash.addColorStop(1, 'rgba(239, 147, 180, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(X(24), fyPx, X(94) - X(24), washBottom - fyPx);
  }

  // blossom flush south of the front
  for (const d of DOTS) {
    const a = clamp((d.y - frontY + FRONT_SOFT) / (FRONT_SOFT * 1.6), 0, 1);
    if (a <= 0.02) continue;
    ctx.globalAlpha = a * 0.95;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(X(d.x), Y(d.y), d.r * (S / 100), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // the moving front line with its current date
  ctx.strokeStyle = '#d65f9a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(X(24), Y(frontY));
  ctx.lineTo(X(94), Y(frontY));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(214, 95, 154, 0.85)';
  ctx.lineWidth = 1.5;
  for (let tx = 30; tx <= 90; tx += 10) {
    ctx.beginPath();
    ctx.moveTo(X(tx), Y(frontY) + 3);
    ctx.lineTo(X(tx), Y(frontY) + 9);
    ctx.stroke();
  }
  ctx.fillStyle = '#b04877';
  ctx.font = `700 ${Math.round(12 * unit)}px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText(dateForY(frontY), X(93), Y(frontY) - 8);
  ctx.textAlign = 'left';

  // station seals, opening as the front passes
  ctx.font = `600 ${Math.round(10.5 * unit)}px ${SANS}`;
  for (const st of STATIONS) {
    const open = st[2] >= frontY - SEAL_LEAD;
    const x = X(st[1]);
    const y = Y(st[2]);
    ctx.beginPath();
    ctx.arc(x, y, 7 * unit, 0, Math.PI * 2);
    ctx.fillStyle = open ? '#f4bcd2' : '#fffdf6';
    ctx.fill();
    ctx.lineWidth = open ? 2.2 : 1.4;
    ctx.strokeStyle = open ? '#b04a78' : 'rgba(90, 78, 58, 0.6)';
    ctx.stroke();
    if (open) {
      ctx.fillStyle = '#b04a78';
      ctx.beginPath();
      ctx.arc(x, y, 2.4 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = open ? '#8f3a5e' : '#7d6f56';
    const lw = ctx.measureText(st[0]).width;
    ctx.fillText(st[0], st[3] === 'left' ? x - 13 * unit - lw : x + 13 * unit, y + 4);
  }

  // compass
  const ccx = X(90.5);
  const ccy = Y(12);
  ctx.strokeStyle = 'rgba(122, 104, 76, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(ccx, ccy, 15 * unit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(ccx, ccy + 9 * unit);
  ctx.lineTo(ccx, ccy - 9 * unit);
  ctx.moveTo(ccx, ccy - 9 * unit);
  ctx.lineTo(ccx - 4 * unit, ccy - 3 * unit);
  ctx.moveTo(ccx, ccy - 9 * unit);
  ctx.lineTo(ccx + 4 * unit, ccy - 3 * unit);
  ctx.stroke();
  ctx.fillStyle = 'rgba(122, 104, 76, 0.9)';
  ctx.font = `700 ${Math.round(10 * unit)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('N', ccx, ccy - 20 * unit);
  ctx.textAlign = 'left';

  // readouts follow the drawing
  let seals = 0;
  for (const st of STATIONS) if (st[2] >= frontY - SEAL_LEAD) seals++;
  const dateText = dateForY(frontY);
  const chipBText = `${latForY(frontY).toFixed(1)}°N · ${seals} / 6 SEALS`;
  if (chipA.textContent !== dateText) chipA.textContent = dateText;
  if (chipB.textContent !== chipBText) chipB.textContent = chipBText;
  if (fill) fill.style.transform = `scaleX(${p})`;
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}
function frame() {
  draw(progress());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
