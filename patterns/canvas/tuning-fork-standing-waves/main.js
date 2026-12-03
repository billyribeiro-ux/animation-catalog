/**
 * A struck tuning fork. A mallet slides in on a fixed cycle, both prongs start swinging in
 * mirror image with an exponential decay, and concentric wavefront rings are emitted from
 * the tips while the amplitude is alive. Beside the fork an open air column fills with a
 * standing wave: antinodes at both ends, a still node at the centre. Everything is a pure
 * function of the clock, so the page warms up mid-motion and never holds state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIKE_EVERY = 5.0;  // seconds between mallet strikes
const DECAY = 2.1;         // seconds of prong amplitude decay constant
const VFREQ = 6.0;         // Hz, the (slowed-down) visible prong vibration
const EMIT = 0.16;         // seconds between wavefront rings
const RING_SPEED = 130;    // px/s at unit scale, wavefront expansion
const RING_MAX = 300;      // px at unit scale, where a ring fades out
const COLUMN_FREQ = 2.6;   // Hz, visible oscillation of the standing wave
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const RING_SLOTS = 72;
const rings = Array.from({ length: RING_SLOTS }, () => ({ t0: -1, cx: 0, cy: 0 }));
let ringPtr = 0;
let lastEmit = -1;

let W = 1;
let H = 1;
let unit = 1;
let fx = 0;
let footY = 0;
let topY = 0;
let prongH = 0;
let prongW = 0;
let gap = 0;
let yokeH = 0;
let stemH = 0;
let colX0 = 0;
let colX1 = 0;
let colY = 0;
let brass = null;
let glow = null;

function makeGlow(color) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  rg.addColorStop(0, color);
  rg.addColorStop(1, 'rgba(10, 13, 28, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
  fx = W * 0.56;
  gap = 74 * unit;
  prongW = 13 * unit;
  prongH = 148 * unit;
  yokeH = 44 * unit;
  stemH = 96 * unit;
  footY = H * 0.72;
  topY = footY - stemH - yokeH - prongH;
  colX0 = W * 0.68;
  colX1 = W * 0.93;
  colY = H * 0.36;
  brass = ctx.createLinearGradient(fx - 60 * unit, topY, fx + 60 * unit, footY);
  brass.addColorStop(0, '#8f6f3f');
  brass.addColorStop(0.45, '#e8cb8d');
  brass.addColorStop(1, '#9c7a45');
  glow = makeGlow('rgba(96, 138, 230, 0.32)');
}

function strikeTime(t) {
  return Math.floor(t / STRIKE_EVERY) * STRIKE_EVERY;
}

function amplitude(t) {
  const since = t - strikeTime(t);
  const attack = Math.min(1, since / 0.03);
  return 15 * unit * attack * Math.exp(-since / DECAY);
}

// Bend shape along a prong: still at the yoke, full swing at the tip.
const bend = (v) => (1 - Math.cos(Math.PI * v)) / 2;

function prongPath(baseX, tipOffset) {
  const N = 12;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const v = i / N;
    const y = topY + (1 - v) * prongH;
    const x = baseX + tipOffset * bend(v) + prongW / 2;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = N; i >= 0; i--) {
    const v = i / N;
    const y = topY + (1 - v) * prongH;
    const x = baseX + tipOffset * bend(v) - prongW / 2;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  const gw = 720 * unit;
  ctx.globalAlpha = 0.5;
  ctx.drawImage(glow, fx - gw / 2, (topY + footY) / 2 - gw / 2, gw, gw);
  ctx.globalAlpha = 1;

  const strike = strikeTime(t);
  const since = t - strike;
  const amp = amplitude(t);
  const swing = amp * Math.cos(2 * Math.PI * VFREQ * since);
  const tipY = topY + 4;

  // floor
  ctx.strokeStyle = 'rgba(232, 236, 248, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx - 230 * unit, footY + 16 * unit);
  ctx.lineTo(fx + 230 * unit, footY + 16 * unit);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(fx, footY + 16 * unit, 52 * unit, 7 * unit, 0, 0, Math.PI * 2);
  ctx.fill();

  // stem and foot
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.roundRect(fx - prongW / 2, topY + prongH + yokeH * 0.5, prongW, stemH + yokeH * 0.5, 4 * unit);
  ctx.fill();
  ctx.fillStyle = '#26221c';
  ctx.beginPath();
  ctx.roundRect(fx - 36 * unit, footY, 72 * unit, 11 * unit, 4 * unit);
  ctx.fill();

  // yoke: the U that joins the prongs
  ctx.strokeStyle = brass;
  ctx.lineWidth = prongW * 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const yokeTop = topY + prongH;
  ctx.moveTo(fx - gap / 2, yokeTop);
  ctx.quadraticCurveTo(fx - gap / 2, yokeTop + yokeH * 1.25, fx, yokeTop + yokeH);
  ctx.quadraticCurveTo(fx + gap / 2, yokeTop + yokeH * 1.25, fx + gap / 2, yokeTop);
  ctx.stroke();

  // prongs, bending with the vibration
  ctx.fillStyle = brass;
  prongPath(fx - gap / 2, swing);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(fx - gap / 2 + swing, topY, prongW / 2, 0, Math.PI * 2);
  ctx.fill();
  prongPath(fx + gap / 2, -swing);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(fx + gap / 2 - swing, topY, prongW / 2, 0, Math.PI * 2);
  ctx.fill();

  // mallet: slides in from the left, taps the outer face of the left prong, retreats
  const contactX = fx - gap / 2 - prongW / 2 - 8 * unit;
  const restX = contactX - 110 * unit;
  const malletX = since < 0.05
    ? restX + (contactX - restX) * (since / 0.05)
    : contactX + (restX - contactX) * Math.min(1, (since - 0.05) / 0.45);
  ctx.strokeStyle = '#6c5a44';
  ctx.lineWidth = 3.5 * unit;
  ctx.beginPath();
  ctx.moveTo(malletX, tipY);
  ctx.lineTo(malletX - 34 * unit, tipY + 40 * unit);
  ctx.stroke();
  ctx.fillStyle = '#d8d2c6';
  ctx.beginPath();
  ctx.arc(malletX, tipY, 8 * unit, 0, Math.PI * 2);
  ctx.fill();

  // impact spark
  if (since < 0.5) {
    const flash = Math.exp(-since / 0.12) * Math.min(1, since / 0.04);
    ctx.strokeStyle = 'rgba(255, 233, 176, ' + (0.85 * flash).toFixed(3) + ')';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      const r0 = 6 * unit;
      const r1 = (14 + 22 * flash) * unit;
      ctx.beginPath();
      ctx.moveTo(contactX + Math.cos(a) * r0, tipY + Math.sin(a) * r0);
      ctx.lineTo(contactX + Math.cos(a) * r1, tipY + Math.sin(a) * r1);
      ctx.stroke();
    }
  }

  // wavefront rings from both tips
  ctx.lineWidth = 1.5;
  for (let i = 0; i < RING_SLOTS; i++) {
    const ring = rings[i];
    if (ring.t0 < 0) continue;
    const r = (t - ring.t0) * RING_SPEED * unit;
    if (r > RING_MAX * unit || r < 4) continue;
    const alpha = (1 - r / (RING_MAX * unit)) * 0.5 * Math.min(1, r / (24 * unit));
    ctx.strokeStyle = 'rgba(170, 205, 255, ' + alpha.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(ring.cx, ring.cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // open air column with its standing wave
  const colL = colX1 - colX0;
  const halfGap = 13 * unit;
  ctx.strokeStyle = 'rgba(160, 190, 255, 0.3)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(colX0, colY - halfGap);
  ctx.lineTo(colX1, colY - halfGap);
  ctx.moveTo(colX0, colY + halfGap);
  ctx.lineTo(colX1, colY + halfGap);
  ctx.stroke();

  const drive = Math.min(1, amp / (15 * unit));
  const N = 64;
  ctx.fillStyle = '#dfe8ff';
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const disp = 10 * unit * drive * Math.cos(Math.PI * u) * Math.cos(2 * Math.PI * COLUMN_FREQ * t);
    ctx.beginPath();
    ctx.arc(colX0 + u * colL + disp, colY, 2.1 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  // node and antinode markers
  ctx.fillStyle = '#6f7fa8';
  ctx.font = '600 9px "Inter Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('A', colX0, colY + halfGap + 16 * unit);
  ctx.fillText('N', (colX0 + colX1) / 2, colY + halfGap + 16 * unit);
  ctx.fillText('A', colX1, colY + halfGap + 16 * unit);
  ctx.strokeStyle = 'rgba(160, 190, 255, 0.4)';
  ctx.beginPath();
  ctx.moveTo((colX0 + colX1) / 2, colY - halfGap);
  ctx.lineTo((colX0 + colX1) / 2, colY + halfGap);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '500 11px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('A4 · 440 Hz', colX0, colY - halfGap - 12 * unit);
  ctx.fillText('RESONANCE', colX0, colY + halfGap + 38 * unit);
  const trackW = 150 * unit;
  ctx.fillStyle = 'rgba(160, 190, 255, 0.18)';
  ctx.fillRect(colX0 + 88 * unit, colY + halfGap + 30 * unit, trackW, 4);
  ctx.fillStyle = '#8fb4ff';
  ctx.fillRect(colX0 + 88 * unit, colY + halfGap + 30 * unit, trackW * drive, 4);
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText(Math.round(drive * 100) + '%', colX0 + 92 * unit + trackW, colY + halfGap + 38 * unit);
}

function frame(nowMs) {
  const t = nowMs / 1000;
  const k = Math.floor(t / EMIT);
  if (k !== lastEmit) {
    lastEmit = k;
    if (amplitude(k * EMIT) > 1.5) {
      for (const side of [-1, 1]) {
        const slot = rings[ringPtr % RING_SLOTS];
        ringPtr++;
        slot.t0 = k * EMIT;
        slot.cx = fx + side * (gap / 2);
        slot.cy = topY + 4;
      }
    }
  }
  render(t);
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([
    document.fonts.load('600 9px "Inter Var"'),
    document.fonts.load('500 11px ui-monospace, Menlo, monospace'),
  ]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
