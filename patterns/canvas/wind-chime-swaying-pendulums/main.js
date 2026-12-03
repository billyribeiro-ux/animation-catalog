/**
 * Wind chimes as swaying pendulums. Six brass tubes hang from a beam, each swinging with
 * its own pendulum frequency and phase. Deterministic gusts on a slow cycle raise the sway
 * amplitude; when two neighbouring tubes swing close enough, both flash, a ring expands
 * from the contact point, the chime counter ticks and the tube's note floats away. The
 * whole scene is a pure function of the clock, so it warms up mid-gust and never holds
 * state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GUST_PERIOD = 7;     // seconds per gust cycle
const SWAY_MAX = 0.21;     // radians, sway angle at full gust
const STRING_LEN = 30;     // px of string between the hook and the tube (unit scale)
const TUBE_W = 16;         // px tube width (unit scale)
const COLLIDE_DIST = 20;   // px between tube bottoms that counts as a strike (unit scale)
const COOLDOWN = 1.6;      // seconds before the same pair can strike again
const FLASH_TIME = 1.2;    // seconds a struck tube stays bright
const RING_TIME = 0.9;     // seconds a chime ring takes to expand
// ---------------------------------------------------------------------------------------------

const TUBES = 6;
const NOTES = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7'];
const LENGTHS = [148, 143, 152, 146, 150, 144]; // relative tube lengths

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const rings = Array.from({ length: 12 }, () => ({ t0: -1, x: 0, y: 0 }));
const floats = Array.from({ length: 12 }, () => ({ t0: -1, x: 0, y: 0, note: '' }));
let ringPtr = 0;
let floatPtr = 0;
const lastHit = new Array(TUBES - 1).fill(-10);
const flashT = new Array(TUBES).fill(-10);
let chimes = 0;

let W = 1;
let H = 1;
let unit = 1;
let beamY = 0;
const anchors = new Array(TUBES).fill(0);
const lengths = new Array(TUBES).fill(0);
const grads = new Array(TUBES).fill(null);
let tubeGlow = null;

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// Gust envelope for tube i: a calm base plus three travelling bursts per cycle.
function gust(t, i) {
  const p = ((t + i * 0.5) % GUST_PERIOD) / GUST_PERIOD;
  let e = 0.25;
  for (let k = 0; k < 3; k++) {
    const c = 0.2 + 0.28 * k;
    const strength = 0.55 + 0.45 * hash(k * 3.7 + i);
    e += strength * Math.exp(-Math.pow((p - c) / 0.05, 2));
  }
  return e;
}

function swayAngle(t, i) {
  const omega = 2.0 + i * 0.17;
  const phase = i * 2.4;
  return SWAY_MAX * Math.min(1.15, gust(t, i)) * Math.sin(omega * t + phase);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
  beamY = H * 0.2;
  const spacing = 62 * unit;
  const groupX = W > 900 ? W * 0.68 : W * 0.5;
  for (let i = 0; i < TUBES; i++) {
    anchors[i] = groupX + (i - (TUBES - 1) / 2) * spacing;
    lengths[i] = LENGTHS[i] * 1.4 * unit;
    grads[i] = ctx.createLinearGradient(-TUBE_W * unit / 2, 0, TUBE_W * unit / 2, 0);
    grads[i].addColorStop(0, '#8a6a38');
    grads[i].addColorStop(0.35, '#dfc088');
    grads[i].addColorStop(0.55, '#f0d9a8');
    grads[i].addColorStop(0.8, '#a5824a');
    grads[i].addColorStop(1, '#6e5426');
  }
  tubeGlow = document.createElement('canvas');
  tubeGlow.width = 96;
  tubeGlow.height = 96;
  const g = tubeGlow.getContext('2d');
  const rg = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  rg.addColorStop(0, 'rgba(255, 238, 200, 0.8)');
  rg.addColorStop(1, 'rgba(255, 238, 200, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 96, 96);
}

function bottomOf(t, i) {
  const theta = swayAngle(t, i);
  const total = STRING_LEN * unit + lengths[i];
  return [anchors[i] + Math.sin(theta) * total, beamY + 13 * unit + 3 + Math.cos(theta) * total];
}

function checkCollisions(t) {
  for (let i = 0; i < TUBES - 1; i++) {
    if (t - lastHit[i] < COOLDOWN) continue;
    const p1 = bottomOf(t, i);
    const p2 = bottomOf(t, i + 1);
    const dx = p1[0] - p2[0];
    const dy = p1[1] - p2[1];
    if (Math.hypot(dx, dy) < COLLIDE_DIST * unit) {
      lastHit[i] = t;
      flashT[i] = t;
      flashT[i + 1] = t;
      chimes++;
      const ring = rings[ringPtr % rings.length];
      ringPtr++;
      ring.t0 = t;
      ring.x = (p1[0] + p2[0]) / 2;
      ring.y = (p1[1] + p2[1]) / 2;
      const float = floats[floatPtr % floats.length];
      floatPtr++;
      float.t0 = t;
      float.x = ring.x;
      float.y = ring.y;
      float.note = NOTES[i % NOTES.length];
    }
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);

  // beam across the top of the chime group
  const x0 = anchors[0] - 46 * unit;
  const x1 = anchors[TUBES - 1] + 46 * unit;
  ctx.fillStyle = '#4a3826';
  ctx.beginPath();
  ctx.roundRect(x0, beamY, x1 - x0, 13 * unit, 4 * unit);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 210, 0.25)';
  ctx.fillRect(x0 + 3, beamY + 1.5, x1 - x0 - 6, 1.5);
  for (let i = 0; i < TUBES; i++) {
    ctx.beginPath();
    ctx.arc(anchors[i], beamY + 13 * unit + 3, 3 * unit, 0, Math.PI * 2);
    ctx.fillStyle = '#a5824a';
    ctx.fill();
  }

  // tubes
  for (let i = 0; i < TUBES; i++) {
    const theta = swayAngle(t, i);
    const hookY = beamY + 13 * unit + 3;
    const flash = Math.max(0, 1 - (t - flashT[i]) / FLASH_TIME);
    ctx.save();
    ctx.translate(anchors[i], hookY);
    ctx.rotate(theta);
    if (flash > 0.02) {
      ctx.globalAlpha = flash * 0.7;
      const gw = lengths[i] * 1.4;
      ctx.drawImage(tubeGlow, -gw / 2, STRING_LEN * unit, gw, gw);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = '#8a7f6a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, STRING_LEN * unit);
    ctx.stroke();
    ctx.fillStyle = grads[i];
    ctx.beginPath();
    ctx.roundRect(-TUBE_W * unit / 2, STRING_LEN * unit, TUBE_W * unit, lengths[i], 3 * unit);
    ctx.fill();
    // tuning band near the bottom
    ctx.fillStyle = 'rgba(60, 44, 20, 0.55)';
    ctx.fillRect(-TUBE_W * unit / 2 + 1, STRING_LEN * unit + lengths[i] - 9 * unit, TUBE_W * unit - 2, 4 * unit);
    if (flash > 0.02) {
      ctx.strokeStyle = 'rgba(255, 244, 220, ' + (flash * 0.85).toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-TUBE_W * unit / 2, STRING_LEN * unit, TUBE_W * unit, lengths[i], 3 * unit);
      ctx.stroke();
    }
    ctx.restore();
  }

  // chime rings
  for (const ring of rings) {
    if (ring.t0 < 0) continue;
    const p = (t - ring.t0) / RING_TIME;
    if (p < 0 || p > 1) continue;
    ctx.strokeStyle = 'rgba(164, 98, 44, ' + ((1 - p) * 0.65).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, (10 + p * 55) * unit, 0, Math.PI * 2);
    ctx.stroke();
  }

  // floating note names
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  for (const float of floats) {
    if (float.t0 < 0) continue;
    const p = (t - float.t0) / 1.2;
    if (p < 0 || p > 1) continue;
    ctx.fillStyle = 'rgba(164, 98, 44, ' + (1 - p).toFixed(3) + ')';
    ctx.fillText(float.note, float.x, float.y - 12 * unit - p * 26 * unit);
  }

  // chime counter
  ctx.textAlign = 'right';
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#a08c6c';
  ctx.fillText('CHIMES ' + String(chimes).padStart(2, '0'), W - 6 * unit * 8, 9 * unit * 8);
}

function frame(nowMs) {
  const t = nowMs / 1000;
  checkCollisions(t);
  render(t);
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([document.fonts.load('600 12px ui-monospace, Menlo, monospace')]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
