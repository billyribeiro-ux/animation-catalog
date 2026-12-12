/**
 * Chimney sweep flue climb.
 *
 * A fixed full-viewport canvas cuts a house chimney open in section; the scroll pays out
 * the rods and the brush climbs from the hearth to above the pots while the camera rises
 * with it. Soot clumps wait on the flue walls ahead of the brush and snow down past the
 * hearth once it passes; behind the brush the plaster reads clean, and at the top the
 * bristles flare into daylight, the sweep's cap shows at the skyline and the draught
 * streamlines draw through. Every frame is a pure function of scroll progress.
 */

// --- Tunables ---
const TRACK_VH = 640;
const RIDGE = 2000; // world y of the roof ridge
const VOID_L = 0.56; // flue void, fractions of the width
const VOID_R = 0.72;
const JAMB_L = 0.48; // outer chimney faces
const JAMB_R = 0.82;
const BRUSH_START = 120; // world y of the brush head at the hearth
const BRUSH_END = 2230; // world y at the top, above the pots
const CLIMB = [0.02, 0.9]; // progress span of the climb; it holds after this
const ROD_PITCH = 110; // world px between rod couplings
const SOOT_COUNT = 34;
const CAM_MIN = 240; // camera centre bounds
const CAM_MAX = 2050;
const CAM_LEAD = 140; // the camera rides this far below the brush
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1280;
let H = 720;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
layout();
window.addEventListener('resize', layout);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
const rnd = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
}

const POT_BASE = 2040;
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Same rod arithmetic the drawing uses, so the readout agrees with the picture.
function flueLabel(p) {
  if (p >= 0.985) return 'DRAUGHT DRAWN · FLUE CLEAN';
  if (p <= 0.02) return 'ROD 01 · AT THE HEARTH';
  const brushY = lerp(BRUSH_START, BRUSH_END, seg(p, CLIMB[0], CLIMB[1]));
  const rods = Math.max(1, Math.floor((brushY - 160) / ROD_PITCH));
  return 'ROD ' + String(rods).padStart(2, '0') + ' · CLIMBING';
}

function draw(p) {
  const brushY = lerp(BRUSH_START, BRUSH_END, seg(p, CLIMB[0], CLIMB[1]));
  const camC = clamp(brushY - CAM_LEAD, CAM_MIN, CAM_MAX);
  const S = (y) => H / 2 - (y - camC);
  const vx0 = W * VOID_L;
  const vx1 = W * VOID_R;
  const jl = W * JAMB_L;
  const jr = W * JAMB_R;
  const thru = seg(p, 0.9, 0.985);

  // Morning sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#b8d3de');
  sky.addColorStop(0.6, '#dce8e4');
  sky.addColorStop(1, '#f2e2c2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Distant rooftops behind the ridge.
  ctx.fillStyle = '#a9b3ae';
  for (let j = 0; j < 7; j++) {
    const bx = -40 + j * W * 0.09;
    const topY = 1740 + rnd(j) * 220;
    const bw = 70 + rnd(j + 5) * 90;
    ctx.fillRect(bx, S(topY), bw, S(1690) - S(topY) + 40);
  }

  // Roof slopes and ridge caps.
  ctx.fillStyle = '#5a626e';
  ctx.beginPath();
  ctx.moveTo(0, S(1700));
  ctx.lineTo(jl, S(RIDGE));
  ctx.lineTo(jl, S(RIDGE - 16));
  ctx.lineTo(0, S(1720));
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(jr, S(RIDGE));
  ctx.lineTo(W, S(1690));
  ctx.lineTo(W, S(1712));
  ctx.lineTo(jr, S(RIDGE - 16));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 46, 54, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.08, S(1770));
  ctx.lineTo(jl - 40, S(1958));
  ctx.moveTo(W * 0.2, S(1815));
  ctx.lineTo(jl - 20, S(1972));
  ctx.moveTo(W * 0.9, S(1760));
  ctx.lineTo(jr + 40, S(1958));
  ctx.stroke();
  ctx.fillStyle = '#49525e';
  ctx.fillRect(0, S(RIDGE) - 4, jl, 8);
  ctx.fillRect(jr, S(RIDGE) - 4, W - jr, 8);

  // Interior wall of the room, left of the stack.
  ctx.fillStyle = '#efe3cb';
  ctx.fillRect(0, S(RIDGE), jl, H - S(RIDGE) + 40);
  ctx.fillStyle = '#d9c8a6';
  ctx.fillRect(0, S(RIDGE - 40), jl, 8);
  // wainscot along the room floor
  ctx.fillStyle = '#d9c9a8';
  ctx.fillRect(0, S(170), jl, S(0) - S(170) + 60);
  ctx.strokeStyle = 'rgba(120, 98, 64, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 26; x < jl; x += 64) {
    ctx.moveTo(x, S(170) + 10);
    ctx.lineTo(x, S(0) + 30);
  }
  ctx.stroke();
  // tall upper window, lighting the mid stops, clear of the copy column
  const uwx = W * 0.36;
  const uwy = S(1150);
  const uww = W * 0.115;
  const uwh = S(790) - S(1150);
  ctx.fillStyle = '#8a7a5e';
  ctx.fillRect(uwx - 8, uwy - 8, uww + 16, uwh + 16);
  const winG = ctx.createLinearGradient(0, uwy, 0, uwy + uwh);
  winG.addColorStop(0, '#eef7f2');
  winG.addColorStop(1, '#d5e6df');
  ctx.fillStyle = winG;
  ctx.fillRect(uwx, uwy, uww, uwh);
  ctx.fillStyle = '#8a7a5e';
  ctx.fillRect(uwx + uww / 2 - 4, uwy, 8, uwh);
  ctx.fillRect(uwx, uwy + uwh * 0.45, uww, 8);

  // Exterior gable to the right of the stack, with a small barred window and downpipe.
  ctx.fillStyle = '#96543e';
  ctx.fillRect(jr, S(RIDGE), W - jr, H - S(RIDGE) + 40);
  ctx.fillStyle = '#7c4232';
  ctx.fillRect(W * 0.86, S(380), W * 0.07, S(240) - S(380));
  ctx.fillStyle = '#3a332c';
  ctx.fillRect(W * 0.868, S(368), W * 0.054, S(252) - S(368));
  ctx.fillStyle = '#c9b795';
  for (let b = 0; b < 3; b++) ctx.fillRect(W * (0.878 + b * 0.018), S(368), 4, S(252) - S(368));
  ctx.fillStyle = '#6e6456';
  ctx.fillRect(W * 0.955, S(RIDGE - 10), 6, H);
  ctx.fillRect(W * 0.948, S(1400), 20, 6);
  ctx.fillRect(W * 0.948, S(800), 20, 6);

  // Chimney brickwork, both jambs, with mortar courses and corbel bands.
  brickFace(jl, vx0);
  brickFace(vx1, jr);

  function brickFace(x0, x1) {
    ctx.fillStyle = '#96543e';
    ctx.fillRect(x0, S(2020), x1 - x0, S(430) - S(2020));
    ctx.strokeStyle = 'rgba(60, 30, 22, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let y = 448; y < 2010; y += 22) {
      const yy = S(y);
      if (yy < -6 || yy > H + 6) continue;
      ctx.moveTo(x0, yy);
      ctx.lineTo(x1, yy);
    }
    ctx.stroke();
    ctx.fillStyle = '#7c4232';
    for (let y = 600; y < 2000; y += 300) {
      const yy = S(y);
      if (yy < -10 || yy > H + 10) continue;
      ctx.fillRect(x0 - 5, yy, x1 - x0 + 10, 12);
    }
  }

  // The flue: sooty plaster ahead of the brush, clean behind it.
  ctx.fillStyle = '#39322c';
  ctx.fillRect(vx0, S(2020), vx1 - vx0, S(30) - S(2020));
  // Stone cheeks around the hearth opening, so no sky shows through the fireplace.
  ctx.fillStyle = '#cdb997';
  ctx.fillRect(jl, S(430), vx0 - jl, S(-40) - S(430));
  ctx.fillRect(vx1, S(430), jr - vx1, S(-40) - S(430));
  const cleanTop = Math.min(brushY - 30, 2020);
  ctx.fillStyle = '#e6d7ba';
  ctx.fillRect(vx0, S(cleanTop), vx1 - vx0, S(60) - S(cleanTop));

  // Soot: clumps wait ahead of the brush; once passed, they snow down past the hearth.
  for (let i = 0; i < SOOT_COUNT; i++) {
    const h = 150 + rnd(i) * 1880;
    const fx0 = i % 2 === 0 ? vx0 + 6 + rnd(i + 3) * 16 : vx1 - 14 - rnd(i + 3) * 16;
    if (brushY < h + 40) {
      const yy = S(h);
      if (yy > -8 && yy < H + 8) {
        ctx.fillStyle = '#262019';
        ctx.beginPath();
        ctx.ellipse(fx0, yy, 4.5 + rnd(i + 9) * 4, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const pass = CLIMB[0] + ((h - BRUSH_START) / (BRUSH_END - BRUSH_START)) * (CLIMB[1] - CLIMB[0]);
      const ft = seg(p, pass, pass + 0.085);
      if (ft <= 0.02 || ft >= 0.96) continue;
      const yy = S(h - ft * 560);
      if (yy < -8 || yy > H + 8) continue;
      ctx.globalAlpha = 1 - ft * 0.85;
      ctx.fillStyle = '#262019';
      ctx.beginPath();
      ctx.ellipse(fx0 + ft * 14, yy, 4.5, 3.2, 0, 0, Math.PI * 2);
      ctx.ellipse(fx0 + ft * 14 + 6, yy + 7, 3, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // Hearth: stone lintel over the opening, grate, dimming embers, growing soot heap.
  ctx.fillStyle = '#c9b795';
  ctx.fillRect(jl, S(430), jr - jl, S(300) - S(430));
  ctx.fillStyle = '#3a3733';
  ctx.fillRect(vx0 + 18, S(170), vx1 - vx0 - 36, 12);
  for (let gx = vx0 + 26; gx < vx1 - 30; gx += 22) ctx.fillRect(gx, S(150), 5, S(96) - S(150));
  const glowA = 0.55 * (1 - seg(p, 0.08, 0.45));
  if (glowA > 0.01) {
    const eg = ctx.createRadialGradient((vx0 + vx1) / 2, S(120), 8, (vx0 + vx1) / 2, S(120), 190);
    eg.addColorStop(0, 'rgba(255, 150, 60, ' + glowA.toFixed(3) + ')');
    eg.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = eg;
    ctx.fillRect(vx0 - 60, S(320), vx1 - vx0 + 120, S(40) - S(320));
  }
  const freed = clamp((brushY - BRUSH_START - 40) / 800, 0, 1);
  ctx.fillStyle = '#221d19';
  ctx.beginPath();
  ctx.ellipse((vx0 + vx1) / 2 + 30, S(96), 60, 10 + freed * 16, 0, Math.PI, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#b9ab92';
  ctx.fillRect(W * 0.3, S(24), W * 0.55, S(-30) - S(24));

  // Rods with couplings, counted exactly as the readout counts them.
  const bx = (vx0 + vx1) / 2;
  const rods = Math.max(1, Math.floor((brushY - 160) / ROD_PITCH));
  ctx.fillStyle = '#a87b48';
  ctx.fillRect(bx - 7, S(brushY - 26), 14, S(100) - S(brushY - 26));
  ctx.fillStyle = '#7c5834';
  for (let ri = 1; ri <= rods; ri++) {
    const ry = S(BRUSH_START + ri * ROD_PITCH);
    if (ry > -6 && ry < H + 6) ctx.fillRect(bx - 10, ry - 4, 20, 8);
  }

  // Draught streamlines once the brush is through.
  if (thru > 0) {
    ctx.strokeStyle = 'rgba(110, 130, 140, ' + (0.55 * thru).toFixed(3) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let a = 0; a < 3; a++) {
      const ax = vx0 + 40 + (a * ((vx1 - vx0) - 80)) / 2;
      ctx.moveTo(ax, S(1700));
      ctx.bezierCurveTo(ax + 14, S(1820), ax - 14, S(1900), ax, S(1990));
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(110, 130, 140, ' + (0.6 * thru).toFixed(3) + ')';
    for (let a = 0; a < 3; a++) {
      const ax = vx0 + 40 + (a * ((vx1 - vx0) - 80)) / 2;
      ctx.beginPath();
      ctx.moveTo(ax, S(2014));
      ctx.lineTo(ax - 7, S(1996));
      ctx.lineTo(ax + 7, S(1996));
      ctx.closePath();
      ctx.fill();
    }
  }

  // The brush head: bristles fan up the flue and flare wide as it bursts into daylight.
  const byy = S(brushY);
  const flare = 1 + 0.65 * seg(p, 0.86, 0.955);
  ctx.strokeStyle = '#4a3a26';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let b = -5; b <= 5; b++) {
    ctx.moveTo(bx + b * 7, byy - 12);
    ctx.lineTo(bx + b * 13 * flare, byy - 12 - (46 * flare - Math.abs(b) * 4));
  }
  ctx.stroke();
  ctx.fillStyle = '#8a5f36';
  ctx.beginPath();
  ctx.roundRect(bx - 64, byy - 12, 128, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#6e4a28';
  ctx.fillRect(bx - 64, byy + 6, 128, 6);

  // Pot shelf and chimney pots.
  ctx.fillStyle = '#a34e36';
  ctx.fillRect(jl - 14, S(2020), jr - jl + 28, 20);
  ctx.fillStyle = '#7c3a28';
  ctx.fillRect(jl - 14, S(2020), jr - jl + 28, 6);
  const potX = [0.545, 0.65, 0.755];
  const potH = [120, 150, 110];
  for (let pi = 0; pi < 3; pi++) {
    const px = W * potX[pi];
    const ph = potH[pi];
    ctx.fillStyle = '#9c4f38';
    ctx.fillRect(px - 26, S(POT_BASE + ph), 52, ph);
    ctx.fillStyle = '#7c3a28';
    ctx.fillRect(px - 30, S(POT_BASE + ph), 60, 12);
    ctx.fillStyle = '#b2593f';
    ctx.fillRect(px - 22, S(POT_BASE + 14), 44, 8);
  }

  // Free smoke from the left pot once the draught draws.
  if (thru > 0) {
    ctx.strokeStyle = 'rgba(90, 100, 104, ' + (0.5 * thru).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const spx = W * 0.545;
    ctx.moveTo(spx, S(2210));
    ctx.bezierCurveTo(spx - 60, S(2320), spx + 50, S(2380), spx - 10, S(2470));
    ctx.stroke();
  }

  // The sweep at the skyline, arm up towards his brush.
  const swx = W * 0.875;
  const ridgeS = S(RIDGE);
  ctx.fillStyle = '#33291f';
  ctx.beginPath();
  ctx.moveTo(swx - 26, ridgeS);
  ctx.quadraticCurveTo(swx - 22, ridgeS - 34, swx - 12, ridgeS - 44);
  ctx.lineTo(swx + 12, ridgeS - 44);
  ctx.quadraticCurveTo(swx + 24, ridgeS - 30, swx + 28, ridgeS);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(swx, ridgeS - 54, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(swx - 12, ridgeS - 74, 24, 16);
  ctx.fillRect(swx - 18, ridgeS - 60, 36, 5);
  ctx.strokeStyle = '#33291f';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(swx - 10, ridgeS - 40);
  ctx.lineTo(swx - 34, ridgeS - 66);
  ctx.stroke();
}

function frame() {
  const p = progress();
  if (frame.lastP === undefined || Math.abs(p - frame.lastP) > 0.0004) {
    draw(p);
    readout.textContent = flueLabel(p);
    fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    frame.lastP = p;
  }
  requestAnimationFrame(frame);
}
draw(0);
requestAnimationFrame(frame);
