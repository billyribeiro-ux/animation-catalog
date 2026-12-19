/**
 * Domesday survey folio. A sheet of ruled vellum on a dark desk takes Latin entries land
 * by land: each place name arrives behind a hanging vermilion initial, the quill rides the
 * writing front, and the surveyor's vermilion paraph closes the page. Every frame is a pure
 * function of the clock latched at fonts-ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ENTRIES = [
  { name: 'Stantone', text: 'Hundret de Stanchurch. In dominio abbatis VII hidae. Terra XX carucis, IIII in dominio; XXX villani cum X servis.' },
  { name: 'Meredone', text: 'Hundret de Calne. Alric tenuit de rege III hidae. Terra II carucis, II in dominio; XVI villani et VIII bordarii.' },
  { name: 'Fifehide', text: 'Hundret de Cestreholt. Algar custodit terram de rege. V hidae. Terra III carucis, II in dominio; XVII villani.' },
  { name: 'Bedefonde', text: 'Hundret de Wareminstre. In dominio regis V hidae. Terra IIII carucis, III in dominio; XXII villani cum VIII servis.' },
  { name: 'Celvedone', text: 'Hundret de Archelei. Bovi tenuit de regina VI hidae. Terra IIII carucis, II in dominio; XIX villani et VII bordarii.' },
];
const SCRIBE_START = 1.25; // s the blank ruled folio holds (first still)
const SCRIBE_END = 4.05;   // s the last entry is inked (second still inside the window)
const LEAD = 28;           // px ruled line spacing at 720p
const NAME_TIME = 0.16;    // s a place name takes
const INIT_TIME = 0.1;     // s an initial rubricates
const HOLD = 5.25;         // s the finished folio holds before the loop resets
const FADE = 0.5;          // s the ink fades at the loop's end
const PARAPH_TIME = 0.2;   // s the surveyor's paraph draws
// ----------------------------------------------------------------------------------------------
const LOOP = SCRIBE_END + PARAPH_TIME + HOLD + FADE;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const SHEET = { x: 460, y: 60, w: 720, h: 600 };
const ROW_X = 524;
const ROW_R = 1100;
const BASE0 = 158;

let W = 2;
let H = 2;
let u = 1;
let ox = 0;
let oy = 0;
let desk = null;
let vellum = null;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOut = (v) => 1 - (1 - v) ** 3;

const TEXT_FONT = '400 15px "Lora Var"';
const NAME_FONT = '600 17px "Lora Var"';
const INIT_FONT = '700 44px "Lora Var"';
const INK = '#2f2214';
const VERMILION = '#9d2f18';

// Build the row list: per entry a rubric, the name, then the wrapped Latin text.
const rows = [];
let totalChars = 0;
ENTRIES.forEach((e, i) => {
  const base = BASE0 + i * 3 * LEAD;
  rows.push({ kind: 'init', ch: e.name[0], x: ROW_X, y: base + 14, entry: i });
  rows.push({ kind: 'name', text: e.name.slice(1) + '.', x: ROW_X + 34, y: base, entry: i });
  rows.push({ kind: 'text', text: '', x: ROW_X, y: base + LEAD, entry: i });
  rows.push({ kind: 'text', text: '', x: ROW_X, y: base + 2 * LEAD, entry: i });
  rows.push({ kind: 'text', text: '', x: ROW_X, y: base + 3 * LEAD, entry: i });
});

// The surveyor's paraph: a looping flourish across the foot of the page.
const paraph = [];
{
  const seg = (x0, y0, cx, cy, x1, y1, n) => {
    for (let i = 1; i <= n; i++) {
      const f = i / n;
      const g = 1 - f;
      paraph.push([g * g * x0 + 2 * g * f * cx + f * f * x1, g * g * y0 + 2 * g * f * cy + f * f * y1]);
    }
  };
  paraph.push([540, 600]);
  seg(540, 600, 640, 570, 700, 622, 10);
  seg(700, 622, 830, 582, 850, 614, 8);
  seg(850, 614, 990, 580, 1090, 592, 10);
}
const paraphLen = (() => {
  let L = 0;
  for (let i = 1; i < paraph.length; i++) L += Math.hypot(paraph[i][0] - paraph[i - 1][0], paraph[i][1] - paraph[i - 1][1]);
  return L;
})();
const paraphAt = (dist) => {
  let left = Math.max(0, Math.min(dist, paraphLen));
  for (let i = 1; i < paraph.length; i++) {
    const seg = Math.hypot(paraph[i][0] - paraph[i - 1][0], paraph[i][1] - paraph[i - 1][1]);
    if (left <= seg || i === paraph.length - 1) {
      const f = seg > 0 ? left / seg : 0;
      return [paraph[i - 1][0] + (paraph[i][0] - paraph[i - 1][0]) * f, paraph[i - 1][1] + (paraph[i][1] - paraph[i - 1][1]) * f];
    }
    left -= seg;
  }
  return paraph[paraph.length - 1];
};

function wrapEntries() {
  const spaceW = ctx.measureText(' ').width;
  // measure names with the name font
  ctx.font = NAME_FONT;
  ENTRIES.forEach((e, i) => {
    e.nameW = ctx.measureText(e.name.slice(1) + '.').width;
  });
  ctx.font = TEXT_FONT;
  ENTRIES.forEach((e, i) => {
    const words = e.text.split(' ');
    const chunks = [[], [], []];
    let li = 0;
    let cur = 0;
    let limit = ROW_R - ROW_X - 32 - e.nameW - 12;
    for (const w of words) {
      const ww = ctx.measureText(w).width + spaceW;
      if (cur + ww > limit && chunks[li].length) {
        li = Math.min(2, li + 1);
        limit = ROW_R - ROW_X;
        cur = 0;
      }
      chunks[li].push(w);
      cur += ww;
    }
    const textRows = rows.filter((r) => r.entry === i && r.kind === 'text');
    textRows.forEach((r, k) => {
      r.text = chunks[Math.min(2, k)].join(' ');
      totalChars += r.text.length;
    });
  });
}

// Time every row so the whole page fills exactly the scribing window.
let RATE = 0;
function schedule() {
  const fixed = ENTRIES.length * (INIT_TIME + NAME_TIME);
  RATE = Math.max(0.001, (SCRIBE_END - SCRIBE_START - fixed) / Math.max(1, totalChars));
  let cursor = SCRIBE_START;
  rows.forEach((r) => {
    r.t0 = cursor;
    r.t1 = cursor + (r.kind === 'init' ? INIT_TIME : r.kind === 'name' ? NAME_TIME : r.text.length * RATE);
    cursor = r.t1;
  });
}

function layout() {
  W = Math.max(2, canvas.clientWidth || window.innerWidth);
  H = Math.max(2, canvas.clientHeight || window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  u = Math.min(W / 1280, H / 720);
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
  bakeDesk();
  bakeVellum();
}

function bakeDesk() {
  desk = document.createElement('canvas');
  desk.width = canvas.width;
  desk.height = canvas.height;
  const c = desk.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#211710';
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 16; i++) {
    const y = (i / 16) * H + Math.random() * 20;
    c.strokeStyle = Math.random() > 0.5 ? 'rgba(66,47,28,0.16)' : 'rgba(12,8,4,0.22)';
    c.lineWidth = 1 + Math.random() * 14;
    c.beginPath();
    c.moveTo(-20, y);
    c.bezierCurveTo(W * 0.3, y + 8, W * 0.7, y - 8, W + 20, y + 4);
    c.stroke();
  }
  const g = c.createRadialGradient(W * 0.42, H * 0.4, H * 0.2, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(84,62,36,0.14)');
  g.addColorStop(1, 'rgba(0,0,0,0.4)');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

function bakeVellum() {
  vellum = document.createElement('canvas');
  vellum.width = Math.max(2, Math.round(SHEET.w * u * DPR));
  vellum.height = Math.max(2, Math.round(SHEET.h * u * DPR));
  const c = vellum.getContext('2d');
  c.setTransform(u * DPR, 0, 0, u * DPR, 0, 0);
  c.fillStyle = '#e8d7b4';
  c.fillRect(0, 0, SHEET.w, SHEET.h);
  for (let i = 0; i < 18; i++) {
    const gx = Math.random() * SHEET.w;
    const gy = Math.random() * SHEET.h;
    const gr = 50 + Math.random() * 150;
    const g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    g.addColorStop(0, Math.random() > 0.5 ? 'rgba(190,160,110,0.10)' : 'rgba(248,238,212,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }
  // Ruling: pricking holes, the double margin rule, and a line under every row.
  // Coordinates here are sheet-local: the vellum canvas is composited at SHEET.x/SHEET.y.
  const ruleY = (k) => BASE0 - SHEET.y + 2 + k * LEAD;
  c.fillStyle = 'rgba(120,95,60,0.55)';
  for (let k = 0; k <= 16; k++) {
    c.beginPath();
    c.arc(505 - SHEET.x, ruleY(k), 1.6, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = 'rgba(150,118,78,0.55)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(512 - SHEET.x, 130 - SHEET.y);
  c.lineTo(512 - SHEET.x, 620 - SHEET.y);
  c.moveTo(519 - SHEET.x, 130 - SHEET.y);
  c.lineTo(519 - SHEET.x, 620 - SHEET.y);
  c.stroke();
  c.strokeStyle = 'rgba(160,130,90,0.5)';
  for (let k = 0; k <= 16; k++) {
    c.beginPath();
    c.moveTo(512 - SHEET.x, ruleY(k));
    c.lineTo(ROW_R + 12 - SHEET.x, ruleY(k));
    c.stroke();
  }
  // Darkened vellum edges.
  const edge = (x0, y0, x1, y1) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(120,92,54,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, SHEET.w, SHEET.h);
  };
  edge(0, 0, 70, 0);
  const flip = (fn) => {
    c.save();
    c.translate(SHEET.w, SHEET.h);
    c.rotate(Math.PI);
    fn();
    c.restore();
  };
  flip(() => edge(0, 0, 70, 0));
  edge(0, 0, 0, 60);
  flip(() => edge(0, 0, 0, 60));
}

function quill(x, y, lift) {
  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(-0.52);
  ctx.fillStyle = '#a8977a';
  ctx.beginPath();
  ctx.moveTo(2, -6);
  ctx.quadraticCurveTo(14, -30, 32, -54);
  ctx.quadraticCurveTo(26, -28, 8, -12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9c8a6c';
  ctx.beginPath();
  ctx.moveTo(1, -10);
  ctx.quadraticCurveTo(-8, -28, 6, -46);
  ctx.quadraticCurveTo(-2, -26, 4, -14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e8dcc2';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(30, -52);
  ctx.stroke();
  ctx.strokeStyle = '#4a3a26';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(30, -52);
  ctx.stroke();
  ctx.fillStyle = '#33291f';
  ctx.beginPath();
  ctx.arc(0, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

let t0 = -1;
function render(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(desk, 0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(u, u);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(SHEET.x + 8, SHEET.y + 10, SHEET.w, SHEET.h);
  ctx.drawImage(vellum, SHEET.x, SHEET.y, SHEET.w, SHEET.h);

  const fade = clamp01((LOOP - t) / FADE);
  ctx.globalAlpha = fade;
  ctx.textBaseline = 'alphabetic';

  let front = null;
  let revealed = 0;
  const done = [];
  for (let i = 0; i < ENTRIES.length; i++) done.push(false);

  rows.forEach((r, ri) => {
    const span = r.t1 - r.t0;
    const reveal = t <= r.t0 ? 0 : t >= r.t1 ? 1 : (t - r.t0) / Math.max(0.001, span);
    if (r.kind !== 'init') revealed += reveal * r.text.length;
    if (reveal <= 0) return;
    if (r.kind === 'init') {
      ctx.globalAlpha = fade * easeOut(reveal);
      ctx.fillStyle = VERMILION;
      ctx.font = INIT_FONT;
      ctx.fillText(r.ch, r.x, r.y);
      ctx.globalAlpha = fade;
      return;
    }
    const n = Math.round(reveal * r.text.length);
    const sub = r.text.slice(0, n);
    ctx.fillStyle = r.kind === 'name' ? INK : '#3a2b1a';
    ctx.font = r.kind === 'name' ? NAME_FONT : TEXT_FONT;
    ctx.fillText(sub, r.x, r.y);
    if (reveal < 1) front = { x: r.x + ctx.measureText(sub).width, y: r.y };
    // an entry is scribed once its last text row is done (5 rows per entry)
    if (r.kind === 'text' && reveal >= 1 && ri === r.entry * 5 + 4) done[r.entry] = true;
  });

  // Quill rides the writing front; after the survey it rests lifted at the margin.
  if (t >= SCRIBE_START && front) {
    quill(front.x, front.y, t >= SCRIBE_END ? 14 * easeOut(clamp01((t - SCRIBE_END) / 0.18)) : 0);
  }

  // The surveyor's paraph closes the page.
  if (t >= SCRIBE_END) {
    const p = clamp01((t - SCRIBE_END) / PARAPH_TIME);
    ctx.strokeStyle = VERMILION;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.95 * fade;
    let left = p * paraphLen;
    ctx.beginPath();
    ctx.moveTo(paraph[0][0], paraph[0][1]);
    for (let i = 1; i < paraph.length; i++) {
      const seg = Math.hypot(paraph[i][0] - paraph[i - 1][0], paraph[i][1] - paraph[i - 1][1]);
      if (left <= 0) break;
      if (left >= seg) {
        ctx.lineTo(paraph[i][0], paraph[i][1]);
        left -= seg;
      } else {
        const q = paraphAt(p * paraphLen);
        ctx.lineTo(q[0], q[1]);
        break;
      }
    }
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  ctx.restore();

  const doneCount = done.filter(Boolean).length;
  const pct = Math.min(100, Math.round((100 * revealed) / Math.max(1, totalChars)));
  countEl.textContent = doneCount + ' OF ' + ENTRIES.length + ' PLACES · INK ' + String(pct).padStart(3, '0') + '%';
}

function frame(now) {
  const t = t0 < 0 ? 0 : ((now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

function start() {
  wrapEntries();
  schedule();
  layout();
  render(0);
  t0 = performance.now();
  requestAnimationFrame(frame);
}

new ResizeObserver(() => layout()).observe(canvas);
Promise.all([
  document.fonts.load(TEXT_FONT),
  document.fonts.load(NAME_FONT),
  document.fonts.load(INIT_FONT),
])
  .then(() => document.fonts.ready)
  .then(start);
