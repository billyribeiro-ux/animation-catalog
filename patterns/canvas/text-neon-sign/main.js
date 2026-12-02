/**
 * Canvas neon sign: custom bent-glass monoline letterforms over a textured dark brick facade,
 * rendered with multi-pass additive strokes, pre-baked ambient wall glows, chasing frame
 * bulbs, and time-driven transformer flicker.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'VELVET'; // displayed in primary bent-glass tubes
const SUBTITLE = 'LOUNGE · 24H';
const PRIMARY_HEX = '#ff2a85'; // hot magenta-rose neon gas
const SECONDARY_HEX = '#2de2ff'; // argon-cyan secondary tube
const TUBE_SCALE = 1.0; // overall sign scale multiplier
const FLICKER_INDEX = 4; // letter index with a restless ballast ('E')
const CHASE_SPEED = 2.6; // border bulb chase revolutions per cycle
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const readout = document.querySelector('[data-readout]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let wallCanvas = null;

// Pre-baked radial bloom sprites (no gradient allocation inside render).
function makeGlowSprite(r, g, b, size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.65)`);
  grad.addColorStop(0.35, `rgba(${r},${g},${b},0.22)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const pinkWash = makeGlowSprite(255, 42, 133, 192);
const cyanWash = makeGlowSprite(45, 226, 255, 192);
const bulbGlow = makeGlowSprite(255, 195, 110, 64);

// Single-stroke geometric bent-glass glyph definitions in a 0..1 × 0..1 box.
const GLYPHS = {
  V: (p, x, y, w, h) => {
    p.moveTo(x + w * 0.06, y + h * 0.04);
    p.lineTo(x + w * 0.5, y + h * 0.96);
    p.lineTo(x + w * 0.94, y + h * 0.04);
  },
  E: (p, x, y, w, h) => {
    p.moveTo(x + w * 0.9, y + h * 0.05);
    p.lineTo(x + w * 0.12, y + h * 0.05);
    p.lineTo(x + w * 0.12, y + h * 0.95);
    p.lineTo(x + w * 0.92, y + h * 0.95);
    p.moveTo(x + w * 0.14, y + h * 0.5);
    p.lineTo(x + w * 0.76, y + h * 0.5);
  },
  L: (p, x, y, w, h) => {
    p.moveTo(x + w * 0.16, y + h * 0.04);
    p.lineTo(x + w * 0.16, y + h * 0.95);
    p.lineTo(x + w * 0.92, y + h * 0.95);
  },
  T: (p, x, y, w, h) => {
    p.moveTo(x + w * 0.04, y + h * 0.05);
    p.lineTo(x + w * 0.96, y + h * 0.05);
    p.moveTo(x + w * 0.5, y + h * 0.07);
    p.lineTo(x + w * 0.5, y + h * 0.96);
  },
};

function buildBrickWall() {
  wallCanvas = document.createElement('canvas');
  wallCanvas.width = Math.max(1, Math.round(width));
  wallCanvas.height = Math.max(1, Math.round(height));
  const wctx = wallCanvas.getContext('2d');
  wctx.fillStyle = '#09080f';
  wctx.fillRect(0, 0, wallCanvas.width, wallCanvas.height);

  const brickW = Math.max(46, Math.round(64 * unit));
  const brickH = Math.max(20, Math.round(28 * unit));
  const mortar = 3;
  let seed = 91;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let row = 0; row * brickH < wallCanvas.height + brickH; row++) {
    const offset = (row % 2) * (brickW * 0.5);
    for (let col = -1; col * brickW < wallCanvas.width + brickW; col++) {
      const shade = 14 + Math.floor(rnd() * 11);
      wctx.fillStyle = `rgb(${shade + 3},${shade},${shade + 8})`;
      wctx.fillRect(
        col * brickW + offset + mortar * 0.5,
        row * brickH + mortar * 0.5,
        brickW - mortar,
        brickH - mortar
      );
    }
  }
}

function strokeNeon(path, color, coreColor, thickness, intensity) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Unlit dark glass housing underneath so even dim tubes read as physical glass.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = '#1b1624';
  ctx.lineWidth = thickness * 1.45;
  ctx.stroke(path);

  if (intensity <= 0.04) return;

  ctx.globalCompositeOperation = 'lighter';
  const passes = [
    [thickness * 5.2, 0.08 * intensity, color],
    [thickness * 2.8, 0.19 * intensity, color],
    [thickness * 1.5, 0.45 * intensity, color],
    [thickness * 0.88, 0.9 * intensity, color],
    [thickness * 0.42, 0.95 * intensity, coreColor],
  ];
  for (let i = 0; i < passes.length; i++) {
    const [lw, alpha, stroke] = passes[i];
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke(path);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

// Deterministic neon ballast intensity curve so every frame shows vivid tube behavior.
function letterPower(index, t) {
  const phase = t % 3.6;
  // Brief staggered ignition ripple right at load / loop start.
  const igniteAt = index * 0.08;
  if (phase < igniteAt) return 0.14;
  if (phase < igniteAt + 0.12) return 0.55;

  if (index === FLICKER_INDEX) {
    // Classic failing transformer stutter: dims and buzzes visibly through mid-cycle.
    if (phase > 0.55 && phase < 1.45) {
      return Math.sin(t * 28) > 0.55 ? 0.85 : 0.14;
    }
    if (phase > 2.25 && phase < 2.7) {
      return Math.sin(t * 36) > 0.4 ? 0.9 : 0.16;
    }
  }
  // Subtle 60Hz hum modulation across all tubes.
  return 0.94 + 0.06 * Math.sin(t * 19 + index * 1.7);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  buildBrickWall();
}

function render(t) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(wallCanvas, 0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.47;
  const signW = Math.min(width * 0.74, 780 * unit * TUBE_SCALE);
  const signH = Math.min(height * 0.5, 310 * unit * TUBE_SCALE);
  const sx = cx - signW * 0.5;
  const sy = cy - signH * 0.5;
  const radius = 34 * unit;

  // Ambient neon wash cast onto the brick facade.
  const globalPulse = 0.88 + 0.12 * Math.sin(t * 2.4);
  const flickPower = letterPower(FLICKER_INDEX, t);
  const cyanPower = 0.7 + 0.3 * Math.sin(t * 2.9 - 0.6);

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.52 * globalPulse;
  ctx.drawImage(pinkWash, cx - signW * 0.78, cy - signH * 1.05, signW * 1.56, signH * 1.9);
  ctx.globalAlpha = 0.34 * cyanPower;
  ctx.drawImage(cyanWash, cx - signW * 0.58, cy + signH * 0.08, signW * 1.16, signH * 0.95);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Mounting frame backing shadow.
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 10 * unit;
  ctx.beginPath();
  ctx.roundRect(sx + 6 * unit, sy + 9 * unit, signW, signH, radius);
  ctx.stroke();

  // Outer cyan neon border tube.
  const borderPath = new Path2D();
  borderPath.roundRect(sx, sy, signW, signH, radius);
  strokeNeon(borderPath, SECONDARY_HEX, '#e8fbff', 5.2 * unit, 0.82 + 0.18 * cyanPower);

  // Inner thin accent rail.
  const innerPath = new Path2D();
  const inset = 14 * unit;
  innerPath.roundRect(sx + inset, sy + inset, signW - inset * 2, signH - inset * 2, radius * 0.72);
  strokeNeon(innerPath, PRIMARY_HEX, '#fff0f7', 2.4 * unit, 0.45 + 0.25 * Math.sin(t * 2.1));

  // Primary bent-glass letters: VELVET.
  const letters = WORD.split('');
  const padX = signW * 0.11;
  const letterGap = signW * 0.036;
  const letterW = (signW - padX * 2 - letterGap * (letters.length - 1)) / letters.length;
  const letterH = signH * 0.46;
  const letterY = sy + signH * 0.18;

  for (let i = 0; i < letters.length; i++) {
    const ch = letters[i];
    const lx = sx + padX + i * (letterW + letterGap);
    const p = new Path2D();
    if (GLYPHS[ch]) GLYPHS[ch](p, lx, letterY, letterW, letterH);
    const power = letterPower(i, t);

    // Local brick glow behind each individual lit letter.
    if (power > 0.2) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.24 * power;
      ctx.drawImage(pinkWash, lx - letterW * 0.7, letterY - letterH * 0.45, letterW * 2.4, letterH * 1.9);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    strokeNeon(p, PRIMARY_HEX, '#fff3f9', 6.4 * unit, power);
  }

  // Secondary neon caption tube ("LOUNGE · 24H") at the bottom of the frame.
  const subY = sy + signH * 0.82;
  ctx.font = `600 ${Math.round(21 * unit)}px 'Mona Sans Var', 'Inter Var', system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.letterSpacing = `${Math.round(7 * unit)}px`;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = SECONDARY_HEX;
  ctx.globalAlpha = 0.25 * cyanPower;
  ctx.fillText(SUBTITLE, cx, subY);
  ctx.lineWidth = 4 * unit;
  ctx.strokeStyle = SECONDARY_HEX;
  ctx.globalAlpha = 0.5 * cyanPower;
  ctx.strokeText(SUBTITLE, cx, subY);
  ctx.fillStyle = '#e8fbff';
  ctx.globalAlpha = 0.92 * cyanPower;
  ctx.fillText(SUBTITLE, cx, subY);
  ctx.letterSpacing = '0px';
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Chasing warm incandescent marquee lamps along the top and bottom rails.
  const lampCount = 18;
  const wavePos = (t * CHASE_SPEED * 4.5) % lampCount;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < lampCount; i++) {
    const frac = (i + 0.5) / lampCount;
    const lx = sx + radius + frac * (signW - radius * 2);
    const dist = Math.min(
      Math.abs(i - wavePos),
      lampCount - Math.abs(i - wavePos)
    );
    const lit = Math.max(0.18, 1 - dist * 0.28);
    const r = (4.2 + lit * 2.2) * unit;
    for (let row = 0; row < 2; row++) {
      const ly = row === 0 ? sy - 16 * unit : sy + signH + 16 * unit;
      ctx.globalAlpha = lit * 0.85;
      ctx.drawImage(bulbGlow, lx - r * 4, ly - r * 4, r * 8, r * 8);
      ctx.fillStyle = '#fff5d8';
      ctx.globalAlpha = lit;
      ctx.beginPath();
      ctx.arc(lx, ly, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const kv = (14.2 + flickPower * 0.8 + cyanPower * 0.3).toFixed(1);
  readout.textContent = `${kv} KV · ${flickPower < 0.4 ? 'ARC' : 'LOCK'}`;
}

const t0 = performance.now();
function loop(now) {
  render((now - t0) / 1000);
  requestAnimationFrame(loop);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
requestAnimationFrame(loop);
