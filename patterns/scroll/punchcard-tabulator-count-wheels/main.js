/**
 * A Hollerith tabulator chews a census deck, scrubbed by scroll. Cards feed from the
 * hopper under a bar of light pins — lamps flash wherever a punched hole passes — the
 * five adder wheels roll the running total, and each read card drops into its sorter
 * bin. When the deck is through, the grand total stamps onto the printing slip. Every
 * counter on the page is derived from the same deck data as the drawing, so readouts
 * and artwork can never disagree.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 700; // scroll length of the stage, in viewport heights (see .track)
const DECK = 18; // cards in the census deck
const VALUES = [742, 918, 435, 662, 807, 523, 774, 689, 456, 931, 548, 812, 396, 725, 863, 479, 651, 584];
const BINS = ['C', 'A', 'F', 'B', 'D', 'A', 'E', 'C', 'B', 'F', 'D', 'A', 'C', 'E', 'B', 'F', 'D', 'A'];
const SUM = VALUES.reduce((a, b) => a + b, 0); // the grand total the machine stamps
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-stage]');
const ctx = canvas.getContext('2d');
const els = {
  sorted: document.querySelector('[data-sorted]'),
  total: document.querySelector('[data-total]'),
  status: document.querySelector('[data-status]'),
};
let W = 1;
let H = 1;
let bg = null;

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // lamplit workshop wall, prerendered once per size
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const b = bg.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);
  const wall = b.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#1c1610');
  wall.addColorStop(0.72, '#161109');
  wall.addColorStop(1, '#0e0a06');
  b.fillStyle = wall;
  b.fillRect(0, 0, W, H);
  const pool = b.createRadialGradient(W * 0.5, H * 0.16, 20, W * 0.5, H * 0.16, W * 0.55);
  pool.addColorStop(0, 'rgba(255,205,130,0.12)');
  pool.addColorStop(1, 'rgba(255,205,130,0)');
  b.fillStyle = pool;
  b.fillRect(0, 0, W, H);
}
window.addEventListener('resize', resize);
resize();

// warm glow sprite for the lamp, the lit pins and the light through the holes
const GLOW = document.createElement('canvas');
GLOW.width = 128;
GLOW.height = 128;
{
  const g = GLOW.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,214,150,0.85)');
  grad.addColorStop(0.35, 'rgba(255,180,100,0.28)');
  grad.addColorStop(1, 'rgba(255,180,100,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
}

// hole pattern of each card, from its value digits and its bin letter
const HOLES = VALUES.map((v, i) => {
  const set = new Set();
  [Math.floor(v / 1000), Math.floor(v / 100) % 10, Math.floor(v / 10) % 10, v % 10].forEach((dg, p) =>
    set.add(p * 3 + (dg % 3))
  );
  set.add(9 + (BINS[i].charCodeAt(0) - 65) % 3);
  return [...set];
});

function stateOf(p) {
  const g = p * DECK + 0.5; // the mid still lands half-way through a card's pass
  const done = g >= DECK;
  const k = done ? DECK : Math.floor(g);
  const u = done ? 1 : g - Math.floor(g);
  let base = 0;
  for (let i = 0; i < k; i++) base += VALUES[i];
  let tf;
  if (done) tf = SUM;
  else {
    let add = 0;
    if (u >= 0.8) add = VALUES[k];
    else if (u > 0.45) add = VALUES[k] * ease((u - 0.45) / 0.35);
    tf = base + add;
  }
  const binned = done ? DECK : k + (u >= 0.98 ? 1 : 0);
  const stampIn = done ? ease(Math.min(1, (p - 0.972) / 0.023)) : 0;
  return { k, u, done, tf, binned, stampIn };
}

function geometry() {
  const mx = W * 0.375;
  const my = H * 0.06;
  return { mx, my, mw: W * 0.59, mh: H * 0.88 };
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
const setText = (el, s) => {
  if (el.textContent !== s) el.textContent = s;
};

function drawPlate(M) {
  ctx.fillStyle = '#212428';
  rr(M.mx, M.my, M.mw, M.mh, 16);
  ctx.fill();
  ctx.strokeStyle = '#3a3f45';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  rr(M.mx + 14, M.my + 14, M.mw - 28, M.mh - 28, 10);
  ctx.stroke();
  for (const [fx, fy] of [
    [M.mx + 20, M.my + 20],
    [M.mx + M.mw - 20, M.my + 20],
    [M.mx + 20, M.my + M.mh - 20],
    [M.mx + M.mw - 20, M.my + M.mh - 20],
    [M.mx + M.mw / 2, M.my + 20],
    [M.mx + M.mw / 2, M.my + M.mh - 20],
  ]) {
    ctx.beginPath();
    ctx.arc(fx, fy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#39404a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx - 1, fy - 1, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#596270';
    ctx.fill();
  }
}

function drawNameplate(M) {
  const x = M.mx + M.mw / 2;
  const g = ctx.createLinearGradient(0, M.my + 58, 0, M.my + 84);
  g.addColorStop(0, '#c9a35c');
  g.addColorStop(1, '#8a6a38');
  ctx.fillStyle = g;
  rr(x - 150, M.my + 58, 300, 26, 4);
  ctx.fill();
  ctx.font = '600 11px "Inter Var"';
  ctx.letterSpacing = '0.16em';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3a2d18';
  ctx.fillText('CENSUS TABULATOR · CLASS 1890', x, M.my + 75);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function drawHopper(M, st) {
  ctx.fillStyle = '#191d22';
  rr(M.mx + 40, M.my + 56, 180, 144, 8);
  ctx.fill();
  ctx.strokeStyle = '#31363d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(217,179,106,0.4)';
  line(M.mx + 44, M.my + 60, M.mx + 216, M.my + 60);
  ctx.fillStyle = '#0d0f12';
  rr(M.mx + 52, M.my + 192, 156, 10, 4);
  ctx.fill();
  const remaining = st.done ? 0 : DECK - st.k;
  for (let i = 0; i < remaining; i++) {
    const y = M.my + 170 - i * 6.6;
    ctx.fillStyle = '#cbb68d';
    rr(M.mx + 72 + (i % 2) * 3, y - 5, 116, 6, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }
}

function drawTrack(M) {
  ctx.fillStyle = '#0d0f12';
  rr(M.mx + 70, M.my + 316, 620, 10, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,179,106,0.45)';
  ctx.lineWidth = 1.5;
  line(M.mx + 70, M.my + 313, M.mx + 690, M.my + 313);
  line(M.mx + 70, M.my + 329, M.mx + 690, M.my + 329);
}

function drawBins(M, st) {
  ctx.fillStyle = '#191d22';
  rr(M.mx + 570, M.my + 76, 170, 232, 8);
  ctx.fill();
  ctx.strokeStyle = '#31363d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const counts = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < st.binned; i++) counts[BINS[i].charCodeAt(0) - 65]++;
  for (let i = 0; i < 6; i++) {
    const y = M.my + 86 + i * 36;
    ctx.fillStyle = '#0e1114';
    rr(M.mx + 583, y, 144, 32, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,179,106,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '600 13px "Inter Var"';
    ctx.fillStyle = 'rgba(217,179,106,0.7)';
    ctx.fillText(String.fromCharCode(65 + i), M.mx + 590, y + 21);
    for (let j = 0; j < counts[i]; j++) {
      const cy = y + 27 - j * 7;
      ctx.fillStyle = '#cbb68d';
      rr(M.mx + 610, cy, 116, 5, 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }
}

function drawWheel(cx, cy, place, st, caption) {
  ctx.fillStyle = '#101318';
  rr(cx - 32, cy - 46, 64, 92, 6);
  ctx.fill();
  ctx.strokeStyle = '#3a4048';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 27, 0, Math.PI * 2);
  ctx.fillStyle = '#e9dfc6';
  ctx.fill();
  ctx.strokeStyle = '#8a6a38';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 25, 0, Math.PI * 2);
  ctx.clip();
  // a stepped drum: it turns only while a card's value is being carried in, and comes
  // to rest dead-centre on its digit whenever the total stands still — so a wheel
  // between two digits shows only mid-carry, and resting wheels always agree with
  // the printed total
  const v = st.tf / place;
  const d = Math.floor(v) % 10;
  const carry = st.done
    ? 0
    : Math.min(1, Math.max(0, (st.u - 0.45) / 0.04)) * Math.min(1, Math.max(0, (0.8 - st.u) / 0.04));
  const roll = carry * Math.min(1, Math.max(0, (v % 1) - 0.9) / 0.1);
  ctx.font = '700 20px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2c2820';
  for (let i = -2; i <= 2; i++) {
    ctx.fillText(String((((d + i) % 10) + 10) % 10), cx, cy + (i - roll) * 26);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(44,40,32,0.35)';
  ctx.lineWidth = 1;
  line(cx - 24, cy - 13, cx + 24, cy - 13);
  line(cx - 24, cy + 13, cx + 24, cy + 13);
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6a38';
  ctx.fill();
  ctx.font = '500 9px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(217,179,106,0.45)';
  ctx.fillText(caption, cx, cy + 63);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

function drawCounter(M, st) {
  ctx.fillStyle = '#1a1d21';
  rr(M.mx + 50, M.my + 370, 420, 220, 10);
  ctx.fill();
  ctx.strokeStyle = '#31363d';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(217,179,106,0.45)';
  ctx.lineWidth = 2;
  line(M.mx + 54, M.my + 376, M.mx + 466, M.my + 376);
  ctx.font = '500 11px "Inter Var"';
  ctx.letterSpacing = '0.18em';
  ctx.fillStyle = 'rgba(217,179,106,0.55)';
  ctx.fillText('ADDER — FIVE WHEELS', M.mx + 66, M.my + 400);
  ctx.letterSpacing = '0px';
  const places = [
    [10000, '×10000'],
    [1000, '×1000'],
    [100, '×100'],
    [10, '×10'],
    [1, '×1'],
  ];
  places.forEach(([place, caption], i) => drawWheel(M.mx + 102 + i * 78, M.my + 485, place, st, caption));
  // motion arcs while the wheels are taking a card
  if (!st.done && st.u > 0.45 && st.u < 0.8) {
    ctx.strokeStyle = 'rgba(217,179,106,0.35)';
    ctx.lineWidth = 2;
    for (const [ox, oy, r] of [
      [M.mx + 240, M.my + 430, 18],
      [M.mx + 285, M.my + 422, 12],
      [M.mx + 322, M.my + 434, 9],
    ]) {
      ctx.beginPath();
      ctx.arc(ox, oy, r, Math.PI * 1.1, Math.PI * 1.7);
      ctx.stroke();
    }
  }
}

function drawSlip(M, st) {
  ctx.save();
  ctx.translate(M.mx + 615, M.my + 495);
  ctx.rotate(-0.035);
  ctx.fillStyle = '#d9c59d';
  rr(-110, -75, 220, 150, 6);
  ctx.fill();
  ctx.strokeStyle = '#a58a5e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = '600 10px "Inter Var"';
  ctx.letterSpacing = '0.14em';
  ctx.fillStyle = 'rgba(58,45,24,0.6)';
  ctx.fillText('TABULATED TOTAL', -98, -52);
  ctx.letterSpacing = '0px';
  ctx.font = '500 9px "Inter Var"';
  ctx.fillStyle = 'rgba(58,45,24,0.45)';
  ctx.fillText('CARD DECK NO. 1890-C', -98, -32);
  ctx.strokeStyle = 'rgba(58,45,24,0.22)';
  ctx.lineWidth = 1;
  line(-98, -20, 98, -20);
  if (st.stampIn > 0) {
    ctx.save();
    ctx.globalAlpha = st.stampIn;
    const s = 1.16 - 0.16 * st.stampIn;
    ctx.translate(0, 30);
    ctx.scale(s, s);
    ctx.strokeStyle = '#a3402e';
    ctx.lineWidth = 3;
    rr(-88, -30, 176, 62, 7);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a3402e';
    ctx.font = '700 26px "Inter Var"';
    ctx.fillText(SUM.toLocaleString('en-US'), 0, 2);
    ctx.font = '600 9px "Inter Var"';
    ctx.letterSpacing = '0.18em';
    ctx.fillText(`GRAND TOTAL · ${DECK} CARDS`, 0, 22);
    ctx.restore();
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function drawCard(k, cx, cy, scale, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(-76, -46);
  ctx.lineTo(66, -46);
  ctx.lineTo(84, -28);
  ctx.lineTo(84, 38);
  ctx.quadraticCurveTo(84, 46, 76, 46);
  ctx.lineTo(-76, 46);
  ctx.quadraticCurveTo(-84, 46, -84, 38);
  ctx.lineTo(-84, -38);
  ctx.quadraticCurveTo(-84, -46, -76, -46);
  ctx.closePath();
  ctx.fillStyle = '#d9c59d';
  ctx.fill();
  ctx.strokeStyle = '#a58a5e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,244,220,0.5)';
  ctx.lineWidth = 1;
  line(-74, -42, 60, -42);
  for (const h of HOLES[k]) {
    ctx.beginPath();
    ctx.arc(-66 + h * 12, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#3a2f1e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function cardPlace(k, u, M) {
  if (u < 0.12) {
    const t = u / 0.12;
    return [lerp(M.mx + 120, M.mx + 170, t), lerp(M.my + 216, M.my + 274, t), 1, 0];
  }
  if (u < 0.75) {
    const t = ease((u - 0.12) / 0.63);
    return [lerp(M.mx + 170, M.mx + 600, t), M.my + 274, 1, 0];
  }
  const t = (u - 0.75) / 0.23;
  const idx = BINS[k].charCodeAt(0) - 65;
  return [
    lerp(M.mx + 600, M.mx + 655, t),
    lerp(M.my + 274, M.my + 86 + idx * 36 + 16, t * t),
    1 - 0.45 * t,
    0.12 * t,
  ];
}

function drawPinBar(M, lit) {
  ctx.fillStyle = '#1d2126';
  // the rail ends short of the sorter column so all six bins A–F stay readable
  rr(M.mx + 120, M.my + 214, 436, 44, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,179,106,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (let j = 0; j < 12; j++) {
    const px = M.mx + 152 + j * 34;
    const py = M.my + 236;
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#262a30';
    ctx.fill();
    ctx.strokeStyle = '#454b53';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (lit[j] != null) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(GLOW, px - 24, py - 24, 48, 48);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd9a0';
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#57503f';
      ctx.fill();
    }
  }
}

function drawLamp(M) {
  const x = M.mx + 230;
  const y = M.my + 36;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.5;
  ctx.drawImage(GLOW, M.mx + 320 - 250, M.my + 250 - 250, 500, 500);
  ctx.globalAlpha = 0.9;
  ctx.drawImage(GLOW, x - 55, y - 25, 110, 110);
  ctx.restore();
  ctx.strokeStyle = '#6f5836';
  ctx.lineWidth = 5;
  line(x, y - 24, x, M.my + 2);
  ctx.fillStyle = '#8a6a38';
  ctx.beginPath();
  ctx.arc(x, y, 26, Math.PI * 0.12, Math.PI * 0.88);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c9a35c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, 26, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
}

function draw(p) {
  const st = stateOf(p);
  const M = geometry();
  ctx.drawImage(bg, 0, 0, W, H);
  ctx.beginPath();
  ctx.ellipse(M.mx + M.mw / 2, M.my + M.mh + 18, M.mw * 0.52, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();
  drawPlate(M);
  drawNameplate(M);
  drawHopper(M, st);
  drawTrack(M);
  drawBins(M, st);
  drawCounter(M, st);
  drawSlip(M, st);

  // the working card, and which pins it lights
  let lit = new Array(12).fill(null);
  if (!st.done && st.u < 0.98) {
    const [cx, cy, scale, rot] = cardPlace(st.k, st.u, M);
    if (st.u >= 0.12 && st.u < 0.75) {
      for (const h of HOLES[st.k]) {
        const wx = cx + (-66 + h * 12);
        for (let j = 0; j < 12; j++) {
          if (Math.abs(wx - (M.mx + 152 + j * 34)) < 9) lit[j] = wx;
        }
      }
    }
    drawCard(st.k, cx, cy, scale, rot);
    // lamplight through the open holes
    if (st.u >= 0.12 && st.u < 0.75) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let j = 0; j < 12; j++) {
        if (lit[j] != null) ctx.drawImage(GLOW, lit[j] - 17, M.my + 274 - 17, 34, 34);
      }
      ctx.restore();
    }
  }
  drawPinBar(M, lit);

  ctx.font = '500 11px "Inter Var"';
  ctx.letterSpacing = '0.18em';
  ctx.fillStyle = 'rgba(217,179,106,0.55)';
  ctx.fillText('READER', M.mx + 124, M.my + 206);
  ctx.fillText('SORTER', M.mx + 578, M.my + 68);
  ctx.letterSpacing = '0px';
  drawLamp(M);

  setText(els.sorted, String(st.binned));
  setText(els.total, String(Math.floor(st.tf)).padStart(5, '0'));
  setText(
    els.status,
    st.done ? 'Deck complete — grand total printed' : `Reading card ${st.k + 1} of ${DECK} — bound for bin ${BINS[st.k]}`
  );
}

function frame() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  draw(p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
