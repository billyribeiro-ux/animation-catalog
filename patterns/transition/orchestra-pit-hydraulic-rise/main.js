/**
 * Orchestra pit hydraulic rise. The shut lid waits flush at the stage edge under a faint
 * row of footlights. Clicking RAISE THE PIT sends the pit lid up on its rams:
 * silhouetted players, stands and glowing desk lamps unfold from behind the brass rail as
 * the platform climbs, chrome rods grow in the shaft below, the pressure readout climbs
 * with the load, and the late-set page settles above the full pit. A reset button lowers
 * everything back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE_AT = 0.15;   // seconds after the click that the rams take the load
const RISE_END = 1.85;  // seconds the lid reaches its stop
const PSI_MAX = 120;    // gauge reading at full rise
// ---------------------------------------------------------------------------------------------

const theatre = document.querySelector('.theatre');
const pitBox = document.querySelector('.pit');
const canvas = document.querySelector('[data-pit]');
const ctx = canvas.getContext('2d');
const psiEl = document.querySelector('[data-psi]');
const goBtn = document.querySelector('[data-go]');
const resetBtn = document.querySelector('[data-reset]');
const bandK = document.querySelector('[data-band-k]');
const bandS = document.querySelector('[data-band-s]');

let W = 2;
let H = 2;
function sizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, pitBox.clientWidth);
  H = Math.max(2, pitBox.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const APRON = 0.162;                               // stage front edge, share of pit height
const LID_CLOSED = 0.87;                           // travel start, tucked deep in the slot
const LID_UP = 0.256;                              // lid top when raised, share of H
const RAIL_H = 7;                                  // brass rail standing above the deck
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// The troupe: x and height as shares of the pit box, s is the rise stagger.
const CAST = [
  { kind: 'bass', x: 0.155, h: 92, s: 0.16 },
  { kind: 'cellist', x: 0.24, h: 92, s: 0.1 },
  { kind: 'violin', x: 0.325, h: 94, s: 0.13 },
  { kind: 'cond', x: 0.46, h: 96, s: 0.2 },
  { kind: 'stand', x: 0.515, h: 72, s: 0.36 },
  { kind: 'flute', x: 0.56, h: 92, s: 0.15 },
  { kind: 'lamp', x: 0.1, h: 84, s: 0.3 },
  { kind: 'lamp', x: 0.4, h: 80, s: 0.34 },
];

function drawRod(x, from, to, w) {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, '#232a33');
  g.addColorStop(0.42, '#e6edf5');
  g.addColorStop(0.6, '#9fb0c2');
  g.addColorStop(1, '#2c343e');
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2, from, w, to - from);
  ctx.fillStyle = 'rgba(16, 20, 26, 0.92)';
  ctx.fillRect(x - w / 2 - 3, from + 10, w + 6, 8);
  ctx.fillRect(x - w / 2 - 3, from + (to - from) * 0.5, w + 6, 8);
}

function drawFigure(kind, x, h, by) {
  const ink = '#0c0f15';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const headR = h * 0.075;
  const headY = by - h * 0.93 + headR;
  const shY = by - h * 0.72;
  const hipY = by - h * 0.38;
  if (kind === 'bass' || kind === 'cellist') {
    // instrument in front of the player
    const ix = x + h * 0.05;
    const irx = h * (kind === 'bass' ? 0.15 : 0.12);
    const iry = h * (kind === 'bass' ? 0.3 : 0.24);
    const icy = by - (kind === 'bass' ? 0.26 : 0.2) * h;
    ctx.lineWidth = h * 0.14;
    ctx.beginPath();
    ctx.moveTo(x, hipY);
    ctx.lineTo(x, shY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = h * 0.09;
    ctx.beginPath();
    ctx.moveTo(x - h * 0.05, by);
    ctx.lineTo(x - h * 0.07, hipY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + h * 0.06, by);
    ctx.lineTo(x + h * 0.09, hipY);
    ctx.stroke();
    ctx.save();
    ctx.translate(ix, icy);
    ctx.rotate(0.1);
    ctx.fillStyle = '#10131a';
    ctx.beginPath();
    ctx.ellipse(0, 0, irx, iry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 200, 130, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = ink;
    ctx.lineWidth = h * 0.06;
    ctx.beginPath();
    ctx.moveTo(ix + irx * 0.7, icy - iry * 0.9);
    ctx.lineTo(ix + h * 0.1, by - h * (kind === 'bass' ? 0.85 : 0.72));
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(ix + h * 0.1, by - h * (kind === 'bass' ? 0.87 : 0.74), h * 0.035, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (kind === 'cond') {
    // conductor, arms thrown up
    ctx.lineWidth = h * 0.16;
    ctx.beginPath();
    ctx.moveTo(x, hipY);
    ctx.lineTo(x, shY);
    ctx.stroke();
    ctx.lineWidth = h * 0.09;
    ctx.beginPath();
    ctx.moveTo(x - h * 0.05, by);
    ctx.lineTo(x - h * 0.08, hipY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + h * 0.05, by);
    ctx.lineTo(x + h * 0.08, hipY);
    ctx.stroke();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, shY);
      ctx.lineTo(x + s * h * 0.13, shY - h * 0.12);
      ctx.lineTo(x + s * h * 0.24, shY - h * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(x, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // violin and flute: standing players with a horizontal instrument line
  ctx.lineWidth = h * 0.15;
  ctx.beginPath();
  ctx.moveTo(x, hipY);
  ctx.lineTo(x, shY);
  ctx.stroke();
  ctx.lineWidth = h * 0.085;
  ctx.beginPath();
  ctx.moveTo(x - h * 0.05, by);
  ctx.lineTo(x - h * 0.07, hipY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + h * 0.05, by);
  ctx.lineTo(x + h * 0.07, hipY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  const iy = by - h * 0.64;
  ctx.lineWidth = h * 0.05;
  ctx.beginPath();
  ctx.moveTo(x - h * 0.14, iy + h * 0.02);
  ctx.lineTo(x + h * 0.14, iy - h * 0.02);
  ctx.stroke();
  ctx.lineWidth = h * 0.07;
  ctx.beginPath();
  ctx.moveTo(x, shY);
  ctx.lineTo(x + h * 0.08, iy - h * 0.02);
  ctx.stroke();
}

function drawStand(x, h, by) {
  ctx.strokeStyle = '#161514';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, by);
  ctx.lineTo(x, by - h);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 10, by);
  ctx.lineTo(x + 10, by);
  ctx.stroke();
  ctx.fillStyle = '#ddd6c2';
  ctx.beginPath();
  ctx.roundRect(x - 17, by - h - 24, 34, 25, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 45, 25, 0.7)';
  ctx.lineWidth = 1;
  for (const k of [0.33, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(x - 12, by - h - 24 + 25 * k);
    ctx.lineTo(x + 12, by - h - 24 + 25 * k);
    ctx.stroke();
  }
}

function drawLamp(x, h, by, glow) {
  ctx.strokeStyle = '#1a140c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, by);
  ctx.lineTo(x, by - h);
  ctx.stroke();
  ctx.fillStyle = '#241a10';
  ctx.beginPath();
  ctx.moveTo(x - 17, by - h);
  ctx.lineTo(x + 17, by - h);
  ctx.lineTo(x + 10, by - h - 17);
  ctx.lineTo(x - 10, by - h - 17);
  ctx.closePath();
  ctx.fill();
  const bx = x;
  const byy = by - h + 8;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(bx, byy, 2, bx, byy, 58);
  halo.addColorStop(0, `rgba(255, 214, 150, ${0.85 * glow})`);
  halo.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(bx - 60, byy - 60, 120, 120);
  ctx.fillStyle = `rgba(255, 200, 120, ${0.15 * glow})`;
  ctx.beginPath();
  ctx.ellipse(x, by, 64, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw(e) {
  ctx.clearRect(0, 0, W, H);
  const apronTop = H - APRON * H;
  // shut rest: rail top flush with the stage edge; the lift blends into the travel path
  // within the first fraction of the rise, so the settled frames stay anchored
  const shutLift = (apronTop + RAIL_H - LID_CLOSED * H) * (1 - clamp01(e / 0.05));
  const lidTop = (LID_CLOSED + (LID_UP - LID_CLOSED) * e) * H + shutLift;
  const lidH = H * 0.103;
  const lidBottom = lidTop + lidH;

  // the shaft the lid climbs out of
  const shaft = ctx.createLinearGradient(0, lidTop, 0, H);
  shaft.addColorStop(0, 'rgba(7, 9, 13, 0.98)');
  shaft.addColorStop(1, '#04050a');
  ctx.fillStyle = shaft;
  ctx.fillRect(0, lidBottom - 1, W, H - lidBottom + 1);
  ctx.strokeStyle = 'rgba(150, 170, 200, 0.12)';
  ctx.lineWidth = 1;
  for (const gx of [0.12, 0.34, 0.62, 0.86]) {
    ctx.beginPath();
    ctx.moveTo(gx * W, lidBottom + 10);
    ctx.lineTo(gx * W + 8, H);
    ctx.stroke();
  }

  // hydraulic rams, growing with the rise
  const rodW = Math.max(14, W * 0.016);
  for (const rx of [0.2, 0.46]) {
    drawRod(rx * W, lidBottom - 4, H, rodW);
  }

  // the stage front: the dark lip the shut lid sits flush against
  ctx.fillStyle = '#0a0705';
  ctx.fillRect(0, apronTop, W, H - apronTop);
  ctx.fillStyle = 'rgba(255, 196, 120, 0.4)';
  ctx.fillRect(0, apronTop, W, 3);

  // the lid: timber deck with a brass rail
  const wood = ctx.createLinearGradient(0, lidTop, 0, lidBottom);
  wood.addColorStop(0, '#6b4523');
  wood.addColorStop(1, '#31200e');
  ctx.fillStyle = wood;
  ctx.fillRect(0, lidTop, W, lidH);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  for (let x = 45; x < W; x += 90) ctx.fillRect(x, lidTop + 6, 2, lidH - 12);
  const rail = ctx.createLinearGradient(0, lidTop - RAIL_H, 0, lidTop + 1);
  rail.addColorStop(0, '#f2ca80');
  rail.addColorStop(1, '#8a5c20');
  ctx.fillStyle = rail;
  ctx.fillRect(0, lidTop - RAIL_H, W, RAIL_H + 1);
  ctx.fillStyle = '#c9a05e';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 110, lidTop + lidH / 2 - 12, 220, 24, 4);
  ctx.fill();
  ctx.fillStyle = '#3a250c';
  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // shut, the lid carries the ORCHESTRA PIT plaque; up, the band's own name
  const plaqueY = lidTop + lidH / 2 + 1;
  const swap = clamp01((e - 0.18) / 0.12);
  if (swap < 1) {
    ctx.globalAlpha = 1 - swap;
    ctx.fillText('ORCHESTRA PIT', W / 2, plaqueY);
  }
  if (swap > 0) {
    ctx.globalAlpha = swap;
    ctx.fillText('THE PIT ORCHESTRA', W / 2, plaqueY);
  }
  ctx.globalAlpha = 1;

  // warm spill from the stage lights, kept above the stage-front lip
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, apronTop);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  for (const lx of [0.3, 0.7]) {
    const gl = ctx.createRadialGradient(lx * W, lidTop, 8, lx * W, lidTop, H * 0.8);
    gl.addColorStop(0, 'rgba(255, 190, 110, 0.14)');
    gl.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, lidTop - H, W, H * 2);
  }
  ctx.restore();

  // footlights: a faint row along the stage edge while the hall waits in the dark
  const foot = 1 - clamp01(e / 0.12);
  if (foot > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fy = apronTop - 12;
    for (let i = 1; i <= 9; i++) {
      const fx = (i / 10) * W;
      const halo = ctx.createRadialGradient(fx, fy, 1, fx, fy, 30);
      halo.addColorStop(0, `rgba(255, 206, 140, ${0.34 * foot})`);
      halo.addColorStop(1, 'rgba(255, 206, 140, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(fx - 30, fy - 30, 60, 60);
      ctx.fillStyle = `rgba(255, 228, 186, ${0.8 * foot})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // the troupe unfolds from behind the brass rail as the platform climbs
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, lidTop + 5);
  ctx.clip();
  for (const part of CAST) {
    const rise = clamp01((e - part.s) / 0.32);
    if (rise <= 0) continue;
    const by = lidTop + 18 - (1 - rise) * part.h * 0.9;
    const x = part.x * W;
    if (part.kind === 'stand') drawStand(x, part.h, by);
    else if (part.kind === 'lamp') continue;
    else drawFigure(part.kind, x, part.h, by);
  }
  for (const part of CAST) {
    if (part.kind !== 'lamp') continue;
    const rise = clamp01((e - part.s) / 0.32);
    if (rise <= 0) continue;
    drawLamp(part.x * W, part.h, lidTop + 18 - (1 - rise) * part.h * 0.9, rise);
  }
  ctx.restore();

  // pit marker in the stage front, revealed as the lid lifts clear of the slot
  const labelIn = clamp01((e - 0.14) / 0.12);
  if (labelIn > 0) {
    ctx.globalAlpha = labelIn;
    ctx.fillStyle = '#c9a05e';
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ORCHESTRA PIT', W / 2, apronTop + APRON * H * 0.52);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function render() {
  draw(state.e);
  psiEl.textContent = String(Math.round(state.e * PSI_MAX)).padStart(3, '0');
}

const state = { e: 0 };
const tl = gsap.timeline({
  paused: true,
  onUpdate: render,
});
tl.to(state, { e: 1, duration: RISE_END - RISE_AT, ease: 'power1.inOut' }, RISE_AT);
tl.to('.copy-a', { autoAlpha: 0, y: -14, duration: 0.3, ease: 'power2.in' }, 1.05);
tl.fromTo('.copy-b', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 1.3);
tl.to('.ph-a', { autoAlpha: 0, duration: 0.35, ease: 'power1.inOut' }, 0.55);
tl.to('.ph-b', { autoAlpha: 1, duration: 0.4, ease: 'power1.inOut' }, 0.6);
tl.call(() => {
  bandK.textContent = 'Late set';
  bandS.textContent = 'The pit below';
}, null, 0.78);
tl.call(() => {
  theatre.dataset.state = 'b';
  goBtn.disabled = false;
}, null, RISE_END + 0.05);

function reset() {
  tl.pause(0);
  state.e = 0;
  theatre.dataset.state = 'a';
  bandK.textContent = 'First half';
  bandS.textContent = 'The hall in waiting';
  gsap.set('.copy-a', { clearProps: 'opacity,visibility,transform' });
  gsap.set('.copy-b', { autoAlpha: 0, y: 16 });
  gsap.set('.ph-a', { clearProps: 'opacity' });
  gsap.set('.ph-b', { autoAlpha: 0 });
  render();
  goBtn.disabled = false;
}

goBtn.addEventListener('click', () => {
  reset();
  goBtn.disabled = true;
  tl.restart();
});
resetBtn.addEventListener('click', reset);

window.addEventListener('resize', () => {
  sizeCanvas();
  render();
});
sizeCanvas();
render();
