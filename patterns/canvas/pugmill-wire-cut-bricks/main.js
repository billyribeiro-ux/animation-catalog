/**
 * Pugmill and wire-cut table.
 *
 * Tempered clay is forced through the die as one ribbed column; a harp of four long wires on a
 * high frame reaches down, rakes through the clay wire by wire, and the parted bricks ride the
 * roller table to a wet stack at the right while the stub grows out again. Every frame is a
 * pure function of the loop clock, so the page warms up, loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.4;
const EXTRUDE = [0.5, 1.85];     // window in which the column grows out of the die
const DROP = [2.02, 2.24];       // the harp bar slides down its frame to the cutting level
const WIRE_C0 = 2.28;            // loop time when the first wire completes its pass
const WIRE_STEP = 0.15;          // each next wire completes this much later
const WIRE_DUR = 0.2;            // time for one wire to pass through the clay
const LIFT = [2.85, 3.2];        // the harp returns up its frame
const WINCH = [3.3, 3.8];        // the wires winch up clear of the stack road
const RIDE_RIGHT = [2.95, 3.37]; // the rightmost brick rides to the far base slot
const RIDE_MID = [3.45, 3.87];   // the middle brick follows to the near base slot
const RIDE_TOP = [3.7, 3.85];    // the first brick rides to the staging gap
const PLACE = [3.85, 4.19];      // ...then glides up onto the stack
const REGROW = [3.95, 5.4];      // the stub grows out again after the cut
const FADE_AT = 6.8;             // fade out, then the cycle restarts
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth01 = (k) => {
  const q = clamp(k, 0, 1);
  return q * q * (3 - 2 * q);
};
const cyc = (v, p) => ((v % p) + p) % p;

const seed = [];
{
  let s = 23;
  for (let i = 0; i < 40; i++) {
    s = (s * 16807) % 2147483647;
    seed.push(s / 2147483647);
  }
}

const shadow = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 64, 0, 128, 64, 128);
  grad.addColorStop(0, 'rgba(70,52,30,0.42)');
  grad.addColorStop(1, 'rgba(70,52,30,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);
  return c;
})();

let W = 640;
let H = 400;
let DPR = 1;
let art = { x: 0, y: 0, w: 640, h: 400 };
let wallA = null;
let wallB = null;
let t0 = -1;

function layout() {
  const box = stage.getBoundingClientRect();
  W = Math.max(320, Math.round(box.width));
  H = Math.max(220, Math.round(box.height));
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cbox = copy.getBoundingClientRect();
  const inset = Math.round(Math.min(48, W * 0.05));
  if (W >= 700) {
    art = {
      x: Math.ceil(cbox.right) + inset,
      y: inset,
      w: Math.max(120, W - Math.ceil(cbox.right) - inset * 2),
      h: Math.max(120, H - inset * 2),
    };
  } else {
    art = {
      x: inset,
      y: Math.ceil(cbox.bottom) + 10,
      w: Math.max(120, W - inset * 2),
      h: Math.max(90, H - Math.ceil(cbox.bottom) - Math.round(inset * 1.4)),
    };
  }
  wallA = ctx.createLinearGradient(0, 0, 0, H);
  wallA.addColorStop(0, '#f2e9d9');
  wallA.addColorStop(1, '#eadbc2');
  wallB = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
  wallB.addColorStop(0, 'rgba(0,0,0,0)');
  wallB.addColorStop(1, 'rgba(120,90,50,0.16)');
}

function geometry() {
  const yT = art.y + 0.87 * art.h;         // table surface
  const ch = clamp(0.19 * art.h, 56, 128); // clay / brick height, about 120 px on the hero
  const bw = clamp(0.125 * art.w, 48, 96); // brick length, the pitch of the wires
  const bodyW = Math.max(80, 0.24 * art.w);
  const bx = art.x - 0.01 * art.w;
  const cy = yT - ch / 2;
  const bodyTop = art.y + 0.28 * art.h;
  const floorY = art.y + 0.985 * art.h;
  const bodyBot = floorY - 6;
  const dieX = bx + bodyW;
  const mouth = dieX + 0.055 * art.w;
  const w1 = mouth + 0.045 * art.w;
  const w2 = w1 + bw;
  const w3 = w2 + bw;
  const w4 = w3 + bw;
  const stackX = w4 + 0.02 * art.w;
  return { yT, ch, bw, bodyW, bodyH: bodyBot - bodyTop, bx, cy, bodyTop, bodyBot, dieX, mouth, w1, w2, w3, w4, stackX, floorY };
}

function extrudeFront(t, g) {
  return lerp(g.mouth, g.w4, smooth01((t - EXTRUDE[0]) / (EXTRUDE[1] - EXTRUDE[0])));
}

// --- Harp kinematics: constant-length wires on a bar that rides a high frame ------------------
const wireDone = (i) => WIRE_C0 + i * WIRE_STEP;

function wireProg(i, t) {
  return smooth01((t - (wireDone(i) - WIRE_DUR)) / WIRE_DUR);
}

function barY(t, g, u) {
  const park = art.y + 0.06 * art.h;
  const wireLen = g.yT - g.ch - 14 * u - (park + 8 * u); // wires hang a hand over the clay at rest
  const drop = g.yT + 6 * u - 8 * u - wireLen;           // at work the wires pass right through
  const k1 = smooth01((t - DROP[0]) / (DROP[1] - DROP[0]));
  const k2 = smooth01((t - LIFT[0]) / (LIFT[1] - LIFT[0]));
  return lerp(park, drop, k1 * (1 - k2));
}

function wireTipY(i, t, g, u) {
  const parkTip = g.yT - g.ch - 14 * u;
  const deepTip = g.yT + 6 * u;
  const highTip = art.y + 0.26 * art.h;
  const winch = smooth01((t - WINCH[0]) / (WINCH[1] - WINCH[0]));
  return lerp(lerp(parkTip, deepTip, wireProg(i, t)), highTip, winch);
}

// bricks freed this cycle: one more each time a wire completes its pass
function bricksCut(t) {
  let done = 0;
  for (let i = 0; i < 4; i++) if (wireProg(i, t) >= 1) done++;
  return Math.max(0, done - 1);
}

function bricks(t, g, u) {
  const y0 = g.yT - g.ch;
  const staging = g.stackX - g.bw - 14;
  const topX = g.stackX + (2 * g.bw + 5) / 2 - g.bw / 2;
  const out = [];
  if (t < WIRE_C0) return out; // still one continuous column
  for (let i = 0; i < 3; i++) {
    const seg = g.w1 + i * g.bw;
    let bx = seg;
    let by = y0;
    if (i === 0) {
      // the first brick eases off its cut as soon as both its wires are through
      bx += 6 * u * smooth01((t - wireDone(1)) / 0.15);
      const kr = smooth01((t - RIDE_TOP[0]) / (RIDE_TOP[1] - RIDE_TOP[0]));
      bx = lerp(bx, staging, kr);
      const kl = clamp((t - PLACE[0]) / (PLACE[1] - PLACE[0]), 0, 1);
      if (kl > 0) {
        const up = smooth01(clamp(kl / 0.5, 0, 1));
        const across = smooth01(clamp((kl - 0.35) / 0.55, 0, 1));
        const settle = smooth01(clamp((kl - 0.8) / 0.2, 0, 1));
        const h = lerp(lerp(0, g.ch + 5 + 14 * u, up), g.ch + 5, settle);
        bx = lerp(staging, topX, across);
        by = y0 - h;
      }
    } else if (i === 1) {
      const k = smooth01((t - RIDE_MID[0]) / (RIDE_MID[1] - RIDE_MID[0]));
      bx = lerp(bx, g.stackX, k);
    } else {
      const k = smooth01((t - RIDE_RIGHT[0]) / (RIDE_RIGHT[1] - RIDE_RIGHT[0]));
      bx = lerp(bx, g.stackX + g.bw + 5, k);
    }
    out.push({ x: bx, y: by });
  }
  return out;
}

function drawMill(t, g, u, alpha) {
  ctx.globalAlpha = alpha;
  // hopper
  const hopH = 0.085 * art.h;
  const hopY = g.bodyTop - hopH;
  ctx.beginPath();
  ctx.moveTo(g.bx + g.bodyW * 0.1, hopY);
  ctx.lineTo(g.bx + g.bodyW * 0.9, hopY);
  ctx.lineTo(g.bx + g.bodyW * 0.72, g.bodyTop);
  ctx.lineTo(g.bx + g.bodyW * 0.28, g.bodyTop);
  ctx.closePath();
  ctx.fillStyle = '#4c5872';
  ctx.fill();
  ctx.strokeStyle = '#37415a';
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.stroke();
  // tempered clay heaped in the hopper
  ctx.beginPath();
  ctx.ellipse(g.bx + g.bodyW * 0.5, hopY, g.bodyW * 0.3, Math.max(8, 13 * u), 0, Math.PI, 0);
  ctx.fillStyle = '#c4653c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,38,20,0.5)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.stroke();
  // mill body
  ctx.beginPath();
  ctx.roundRect(g.bx, g.bodyTop, g.bodyW, g.bodyH, 10 * u);
  ctx.fillStyle = '#5b6a84';
  ctx.fill();
  ctx.strokeStyle = '#414e68';
  ctx.lineWidth = Math.max(1, 2.5 * u);
  ctx.stroke();
  for (const f of [0.34, 0.67]) {
    ctx.beginPath();
    ctx.moveTo(g.bx + g.bodyW * f, g.bodyTop + 8 * u);
    ctx.lineTo(g.bx + g.bodyW * f, g.bodyBot - 8 * u);
    ctx.strokeStyle = 'rgba(20,28,45,0.4)';
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#48566f';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(g.bx + g.bodyW * (0.1 + i * 0.2), g.bodyTop + 14 * u, Math.max(1.5, 2.4 * u), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `700 ${Math.max(12, Math.round(17 * u))}px "Inter Var", "Inter", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(240,234,220,0.85)';
  ctx.fillText('No. 7', g.bx + g.bodyW * 0.5, g.bodyTop + 0.14 * g.bodyH);
  // readout chip: bricks cut this cycle, one more each time a wire passes
  const nb = bricksCut(t);
  const cw = g.bodyW * 0.78;
  const chh = Math.max(24, 0.075 * g.bodyH);
  const cx0 = g.bx + (g.bodyW - cw) / 2;
  const cy0 = g.bodyTop + 0.24 * g.bodyH;
  ctx.beginPath();
  ctx.roundRect(cx0, cy0, cw, chh, 6 * u);
  ctx.fillStyle = '#2e3850';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `600 ${Math.max(10, Math.round(13 * u))}px "Inter Var", "Inter", sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2e6cf';
  ctx.fillText('BRICKS', cx0 + 10 * u, cy0 + chh * 0.66);
  ctx.textAlign = 'right';
  ctx.fillText(String(nb), cx0 + cw - 10 * u, cy0 + chh * 0.66);
  // die
  ctx.beginPath();
  ctx.moveTo(g.dieX, g.cy - 0.75 * g.ch);
  ctx.lineTo(g.mouth, g.cy - g.ch / 2 - 4 * u);
  ctx.lineTo(g.mouth, g.cy + g.ch / 2 + 4 * u);
  ctx.lineTo(g.dieX, g.cy + 0.75 * g.ch);
  ctx.closePath();
  ctx.fillStyle = '#49566e';
  ctx.fill();
  ctx.strokeStyle = '#39445c';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.stroke();
  ctx.fillStyle = '#37415a';
  ctx.fillRect(g.mouth - 3 * u, g.cy - g.ch / 2 - 4 * u, 5 * u, g.ch + 8 * u);
}

function drawColumn(t, g, u, alpha) {
  let f1;
  let rounded;
  if (t < WIRE_C0) {
    f1 = extrudeFront(t, g);
    rounded = true;
  } else {
    f1 = lerp(g.w1, g.w1 + 0.13 * art.w, smooth01((t - REGROW[0]) / (REGROW[1] - REGROW[0])));
    rounded = t > REGROW[0] + 0.35; // the cut end turns into a fresh nose as it regrows
  }
  if (f1 - g.mouth < 2) return;
  const top = g.cy - g.ch / 2;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(g.mouth, top, f1 - g.mouth, g.ch, rounded ? [0, g.ch / 2, g.ch / 2, 0] : [0, 2 * u, 2 * u, 0]);
  ctx.fillStyle = '#c4653c';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(g.mouth, top, f1 - g.mouth, g.ch, rounded ? [0, g.ch / 2, g.ch / 2, 0] : [0, 2 * u, 2 * u, 0]);
  ctx.clip();
  for (let rx = g.mouth + 16 * u; rx < f1; rx += 22 * u) {
    ctx.fillStyle = 'rgba(90,38,20,0.30)';
    ctx.fillRect(rx, top, 4 * u, g.ch);
    ctx.fillStyle = 'rgba(255,214,180,0.25)';
    ctx.fillRect(rx + 4 * u, top, 2 * u, g.ch);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ctx.fillRect(g.mouth, top + 2 * u, f1 - g.mouth, 4 * u);
  ctx.fillStyle = 'rgba(96,40,22,0.35)';
  ctx.fillRect(g.mouth, top + g.ch - 6 * u, f1 - g.mouth, 6 * u);
  ctx.restore();
  if (!rounded) {
    // wet face of the fresh cut
    ctx.beginPath();
    ctx.ellipse(f1 - 1, g.cy, g.ch * 0.11, g.ch * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e59a66';
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
}

function drawTable(g, u, alpha) {
  ctx.globalAlpha = alpha;
  // legs carrying the table down to the floor
  ctx.fillStyle = '#a5947a';
  ctx.strokeStyle = 'rgba(90,74,50,0.5)';
  ctx.lineWidth = Math.max(1, 1.2 * u);
  for (const lx of [g.mouth + 0.18 * art.w, g.mouth + 0.4 * art.w]) {
    ctx.beginPath();
    ctx.roundRect(lx - 3 * u, g.yT + 14 * u, 6 * u, g.floorY - g.yT - 14 * u, 2 * u);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(lx - 7 * u, g.floorY - 5 * u, 14 * u, 5 * u, 2 * u);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = '#b3a488';
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.beginPath();
  ctx.moveTo(g.bx, g.yT + 1);
  ctx.lineTo(art.x + art.w, g.yT + 1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,124,100,0.5)';
  ctx.beginPath();
  ctx.moveTo(g.bx, g.yT + 20 * u);
  ctx.lineTo(art.x + art.w, g.yT + 20 * u);
  ctx.stroke();
  for (let rx = g.mouth - 12 * u; rx < art.x + art.w - 8; rx += 34 * u) {
    ctx.beginPath();
    ctx.arc(rx, g.yT + 10 * u, Math.max(3, 8 * u), 0, Math.PI * 2);
    ctx.fillStyle = '#c3b49a';
    ctx.fill();
    ctx.strokeStyle = '#93846c';
    ctx.lineWidth = Math.max(1, 1.2 * u);
    ctx.stroke();
    ctx.fillStyle = '#93846c';
    ctx.beginPath();
    ctx.arc(rx, g.yT + 10 * u, Math.max(1, 1.8 * u), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHarp(t, g, u, alpha) {
  const by = barY(t, g, u);
  const barL = g.w1 - 14 * u;
  const barR = g.w4 + 14 * u;
  ctx.globalAlpha = alpha * 0.35;
  // guide rails of the harp frame
  ctx.strokeStyle = '#6b5f4c';
  ctx.lineWidth = Math.max(1, 2.5 * u);
  for (const rx of [barL, barR]) {
    ctx.beginPath();
    ctx.moveTo(rx, art.y + 0.02 * art.h);
    ctx.lineTo(rx, art.y + 0.3 * art.h);
    ctx.stroke();
  }
  // cross beam at the top of the frame
  ctx.globalAlpha = alpha * 0.55;
  ctx.beginPath();
  ctx.roundRect(barL - 4 * u, art.y + 0.02 * art.h, barR - barL + 8 * u, 7 * u, 3 * u);
  ctx.fillStyle = '#6b5f4c';
  ctx.fill();
  ctx.globalAlpha = alpha;
  // wires: long enough to pass right through the column
  ctx.strokeStyle = '#3d3a34';
  ctx.lineWidth = Math.max(1, 1.6 * u);
  for (let i = 0; i < 4; i++) {
    const wx = g.w1 + i * g.bw;
    const tip = wireTipY(i, t, g, u);
    if (tip <= by + 10 * u) continue;
    ctx.beginPath();
    ctx.moveTo(wx, by + 8 * u);
    ctx.lineTo(wx, tip);
    ctx.stroke();
  }
  // bar and knobs
  ctx.beginPath();
  ctx.roundRect(barL, by, barR - barL, Math.max(6, 10 * u), 3 * u);
  ctx.fillStyle = '#59503f';
  ctx.fill();
  ctx.strokeStyle = '#443d30';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#7a6c52';
  for (let i = 0; i < 4; i++) {
    const wx = g.w1 + i * g.bw;
    ctx.beginPath();
    ctx.roundRect(wx - 5 * u, by - 8 * u, 10 * u, 8 * u, 2 * u);
    ctx.fill();
  }
}

function drawBrick(b, g, u, alpha) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, g.bw, g.ch, 5 * u);
  ctx.fillStyle = '#c4653c';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,38,20,0.55)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.stroke();
  // wet sheen
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ctx.beginPath();
  ctx.roundRect(b.x + 3 * u, b.y + 2 * u, g.bw - 6 * u, Math.max(2, 4 * u), 2 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(96,40,22,0.30)';
  ctx.fillRect(b.x + 2 * u, b.y + g.ch - 5 * u, g.bw - 4 * u, 3.5 * u);
}

function drawWetCuts(t, g, u, alpha) {
  const top = g.yT - g.ch;
  const bot = g.yT;
  for (let i = 0; i < 4; i++) {
    const wx = g.w1 + i * g.bw;
    const p = wireProg(i, t);
    if (p <= 0) continue;
    const tip = wireTipY(i, t, g, u);
    // the clay dents where a wire is pushing into it, with a wet shine at the entry
    if (tip > top + 2 && tip < bot) {
      ctx.globalAlpha = alpha * Math.min(1, p * 4);
      ctx.fillStyle = '#8f4526';
      ctx.beginPath();
      ctx.ellipse(wx, top + 1.5 * u, 4.5 * u, 3 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,214,180,0.5)';
      ctx.fillRect(wx + 1.8 * u, top + 3 * u, 1.5 * u, Math.max(2, (tip - top) * 0.55));
    }
    // a completed wire leaves a wet slit and two bright faces for a moment
    if (p >= 1) {
      const k = Math.max(0, 1 - (t - wireDone(i)) / 0.55);
      if (k > 0) {
        ctx.globalAlpha = alpha * k;
        for (const fx of [wx - 2 * u, wx + 2 * u]) {
          ctx.beginPath();
          ctx.ellipse(fx, g.cy, g.ch * 0.05, g.ch * 0.36, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#e59a66';
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(96,40,22,0.85)';
        ctx.lineWidth = Math.max(1, 2 * u);
        ctx.beginPath();
        ctx.moveTo(wx, top);
        ctx.lineTo(wx, bot);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = alpha;
}

function drawDrips(t, g, u, alpha) {
  if (t < 3.8) return;
  const front = t < WIRE_C0 ? extrudeFront(t, g) : lerp(g.w1, g.w1 + 0.13 * art.w, smooth01((t - REGROW[0]) / (REGROW[1] - REGROW[0])));
  for (let i = 0; i < 2; i++) {
    const ph = cyc(t - 3.8 - i * 0.7, 1.4);
    if (ph > 0.45) continue;
    const dy = ph / 0.45;
    ctx.globalAlpha = alpha * 0.9;
    ctx.beginPath();
    ctx.arc(front - 6 * u, g.cy + g.ch / 2 + dy * 70 * u, Math.max(1.5, 2.5 * u), 0, Math.PI * 2);
    ctx.fillStyle = '#7d94a8';
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
}

function render(nowMs) {
  const t = t0 < 0 ? 0 : ((nowMs - t0) / 1000) % LOOP;
  const alpha =
    Math.min(1, 0.85 + 0.15 * (t / 0.25)) *
    (t > FADE_AT ? Math.max(0, 1 - (t - FADE_AT) / (LOOP - FADE_AT)) : 1);
  const u = Math.max(0.45, art.h / 620);
  const g = geometry();
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = wallA;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = wallB;
  ctx.fillRect(0, 0, W, H);
  // floor
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(96,74,44,0.10)';
  ctx.fillRect(art.x, g.floorY, art.w, art.y + art.h - g.floorY);
  ctx.strokeStyle = 'rgba(96,74,44,0.35)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.beginPath();
  ctx.moveTo(art.x, g.floorY);
  ctx.lineTo(art.x + art.w, g.floorY);
  ctx.stroke();
  // soft shadows under the machine and the stack
  ctx.globalAlpha = alpha * 0.8;
  ctx.drawImage(shadow, g.bx - 20 * u, g.yT - 14 * u, g.bodyW + 0.1 * art.w + 40 * u, 60 * u);
  ctx.drawImage(shadow, g.stackX - 20 * u, g.yT - 10 * u, 2 * g.bw + 50 * u, 50 * u);
  drawTable(g, u, alpha);
  drawMill(t, g, u, alpha);
  drawColumn(t, g, u, alpha);
  for (const b of bricks(t, g, u)) drawBrick(b, g, u, alpha);
  drawHarp(t, g, u, alpha);
  drawWetCuts(t, g, u, alpha);
  drawDrips(t, g, u, alpha);
  ctx.globalAlpha = 1;
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  layout();
}).observe(stage);

layout();
const warm = Promise.all([
  document.fonts.load('600 16px "Inter Var"'),
  document.fonts.load('700 16px "Inter Var"'),
  document.fonts.load('300 16px "Mona Sans Var"'),
]).catch(() => {});
warm.then(() => {
  layout();
  render(0);
  t0 = performance.now();
  requestAnimationFrame(frame);
});
