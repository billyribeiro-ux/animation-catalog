/**
 * Organ pipe standing waves. Four open flue pipes of different speaking lengths stand on a
 * wooden rack; a melody walks across them, and each pipe that is speaking blazes with its
 * fundamental standing wave drawn as a luminous envelope inside the body: displacement
 * antinodes at the lip and the mouth, a still node halfway, oscillating at that pipe's own
 * rate. Pipe heights are proportional to the real speaking length 343 / (2 f), and the mouth
 * glows with air ripples while a note sounds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NOTE_LEN = 0.65;     // seconds per melody step (matches the gate's 650 ms capture step)
const BASE_AMP = 7;        // px of idle shimmer in a silent pipe
const ACTIVE_AMP = 27;     // px half-width of the wave envelope in a speaking pipe (unit scale)
const RIPPLE_SPEED = 1.4;  // how fast mouth ripples travel, in cycles per second
// ---------------------------------------------------------------------------------------------

const NOTES = [
  { name: 'C4', hz: 262, omega: 2.2, core: '255, 196, 128', fill: '255, 186, 108' },
  { name: 'E4', hz: 330, omega: 2.9, core: '255, 216, 156', fill: '255, 202, 122' },
  { name: 'G4', hz: 392, omega: 3.6, core: '255, 236, 194', fill: '255, 216, 142' },
  { name: 'C5', hz: 523, omega: 4.6, core: '255, 248, 232', fill: '255, 230, 166' },
];
const MELODY = [[0], [1], [2], [3], [0, 2], [1], [3], [0, 1, 2, 3]];
const SPEED_OF_SOUND = 343;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const pipes = NOTES.map((note) => ({ note, x: 0, topY: 0, mouthY: 0, w: 0, grad: null }));

let W = 1;
let H = 1;
let unit = 1;
let baseY = 0;
let rackX0 = 0;
let rackX1 = 0;
let glow = null;

function makeGlow(color) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  rg.addColorStop(0, color);
  rg.addColorStop(1, 'rgba(18, 14, 10, 0)');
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
  baseY = H * 0.78;
  const pw = Math.max(64, Math.min(96, W * 0.068));
  const spacing = pw * 1.5;
  const centerX = W > 900 ? W * 0.66 : W * 0.5;
  const tallest = Math.min(H * 0.58, 430 * unit);
  rackX0 = centerX - 1.5 * spacing - pw * 0.8;
  rackX1 = centerX + 1.5 * spacing + pw * 0.8;
  for (let i = 0; i < pipes.length; i++) {
    const p = pipes[i];
    const speakingLength = SPEED_OF_SOUND / (2 * p.note.hz); // metres, for reference
    p.metres = speakingLength;
    p.x = centerX + (i - 1.5) * spacing;
    p.w = pw;
    p.h = tallest * (262 / p.note.hz);
    p.topY = baseY - p.h;
    p.mouthY = baseY - 22 * unit;
    p.grad = ctx.createLinearGradient(p.x - pw / 2, 0, p.x + pw / 2, 0);
    p.grad.addColorStop(0, '#5c4820');
    p.grad.addColorStop(0.3, '#b89148');
    p.grad.addColorStop(0.5, '#e6cd92');
    p.grad.addColorStop(0.78, '#96743e');
    p.grad.addColorStop(1, '#4d3a1a');
  }
  glow = makeGlow('rgba(255, 186, 100, 0.5)');
}

// Which pipes speak at time t, and the note-start time for envelope shaping.
function melodyAt(t) {
  const step = Math.floor(t / NOTE_LEN) % MELODY.length;
  const cycleLen = MELODY.length * NOTE_LEN;
  const cycle = Math.floor(t / cycleLen) * cycleLen;
  const start = cycle + step * NOTE_LEN;
  const attack = Math.min(1, (t - start) / 0.1);
  const release = Math.min(1, Math.max(0, start + NOTE_LEN - t) / 0.22);
  return { set: MELODY[step], start, env: attack * release };
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  const gw = 680 * unit;
  ctx.globalAlpha = 0.5;
  ctx.drawImage(glow, W * 0.66 - gw / 2, H * 0.42 - gw / 2, gw, gw);
  ctx.globalAlpha = 1;

  const { set, start, env } = melodyAt(t);

  // wooden rack
  ctx.fillStyle = '#221a12';
  ctx.beginPath();
  ctx.roundRect(rackX0, baseY, rackX1 - rackX0, 18 * unit, 5 * unit);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 170, 0.14)';
  ctx.fillRect(rackX0 + 4, baseY + 1, rackX1 - rackX0 - 8, 1.5);

  for (let i = 0; i < pipes.length; i++) {
    const p = pipes[i];
    const speaking = set.indexOf(i) >= 0;
    const amp = (BASE_AMP + (ACTIVE_AMP - BASE_AMP) * (speaking ? env : 0)) * unit;
    const phase = 2 * Math.PI * p.note.omega * t;
    const breathe = Math.abs(Math.cos(phase));

    // glow behind a speaking pipe, pulsing with the wave
    if (speaking && env > 0.02) {
      ctx.globalAlpha = env * (0.45 + 0.55 * breathe);
      const gw2 = p.w * 5;
      ctx.drawImage(glow, p.x - gw2 / 2, baseY - p.h * 0.52 - gw2 / 2, gw2, gw2);
      ctx.globalAlpha = 1;
    }

    // body
    ctx.fillStyle = p.grad;
    ctx.beginPath();
    ctx.roundRect(p.x - p.w / 2, p.topY, p.w, baseY - p.topY, 3 * unit);
    ctx.fill();
    // open slot at the lip
    ctx.fillStyle = '#1a1409';
    ctx.beginPath();
    ctx.roundRect(p.x - p.w * 0.26, p.topY + 2, p.w * 0.52, 4.5 * unit, 2 * unit);
    ctx.fill();
    // mouth cutout near the foot
    const mouthH = 26 * unit;
    ctx.fillStyle = '#17110b';
    ctx.beginPath();
    ctx.roundRect(p.x - p.w / 2 + 3, p.mouthY - mouthH, p.w - 6, mouthH + 6, 3 * unit);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 235, 190, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x - p.w / 2 + 4, p.mouthY - mouthH);
    ctx.lineTo(p.x + p.w / 2 - 4, p.mouthY - mouthH);
    ctx.stroke();

    // standing wave between lip and mouth: antinodes at both ends, node at half.
    // A shaded air column grounds the luminous envelope so it reads on the brass.
    const waveTop = p.topY + 10 * unit;
    const waveBottom = p.mouthY - mouthH - 5 * unit;
    const span = waveBottom - waveTop;
    ctx.fillStyle = 'rgba(26, 18, 9, 0.4)';
    ctx.beginPath();
    ctx.roundRect(p.x - p.w * 0.4, waveTop, p.w * 0.8, span, p.w * 0.2);
    ctx.fill();

    // envelope fill: +A(u) .. -A(u), A(u) = amp * cos(pi u) * cos(phase):
    // the whole luminous column swells and collapses with the oscillation
    const envAlpha = (speaking ? 0.1 + 0.26 * env : 0.07) * (0.3 + 0.7 * breathe);
    ctx.fillStyle = 'rgba(' + p.note.fill + ', ' + envAlpha.toFixed(3) + ')';
    ctx.beginPath();
    for (let s = 0; s <= 24; s++) {
      const u = s / 24;
      const y = waveTop + u * span;
      const half = Math.abs(amp * Math.cos(Math.PI * u)) * breathe;
      if (s === 0) ctx.moveTo(p.x + half, y);
      else ctx.lineTo(p.x + half, y);
    }
    for (let s = 24; s >= 0; s--) {
      const u = s / 24;
      const y = waveTop + u * span;
      ctx.lineTo(p.x - Math.abs(amp * Math.cos(Math.PI * u)) * breathe, y);
    }
    ctx.closePath();
    ctx.fill();

    // instantaneous wave: soft underglow stroke plus a bright core
    ctx.strokeStyle = speaking
      ? 'rgba(' + p.note.core + ', ' + (0.18 + 0.2 * env).toFixed(3) + ')'
      : 'rgba(255, 222, 156, 0.14)';
    ctx.lineWidth = 9 * unit;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let s = 0; s <= 24; s++) {
      const u = s / 24;
      const y = waveTop + u * span;
      const disp = amp * Math.cos(Math.PI * u) * Math.cos(phase);
      if (s === 0) ctx.moveTo(p.x + disp, y);
      else ctx.lineTo(p.x + disp, y);
    }
    ctx.stroke();
    ctx.strokeStyle = speaking
      ? 'rgba(' + p.note.core + ', ' + (0.5 + 0.5 * env).toFixed(3) + ')'
      : 'rgba(255, 228, 170, 0.4)';
    ctx.lineWidth = (speaking ? 3.4 : 1.8) * unit;
    ctx.stroke();

    // node tick at half the speaking length
    const nodeY = (waveTop + waveBottom) / 2;
    ctx.strokeStyle = speaking
      ? 'rgba(255, 244, 222, ' + (0.4 + 0.5 * env).toFixed(3) + ')'
      : 'rgba(243, 234, 217, 0.3)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x - p.w * 0.34, nodeY);
    ctx.lineTo(p.x + p.w * 0.34, nodeY);
    ctx.stroke();

    // ripples of air at the mouth while the note sounds
    if (speaking && env > 0.02) {
      ctx.globalAlpha = env;
      const mgw = p.w * 2.6;
      ctx.drawImage(glow, p.x - mgw / 2, p.mouthY - mgw / 2, mgw, mgw);
      ctx.globalAlpha = 1;
      for (let r = 0; r < 3; r++) {
        const prog = ((t - start) * RIPPLE_SPEED + r * 0.36) % 1;
        const rad = (10 + prog * 58) * unit;
        ctx.strokeStyle = 'rgba(255, 214, 150, ' + ((1 - prog) * 0.75).toFixed(3) + ')';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(p.x, p.mouthY + 4, rad, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }

    // labels under the rack
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 13px "Inter Var"';
    ctx.fillStyle = speaking ? '#ffd89a' : '#8a7a62';
    ctx.fillText(p.note.name, p.x, baseY + 36 * unit);
    ctx.font = '400 10px "Inter Var"';
    ctx.fillStyle = '#6a5c48';
    ctx.fillText(p.metres.toFixed(2) + ' m', p.x, baseY + 51 * unit);
  }
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([
    document.fonts.load('600 13px "Inter Var"'),
    document.fonts.load('400 10px "Inter Var"'),
  ]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
