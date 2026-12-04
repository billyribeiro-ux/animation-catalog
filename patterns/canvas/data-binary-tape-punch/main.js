/**
 * Punch-tape reader. A paper tape scrolls continuously under a reader head: each
 * character of the message is one column of eight bit holes, punched for 1 and dimpled
 * for 0, with sprocket holes along the centreline. Holes passing the head light up, and
 * a dark panel decodes the current byte — glyph, hex, decimal and a lit LED per channel.
 * A static desk backdrop is prerendered once per layout; the frame loop only draws the
 * moving holes, the head and the panel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'TELETYPE/ARCHIVE/CHANNEL/EIGHT/READY ';
const PITCH = 64;          // px per character column
const SPEED = 74;          // px/s tape travel
const TAPE_HALF = 88;      // half the tape strip height, px
const HOLE_R = 6.2;        // data hole radius, px
const SPROCKET_R = 3;      // sprocket hole radius, px
const HEAD_X = 0.58;       // reader head position across the viewport
const TAPE_Y = 0.47;       // tape centreline down the viewport
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = '"Inter Var", sans-serif';

const CH_Y = [-66, -48, -30, -12, 12, 30, 48, 66]; // channel rows, MSB first

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, tapeY = 0, headX = 0, glowSprite = null, bg = null;

function makeGlow(rgb) {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${rgb},0.8)`);
  grad.addColorStop(0.4, `rgba(${rgb},0.25)`);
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
  g.fillStyle = '#efe6d2';
  g.fillRect(0, 0, W, H);
  // Soft desk shading at the very top and bottom.
  const topShade = g.createLinearGradient(0, 0, 0, 90);
  topShade.addColorStop(0, 'rgba(90,70,40,0.10)');
  topShade.addColorStop(1, 'rgba(90,70,40,0)');
  g.fillStyle = topShade;
  g.fillRect(0, 0, W, 90);
  // Tape shadow and strip.
  g.fillStyle = 'rgba(60,45,25,0.16)';
  g.fillRect(0, tapeY - TAPE_HALF - 20, W, 20);
  g.fillStyle = 'rgba(60,45,25,0.16)';
  g.fillRect(0, tapeY + TAPE_HALF, W, 20);
  g.fillStyle = '#f4e9cd';
  g.fillRect(0, tapeY - TAPE_HALF, W, TAPE_HALF * 2);
  g.fillStyle = 'rgba(90,70,40,0.35)';
  g.fillRect(0, tapeY - TAPE_HALF, W, 1.5);
  g.fillRect(0, tapeY + TAPE_HALF - 1.5, W, 1.5);
  // Aged paper mottling.
  let seed = 13;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W;
    const y = tapeY - TAPE_HALF + rnd() * TAPE_HALF * 2;
    g.globalAlpha = 0.05 + rnd() * 0.05;
    g.fillStyle = '#8a6a3a';
    g.beginPath();
    g.arc(x, y, 4 + rnd() * 16, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  // Desk ruler strip at the bottom.
  g.fillStyle = '#e2d5b6';
  g.fillRect(0, H - 64, W, 64);
  g.fillStyle = 'rgba(90,70,40,0.3)';
  g.fillRect(0, H - 64, W, 1.5);
  g.font = `500 9px ${MONO}`;
  g.textAlign = 'left';
  for (let x = 40, n = 0; x < W; x += 40, n++) {
    const major = n % 5 === 0;
    g.fillStyle = 'rgba(90,70,40,0.4)';
    g.fillRect(x, H - 64, 1, major ? 14 : 8);
    if (major) {
      g.fillStyle = 'rgba(90,70,40,0.55)';
      g.fillText(String(n / 5), x + 4, H - 42);
    }
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  tapeY = H * TAPE_Y;
  headX = W * HEAD_X;
  glowSprite = makeGlow('255,170,60');
  makeBackground();
}

function render(now) {
  const t = now / 1000;
  const travel = t * SPEED;
  const u = (travel / PITCH) % 1;
  const base = Math.floor(travel / PITCH);
  const len = MESSAGE.length;
  const headCol = (base + Math.round(u)) % len;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // The tape: columns of bit holes plus sprockets, marching left.
  const rows = Math.ceil(W / PITCH) + 2;
  ctx.textAlign = 'left';
  for (let r = 0; r < rows; r++) {
    const x = headX + r * PITCH - u * PITCH;
    if (x < -PITCH || x > W + PITCH) continue;
    const code = MESSAGE.charCodeAt((base + r) % len) & 255;
    // Bit holes: punched open for 1, dimpled for 0.
    for (let ch = 0; ch < 8; ch++) {
      const y = tapeY + CH_Y[ch];
      const bit = (code >> (7 - ch)) & 1;
      if (bit) {
        ctx.beginPath();
        ctx.arc(x, y, HOLE_R, 0, TAU);
        ctx.fillStyle = '#2b2012';
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, HOLE_R, 0, TAU);
        ctx.strokeStyle = 'rgba(43,32,18,0.14)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.arc(x + PITCH * 0.5, tapeY, SPROCKET_R, 0, TAU);
    ctx.fillStyle = 'rgba(43,32,18,0.55)';
    ctx.fill();
    // Faint column separator.
    ctx.fillStyle = 'rgba(43,32,18,0.05)';
    ctx.fillRect(x + PITCH - 1, tapeY - TAPE_HALF + 4, 1, TAPE_HALF * 2 - 8);
  }

  // Light up the column currently under the head.
  const headCode = MESSAGE.charCodeAt(headCol) & 255;
  ctx.beginPath();
  ctx.roundRect(headX - 26, tapeY - TAPE_HALF + 2, 52, TAPE_HALF * 2 - 4, 6);
  ctx.fillStyle = 'rgba(255,150,40,0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(193,74,9,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let ch = 0; ch < 8; ch++) {
    if (!((headCode >> (7 - ch)) & 1)) continue;
    const y = tapeY + CH_Y[ch];
    ctx.drawImage(glowSprite, headX - 16, y - 16, 32, 32);
  }

  // Decode panel.
  const pX = headX + 56;
  const pY = tapeY - 118;
  const pW = 218;
  const pH = 236;
  ctx.beginPath();
  ctx.roundRect(pX, pY, pW, pH, 10);
  ctx.fillStyle = 'rgba(36,28,16,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(193,74,9,0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const glyph = MESSAGE[headCol];
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5e8cd';
  ctx.font = `800 64px ${SANS}`;
  ctx.fillText(glyph, pX + 20, pY + 62);
  ctx.font = `500 12px ${MONO}`;
  ctx.fillStyle = '#caa06a';
  ctx.fillText(`0x${headCode.toString(16).toUpperCase().padStart(2, '0')} · ${headCode} DEC`, pX + 20, pY + 94);
  // LED column: one per channel, lit where the bit is set.
  for (let ch = 0; ch < 8; ch++) {
    const y = pY + 30 + ch * 26;
    const lit = (headCode >> (7 - ch)) & 1;
    ctx.font = `500 9px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8a764e';
    ctx.fillText(`b${7 - ch}`, pX + 148, y + 3);
    if (lit) ctx.drawImage(glowSprite, pX + 152, y - 11, 22, 22);
    ctx.beginPath();
    ctx.arc(pX + 163, y, 5, 0, TAU);
    ctx.fillStyle = lit ? '#ffb454' : '#4a3a22';
    ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.font = `500 9px ${MONO}`;
  ctx.fillStyle = '#8a764e';
  ctx.fillText(`COL ${String(headCol).padStart(2, '0')} · ${SPEED} PX/S`, pX + 20, pY + pH - 16);

  // Serial line under the tape.
  ctx.textAlign = 'left';
  ctx.font = `500 13px ${MONO}`;
  ctx.fillStyle = 'rgba(107,95,73,0.9)';
  ctx.fillText('READING › ' + MESSAGE.slice(headCol, headCol + 14).trim(), 40, H - 84);
}

layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) {
  document.fonts.load('800 64px "Mona Sans Var"');
  document.fonts.load('500 13px ui-monospace');
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
