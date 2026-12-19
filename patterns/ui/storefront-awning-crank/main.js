/**
 * Storefront awning crank. A faded striped shop awning cranks out from its fascia roll:
 * the two brass side arms articulate, the ribbed canvas unrolls down to its front bar,
 * the scalloped valance drops, and a scalloped shadow walks down the display glass.
 * The whole street scene is a pure function of the loop clock, so the furled, half-open
 * and full-canopy stages land exactly where the capture times expect them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.0;        // seconds for one crank-out and back
const HOLD_FURLED = 1.3; // furled hold before the crank starts turning
const T_HALF = 2.1;      // moment the awning reaches half open
const HALF_HOLD = 2.9;   // half open is held until
const T_FULL = 4.1;      // moment the full canopy is reached
const FULL_HOLD = 5.9;   // full canopy is held until
const T_CLOSED = 6.7;    // cranked back in again by
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(document.body);
resize();

const C = {
  wall: '#a9b09a', wallLine: 'rgba(40, 50, 35, 0.06)', fascia: '#f0e8d2', fasciaTrim: '#c9bd9e',
  ink: '#22362c', bronze: '#4a3a28', bronzeDark: '#33271a',
  glassTop: '#c2ccca', glassBottom: '#a5b3b1',
  cream: '#eae0c9', terra: '#c07a58', terraDark: '#a8603f',
  brass: '#b98a3e', brassLight: '#dcc088',
  pave: '#8e8a7d', paveEdge: '#a3a091', paveJoint: 'rgba(40, 40, 30, 0.16)',
  board: '#22362c', boardLine: 'rgba(240, 232, 210, 0.85)',
  shadow: 'rgba(26, 40, 50, 0.46)',
};
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (v) => {
  const u = Math.max(0, Math.min(1, v));
  return u * u * (3 - 2 * u);
};

function extension(t) {
  if (t < HOLD_FURLED) return 0;
  if (t < T_HALF) return smooth((t - HOLD_FURLED) / (T_HALF - HOLD_FURLED)) * 0.5;
  if (t < HALF_HOLD) return 0.5;
  if (t < T_FULL) return 0.5 + smooth((t - HALF_HOLD) / (T_FULL - HALF_HOLD)) * 0.5;
  if (t < FULL_HOLD) return 1;
  if (t < T_CLOSED) return 1 - smooth((t - FULL_HOLD) / (T_CLOSED - FULL_HOLD));
  return 0;
}

function wrapLines(text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Bottom edge of a valance or a cast shadow: a run of downward scallops from x1 back to x0.
function scallops(c, x0, x1, y, lobes, depth) {
  const lw = (x1 - x0) / lobes;
  let x = x1;
  for (let i = 0; i < lobes; i++) {
    c.quadraticCurveTo(x - lw / 2, y + depth, x - lw, y);
    x -= lw;
  }
}

function render(nowMs, t0) {
  const t = ((nowMs - t0) / 1000 + LOOP) % LOOP;
  const e = extension(t);
  const u = Math.max(0.55, Math.min(1.6, Math.min(W / 1280, H / 720)));

  const fasciaH = 0.14 * H;
  const railY = fasciaH + 4 * u;
  const rx0 = 0.06 * W;
  const rx1 = 0.94 * W;
  const wx = 0.31 * W;
  const ww = 0.36 * W;
  const wy = 0.5 * H;
  const wh = 0.36 * H;
  const dx = 0.72 * W;
  const dw = 0.13 * W;
  const paveY = 0.86 * H;

  // Street wall.
  const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, '#9aa189');
  wallGrad.addColorStop(0.5, C.wall);
  wallGrad.addColorStop(1, '#969d88');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.wallLine;
  for (let y = fasciaH + 24 * u; y < paveY - 8 * u; y += 30 * u) {
    ctx.fillRect(0, y, W, 1.5 * u);
  }

  // Fascia board with the shop name.
  ctx.fillStyle = C.fascia;
  ctx.fillRect(0, 0, W, fasciaH);
  ctx.fillStyle = 'rgba(255, 252, 240, 0.5)';
  ctx.fillRect(0, 0, W, 3 * u);
  ctx.fillStyle = C.fasciaTrim;
  ctx.fillRect(0, fasciaH - 5 * u, W, 5 * u);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  try { ctx.letterSpacing = `${2.5 * u}px`; } catch (err) { /* older canvas */ }
  ctx.fillStyle = C.ink;
  ctx.font = `600 ${Math.round(56 * u)}px "Mona Sans Var"`;
  ctx.fillText('BARRA & SON', W / 2, fasciaH * 0.62);
  try { ctx.letterSpacing = `${4 * u}px`; } catch (err) { /* older canvas */ }
  ctx.font = `500 ${Math.round(12.5 * u)}px "Inter Var"`;
  ctx.fillStyle = 'rgba(34, 54, 44, 0.78)';
  ctx.fillText('MARINE OUTFITTERS · EST. 1961', W / 2, fasciaH * 0.86);
  try { ctx.letterSpacing = '0px'; } catch (err) { /* older canvas */ }

  // Display window.
  ctx.fillStyle = C.bronzeDark;
  ctx.fillRect(wx - 14 * u, wy - 14 * u, ww + 28 * u, wh + 20 * u);
  const glassGrad = ctx.createLinearGradient(0, wy, 0, wy + wh);
  glassGrad.addColorStop(0, C.glassTop);
  glassGrad.addColorStop(1, C.glassBottom);
  ctx.fillStyle = glassGrad;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.62, wy);
  ctx.lineTo(wx + ww * 0.74, wy);
  ctx.lineTo(wx + ww * 0.5, wy + wh);
  ctx.lineTo(wx + ww * 0.38, wy + wh);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(wx + ww * 0.82, wy);
  ctx.lineTo(wx + ww * 0.86, wy);
  ctx.lineTo(wx + ww * 0.62, wy + wh);
  ctx.lineTo(wx + ww * 0.58, wy + wh);
  ctx.closePath();
  ctx.fill();

  // Goods on two shelves, a pendant lamp overhead.
  const shelf1 = wy + wh * 0.46;
  const shelf2 = wy + wh * 0.76;
  ctx.fillStyle = 'rgba(51, 39, 26, 0.9)';
  ctx.fillRect(wx + 8 * u, shelf1, ww - 16 * u, 6 * u);
  ctx.fillRect(wx + 8 * u, shelf2, ww - 16 * u, 6 * u);
  const good = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.roundRect(x, y - h, w, h, r);
    ctx.fill();
  };
  good(wx + ww * 0.10, shelf1, 26 * u, 44 * u, 6 * u);
  good(wx + ww * 0.22, shelf1, 20 * u, 30 * u, 3 * u);
  good(wx + ww * 0.31, shelf1, 20 * u, 36 * u, 3 * u);
  ctx.beginPath();
  ctx.arc(wx + ww * 0.52, shelf1 - 16 * u, 17 * u, Math.PI, 0);
  ctx.rect(wx + ww * 0.52 - 17 * u, shelf1 - 17 * u, 34 * u, 17 * u);
  ctx.fill();
  good(wx + ww * 0.66, shelf1, 30 * u, 40 * u, 4 * u);
  good(wx + ww * 0.80, shelf1, 22 * u, 26 * u, 3 * u);
  good(wx + ww * 0.14, shelf2, 34 * u, 34 * u, 4 * u);
  good(wx + ww * 0.32, shelf2, 26 * u, 24 * u, 3 * u);
  ctx.beginPath();
  ctx.ellipse(wx + ww * 0.52, shelf2, 24 * u, 14 * u, 0, Math.PI, 0);
  ctx.rect(wx + ww * 0.52 - 24 * u, shelf2 - 14 * u, 48 * u, 14 * u);
  ctx.fill();
  good(wx + ww * 0.68, shelf2, 40 * u, 30 * u, 3 * u);
  // Price tags.
  ctx.fillStyle = 'rgba(240, 232, 210, 0.92)';
  good(wx + ww * 0.24, shelf1 + 2 * u, 16 * u, 11 * u, 2 * u);
  good(wx + ww * 0.56, shelf2 + 2 * u, 16 * u, 11 * u, 2 * u);
  // Pendant lamp, swaying a little.
  const anchorX = wx + ww * 0.5;
  const sway = Math.sin(nowMs * 0.0011) * 0.045;
  ctx.save();
  ctx.translate(anchorX, wy + 4 * u);
  ctx.rotate(sway);
  ctx.strokeStyle = 'rgba(51, 39, 26, 0.85)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 58 * u);
  ctx.stroke();
  ctx.fillStyle = '#3f4c42';
  ctx.beginPath();
  ctx.moveTo(-26 * u, 58 * u + 16 * u);
  ctx.lineTo(-14 * u, 58 * u);
  ctx.lineTo(14 * u, 58 * u);
  ctx.lineTo(26 * u, 58 * u + 16 * u);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(0, 58 * u + 26 * u, 2, 0, 58 * u + 26 * u, 60 * u);
  glow.addColorStop(0, 'rgba(255, 214, 140, 0.5)');
  glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 58 * u + 26 * u, 60 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c87e';
  ctx.beginPath();
  ctx.arc(0, 58 * u + 22 * u, 6 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Door with a fanlight.
  ctx.fillStyle = C.bronzeDark;
  ctx.fillRect(dx - 12 * u, wy - 12 * u, dw + 24 * u, wh + 18 * u);
  ctx.fillStyle = '#6b5844';
  ctx.fillRect(dx, wy + 40 * u, dw, wh - 40 * u);
  ctx.strokeStyle = C.bronzeDark;
  ctx.lineWidth = 3 * u;
  ctx.strokeRect(dx + 12 * u, wy + 58 * u, dw - 24 * u, wh * 0.34);
  ctx.strokeRect(dx + 12 * u, wy + wh * 0.44, dw - 24 * u, wh * 0.42);
  ctx.fillStyle = C.brass;
  ctx.beginPath();
  ctx.arc(dx + dw - 18 * u, wy + wh * 0.52, 6 * u, 0, Math.PI * 2);
  ctx.fill();
  const fanGrad = ctx.createLinearGradient(0, wy, 0, wy + 40 * u);
  fanGrad.addColorStop(0, C.glassTop);
  fanGrad.addColorStop(1, C.glassBottom);
  ctx.fillStyle = fanGrad;
  ctx.fillRect(dx, wy, dw, 40 * u);
  ctx.strokeStyle = C.bronze;
  ctx.lineWidth = 3 * u;
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(dx + (dw * i) / 4, wy);
    ctx.lineTo(dx + (dw * i) / 4, wy + 40 * u);
    ctx.stroke();
  }
  ctx.fillStyle = C.brass;
  ctx.fillRect(dx, wy + 38 * u, dw, 4 * u);

  // Scalloped shadow walks down the glass and the fanlight as the canopy opens.
  if (e > 0.02) {
    const sy = wy + 6 * u + e * wh * 0.72;
    ctx.save();
    ctx.beginPath();
    ctx.rect(wx, wy, ww, wh);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + ww, wy);
    ctx.lineTo(wx + ww, sy);
    scallops(ctx, wx, wx + ww, sy, 8, 15 * u);
    ctx.closePath();
    ctx.fillStyle = C.shadow;
    ctx.fill();
    ctx.fillStyle = 'rgba(10, 18, 24, 0.10)';
    for (let i = 1; i < 12; i++) {
      const x = wx + (ww * i) / 12;
      ctx.fillRect(x - 2.5 * u, wy, 5 * u, Math.max(0, sy - wy));
    }
    ctx.restore();
    if (sy > wy + 6 * u) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(dx, wy, dw, 40 * u);
      ctx.clip();
      ctx.fillStyle = C.shadow;
      ctx.fillRect(dx, wy, dw, Math.min(40 * u, sy - wy));
      ctx.restore();
    }
  }

  // The awning: roll, ribbed canvas, valance, front bar, articulated arms, crank.
  const barY = railY + (20 + 190 * e) * u;
  const bx0 = rx0 - 16 * e * u;
  const bx1 = rx1 + 16 * e * u;
  const STRIPES = 12;
  ctx.fillStyle = 'rgba(20, 28, 20, 0.10)';
  ctx.fillRect(rx0, railY + 24 * u, rx1 - rx0, 26 * u);

  if (e > 0.01) {
    // Ribbed striped canvas from the roll down to the front bar.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(rx0 + 4 * u, railY + 24 * u);
    ctx.lineTo(rx1 - 4 * u, railY + 24 * u);
    ctx.lineTo(bx1, barY);
    ctx.lineTo(bx0, barY);
    ctx.closePath();
    ctx.clip();
    for (let i = 0; i < STRIPES; i++) {
      const xa = lerp(rx0 + 4 * u, rx1 - 4 * u, i / STRIPES);
      const xb = lerp(rx0 + 4 * u, rx1 - 4 * u, (i + 1) / STRIPES);
      const xc = lerp(bx0, bx1, (i + 1) / STRIPES);
      const xd = lerp(bx0, bx1, i / STRIPES);
      ctx.beginPath();
      ctx.moveTo(xa, railY + 24 * u);
      ctx.lineTo(xb, railY + 24 * u);
      ctx.lineTo(xc, barY + 2 * u);
      ctx.lineTo(xd, barY + 2 * u);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? C.cream : C.terra;
      ctx.fill();
    }
    const shade = ctx.createLinearGradient(0, railY, 0, railY + 80 * u);
    shade.addColorStop(0, 'rgba(30, 22, 12, 0.34)');
    shade.addColorStop(1, 'rgba(30, 22, 12, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(bx0, railY, bx1 - bx0, barY - railY + 4 * u);
    ctx.strokeStyle = 'rgba(58, 45, 30, 0.22)';
    ctx.lineWidth = 2 * u;
    for (let i = 1; i < STRIPES; i++) {
      const xa = lerp(rx0 + 4 * u, rx1 - 4 * u, i / STRIPES);
      const xb = lerp(bx0, bx1, i / STRIPES);
      ctx.beginPath();
      ctx.moveTo(xa, railY + 24 * u);
      ctx.lineTo(xb, barY);
      ctx.stroke();
    }
    // Sun-bleached scuffs.
    ctx.fillStyle = 'rgba(255, 250, 235, 0.10)';
    ctx.fillRect(rx0 + 60 * u, railY + 60 * u, 220 * u, 10 * u);
    ctx.fillRect(rx1 - 340 * u, barY - 46 * u, 260 * u, 8 * u);
    ctx.restore();

    // Scalloped valance hanging from the front bar.
    const vTop = barY + 6 * u;
    const vStraight = 44 * u;
    const lobes = 9;
    const valPath = () => {
      ctx.beginPath();
      ctx.moveTo(bx0, vTop);
      ctx.lineTo(bx1, vTop);
      ctx.lineTo(bx1, vTop + vStraight);
      scallops(ctx, bx0, bx1, vTop + vStraight, lobes, 16 * u);
      ctx.closePath();
    };
    ctx.save();
    valPath();
    ctx.clip();
    ctx.fillStyle = C.cream;
    ctx.fillRect(bx0, vTop, bx1 - bx0, vStraight + 24 * u);
    for (let i = 0; i < STRIPES; i++) {
      if (i % 2 === 1) {
        const xa = lerp(bx0, bx1, i / STRIPES);
        const xb = lerp(bx0, bx1, (i + 1) / STRIPES);
        ctx.fillStyle = C.terra;
        ctx.fillRect(xa, vTop, xb - xa, vStraight + 24 * u);
      }
    }
    const vShade = ctx.createLinearGradient(0, vTop, 0, vTop + 30 * u);
    vShade.addColorStop(0, 'rgba(30, 22, 12, 0.28)');
    vShade.addColorStop(1, 'rgba(30, 22, 12, 0)');
    ctx.fillStyle = vShade;
    ctx.fillRect(bx0, vTop, bx1 - bx0, 34 * u);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(bx1, vTop + vStraight);
    scallops(ctx, bx0, bx1, vTop + vStraight, lobes, 16 * u);
    ctx.strokeStyle = 'rgba(58, 45, 30, 0.4)';
    ctx.lineWidth = 2.5 * u;
    ctx.stroke();
    ctx.restore();

    // Front bar.
    ctx.beginPath();
    ctx.roundRect(bx0 - 8 * u, barY - 2 * u, bx1 - bx0 + 16 * u, 11 * u, 5 * u);
    ctx.fillStyle = C.brass;
    ctx.fill();
    ctx.fillStyle = C.brassLight;
    ctx.fillRect(bx0 - 4 * u, barY, bx1 - bx0 + 8 * u, 2.5 * u);

    // Articulated side arms with pivot bolts.
    const arm = (ax, bx) => {
      const a0 = { x: ax, y: railY + 10 * u };
      const a2 = { x: bx, y: barY + 4 * u };
      const ex = (a0.x + a2.x) / 2;
      const ey = (a0.y + a2.y) / 2 + ((1 - e) * 40 + 8) * u;
      ctx.strokeStyle = C.brass;
      ctx.lineWidth = 6 * u;
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y);
      ctx.lineTo(ex, ey);
      ctx.lineTo(a2.x, a2.y);
      ctx.stroke();
      for (const p of [a0, { x: ex, y: ey }, a2]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5 * u, 0, Math.PI * 2);
        ctx.fillStyle = C.brassLight;
        ctx.fill();
        ctx.strokeStyle = C.bronzeDark;
        ctx.lineWidth = 1.5 * u;
        ctx.stroke();
      }
    };
    arm(rx0 + 6 * u, bx0 + 12 * u);
    arm(rx1 - 6 * u, bx1 - 12 * u);
  }

  // The roll under the fascia, always feeding the canvas.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rx0 + 2 * u, railY, rx1 - rx0 - 4 * u, 24 * u, 12 * u);
  ctx.clip();
  ctx.fillStyle = C.cream;
  ctx.fillRect(rx0, railY, rx1 - rx0, 24 * u);
  for (let i = 0; i < STRIPES; i++) {
    if (i % 2 === 1) {
      ctx.fillStyle = C.terraDark;
      ctx.fillRect(lerp(rx0, rx1, i / STRIPES), railY, (rx1 - rx0) / STRIPES, 24 * u);
    }
  }
  ctx.fillStyle = 'rgba(30, 22, 12, 0.3)';
  ctx.fillRect(rx0, railY + 19 * u, rx1 - rx0, 5 * u);
  ctx.restore();
  for (const capX of [rx0 + 10 * u, rx1 - 10 * u]) {
    ctx.beginPath();
    ctx.ellipse(capX, railY + 12 * u, 6 * u, 11 * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#d8c8a6';
    ctx.fill();
    ctx.strokeStyle = C.bronzeDark;
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(capX, railY + 12 * u, 2.2 * u, 0, Math.PI * 2);
    ctx.fillStyle = C.bronzeDark;
    ctx.fill();
  }

  // Brass crank on its gearbox, turning as the canvas feeds out.
  const gearX = rx1 + 30 * u;
  const gearY = railY + 12 * u;
  ctx.fillStyle = C.bronzeDark;
  ctx.fillRect(rx1 - 2 * u, gearY - 5 * u, 34 * u, 10 * u);
  ctx.beginPath();
  ctx.arc(gearX, gearY, 15 * u, 0, Math.PI * 2);
  ctx.fillStyle = C.brass;
  ctx.fill();
  ctx.strokeStyle = C.bronzeDark;
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(gearX + Math.cos(a) * 12 * u, gearY + Math.sin(a) * 12 * u, 1.8 * u, 0, Math.PI * 2);
    ctx.fillStyle = C.bronzeDark;
    ctx.fill();
  }
  const crankA = -e * 4 * Math.PI;
  const knobX = gearX + Math.cos(crankA) * 26 * u;
  const knobY = gearY + Math.sin(crankA) * 26 * u;
  ctx.strokeStyle = '#4d3d28';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(gearX, gearY);
  ctx.lineTo(knobX, knobY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(knobX, knobY, 6.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#5a4636';
  ctx.fill();
  ctx.strokeStyle = C.brassLight;
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();

  // Pavement.
  ctx.fillStyle = C.pave;
  ctx.fillRect(0, paveY, W, H - paveY);
  ctx.fillStyle = C.paveEdge;
  ctx.fillRect(0, paveY, W, 5 * u);
  ctx.fillStyle = C.paveJoint;
  for (const jy of [paveY + 22 * u, paveY + 48 * u]) {
    ctx.fillRect(0, jy, W, 1.5 * u);
  }
  for (let i = 0; i < 9; i++) {
    const jx = ((i + (i % 2 === 0 ? 0 : 0.5)) * W) / 9;
    ctx.fillRect(jx, paveY + 5 * u, 1.5 * u, paveY + 22 * u - paveY - 5 * u);
  }

  // Sidewalk A-board carrying the copy, on its own clear ground.
  const abx0 = 0.055 * W;
  const abx1 = 0.285 * W;
  const abw = abx1 - abx0;
  const abTop = 0.605 * H;
  const abBot = 0.917 * H;
  ctx.fillStyle = 'rgba(30, 30, 22, 0.20)';
  ctx.beginPath();
  ctx.ellipse((abx0 + abx1) / 2, 0.932 * H, abw * 0.52, 8 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2b23';
  ctx.fillRect(abx0 + 16 * u, abBot - 4 * u, 10 * u, 0.93 * H - abBot + 4 * u);
  ctx.fillRect(abx1 - 26 * u, abBot - 4 * u, 10 * u, 0.93 * H - abBot + 4 * u);
  ctx.beginPath();
  ctx.roundRect(abx0, abTop, abw, abBot - abTop, 6 * u);
  ctx.fillStyle = C.board;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  ctx.strokeStyle = C.boardLine;
  ctx.lineWidth = 2 * u;
  ctx.strokeRect(abx0 + 9 * u, abTop + 9 * u, abw - 18 * u, abBot - abTop - 18 * u);

  const cx = (abx0 + abx1) / 2;
  const innerW = abw - 46 * u;
  try { ctx.letterSpacing = `${3.5 * u}px`; } catch (err) { /* older canvas */ }
  ctx.fillStyle = C.brassLight;
  ctx.font = `500 ${Math.round(11.5 * u)}px "Inter Var"`;
  ctx.fillText('TO-DAY', cx, abTop + 30 * u);
  try { ctx.letterSpacing = '0px'; } catch (err) { /* older canvas */ }
  ctx.fillStyle = '#f0e8d2';
  ctx.font = `600 ${Math.round(30 * u)}px "Lora Var"`;
  ctx.fillText('Morning canvas,', cx, abTop + 64 * u);
  ctx.fillText('rolled at eight.', cx, abTop + 100 * u);
  ctx.fillStyle = 'rgba(240, 232, 210, 0.5)';
  ctx.fillRect(cx - 22 * u, abTop + 114 * u, 44 * u, 1.5 * u);
  ctx.font = `400 ${Math.round(15.5 * u)}px "Inter Var"`;
  ctx.fillStyle = 'rgba(238, 240, 228, 0.92)';
  const lines = wrapLines(
    'The awning cranks out rib by rib; the scalloped shade walks down the glass.',
    innerW,
  );
  let ly = abTop + 138 * u;
  for (const line of lines) {
    ctx.fillText(line, cx, ly);
    ly += 22 * u;
  }
  try { ctx.letterSpacing = `${3 * u}px`; } catch (err) { /* older canvas */ }
  ctx.font = `500 ${Math.round(11.5 * u)}px "Inter Var"`;
  ctx.fillStyle = 'rgba(220, 192, 136, 0.95)';
  ctx.fillText('OPEN 8 – 6', cx, abBot - 20 * u);
  try { ctx.letterSpacing = '0px'; } catch (err) { /* older canvas */ }
}

let t0 = performance.now();

function frame(nowMs) {
  render(nowMs, t0);
  requestAnimationFrame(frame);
}

async function start() {
  try {
    await Promise.all([
      document.fonts.load('600 56px "Mona Sans Var"'),
      document.fonts.load('500 13px "Inter Var"'),
      document.fonts.load('400 16px "Inter Var"'),
      document.fonts.load('600 30px "Lora Var"'),
    ]);
    await document.fonts.ready;
  } catch (err) {
    /* draw with whatever loaded */
  }
  t0 = performance.now();
  render(t0, t0);
  requestAnimationFrame(frame);
}
start();
