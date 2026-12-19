/**
 * Shrink-film oven. Letters drawn on a frosted plastic sheet ride the rack into the oven,
 * buckle and convulse under heat while the film pulls to a fraction of its size (the ink
 * never shrinks, so it packs thick), then slide back out and rest on the rack as a dense,
 * glossy miniature. The whole scene is a pure function of the clock, which latches when the
 * page's fonts are ready, so the gate's captures land on the planned stages.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IN_AT = 0.4;          // seconds when the sheet starts sliding in
const IN_END = 1.75;        // seconds when the sheet sits deep in the cavity
const BAKE_END = 3.2;       // seconds when the buckling settles
const OUT_END = 3.8;        // seconds when the piece rests at the front of the rack
const U_DEEP = 0.35;        // rack position while baking: 0 deep, 1 at the front
const S_SHEET_FRONT = 0.95; // scale of the flat sheet at the front of the rack
const S_SHEET_DEEP = 0.62;  // scale of the flat sheet deep in the cavity
const S_MINI_DEEP = 0.42;   // scale of the shrunk piece deep in the cavity
const S_MINI_FRONT = 0.5;   // scale of the shrunk piece at the front of the rack
const FATTEN = 0.13;        // extra stroke around the letters at full shrink, share of font
const WARP = 20;            // design px of buckling amplitude at the height of the bake
const SW = 620;             // sheet design width
const SH = 380;             // sheet design height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const ease = (p) => {
  const c = Math.max(0, Math.min(1, p));
  return c * c * (3 - 2 * c);
};

// Sheet frost speckles, fixed for the life of the page.
const FLECKS = [];
for (let i = 0; i < 90; i++) {
  FLECKS.push([8 + rnd() * (SW - 16), 8 + rnd() * (SH - 16), 1 + rnd() * 1.6]);
}

const sheet = document.createElement('canvas');
sheet.width = SW;
sheet.height = SH;
const sctx = sheet.getContext('2d');

function drawSheet(fatten, gloss, warm) {
  sctx.clearRect(0, 0, SW, SH);
  sctx.lineJoin = 'round';
  // frosted plastic
  sctx.fillStyle = 'rgba(235, 238, 243, 0.95)';
  sctx.beginPath();
  sctx.roundRect(6, 6, SW - 12, SH - 12, 26);
  sctx.fill();
  sctx.strokeStyle = 'rgba(150, 160, 182, 0.9)';
  sctx.lineWidth = 2.5;
  sctx.stroke();
  sctx.fillStyle = 'rgba(127, 146, 172, 0.12)';
  for (const [fx, fy, fr] of FLECKS) {
    sctx.beginPath();
    sctx.arc(fx, fy, fr, 0, Math.PI * 2);
    sctx.fill();
  }
  // oven warmth tinting the film
  if (warm > 0.01) {
    sctx.globalCompositeOperation = 'source-atop';
    sctx.fillStyle = `rgba(255, 138, 54, ${(0.12 * warm).toFixed(3)})`;
    sctx.fillRect(0, 0, SW, SH);
    sctx.globalCompositeOperation = 'source-over';
  }
  // the word: fill plus a stroke that fattens as the film shrinks
  sctx.font = '800 150px "Mona Sans", sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillStyle = '#24406e';
  sctx.strokeStyle = '#24406e';
  sctx.lineWidth = Math.max(0, 150 * (0.035 + FATTEN * fatten));
  if (sctx.lineWidth > 1) sctx.strokeText('MINI', SW / 2, SH / 2 + 6);
  sctx.fillText('MINI', SW / 2, SH / 2 + 6);
  // gloss sweep, strongest once the piece is hot and dense
  if (gloss > 0.01) {
    sctx.globalCompositeOperation = 'source-atop';
    const g = sctx.createLinearGradient(0, 0, SW, SH);
    g.addColorStop(0.4, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.52, `rgba(255, 255, 255, ${(0.32 * gloss).toFixed(3)})`);
    g.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, SW, SH);
    sctx.globalCompositeOperation = 'source-over';
  }
}

function pieceState(t) {
  if (t < IN_AT) return { u: 1, scale: S_SHEET_FRONT, warp: 0, fatten: 0, gloss: 0.25, warm: 0 };
  if (t < IN_END) {
    const p = ease((t - IN_AT) / (IN_END - IN_AT));
    return {
      u: 1 - p * (1 - U_DEEP),
      scale: S_SHEET_FRONT + (S_SHEET_DEEP - S_SHEET_FRONT) * p,
      warp: 0,
      fatten: 0,
      gloss: 0.3,
      warm: 0,
    };
  }
  if (t < BAKE_END) {
    const p = (t - IN_END) / (BAKE_END - IN_END);
    return {
      u: U_DEEP,
      scale: S_SHEET_DEEP + (S_MINI_DEEP - S_SHEET_DEEP) * p,
      warp: WARP * Math.sin(Math.PI * p),
      fatten: Math.pow(p, 1.2),
      gloss: 0.3 + 0.7 * p,
      warm: 1,
    };
  }
  const p = ease((t - BAKE_END) / (OUT_END - BAKE_END));
  return {
    u: U_DEEP + p * (1 - U_DEEP),
    scale: S_MINI_DEEP + (S_MINI_FRONT - S_MINI_DEEP) * p,
    warp: 0,
    fatten: 1,
    gloss: 1,
    warm: 0.6,
  };
}

function heatAt(t) {
  if (t < 1.2) return 0;
  if (t < 1.9) return (t - 1.2) / 0.7;
  if (t < 3.55) return 1;
  if (t < 3.9) return 1 - ((t - 3.55) / 0.35) * 0.45;
  return 0.55;
}

let W = 1;
let H = 1;
let u = 1;
let oven = { x: 0, y: 0, w: 1, h: 1 };
let glass = { x: 0, y: 0, w: 1, h: 1 };
let railDeep = 0;
let railFront = 0;

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.3, Math.min(W / 1280, H / 720));
  oven = { x: W * 0.375, y: H * 0.05, w: W * 0.61, h: H * 0.9 };
  glass = {
    x: oven.x + oven.w * 0.105,
    y: oven.y + oven.h * 0.205,
    w: oven.w * 0.79,
    h: oven.h * 0.66,
  };
  railDeep = glass.y + glass.h * 0.905;
  railFront = glass.y + glass.h + 58 * u;
}

const railYat = (p) => railDeep + (railFront - railDeep) * p;

function drawOven(heat, temp, state) {
  // ground
  ctx.fillStyle = '#d9d2c3';
  ctx.fillRect(0, H - 24 * u, W, 24 * u);
  ctx.fillStyle = 'rgba(60, 50, 38, 0.22)';
  ctx.beginPath();
  ctx.ellipse(oven.x + oven.w / 2, H - 20 * u, oven.w * 0.55, 14 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.roundRect(oven.x, oven.y, oven.w, oven.h, 18 * u);
  ctx.fillStyle = '#2e2b28';
  ctx.fill();
  ctx.strokeStyle = '#1c1a18';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(oven.x + 3 * u, oven.y + 3 * u, oven.w - 6 * u, 2 * u);
  // control panel
  const panelH = glass.y - oven.y - 14 * u;
  ctx.beginPath();
  ctx.roundRect(oven.x + 10 * u, oven.y + 8 * u, oven.w - 20 * u, panelH, 12 * u);
  ctx.fillStyle = '#3a3631';
  ctx.fill();
  const knobY = oven.y + 8 * u + panelH / 2;
  ctx.fillStyle = '#8f887c';
  ctx.font = `600 ${11 * u}px Inter, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('M E R I D I A N', oven.x + 30 * u, knobY - 18 * u);
  const knobAngles = [-2.1 + 2.6 * heat, -0.6, 0.9];
  for (let i = 0; i < 3; i++) {
    const kx = oven.x + 70 * u + i * 62 * u;
    ctx.beginPath();
    ctx.arc(kx, knobY + 6 * u, 16 * u, 0, Math.PI * 2);
    ctx.strokeStyle = '#9b958c';
    ctx.lineWidth = 4 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(kx + Math.cos(knobAngles[i]) * 4 * u, knobY + 6 * u + Math.sin(knobAngles[i]) * 4 * u);
    ctx.lineTo(kx + Math.cos(knobAngles[i]) * 12 * u, knobY + 6 * u + Math.sin(knobAngles[i]) * 12 * u);
    ctx.strokeStyle = '#e8e2d8';
    ctx.lineWidth = 3 * u;
    ctx.stroke();
  }
  // display
  const dx = oven.x + oven.w - 250 * u;
  ctx.beginPath();
  ctx.roundRect(dx, oven.y + 18 * u, 226 * u, 50 * u, 6 * u);
  ctx.fillStyle = '#12100d';
  ctx.fill();
  ctx.strokeStyle = '#45403a';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  ctx.fillStyle = '#ffb246';
  ctx.font = `700 ${24 * u}px Inter, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(temp)}°F`, dx + 16 * u, oven.y + 43 * u);
  ctx.fillStyle = '#d99c4e';
  ctx.font = `600 ${11 * u}px Inter, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText(state, dx + 210 * u, oven.y + 43 * u);
  // cavity interior
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(glass.x, glass.y, glass.w, glass.h, 14 * u);
  ctx.clip();
  const ig = ctx.createLinearGradient(0, glass.y, 0, glass.y + glass.h);
  ig.addColorStop(0, heat > 0.4 ? '#33200f' : '#1f1710');
  ig.addColorStop(1, '#120d09');
  ctx.fillStyle = ig;
  ctx.fillRect(glass.x, glass.y, glass.w, glass.h);
  // back shelf hints
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 1; i <= 3; i++) {
    ctx.fillRect(glass.x + 20 * u, glass.y + glass.h * (0.18 + i * 0.18), glass.w - 40 * u, 2 * u);
  }
  // floor light pool
  ctx.fillStyle = `rgba(255, 150, 70, ${(0.16 * heat).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(glass.x + glass.w / 2, glass.y + glass.h - 46 * u, glass.w * 0.42, 54 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // element bar
  const ex = glass.x + 40 * u;
  const ew = glass.w - 80 * u;
  ctx.beginPath();
  ctx.roundRect(ex, glass.y + 30 * u, ew, 14 * u, 7 * u);
  ctx.fillStyle = '#38251c';
  ctx.fill();
  if (heat > 0.02) {
    ctx.globalAlpha = Math.min(1, heat);
    ctx.beginPath();
    ctx.roundRect(ex, glass.y + 30 * u, ew, 14 * u, 7 * u);
    ctx.fillStyle = '#ff8a3c';
    ctx.fill();
    if (heat > 0.55) {
      ctx.globalAlpha = (heat - 0.55) * 2;
      ctx.beginPath();
      ctx.roundRect(ex + ew * 0.12, glass.y + 34 * u, ew * 0.76, 6 * u, 3 * u);
      ctx.fillStyle = '#ffc46a';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // dark side insets
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(glass.x, glass.y, 26 * u, glass.h);
  ctx.fillRect(glass.x + glass.w - 26 * u, glass.y, 26 * u, glass.h);
  ctx.restore();
  // dropped door
  const hingeY = glass.y + glass.h;
  ctx.beginPath();
  ctx.moveTo(glass.x - 12 * u, hingeY + 2);
  ctx.lineTo(glass.x + glass.w + 12 * u, hingeY + 2);
  ctx.lineTo(glass.x + glass.w + 72 * u, hingeY + 78 * u);
  ctx.lineTo(glass.x - 72 * u, hingeY + 78 * u);
  ctx.closePath();
  ctx.fillStyle = '#3a3632';
  ctx.fill();
  ctx.strokeStyle = '#211e1b';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  // handle
  ctx.beginPath();
  ctx.roundRect(glass.x - 50 * u, hingeY + 66 * u, glass.w + 100 * u, 13 * u, 6 * u);
  ctx.fillStyle = '#b5afa5';
  ctx.fill();
  ctx.strokeStyle = '#8d877d';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  // rack rails over the door
  for (const side of [0, 1]) {
    const x0 = side ? glass.x + glass.w - 80 * u : glass.x + 80 * u;
    const x1 = side ? glass.x + glass.w - 46 * u : glass.x + 46 * u;
    ctx.beginPath();
    ctx.moveTo(x0, railDeep);
    ctx.lineTo(x1, railFront);
    ctx.strokeStyle = '#6d675e';
    ctx.lineWidth = 9 * u;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, railDeep);
    ctx.lineTo(x1, railFront);
    ctx.strokeStyle = '#a8a298';
    ctx.lineWidth = 5 * u;
    ctx.stroke();
  }
}

function drawPiece(t) {
  const st = pieceState(t);
  drawSheet(st.fatten, st.gloss, st.warm);
  const cx = glass.x + glass.w / 2;
  const bottom = railYat(st.u) + 5 * u;
  const cy = bottom - (SH * st.scale) / 2;
  // contact shadow on the rail
  ctx.fillStyle = 'rgba(15, 9, 4, 0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, bottom + 4 * u, (SW * st.scale) / 2 * 0.6, 6 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // blit the sheet in tall slices so the buckling warps it without shredding the print
  const x0 = cx - (SW * st.scale) / 2;
  const top = cy - (SH * st.scale) / 2;
  const step = 22;
  for (let sy = 0; sy < SH; sy += step) {
    const hh = Math.min(step + 2, SH - sy);
    const dx = Math.sin(sy * 0.017 + t * 7) * st.warp * st.scale;
    const dy = Math.cos(sy * 0.012 + t * 6) * st.warp * 0.3 * st.scale;
    ctx.drawImage(
      sheet,
      0, sy, SW, hh,
      x0 + dx, top + sy * st.scale + dy,
      SW * st.scale, hh * st.scale
    );
  }
}

function render(now) {
  const t = t0 === null ? 0 : Math.max(0, (now - t0) / 1000);
  const heat = heatAt(t);
  const temp = 72 + 203 * heat;
  const state = t < IN_AT ? 'LOADING' : t < IN_END ? 'SHEET IN' : t < BAKE_END ? 'SHRINKING' : 'COOLING';
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#e8e1d4';
  ctx.fillRect(0, 0, W, H);
  drawOven(heat, temp, state);
  drawPiece(t);
}

// The clock latches when the fonts are ready and a frame has painted, matching the gate.
let t0 = null;
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    requestAnimationFrame(() => {
      t0 = performance.now();
    });
  });
} else {
  t0 = performance.now();
}

window.addEventListener('resize', layout);
layout();
render(performance.now());
function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
