/**
 * Morse signal lamp. The message is compiled once into flash intervals and character
 * spans; lamp brightness, the expanding telegraph rings and the decoding strip are all
 * pure functions of the looped clock. A static painted backdrop (sky, sea, cliff, lamp
 * mast) is prerendered once per layout and blitted under the dynamic light.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'HELLO WORLD';
const UNIT = 0.34;        // seconds per dot; a dash is three
const WARM = 1.6;         // seconds of message already sent when the page opens
const RING_LIFE = 1.9;    // seconds a telegraph ring expands for
const RING_SPEED = 190;   // ring expansion, px/s
const LAMP_X = 0.24;      // lamp position across the viewport
const LAMP_Y = 0.55;      // lamp position down the viewport
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = '"Inter Var", sans-serif';
const SERIF = '"Lora Var", Georgia, serif';

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
};

// Compile the message into flash intervals and character spans.
const flashes = [];
const chars = [];
{
  let cursor = 0;
  for (const ch of MESSAGE) {
    if (ch === ' ') {
      cursor += 4 * UNIT; // the letter gap already added three
      continue;
    }
    const symStart = flashes.length;
    chars.push({ t0: cursor, ch, symStart });
    for (const sym of MORSE[ch]) {
      const dur = sym === '.' ? UNIT : 3 * UNIT;
      flashes.push({ t0: cursor, t1: cursor + dur });
      cursor += dur + UNIT;
    }
    cursor += 2 * UNIT; // complete the three-unit letter gap
  }
  var LOOP = cursor;
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, lx = 0, ly = 0, beamGrad = null, glowSprite = null, bg = null;

function makeGlow(rgb) {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${rgb},0.6)`);
  grad.addColorStop(0.4, `rgba(${rgb},0.18)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

function makeBackground() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const horizon = H * 0.7;
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#0a1220');
  sky.addColorStop(1, '#12203a');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, horizon);
  const sea = g.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, '#0d1c33');
  sea.addColorStop(1, '#070f1d');
  g.fillStyle = sea;
  g.fillRect(0, horizon, W, H - horizon);
  g.strokeStyle = 'rgba(150,180,220,0.25)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, horizon + 0.5);
  g.lineTo(W, horizon + 0.5);
  g.stroke();
  // Static glints on the water.
  let seed = 41;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 34; i++) {
    const x = rnd() * W;
    const y = horizon + 12 + rnd() * (H - horizon - 30);
    g.globalAlpha = 0.05 + rnd() * 0.08;
    g.fillStyle = '#9db6d4';
    g.fillRect(x, y, 14 + rnd() * 30, 1.5);
  }
  g.globalAlpha = 1;
  // Stars.
  for (let i = 0; i < 130; i++) {
    const x = rnd() * W;
    const y = rnd() * horizon * 0.85;
    g.globalAlpha = 0.2 + rnd() * 0.5;
    g.fillStyle = '#cfe2ee';
    g.beginPath();
    g.arc(x, y, 0.5 + rnd() * 1, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  // Cliff silhouette.
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, H * 0.72);
  g.lineTo(W * 0.08, H * 0.68);
  g.lineTo(W * 0.17, H * 0.62);
  g.lineTo(W * 0.26, H * 0.585);
  g.lineTo(W * 0.34, H * 0.63);
  g.lineTo(W * 0.42, H * 0.7);
  g.lineTo(W * 0.5, H * 0.78);
  g.lineTo(W * 0.55, H);
  g.closePath();
  g.fillStyle = '#060b14';
  g.fill();
  // Lattice mast under the lamp.
  const baseX = lx;
  const baseY = H * 0.585;
  const topY = ly + 7;
  g.strokeStyle = '#131e2e';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(baseX - 9, baseY);
  g.lineTo(baseX - 3, topY);
  g.moveTo(baseX + 9, baseY);
  g.lineTo(baseX + 3, topY);
  for (let k = 0; k < 3; k++) {
    const y = baseY + ((topY - baseY) * (k + 1)) / 3.5;
    g.moveTo(baseX - 8 + k * 1.6, y);
    g.lineTo(baseX + 8 - k * 1.6, y);
  }
  g.stroke();
  // Lamp housing.
  g.fillStyle = '#10192a';
  g.beginPath();
  g.roundRect(lx - 11, ly - 11, 22, 22, 5);
  g.fill();
  g.strokeStyle = 'rgba(255,216,138,0.35)';
  g.lineWidth = 1;
  g.stroke();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lx = W * LAMP_X;
  ly = H * LAMP_Y;
  beamGrad = ctx.createLinearGradient(lx, ly, lx + Math.max(500, W * 0.68), ly - 20);
  beamGrad.addColorStop(0, 'rgba(255,236,190,0.5)');
  beamGrad.addColorStop(1, 'rgba(255,236,190,0)');
  glowSprite = makeGlow('255,220,150');
  makeBackground();
}

function render(now) {
  const t = ((now / 1000 + WARM) % LOOP + LOOP) % LOOP;

  // Lamp brightness: on during a flash, exponential decay after it.
  let brightness = 0;
  let lastEnd = -1;
  for (const f of flashes) {
    if (t >= f.t0 && t < f.t1) {
      brightness = 1;
      break;
    }
    if (f.t1 <= t && f.t1 > lastEnd) lastEnd = f.t1;
  }
  if (brightness === 0 && lastEnd >= 0) brightness = Math.exp(-(t - lastEnd) / 0.2);

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // Beam wedge, breathing with the lamp.
  ctx.globalAlpha = 0.05 + brightness * 0.5;
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 8);
  ctx.lineTo(lx + W, ly - H * 0.1);
  ctx.lineTo(lx + W, ly + H * 0.055);
  ctx.lineTo(lx, ly + 8);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Telegraph rings, one per flash, expanding over the scene.
  for (const f of flashes) {
    const age = t - f.t0;
    if (age < 0 || age > RING_LIFE) continue;
    const r = 20 + age * RING_SPEED;
    const alpha = (1 - age / RING_LIFE) * 0.45;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, TAU);
    ctx.strokeStyle = `rgba(255,224,160,${alpha})`;
    ctx.lineWidth = 0.5 + 1.6 * (1 - age / RING_LIFE);
    ctx.stroke();
  }

  // Lamp core and glow.
  const gs = 90 + brightness * 240;
  ctx.drawImage(glowSprite, lx - gs / 2, ly - gs / 2, gs, gs);
  ctx.beginPath();
  ctx.arc(lx, ly, 4.5 + brightness * 3.5, 0, TAU);
  ctx.fillStyle = '#fff2d0';
  ctx.fill();

  // Decoding strip: message chars, the current one boxed with its dots and dashes.
  const startX = W * 0.36;
  const charY = H - 96;
  const pitch = 36;
  let current = -1;
  for (let ci = 0; ci < chars.length; ci++) {
    const c = chars[ci];
    const end = ci + 1 < chars.length ? chars[ci + 1].t0 : LOOP;
    if (t >= c.t0 && t < end) current = ci;
  }
  ctx.font = `600 22px ${SANS}`;
  ctx.textAlign = 'center';
  for (let ci = 0; ci < chars.length; ci++) {
    const c = chars[ci];
    if (c.ch === ' ') continue;
    const x = startX + ci * pitch;
    if (ci > current) continue;
    const age = t - c.t0;
    const alpha = ci === current ? 1 : Math.max(0.4, 1 - age / (8 * UNIT));
    if (ci === current) {
      ctx.fillStyle = 'rgba(255,216,138,0.1)';
      ctx.fillRect(x - pitch / 2 + 3, charY - 24, pitch - 6, 52);
      ctx.strokeStyle = 'rgba(255,216,138,0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - pitch / 2 + 3, charY - 24, pitch - 6, 52);
    }
    ctx.fillStyle = `rgba(238,242,246,${alpha})`;
    ctx.fillText(c.ch, x, charY);
    // Symbols keyed so far for the current character.
    const ch = chars[ci];
    const end = ci + 1 < chars.length ? chars[ci + 1].t0 : LOOP;
    ctx.font = `500 12px ${MONO}`;
    for (let s = 0; s < MORSE[ch.ch].length; s++) {
      const f = flashes[ch.symStart + s];
      if (f.t0 > t) break;
      const sym = MORSE[ch.ch][s] === '.' ? '·' : '—';
      ctx.fillStyle = 'rgba(255,216,138,0.85)';
      ctx.fillText(sym, x - (MORSE[ch.ch].length - 1) * 6 + s * 12, charY + 22);
    }
    if (t < end && ci === current) break;
    ctx.font = `600 22px ${SANS}`;
  }

  // Status readout.
  ctx.textAlign = 'right';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(147,163,184,0.85)';
  ctx.fillText(`MSG ${MESSAGE} · ${(1.2 / UNIT).toFixed(1)} WPM`, W - 44, H - 44);
  ctx.textAlign = 'left';
}

layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) {
  document.fonts.load('600 22px "Inter Var"');
  document.fonts.load('500 12px ui-monospace');
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
