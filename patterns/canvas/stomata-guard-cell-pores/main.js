/**
 * Guard-cell pores. A leaf underside under a microscope: a field of walled epidermal cells
 * carrying bean-shaped stomata. Scroll is the day's light — the guard cells swell and bow
 * apart to open each glowing pore toward noon, then relax shut at dusk. Every frame is a
 * pure function of scroll progress, so the page settles the moment the scroll stops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STOMATA_COUNT = 15; // stomata scattered across the field
const RISE = [0.06, 0.4]; // progress window in which the pores swing open
const FALL = [0.6, 0.94]; // progress window in which they close for the night
const CELL = 148; // epidermal cell size in px at 720p
const PORE_SHUT = 0.8; // pore half-gap when closed, px at unit scale
const PORE_OPEN = 7.4; // pore half-gap when fully open
const TRACK_VH = 520; // scroll length in viewport heights
// ---------------------------------------------------------------------------------------------

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixa = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c, a) =>
  a === undefined
    ? `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`
    : `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const TOP = [rgb('#081410'), rgb('#143a20'), rgb('#1a1206')];
const BOT = [rgb('#0e2418'), rgb('#206032'), rgb('#2c1d0b')];
const WALL = [rgb('#3f7a52'), rgb('#9fdc9f'), rgb('#c98f4e')];
const GUARD = [rgb('#1d5630'), rgb('#3f9448'), rgb('#7a5a24')];
const PORE = [rgb('#12331d'), rgb('#e9ffb4'), rgb('#5a4a1c')];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const val = document.querySelector('[data-val]');
const bar = document.querySelector('[data-fill]');
const stateLine = document.querySelector('[data-state]');

let W = 1;
let H = 1;
let range = 1;
let cells = [];
let stomata = [];
let glow = null;
let glowWarm = null;
let vignette = null;

function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, size, size);
  return c;
}

function build() {
  const u = Math.min(W / 1280, H / 720);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  cells = [];
  const cs = Math.max(92, CELL * u);
  const cols = Math.ceil(W / cs) + 2;
  const rows = Math.ceil(H / cs) + 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - 0.35 + rnd() * 0.4) * cs;
      const y = (r - 0.35 + rnd() * 0.4) * cs;
      const rad = cs * (0.5 + rnd() * 0.18);
      const path = new Path2D();
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + rnd() * 0.3;
        const rr = rad * (0.8 + rnd() * 0.32);
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr * 0.8;
        if (k === 0) path.moveTo(px, py);
        else path.lineTo(px, py);
      }
      path.closePath();
      cells.push(path);
    }
  }
  stomata = [];
  const avoid = [
    [0.03, 0.13, 0.47, 0.87], // copy panel
    [0.7, 0.78, 0.97, 1.0], // readout chip
  ];
  for (let i = 0; i < STOMATA_COUNT; i++) {
    let x = W * 0.6;
    let y = H * 0.2;
    for (let tries = 0; tries < 60; tries++) {
      x = W * (0.05 + rnd() * 0.9);
      y = H * (0.06 + rnd() * 0.88);
      const fx = x / W;
      const fy = y / H;
      let hit = false;
      for (const [x0, y0, x1, y1] of avoid) if (fx > x0 && fx < x1 && fy > y0 && fy < y1) hit = true;
      if (!hit) break;
    }
    const dots = [];
    for (let d = 0; d < 9; d++) dots.push([(rnd() * 2 - 1) * 32, -(7 + rnd() * 11), 0.35 + rnd() * 0.6]);
    stomata.push({ x, y, rot: rnd() * Math.PI * 2, s: u * (0.85 + rnd() * 0.75), dots });
  }
  glow = makeGlow(128, [[0, 'rgba(228, 255, 176, 0.85)'], [0.4, 'rgba(150, 226, 110, 0.28)'], [1, 'rgba(110, 190, 80, 0)']]);
  glowWarm = makeGlow(128, [[0, 'rgba(255, 176, 92, 0.7)'], [0.5, 'rgba(214, 120, 50, 0.2)'], [1, 'rgba(180, 90, 30, 0)']]);
  vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.75);
  vignette.addColorStop(0, 'rgba(4, 12, 8, 0)');
  vignette.addColorStop(1, 'rgba(3, 9, 6, 0.62)');
}

function guardCell(L, Hh, gap) {
  ctx.beginPath();
  ctx.moveTo(-L, 0);
  ctx.bezierCurveTo(-L * 0.9, -Hh * 1.08, L * 0.9, -Hh * 1.08, L, 0);
  ctx.bezierCurveTo(L * 0.5, -gap, -L * 0.5, -gap, -L, 0);
  ctx.closePath();
}

function draw(p) {
  const open = Math.min(smooth(RISE[0], RISE[1], p), 1 - smooth(FALL[0], FALL[1], p));
  const day = smooth(0.02, 0.48, p);
  const dusk = smooth(0.56, 1, p);
  const light = 0.16 + 0.84 * Math.sin(Math.PI * p);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, css(mixa(mixa(TOP[0], TOP[1], day), TOP[2], dusk)));
  grad.addColorStop(1, css(mixa(mixa(BOT[0], BOT[1], day), BOT[2], dusk)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.globalCompositeOperation = 'screen';
  const sweep = Math.max(W, H) * 0.95;
  ctx.globalAlpha = 0.5 * light;
  ctx.drawImage(glow, W * 0.1 - sweep / 2, -sweep * 0.28, sweep, sweep);
  ctx.globalAlpha = 0.55 * dusk;
  ctx.drawImage(glowWarm, W * 0.86 - sweep / 2, H - sweep * 0.45, sweep, sweep);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const wall = mixa(mixa(WALL[0], WALL[1], day), WALL[2], dusk);
  ctx.fillStyle = 'rgba(7, 26, 14, 0.34)';
  for (const path of cells) ctx.fill(path);
  ctx.strokeStyle = css(wall, 0.14 + 0.3 * light);
  ctx.lineWidth = 1;
  for (const path of cells) ctx.stroke(path);

  const guardFill = css(mixa(mixa(GUARD[0], GUARD[1], day), GUARD[2], dusk));
  const poreFill = css(mixa(mixa(PORE[0], PORE[1], open), PORE[2], dusk * 0.7));
  const rim = css(wall, 0.35 + 0.35 * light);
  const dotCol = css([150, 235, 120], 0.22 + 0.5 * light);

  for (const st of stomata) {
    const L = 47 * st.s;
    const Hh = 26 * st.s;
    const gap = (PORE_SHUT + (PORE_OPEN - PORE_SHUT) * open) * st.s;
    if (open > 0.03) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.9 * open;
      const gr = L * 2.3;
      ctx.drawImage(glow, st.x - gr / 2, st.y - gr / 2, gr, gr);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate(st.rot);
    ctx.fillStyle = guardFill;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.4;
    guardCell(L, Hh, gap);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.scale(1, -1);
    guardCell(L, Hh, gap);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = dotCol;
    const dotY = -(gap + 2.5) / st.s;
    for (const d of st.dots) {
      if (d[1] < dotY) {
        ctx.beginPath();
        ctx.arc(d[0] * st.s, d[1] * st.s, 2.6 * st.s * d[2], 0, 6.2832);
        ctx.fill();
      }
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.8, Math.max(0.45, gap * 0.9), 0, 0, 6.2832);
    ctx.fillStyle = poreFill;
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);

  const mins = 360 + 720 * p;
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(Math.floor(mins % 60)).padStart(2, '0');
  val.textContent = String(Math.round(light * 100)).padStart(3, '0') + '% · ' + hh + ':' + mm;
  stateLine.textContent =
    open <= 0.05
      ? p < 0.5 ? 'Pores closed · first light' : 'Pores closed · night is coming'
      : open >= 0.95
        ? 'Pores open · peak gas exchange'
        : p < 0.5 ? 'Guard cells swelling' : 'Guard cells relaxing';
  bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
}

const progress = () => Math.min(1, Math.max(0, window.scrollY / range));

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  range = Math.max(1, document.documentElement.scrollHeight - H);
  build();
  draw(progress());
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

document.querySelector('.scroll-track').style.height = TRACK_VH + 'vh';
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
