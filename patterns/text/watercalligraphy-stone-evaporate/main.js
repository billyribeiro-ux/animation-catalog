/**
 * Water calligraphy on paving slabs. A broad brush writes a word stroke by stroke; every
 * stroke soaks in glossy and then evaporates, so the word erases itself from its first stroke
 * while the last ones are still landing. The brush lifts, the stone dries, and the loop starts
 * again. Every frame is a pure function of a seconds clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'RIPPLE';   // what the brush writes
const STEP = 0.5;        // seconds between stroke landings
const WET = 1.25;        // seconds a stroke holds fully wet before it starts to dry
const DRY = 2.3;         // seconds a stroke takes to evaporate
const LIFT_AT = 2.6;     // seconds when the brush lifts off the stone
const REST_AT = 6.4;     // seconds when the last stroke is gone and the brush walks back
const LOOP = 7.6;        // seconds before the brush starts again
const FS = 190;          // px size of the water strokes
// ---------------------------------------------------------------------------------------------
const LAST_LAND = (WORD.length - 1) * STEP;

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const countEl = document.querySelector('[data-count]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STAMP_FONT = `900 ${FS}px "Mona Sans Var", "Mona Sans", sans-serif`;

let W = 1;
let H = 1;
const positions = [];
const stamps = [];
const scratch = document.createElement('canvas');
const probe = document.createElement('canvas').getContext('2d');
const stone = document.createElement('canvas');

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  probe.font = STAMP_FONT;
  const widths = [...WORD].map((ch) => probe.measureText(ch).width);
  const track = FS * 0.16;
  const total = widths.reduce((a, b) => a + b, 0) + track * (WORD.length - 1);
  let x = (W - total) / 2;
  const y = H * 0.6;
  positions.length = 0;
  widths.forEach((w) => {
    positions.push({ x: x + w / 2, y });
    x += w + track;
  });
}

function bakeStone() {
  stone.width = Math.round(W * DPR);
  stone.height = Math.round(H * DPR);
  const g = stone.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#948d80';
  g.fillRect(0, 0, W, H);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const rowH = 116;
  const slabW = 252;
  const gap = 9;
  for (let row = -1; row * rowH < H + rowH; row += 1) {
    const y = 18 + row * rowH;
    const off = (row % 2) * slabW * 0.5;
    for (let x = -slabW; x < W + slabW; x += slabW + gap) {
      const sx = x + off;
      const l = 0.94 + rnd() * 0.12;
      g.fillStyle = `rgb(${Math.round(148 * l)}, ${Math.round(141 * l)}, ${Math.round(128 * l)})`;
      g.beginPath();
      g.roundRect(sx, y, slabW, rowH, 3);
      g.fill();
      g.fillStyle = 'rgba(255, 250, 240, 0.13)';
      g.fillRect(sx, y, slabW, 2);
      g.fillStyle = 'rgba(52, 44, 34, 0.16)';
      g.fillRect(sx, y + rowH - 2, slabW, 2);
      g.fillStyle = 'rgba(60, 52, 42, 0.10)';
      for (let k = 0; k < 26; k += 1) g.fillRect(sx + rnd() * slabW, y + rnd() * rowH, 1.6, 1.6);
      g.fillStyle = 'rgba(255, 250, 238, 0.10)';
      for (let k = 0; k < 14; k += 1) g.fillRect(sx + rnd() * slabW, y + rnd() * rowH, 1.4, 1.4);
    }
  }
  [[0.24, 0.3, 260], [0.72, 0.72, 300], [0.5, 0.14, 220]].forEach(([px, py, r]) => {
    const g2 = g.createRadialGradient(W * px, H * py, 0, W * px, H * py, r);
    g2.addColorStop(0, 'rgba(56, 46, 34, 0.10)');
    g2.addColorStop(1, 'rgba(56, 46, 34, 0)');
    g.fillStyle = g2;
    g.fillRect(0, 0, W, H);
  });
  const v = g.createRadialGradient(W / 2, H * 0.52, H * 0.3, W / 2, H * 0.52, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(40, 32, 22, 0)');
  v.addColorStop(1, 'rgba(40, 32, 22, 0.26)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

function bakeStamps() {
  stamps.length = 0;
  const s = Math.ceil(FS * 1.7);
  scratch.width = s;
  scratch.height = s;
  [...WORD].forEach((ch, i) => {
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const g = c.getContext('2d');
    g.font = STAMP_FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    g.filter = 'blur(16px)';
    g.fillStyle = 'rgba(43, 50, 56, 0.42)';
    g.fillText(ch, s / 2, s / 2);
    g.restore();
    g.fillStyle = '#2a323a';
    g.fillText(ch, s / 2, s / 2);
    let sseed = 100 + i * 17;
    const sr = () => {
      sseed = (sseed * 16807) % 2147483647;
      return sseed / 2147483647;
    };
    g.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < 46; k += 1) {
      const yy = s * 0.12 + sr() * s * 0.76;
      const xx = s * 0.1 + sr() * s * 0.8;
      const w = 8 + sr() * 34;
      const h = 2 + sr() * 4.5;
      g.globalAlpha = 0.14 + sr() * 0.2;
      g.beginPath();
      g.roundRect(xx, yy, w, h, h / 2);
      g.fill();
    }
    for (let k = 0; k < 30; k += 1) {
      g.globalAlpha = 0.12 + sr() * 0.2;
      g.beginPath();
      g.arc(s * 0.12 + sr() * s * 0.76, s * 0.12 + sr() * s * 0.76, 1.5 + sr() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-atop';
    const gl = g.createLinearGradient(s * 0.16, s * 0.1, s * 0.8, s * 0.95);
    gl.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    gl.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
    gl.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = gl;
    g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'source-over';
    const m = g.measureText(ch);
    const gw = m.width;
    const gx0 = s / 2 - m.actualBoundingBoxLeft;
    const gh = (m.actualBoundingBoxAscent || FS * 0.72) + (m.actualBoundingBoxDescent || FS * 0.06);
    const pits = [];
    for (let k = 0; k < 9; k += 1) {
      pits.push({
        x: gx0 + gw * 0.03 + sr() * gw * 0.33,
        y: s / 2 - gh * 0.32 + sr() * gh * 0.64,
        w: 6 + sr() * 22,
        h: 2 + sr() * 3.5,
        d0: 0.04 + sr() * 0.38,
      });
    }
    stamps.push({ img: c, gw, gx0, pits });
  });
}

function drawStroke(i, t) {
  const age = t - i * STEP;
  if (age <= 0) return 0;
  const d = age <= WET ? 0 : Math.min(1.15, (age - WET) / DRY);
  const wet = Math.max(0, 1 - d ** 3);
  if (wet <= 0) return 0;
  const st = stamps[i];
  const o = scratch.getContext('2d');
  o.setTransform(1, 0, 0, 1, 0, 0);
  o.clearRect(0, 0, st.img.width, st.img.height);
  o.globalAlpha = wet;
  o.drawImage(st.img, 0, 0);
  if (d > 0) {
    // Drying: the left end of the stroke lightens first, its edge receding and
    // breaking into patches, while the rest of the stroke still holds its ink.
    o.globalCompositeOperation = 'destination-out';
    o.globalAlpha = 1;
    const a0 = Math.min(0.75, d * 3.0);
    const front = st.gw * (0.1 + 0.26 * Math.min(1, d));
    const gr = o.createLinearGradient(st.gx0 - st.gw * 0.03, 0, st.gx0 + front, 0);
    gr.addColorStop(0, `rgba(0, 0, 0, ${a0.toFixed(3)})`);
    gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
    o.fillStyle = gr;
    o.fillRect(st.gx0 - st.gw * 0.12, 0, front + st.gw * 0.24, st.img.height);
    st.pits.forEach((pit) => {
      const pa = Math.min(0.65, Math.max(0, (d - pit.d0) * 3.2));
      if (pa <= 0) return;
      o.globalAlpha = pa;
      o.beginPath();
      o.roundRect(pit.x, pit.y, pit.w, pit.h, pit.h / 2);
      o.fill();
    });
    o.globalCompositeOperation = 'source-over';
  }
  // Wet sheen: a soft sky reflection along the stroke that fades as it dries,
  // so a wet letter and a dry one are told apart by shine as well as darkness.
  const shine = 0.26 * wet ** 1.8;
  o.globalCompositeOperation = 'source-atop';
  o.globalAlpha = 1;
  const sg = o.createLinearGradient(st.img.width * 0.16, st.img.height * 0.1, st.img.width * 0.82, st.img.height * 0.95);
  sg.addColorStop(0, 'rgba(216, 232, 240, 0)');
  sg.addColorStop(0.28, `rgba(216, 232, 240, ${shine.toFixed(3)})`);
  sg.addColorStop(0.5, `rgba(228, 240, 246, ${(shine * 0.35).toFixed(3)})`);
  sg.addColorStop(0.75, 'rgba(228, 240, 246, 0)');
  o.fillStyle = sg;
  o.fillRect(0, 0, st.img.width, st.img.height);
  o.globalCompositeOperation = 'source-over';
  const p = positions[i];
  ctx.drawImage(scratch, p.x - st.img.width / 2, p.y - st.img.height / 2);
  return wet;
}

function brushState(t) {
  if (t <= LAST_LAND) {
    const u = t / STEP;
    const i = Math.floor(u + 1e-6);
    const f = u - i;
    const a = positions[i].x;
    const b = positions[Math.min(i + 1, WORD.length - 1)].x;
    const ff = Math.min(1, Math.max(0, (f - 0.12) / 0.72));
    const ease = ff * ff * (3 - 2 * ff);
    const x = a + (b - a) * ease;
    const travel = f > 0.12 && f < 0.84 ? Math.sin(Math.PI * ff) * 30 : 0;
    const press = Math.exp(-((f * STEP / 0.12) ** 2));
    return { x, lift: travel, press };
  }
  if (t < REST_AT) {
    const p = Math.min(1, (t - LIFT_AT) / 0.7);
    const e = 1 - (1 - p) ** 3;
    return { x: positions[WORD.length - 1].x + 96 * e, lift: 96 * e, press: 0 };
  }
  const p = Math.min(1, (t - REST_AT) / 1.0);
  const e = p * p * (3 - 2 * p);
  const park = positions[WORD.length - 1].x + 96;
  return { x: park - (park - positions[0].x) * e, lift: 96 * (1 - e), press: 0 };
}

function drawBrush(x, y, lift, press) {
  ctx.save();
  ctx.globalAlpha = 0.2 * Math.max(0, 1 - lift / 110);
  ctx.fillStyle = '#241c12';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 10, 24 - lift * 0.08, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y - lift);
  ctx.rotate(0.58);
  const pw = 1 + press * 0.3;
  ctx.fillStyle = '#241c14';
  ctx.beginPath();
  ctx.moveTo(-11 * pw, -60);
  ctx.quadraticCurveTo(-5 * pw, -20, -4 * pw, -2);
  ctx.lineTo(4 * pw, -2);
  ctx.quadraticCurveTo(5 * pw, -20, 11 * pw, -60);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 196, 168, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-5, -52);
  ctx.quadraticCurveTo(-2, -24, -1, -4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4, -50);
  ctx.quadraticCurveTo(2, -24, 1.5, -4);
  ctx.stroke();
  ctx.fillStyle = '#17120c';
  ctx.beginPath();
  ctx.ellipse(0, -2, 4.6 * pw, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-1.4, -4.5, 1.4, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b3aa9b';
  ctx.beginPath();
  ctx.roundRect(-13, -84, 26, 26, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(60, 52, 40, 0.35)';
  ctx.fillRect(-13, -62, 26, 2);
  ctx.fillRect(-13, -84, 26, 2);
  const hg = ctx.createLinearGradient(-8, 0, 8, 0);
  hg.addColorStop(0, '#6b4e2e');
  hg.addColorStop(0.5, '#8a663c');
  hg.addColorStop(1, '#4c371f');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.roundRect(-8, -236, 16, 154, 7);
  ctx.fill();
  ctx.restore();
}

let lastSig = '';

function render(now) {
  const t = now % LOOP;
  ctx.clearRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.drawImage(stone, 0, 0, W, H);

  let visible = 0;
  for (let i = 0; i < WORD.length; i += 1) {
    const wet = drawStroke(i, t);
    if (wet > 0.2) visible += 1;
  }

  const s = brushState(t);
  drawBrush(s.x, positions[0].y + Math.sin(now * 2.6) * 2.5, s.lift, s.press);

  const state = t < LIFT_AT ? 'Writing' : t < REST_AT ? 'Evaporating' : 'Stone dry';
  const sig = `${state}|${visible}`;
  if (sig !== lastSig) {
    stateEl.textContent = state;
    countEl.textContent = `${visible} / ${WORD.length} strokes`;
    lastSig = sig;
  }
}

let t0 = null;
function frame(nowMs) {
  if (t0 === null) t0 = nowMs;
  render((nowMs - t0) / 1000);
  requestAnimationFrame(frame);
}

function start() {
  layout();
  bakeStone();
  bakeStamps();
  render(0);
  requestAnimationFrame(frame);
}

Promise.all([
  document.fonts.load(`900 ${FS}px "Mona Sans Var"`),
  document.fonts.ready,
]).then(start);

window.addEventListener('resize', () => {
  layout();
  bakeStone();
});
