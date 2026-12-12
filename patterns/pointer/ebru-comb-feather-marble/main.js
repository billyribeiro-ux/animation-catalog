/**
 * Ebru marbling with a brass comb.
 *
 * Pigment is a fixed set of particles sampled from floating ink drops. A vertical rake of
 * brass pins is dragged sideways through the band; while it moves, every pin gathers nearby
 * pigment along its travel and lifts it into its own lane, which feathers the drops into
 * chevron streaks and curls. Displacements accumulate, so each pass rewrites the last.
 * A click (with barely any movement) lifts a paper print: the band is snapshotted off the
 * canvas and raised as a sheet. Everything on screen derives from particle state, so the
 * marbling persists and keeps re-combing as long as the rake travels.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PINS = 6;    // brass teeth on the comb
const SIGMA = 22;  // how tightly a pin gathers pigment into its lane (css px at unit scale)
const REACH = 95;  // how far from a pin the pigment starts to move
const DRAG = 0.8;  // share of the comb travel the pigment follows
const LANE_STEP = 6;    // css px between the fine lanes a pin combs out of a drop
const LANES = 4;        // lanes fanning to each side of a pin's spine
const LANE_PULL = 0.12; // how firmly a caught grain settles into its assigned lane
const PASS_DRAG = 320;  // css px of comb travel one pass is tuned to
const BEND_FROM = 0.55; // where a pass's final stretch starts (share of PASS_DRAG)
const BEND_TO = 0.8;    // where it ends: the wave is fully laid by here
const BEND_DEPTH = 1.2; // depth of the comb's finishing wave, in stripe spacings
const TOTAL = 6400; // pigment particles floating on the size
const COMB_START = 0.72; // comb x at load, as a share of the viewport
const PALETTE = [
  [43, 58, 143],    // indigo
  [201, 59, 46],    // vermillion
  [224, 163, 46],   // saffron
  [30, 122, 110],   // teal
  [110, 59, 110],   // plum
  [63, 109, 46],    // moss
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hit = document.querySelector('[data-hit]');
const print = document.querySelector('[data-print]');
const printImg = document.querySelector('[data-print-img]');

let w = 1;
let h = 1;
let u = 1;
let dpr = 1;
let bath = null; // offscreen layer: tray, size, stains, static sheen
const tray = { x: 0, y: 0, w: 0, h: 0, inset: 0 };
const band = { top: 0, bottom: 0, cy: 0, h: 0 };
const comb = { x: 0, tx: 0, prev: 0, barW: 0, held: false, yo: 0, yoPrev: 0 };
let particles = [];
let passFrom = 0; // comb x where the current drag began, so its final stretch can rock

let seed = 1907;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = Math.max(0.72, Math.min(1.25, Math.min(w / 1280, h / 720)));

  tray.inset = 20 * u;
  tray.x = w * 0.045;
  tray.y = h * 0.07;
  tray.w = w * 0.91;
  tray.h = h * 0.86;
  band.top = h * 0.4;
  band.bottom = h * 0.62;
  band.cy = (band.top + band.bottom) / 2;
  band.h = band.bottom - band.top;

  comb.barW = Math.min(360 * u, tray.w * 0.34);
  comb.x = w * COMB_START;
  comb.tx = comb.x;
  comb.prev = comb.x;

  paintBath();
  scatterDrops();
  sizeHit();
}

function paintBath() {
  bath = document.createElement('canvas');
  bath.width = canvas.width;
  bath.height = canvas.height;
  const b = bath.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Page ground around the tray.
  b.fillStyle = '#e9dfcb';
  b.fillRect(0, 0, w, h);
  // Walnut tray with a soft top light.
  const wood = b.createLinearGradient(tray.x, tray.y, tray.x, tray.y + tray.h);
  wood.addColorStop(0, '#54381d');
  wood.addColorStop(0.5, '#4a3119');
  wood.addColorStop(1, '#38240f');
  b.fillStyle = wood;
  b.beginPath();
  b.roundRect(tray.x, tray.y, tray.w, tray.h, 14 * u);
  b.fill();
  // The size itself.
  const ix = tray.x + tray.inset;
  const iy = tray.y + tray.inset;
  const iw = tray.w - tray.inset * 2;
  const ih = tray.h - tray.inset * 2;
  b.fillStyle = '#f2ead9';
  b.beginPath();
  b.roundRect(ix, iy, iw, ih, 6 * u);
  b.fill();
  // Pale stains in the size, baked once.
  for (let i = 0; i < 8; i++) {
    const sx = ix + iw * (0.1 + rand() * 0.8);
    const sy = iy + ih * (0.08 + rand() * 0.84);
    const sr = (40 + rand() * 90) * u;
    const g = b.createRadialGradient(sx, sy, 0, sx, sy, sr);
    g.addColorStop(0, 'rgba(226, 212, 180, 0.5)');
    g.addColorStop(1, 'rgba(226, 212, 180, 0)');
    b.fillStyle = g;
    b.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  // Static sheen across the liquid, brighter towards the light on the left.
  const sheen = b.createLinearGradient(ix, iy, ix + iw, iy + ih);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(1, 'rgba(120, 100, 70, 0.07)');
  b.fillStyle = sheen;
  b.beginPath();
  b.roundRect(ix, iy, iw, ih, 6 * u);
  b.fill();
  // Inner shadow of the tray walls.
  const rim = b.createLinearGradient(ix, iy, ix, iy + ih);
  rim.addColorStop(0, 'rgba(60, 40, 15, 0.28)');
  rim.addColorStop(0.12, 'rgba(60, 40, 15, 0)');
  b.fillStyle = rim;
  b.beginPath();
  b.roundRect(ix, iy, iw, ih, 6 * u);
  b.fill();
  // Etched maker's line on the tray foot.
  b.fillStyle = 'rgba(255, 236, 200, 0.35)';
  b.font = `500 ${Math.round(9.5 * u)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  b.textAlign = 'right';
  b.fillText('SIZE BATH · 14°', tray.x + tray.w - tray.inset, tray.y + tray.h - 8 * u);
}

function scatterDrops() {
  seed = 90210;
  particles = [];
  const ix = tray.x + tray.inset;
  const iw = tray.w - tray.inset * 2;
  const blobs = [];
  const count = 13;
  for (let i = 0; i < count; i++) {
    const bx = ix + iw * (0.06 + 0.88 * (i / (count - 1))) + (rand() - 0.5) * iw * 0.03;
    const by = band.cy + (rand() - 0.5) * band.h * 0.5;
    const br = (22 + rand() * 16) * u;
    blobs.push({ bx, by, br, color: PALETTE[i % PALETTE.length] });
  }
  let sumArea = 0;
  for (const blob of blobs) sumArea += blob.br * blob.br;
  for (const blob of blobs) {
    const n = Math.max(60, Math.round((TOTAL * blob.br * blob.br) / sumArea));
    const [r, g, bl] = blob.color;
    for (let i = 0; i < n; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = blob.br * Math.sqrt(rand()) * 0.96;
      const jitter = rand() * 0.36 - 0.18;
      const mix = (c) => Math.round(c * (1 + jitter) + (jitter > 0 ? 40 * jitter : -30 * -jitter));
      particles.push({
        hx: blob.bx + Math.cos(ang) * rad,
        hy: blob.by + Math.sin(ang) * rad,
        dx: 0,
        dy: 0,
        laneY: null, // offset of the fine lane this grain was combed into
        pin: -1,     // the pin that caught this grain and now carries it
        caught: false,
        bend: 0,     // curl applied once the pin lets the grain go
        css: `rgb(${Math.min(255, Math.max(0, mix(r)))}, ${Math.min(255, Math.max(0, mix(g)))}, ${Math.min(255, Math.max(0, mix(bl)))})`,
        s: (4.2 + rand() * 2.2) * u,
      });
    }
  }
}

function sizeHit() {
  hit.style.left = `${comb.x - 40 * u}px`;
  hit.style.top = `${band.top - 10 * u}px`;
  hit.style.width = `${100 * u}px`;
  hit.style.height = `${band.h + 20 * u}px`;
}

// While the rake travels, its pins drag pigment along and feather it into their lanes.
// vy is the rake's own bob for the frame: over the final stretch of a pass the comb
// rocks one stripe deep, so the lanes it lays there bend into chevrons and curls.
function combThrough(vx, vy) {
  const sig2 = 2 * SIGMA * u * SIGMA * u;
  const reach2 = 2 * REACH * u * REACH * u;
  const av = Math.abs(vx);
  const ix = tray.x + tray.inset;
  const iw = tray.w - tray.inset * 2;
  for (const p of particles) {
    const py = p.hy + p.dy;
    const rx = p.hx + p.dx - comb.x;
    if (rx * rx > 4 * reach2) continue;
    const ahead = rx < -6 * u; // pigment the pins have not swept through yet
    // Influence of every pin on this grain, and the strongest of them.
    let sum = 0;
    let best = 0;
    let bestPin = -1;
    let bestRy = 0;
    for (let pin = 0; pin < PINS; pin++) {
      const pinY = band.top + ((pin + 0.5) * band.h) / PINS;
      const ry = py - pinY;
      if (ry * ry > 4 * sig2) continue;
      const inf = Math.exp(-(ry * ry) / sig2) * Math.exp(-(rx * rx) / reach2);
      sum += inf;
      if (inf > best) {
        best = inf;
        bestPin = pin;
        bestRy = ry;
      }
    }
    // First firm grip: the grain is assigned one of the fine lanes fanning off the
    // strongest pin's spine, and from then on it travels with the rake.
    if (!p.caught && !ahead && best > 0.18) {
      p.caught = true;
      p.pin = bestPin;
      const step = Math.round(bestRy / (LANE_STEP * u));
      p.laneY = Math.max(-LANES, Math.min(LANES, step)) * LANE_STEP * u;
    }
    if (p.caught) {
      // Several pins may share the carry, but the grain never gains on the rake
      // itself: it trails out behind the pins instead of piling up against them.
      const pull = Math.min(1, sum);
      const pinY = band.top + ((p.pin + 0.5) * band.h) / PINS;
      p.dx += vx * DRAG * pull;
      // The rake's bob is carried into the grain and remembered in its lane, so the
      // stripe being laid bends with the comb and stays bent after the pin passes.
      p.laneY = Math.max(-34 * u, Math.min(34 * u, p.laneY + vy * DRAG * pull));
      p.dy += vy * DRAG * pull + (pinY + p.laneY - py) * LANE_PULL * pull;
      // The rake carries its catch: a grain may lag behind but never slide past it.
      if (vx < 0) p.dx = Math.max(p.dx, comb.x - 6 * u - p.hx);
      else if (vx > 0) p.dx = Math.min(p.dx, comb.x + 6 * u - p.hx);
      // A grain the rake lets go of bows into the curl that ends its streak. The grip
      // reads as released once the grain trails far enough behind the pins.
      if (p.bend === 0 && av > 0 && Math.abs(p.dx) > 12 * u && rx > 165 * u) {
        p.bend = (rand() < 0.5 ? -1 : 1) * (0.45 + rand() * 0.45);
        p.dy += p.bend * 5 * u;
      }
    } else if (!ahead) {
      // Pigment the rake has not gripped yet only shivers ahead of it.
      p.dx += vx * DRAG * 0.25 * Math.min(1, sum);
    }
    // Keep the pigment on the size and inside the band.
    p.dx = Math.min(p.dx, ix + iw - 8 * u - p.hx);
    p.dx = Math.max(p.dx, ix + 8 * u - p.hx);
    p.dy = Math.min(p.dy, band.bottom - 6 * u - p.hy);
    p.dy = Math.max(p.dy, band.top + 6 * u - p.hy);
  }
}

function draw(nowMs) {
  // The rake eases towards the pointer so the pigment reads as dragged, not teleported.
  comb.x += (comb.tx - comb.x) * 0.35;
  const vx = comb.x - comb.prev;
  comb.prev = comb.x;
  // The pass's final stretch rocks the rake: one full wave, about a stripe spacing
  // deep, spanning BEND_FROM to BEND_TO of the pass travel. Lanes laid there bend
  // into chevrons and finish in curls; lanes laid earlier stay straight.
  const swept = Math.abs(comb.x - passFrom) / (PASS_DRAG * u);
  const wave = (swept - BEND_FROM) / (BEND_TO - BEND_FROM);
  comb.yoPrev = comb.yo;
  comb.yo = wave > 0 && wave < 1 ? Math.sin(wave * Math.PI * 2) * BEND_DEPTH * (band.h / PINS) : 0;
  if (Math.abs(vx) > 0.05) combThrough(vx, comb.yo - comb.yoPrev);

  ctx.drawImage(bath, 0, 0, w, h);

  ctx.lineCap = 'round';
  for (const p of particles) {
    const x = p.hx + p.dx;
    const y = p.hy + p.dy;
    const drag = Math.hypot(p.dx, p.dy);
    if (drag < 7 * u) {
      // Floating pigment: still a grain of the round drop.
      ctx.fillStyle = p.css;
      ctx.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
      continue;
    }
    // Combed pigment: a fine stroke laid down its lane, curling where the pin let go.
    const len = Math.min(drag * 0.6 + p.s, 26 * u);
    const ux = p.dx / drag;
    const uy = p.dy / drag;
    const tx = x - ux * len;
    const ty = y - uy * len;
    ctx.strokeStyle = p.css;
    ctx.lineWidth = Math.max(1.1, p.s * 0.36);
    ctx.beginPath();
    if (p.bend !== 0) {
      const mx = (x + tx) / 2 - uy * p.bend * len * 0.5;
      const my = (y + ty) / 2 + ux * p.bend * len * 0.5;
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(mx, my, x, y);
    } else {
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  drawComb();
}

function drawComb() {
  const yo = comb.yo; // the rake rides its own finishing wave
  const pinLen = 26 * u;
  const barX = comb.x + pinLen;
  const barTop = band.top - 26 * u + yo;
  const barBot = band.bottom + 26 * u + yo;

  // Shadow of the rake on the size.
  ctx.fillStyle = 'rgba(60, 40, 15, 0.18)';
  ctx.beginPath();
  ctx.ellipse(comb.x + pinLen * 0.5, band.cy + yo * 0.6, 26 * u, band.h * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brass pins reaching left into the bath.
  for (let pin = 0; pin < PINS; pin++) {
    const pinY = band.top + ((pin + 0.5) * band.h) / PINS + yo;
    ctx.strokeStyle = '#8a6d3b';
    ctx.lineWidth = 3.4 * u;
    ctx.beginPath();
    ctx.moveTo(barX, pinY);
    ctx.lineTo(comb.x + 3 * u, pinY);
    ctx.stroke();
    ctx.fillStyle = '#dcb56a';
    ctx.beginPath();
    ctx.arc(comb.x, pinY, 4 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(comb.x - 1.2 * u, pinY - 1.2 * u, 1.3 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // Walnut stock of the rake with a grip on top.
  const stock = ctx.createLinearGradient(barX, 0, barX + 16 * u, 0);
  stock.addColorStop(0, '#5d4123');
  stock.addColorStop(0.5, '#3e2a14');
  stock.addColorStop(1, '#2a1c0d');
  ctx.fillStyle = stock;
  ctx.beginPath();
  ctx.roundRect(barX, barTop, 16 * u, barBot - barTop, 7 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 236, 200, 0.28)';
  ctx.fillRect(barX + 2 * u, barTop + 4 * u, 2 * u, barBot - barTop - 8 * u);
  ctx.fillStyle = '#33220f';
  ctx.beginPath();
  ctx.roundRect(barX - 6 * u, barTop - 10 * u, 28 * u, 10 * u, 4 * u);
  ctx.fill();
}

// --- Pointer ----------------------------------------------------------------------------------
let downX = 0;
let downY = 0;
let moved = 0;

hit.addEventListener('pointerdown', (e) => {
  comb.held = true;
  moved = 0;
  downX = e.clientX;
  downY = e.clientY;
  passFrom = comb.tx; // remember where this pass started so its finish can rock
  hit.setPointerCapture(e.pointerId);
  hit.classList.add('held');
});
hit.addEventListener('pointermove', (e) => {
  if (!comb.held) return;
  moved = Math.max(moved, Math.abs(e.clientX - downX), Math.abs(e.clientY - downY));
  const ix = tray.x + tray.inset + comb.barW * 0.4;
  const iw = tray.w - tray.inset * 2;
  comb.tx = Math.min(Math.max(e.clientX, ix), ix + iw - comb.barW * 0.4);
});
const release = () => {
  if (comb.held && moved < 8) liftPrint();
  comb.held = false;
  hit.classList.remove('held');
};
hit.addEventListener('pointerup', release);
hit.addEventListener('pointercancel', () => {
  comb.held = false;
  hit.classList.remove('held');
});

function liftPrint() {
  const sx = (tray.x + tray.inset) * dpr;
  const sy = (band.top - 12 * u) * dpr;
  const sw = (tray.w - tray.inset * 2) * dpr;
  const sh = (band.h + 24 * u) * dpr;
  const paper = document.createElement('canvas');
  paper.width = Math.max(2, Math.round(sw));
  paper.height = Math.max(2, Math.round(sh));
  paper.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, paper.width, paper.height);
  printImg.src = paper.toDataURL('image/jpeg', 0.9);
  print.classList.add('up');
}
print.addEventListener('click', () => print.classList.remove('up'));

layout();
window.addEventListener('resize', layout);

function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
