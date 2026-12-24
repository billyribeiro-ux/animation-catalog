/**
 * Star filter diffraction spikes over a night portrait.
 *
 * The base painting — midnight-blue garden, string lights on a sagging wire, a lamp, a
 * profile portrait with warm skin and an amber rim — is rendered once. On top of it, every
 * point light is drawn live as a function of scroll progress: at strength zero the bulbs are
 * bare; as the scroll screws the star filter onto the lens, four- and six-point diffraction
 * spikes lengthen from each highlight, the bloom halos swell, and the spikes cross their
 * neighbours. The chip reads the same strength that drives the drawing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WIRE = { x0: 0.42, x1: 0.965, y: 0.095, sag: 0.1 }; // string-light wire, right of the copy column
const BULBS = 13; // bulbs on the wire
const SPIKE_LEN = 0.34; // max spike length at full strength, fraction of frame height
const BLOOM = 85; // bloom radius added at full strength, px
const FIG = { x: 0.545, y: 0.155, w: 0.46, h: 0.8 }; // portrait box, viewport fractions
const LAMP_X = 0.5; // garden lamp post, viewport fraction of width
const TRACK_VH = 620; // height of the scroll track, vh
// ---------------------------------------------------------------------------------------------

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const strEl = document.querySelector('[data-str]');

let W = 2;
let H = 2;
let DPR = 1;
let base = null;
let lights = [];
let bokeh = [];

function resize() {
  W = Math.max(8, canvas.clientWidth);
  H = Math.max(8, canvas.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  build();
}

function makeLayer() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const x = c.getContext('2d');
  x.setTransform(DPR, 0, 0, DPR, 0, 0);
  return [c, x];
}

function build() {
  seed = 11;
  const pair = makeLayer();
  base = pair[0];
  const b = pair[1];
  lights = [];
  for (let i = 0; i < BULBS; i++) {
    const t = 0.05 + (0.9 * i) / (BULBS - 1);
    const x = (WIRE.x0 + (WIRE.x1 - WIRE.x0) * t) * W;
    const y = (WIRE.y + WIRE.sag * Math.sin(Math.PI * t)) * H + 15;
    lights.push({ x, y, r: 2.3 + 1.9 * rnd(), six: i % 3 === 1, f: 0.85 + 0.5 * rnd() });
  }
  lights.push({ x: LAMP_X * W, y: 0.405 * H, r: 5.5, six: true, f: 0.95 });
  // one small distant bulb over the copy column, kept short so it never washes the type
  lights.push({ x: 0.14 * W, y: 0.1 * H, r: 2.0, six: false, f: 0.45 });
  // jewellery glints, placed on the portrait's own landmarks
  lights.push({ x: FIG.x * W + (0.512 - 0.22) * FIG.w * W, y: FIG.y * H + 0.437 * FIG.h * H, r: 2.1, six: false, f: 0.9, glint: true });
  lights.push({ x: FIG.x * W + (0.795 - 0.22) * FIG.w * W, y: FIG.y * H + 0.175 * FIG.h * H, r: 1.7, six: false, f: 0.8, glint: true });
  bokeh = [
    { x: 0.52 * W, y: 0.84 * H, r: 34, a: 0.2 },
    { x: 0.36 * W, y: 0.115 * H, r: 22, a: 0.16 },
    { x: 0.905 * W, y: 0.135 * H, r: 28, a: 0.18 },
  ];
  paintBase(b);
}

function paintBase(b) {
  // night sky
  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1124');
  g.addColorStop(0.5, '#0e1830');
  g.addColorStop(1, '#0a0f20');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W;
    const y = rnd() * H * 0.55;
    b.fillStyle = `rgba(210, 225, 255, ${0.05 + 0.13 * rnd()})`;
    b.fillRect(x, y, 1.6, 1.6);
  }
  // fog band
  const f = b.createLinearGradient(0, H * 0.45, 0, H * 0.8);
  f.addColorStop(0, 'rgba(150, 175, 215, 0)');
  f.addColorStop(0.5, 'rgba(150, 175, 215, 0.08)');
  f.addColorStop(1, 'rgba(150, 175, 215, 0)');
  b.fillStyle = f;
  b.fillRect(0, H * 0.45, W, H * 0.35);
  // ground
  b.fillStyle = '#070b16';
  b.fillRect(0, H * 0.93, W, H * 0.07);
  b.fillStyle = 'rgba(140, 160, 200, 0.12)';
  b.fillRect(0, H * 0.93, W, 1);
  // the wire and its caps
  b.strokeStyle = 'rgba(90, 105, 135, 0.75)';
  b.lineWidth = 1.6;
  b.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = (WIRE.x0 + (WIRE.x1 - WIRE.x0) * t) * W;
    const y = (WIRE.y + WIRE.sag * Math.sin(Math.PI * t)) * H + 7;
    if (i === 0) b.moveTo(x, y);
    else b.lineTo(x, y);
  }
  b.stroke();
  for (let i = 0; i < BULBS; i++) {
    const t = 0.05 + (0.9 * i) / (BULBS - 1);
    const x = (WIRE.x0 + (WIRE.x1 - WIRE.x0) * t) * W;
    const y = (WIRE.y + WIRE.sag * Math.sin(Math.PI * t)) * H + 7;
    b.fillStyle = '#232b3d';
    b.fillRect(x - 2, y, 4, 9);
  }
  // garden lamp post and head
  b.strokeStyle = '#1d2638';
  b.lineWidth = 4;
  b.beginPath();
  b.moveTo(LAMP_X * W, 0.405 * H);
  b.lineTo(LAMP_X * W, H * 0.93);
  b.stroke();
  b.fillStyle = '#232b3d';
  b.beginPath();
  b.moveTo(LAMP_X * W - 12, 0.405 * H - 14);
  b.lineTo(LAMP_X * W + 12, 0.405 * H - 14);
  b.lineTo(LAMP_X * W + 8, 0.405 * H - 2);
  b.lineTo(LAMP_X * W - 8, 0.405 * H - 2);
  b.closePath();
  b.fill();
  paintFigure(b, FIG.x * W, FIG.y * H, FIG.w * W, FIG.h * H);
}

// --- the portrait: a profile in warm skin against the night -----------------------------------
function paintFigure(c, bx, by, bw, bh) {
  const X = (u) => bx + (u - 0.22) * bw;
  const Y = (v) => by + v * bh;
  const smoothOpen = (c2, arr) => {
    c2.beginPath();
    c2.moveTo(X(arr[0][0]), Y(arr[0][1]));
    for (let i = 1; i < arr.length - 1; i++) {
      const mx = (X(arr[i][0]) + X(arr[i + 1][0])) / 2;
      const my = (Y(arr[i][1]) + Y(arr[i + 1][1])) / 2;
      c2.quadraticCurveTo(X(arr[i][0]), Y(arr[i][1]), mx, my);
    }
    c2.lineTo(X(arr[arr.length - 1][0]), Y(arr[arr.length - 1][1]));
  };
  const FACE = [
    [0.4, 0.07], [0.34, 0.17], [0.325, 0.245], [0.35, 0.3], [0.34, 0.35], [0.272, 0.435],
    [0.318, 0.478], [0.312, 0.515], [0.3, 0.542], [0.338, 0.562], [0.312, 0.59], [0.342, 0.655],
    [0.395, 0.69], [0.48, 0.73],
  ];
  const HAIR = [
    [0.385, 0.09], [0.45, 0.012], [0.58, -0.005], [0.69, 0.02], [0.76, 0.09], [0.78, 0.19],
    [0.74, 0.29], [0.65, 0.335], [0.57, 0.3], [0.5, 0.24], [0.445, 0.15],
  ];
  c.lineJoin = 'round';
  // bun, behind everything
  c.fillStyle = '#231a20';
  c.beginPath();
  c.arc(X(0.845), Y(0.205), 0.085 * bw, 0, Math.PI * 2);
  c.fill();
  // skin silhouette: face, neck, head under the hair
  c.fillStyle = '#eab28c';
  smoothOpen(c, FACE);
  c.lineTo(X(0.52), Y(0.865));
  c.lineTo(X(0.62), Y(0.885));
  c.lineTo(X(0.62), Y(0.6));
  c.lineTo(X(0.68), Y(0.3));
  c.lineTo(X(0.62), Y(0.1));
  c.lineTo(X(0.52), Y(0.02));
  c.closePath();
  c.fill();
  // garment over the chest
  c.fillStyle = '#2e2833';
  c.beginPath();
  c.moveTo(X(0.385), Y(0.9));
  c.quadraticCurveTo(X(0.44), Y(0.845), X(0.5), Y(0.845));
  c.quadraticCurveTo(X(0.6), Y(0.86), X(0.68), Y(0.925));
  c.quadraticCurveTo(X(0.8), Y(0.985), X(0.99), Y(1.03));
  c.lineTo(X(0.99), Y(1.06));
  c.lineTo(X(0.3), Y(1.06));
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(23, 19, 32, 0.35)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(X(0.42), Y(0.87));
  c.quadraticCurveTo(X(0.56), Y(0.895), X(0.72), Y(0.965));
  c.stroke();
  c.strokeStyle = 'rgba(23, 19, 32, 0.2)';
  c.beginPath();
  c.moveTo(X(0.55), Y(0.95));
  c.quadraticCurveTo(X(0.66), Y(1.0), X(0.8), Y(1.05));
  c.stroke();
  // hair mass over the crown
  c.fillStyle = '#241a20';
  smoothOpen(c, HAIR);
  c.closePath();
  c.fill();
  // strands and the hairpin
  c.strokeStyle = 'rgba(77, 53, 64, 0.6)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(X(0.47), Y(0.06));
  c.quadraticCurveTo(X(0.6), Y(0.02), X(0.72), Y(0.12));
  c.quadraticCurveTo(X(0.79), Y(0.18), X(0.82), Y(0.24));
  c.stroke();
  c.beginPath();
  c.moveTo(X(0.5), Y(0.22));
  c.quadraticCurveTo(X(0.62), Y(0.2), X(0.72), Y(0.27));
  c.stroke();
  c.strokeStyle = 'rgba(107, 74, 74, 0.5)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(X(0.52), Y(0.12));
  c.quadraticCurveTo(X(0.65), Y(0.08), X(0.77), Y(0.16));
  c.stroke();
  c.strokeStyle = 'rgba(201, 204, 212, 0.9)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(X(0.775), Y(0.145));
  c.lineTo(X(0.875), Y(0.205));
  c.stroke();
  c.beginPath();
  c.moveTo(X(0.778), Y(0.122));
  c.lineTo(X(0.872), Y(0.18));
  c.stroke();
  // ear and earring ring
  c.fillStyle = '#e2a67e';
  c.strokeStyle = '#b97f5e';
  c.lineWidth = 1.5;
  c.beginPath();
  c.ellipse(X(0.505), Y(0.375), 0.02 * bw, 0.037 * bh, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.strokeStyle = '#d98a3f';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(X(0.512), Y(0.437), 5, 0, Math.PI * 2);
  c.stroke();
  // shading and light on the skin
  c.fillStyle = 'rgba(190, 110, 80, 0.12)';
  c.beginPath();
  c.ellipse(X(0.415), Y(0.465), 0.055 * bw, 0.07 * bh, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255, 214, 170, 0.1)';
  c.beginPath();
  c.ellipse(X(0.372), Y(0.145), 0.035 * bw, 0.05 * bh, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(160, 95, 66, 0.35)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(X(0.345), Y(0.355));
  c.lineTo(X(0.318), Y(0.44));
  c.stroke();
  c.fillStyle = 'rgba(122, 70, 50, 0.8)';
  c.beginPath();
  c.arc(X(0.3), Y(0.458), 2.6, 0.2, 2.6);
  c.fill();
  // eye
  c.strokeStyle = '#38241d';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(X(0.338), Y(0.308));
  c.quadraticCurveTo(X(0.372), Y(0.295), X(0.408), Y(0.3));
  c.stroke();
  c.fillStyle = '#4a2c22';
  c.beginPath();
  c.ellipse(X(0.368), Y(0.318), 0.011 * bw, 0.012 * bh, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(120, 72, 52, 0.5)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(X(0.345), Y(0.33));
  c.quadraticCurveTo(X(0.372), Y(0.336), X(0.4), Y(0.326));
  c.stroke();
  // brow
  c.strokeStyle = '#33231e';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(X(0.33), Y(0.262));
  c.lineTo(X(0.395), Y(0.248));
  c.stroke();
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(X(0.395), Y(0.248));
  c.lineTo(X(0.428), Y(0.246));
  c.stroke();
  // lips
  c.fillStyle = 'rgba(207, 125, 104, 0.85)';
  c.beginPath();
  c.moveTo(X(0.312), Y(0.52));
  c.quadraticCurveTo(X(0.345), Y(0.506), X(0.374), Y(0.514));
  c.quadraticCurveTo(X(0.362), Y(0.54), X(0.342), Y(0.552));
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(216, 145, 124, 0.85)';
  c.beginPath();
  c.moveTo(X(0.316), Y(0.588));
  c.quadraticCurveTo(X(0.348), Y(0.6), X(0.368), Y(0.58));
  c.quadraticCurveTo(X(0.358), Y(0.56), X(0.342), Y(0.552));
  c.closePath();
  c.fill();
  c.strokeStyle = '#7d4136';
  c.lineWidth = 2.2;
  c.beginPath();
  c.moveTo(X(0.31), Y(0.548));
  c.quadraticCurveTo(X(0.342), Y(0.556), X(0.375), Y(0.544));
  c.stroke();
  // rim light along the profile, from the string lights
  smoothOpen(c, FACE.slice(0, 12));
  c.strokeStyle = 'rgba(255, 176, 96, 0.15)';
  c.lineWidth = 7;
  c.stroke();
  c.strokeStyle = 'rgba(255, 176, 96, 0.85)';
  c.lineWidth = 2.4;
  c.stroke();
  c.strokeStyle = 'rgba(255, 176, 96, 0.4)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(X(0.48), Y(0.73));
  c.lineTo(X(0.462), Y(0.83));
  c.stroke();
  c.lineCap = 'butt';
}

// --- the lights, live as a function of the filter strength ------------------------------------
function spike(x, y, ang, len, w, dim) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  for (const [mw, ma] of [[w, 0.85], [w * 2.8, 0.3], [w * 5.2, 0.12]]) {
    const a = ma * dim;
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, `rgba(255, 240, 208, ${a})`);
    g.addColorStop(0.55, `rgba(255, 186, 105, ${a * 0.55})`);
    g.addColorStop(1, 'rgba(255, 150, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -mw);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, mw);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLight(L, s) {
  const grow = Math.pow(Math.max(0, s), 0.85);
  if (s > 0.02) {
    const br = L.r * 3 + BLOOM * s * L.f;
    const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, br);
    g.addColorStop(0, `rgba(255, 186, 110, ${0.42 * s * (L.glint ? 0.6 : 1)})`);
    g.addColorStop(1, 'rgba(255, 186, 110, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(L.x, L.y, br, 0, Math.PI * 2);
    ctx.fill();
  }
  const len = SPIKE_LEN * H * L.f * grow;
  if (len > 3) {
    const angles = L.six ? [0, 60, 120] : [0, 90];
    const w = 1.8 + L.r * 0.55;
    const vary = 0.75 + 0.25 * ((L.x * 13) % 1);
    for (const aDeg of angles) {
      spike(L.x, L.y, (aDeg * Math.PI) / 180, len * vary, w, 1);
      spike(L.x, L.y, (aDeg * Math.PI) / 180 + Math.PI, len * vary, w, 1);
    }
  }
  const halo = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r * 2.4);
  halo.addColorStop(0, 'rgba(255, 244, 214, 0.9)');
  halo.addColorStop(0.35, 'rgba(255, 190, 110, 0.5)');
  halo.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(L.x, L.y, L.r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6df';
  ctx.beginPath();
  ctx.arc(L.x, L.y, Math.max(1.2, L.r * (0.8 + 0.3 * s)), 0, Math.PI * 2);
  ctx.fill();
}

function drawBokeh(B, s) {
  const g = ctx.createRadialGradient(B.x, B.y, 0, B.x, B.y, B.r);
  g.addColorStop(0, `rgba(255, 190, 115, ${B.a})`);
  g.addColorStop(0.75, `rgba(255, 180, 105, ${B.a * 0.55})`);
  g.addColorStop(1, 'rgba(255, 180, 105, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(B.x, B.y, B.r, 0, Math.PI * 2);
  ctx.fill();
  if (s > 0.4) {
    const dim = 0.35 * ((s - 0.4) / 0.6);
    const len = B.r * 2.6 * s;
    for (const aDeg of [0, 90]) {
      spike(B.x, B.y, (aDeg * Math.PI) / 180, len, 6, dim);
      spike(B.x, B.y, (aDeg * Math.PI) / 180 + Math.PI, len, 6, dim);
    }
  }
}

function draw(p) {
  const s = Math.min(1, Math.max(0, p));
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(base, 0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (const L of lights) drawLight(L, s);
  ctx.globalCompositeOperation = 'source-over';
  for (const B of bokeh) drawBokeh(B, s);
  strEl.textContent = `${String(Math.round(s * 100)).padStart(3, '0')}%`;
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
