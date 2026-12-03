/**
 * Organ pipe standing waves. Four open flue pipes of different speaking lengths stand on a
 * wooden rack; a melody walks across them, and each pipe that is speaking draws its
 * fundamental standing wave inside the body: a displacement antinode at the lip and the
 * mouth with a still node halfway, oscillating at that pipe's own rate. Pipe heights are
 * proportional to the real speaking length 343 / (2 f), and the mouth glows with air
 * ripples while a note sounds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NOTE_LEN = 1.2;      // seconds per melody step
const BASE_AMP = 3;        // px of idle shimmer in a silent pipe
const ACTIVE_AMP = 14;     // px of wave amplitude in a speaking pipe (unit scale)
const RIPPLE_SPEED = 1.4;  // how fast mouth ripples travel, in cycles per second
// ---------------------------------------------------------------------------------------------

const NOTES = [
  { name: 'C4', hz: 262, omega: 2.2 },
  { name: 'E4', hz: 330, omega: 2.9 },
  { name: 'G4', hz: 392, omega: 3.6 },
  { name: 'C5', hz: 523, omega: 4.6 },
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
  baseY = H * 0.76;
  const pw = Math.max(58, Math.min(84, W * 0.062));
  const spacing = pw * 1.45;
  const centerX = W > 900 ? W * 0.65 : W * 0.5;
  const tallest = Math.min(H * 0.5, 355 * unit);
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
    p.mouthY = baseY - 20 * unit;
    p.grad = ctx.createLinearGradient(p.x - pw / 2, 0, p.x + pw / 2, 0);
    p.grad.addColorStop(0, '#6b5426');
    p.grad.addColorStop(0.3, '#caa45c');
    p.grad.addColorStop(0.5, '#ecd49b');
    p.grad.addColorStop(0.78, '#a5824a');
    p.grad.addColorStop(1, '#59441f');
  }
  glow = makeGlow('rgba(255, 190, 110, 0.42)');
}

// Which pipes speak at time t, and the note-start time for envelope shaping.
function melodyAt(t) {
  const step = Math.floor(t / NOTE_LEN) % MELODY.length;
  const cycleLen = MELODY.length * NOTE_LEN;
  const cycle = Math.floor(t / cycleLen) * cycleLen;
  const start = cycle + step * NOTE_LEN;
  const attack = Math.min(1, (t - start) / 0.12);
  const release = Math.min(1, Math.max(0, start + NOTE_LEN - t) / 0.3);
  return { set: MELODY[step], start, env: attack * release };
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  const gw = 640 * unit;
  ctx.globalAlpha = 0.45;
  ctx.drawImage(glow, W * 0.65 - gw / 2, H * 0.42 - gw / 2, gw, gw);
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

    // glow behind a speaking pipe
    if (speaking && env > 0.02) {
      ctx.globalAlpha = env * 0.85;
      const gw2 = p.w * 4.4;
      ctx.drawImage(glow, p.x - gw2 / 2, baseY - p.h * 0.5 - gw2 / 2, gw2, gw2);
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
    ctx.roundRect(p.x - p.w * 0.26, p.topY + 2, p.w * 0.52, 4 * unit, 2 * unit);
    ctx.fill();
    // mouth cutout near the foot
    const mouthH = 24 * unit;
    ctx.fillStyle = '#17110b';
    ctx.beginPath();
    ctx.roundRect(p.x - p.w / 2 + 3, p.mouthY - mouthH, p.w - 6, mouthH + 6, 3 * unit);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 235, 190, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p.x - p.w / 2 + 4, p.mouthY - mouthH);
    ctx.lineTo(p.x + p.w / 2 - 4, p.mouthY - mouthH);
    ctx.stroke();

    // standing wave between lip and mouth: antinodes at both ends, node at half
    const waveTop = p.topY + 8 * unit;
    const waveBottom = p.mouthY - mouthH - 2 * unit;
    ctx.strokeStyle = speaking
      ? 'rgba(255, 232, 180, ' + (0.45 + 0.55 * env).toFixed(3) + ')'
      : 'rgba(255, 222, 156, 0.3)';
    ctx.lineWidth = speaking ? 3 : 1.6;
    ctx.beginPath();
    for (let s = 0; s <= 22; s++) {
      const u = s / 22;
      const y = waveTop + u * (waveBottom - waveTop);
      const disp = amp * Math.cos(Math.PI * u) * Math.cos(phase);
      if (s === 0) ctx.moveTo(p.x + disp, y);
      else ctx.lineTo(p.x + disp, y);
    }
    ctx.stroke();
    // node tick at half the speaking length
    const nodeY = (waveTop + waveBottom) / 2;
    ctx.strokeStyle = 'rgba(243, 234, 217, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x - p.w * 0.3, nodeY);
    ctx.lineTo(p.x + p.w * 0.3, nodeY);
    ctx.stroke();

    // ripples of air at the mouth while the note sounds
    if (speaking && env > 0.02) {
      for (let r = 0; r < 3; r++) {
        const prog = ((t - start) * RIPPLE_SPEED + r * 0.36) % 1;
        const rad = (8 + prog * 42) * unit;
        ctx.strokeStyle = 'rgba(255, 214, 150, ' + ((1 - prog) * 0.7 * env).toFixed(3) + ')';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.mouthY + 4, rad, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }

    // labels under the rack
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '600 12px "Inter Var"';
    ctx.fillStyle = speaking ? '#ffd89a' : '#8a7a62';
    ctx.fillText(p.note.name, p.x, baseY + 34 * unit);
    ctx.font = '400 9px "Inter Var"';
    ctx.fillStyle = '#6a5c48';
    ctx.fillText(p.metres.toFixed(2) + ' m', p.x, baseY + 48 * unit);
  }
}

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([
    document.fonts.load('600 12px "Inter Var"'),
    document.fonts.load('400 9px "Inter Var"'),
  ]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
