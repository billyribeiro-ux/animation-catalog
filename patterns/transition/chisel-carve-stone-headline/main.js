/**
 * Chisel-carve transition, subtractive typography. A stone slab sits on a gallery wall; on
 * click the slab spreads to fill the viewport while a mason's chisel carves the new headline
 * into it — the V-cut revealed behind a marching strike edge, chips flying and dust hanging
 * at each blow, the cut shadowing deeper as it goes. A brush pass sweeps the dust off and the
 * finished inscription stands as the new page. Everything on the stone is drawn on one 2D
 * canvas; the copy lives in the DOM above it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'QUARRIED';
const PASS = 1.16;          // seconds for the whole carve-and-become-the-page pass
const EXPAND = [0.1, 0.5];  // pass progress window in which the slab spreads full-bleed
const CARVE = [0.4, 0.95];  // pass progress window in which the letters are cut
const BRUSH = [0.98, 1.0];  // brush sweep starts here (runs to the end)
const STRIKE_EVERY = 46;    // px of new cut per chisel blow
const FONT_SIZE = 0.098;    // headline size, in viewport widths
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copyA = document.querySelector('.copy-a');
const copyB = document.querySelector('.copy-b');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const STONE_SHADES = ['#8f7c60', '#6e5c44', '#cbb99a', '#a5947a'];

let W = 1;
let H = 1;
let F = 100;
let textX = 0;
let textY = 0;
let textW = 0;
let fontsReady = false;
let lastNow = 0;
let lastStrike = -1;
let jolt = 0;
const chips = [];
const dusts = [];
const state = { p: 0 };

const stone = document.createElement('canvas');
stone.width = 480;
stone.height = 300;
const sctx = stone.getContext('2d');

function paintStone(withGrain) {
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
  sctx.fillStyle = '#b3a288';
  sctx.fillRect(0, 0, 480, 300);
  for (let i = 0; i < 9; i++) {
    sctx.fillStyle = `rgba(96, 78, 56, ${0.05 + Math.random() * 0.06})`;
    sctx.fillRect(0, Math.random() * 300, 480, 8 + Math.random() * 26);
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 480;
    const y = Math.random() * 300;
    const r = 8 + Math.random() * 46;
    const g = sctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() > 0.5;
    g.addColorStop(0, dark ? 'rgba(88, 72, 50, 0.16)' : 'rgba(226, 214, 188, 0.15)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sctx.fillStyle = g;
    sctx.beginPath();
    sctx.arc(x, y, r, 0, Math.PI * 2);
    sctx.fill();
  }
  if (withGrain) {
    sctx.globalAlpha = 0.5;
    sctx.globalCompositeOperation = 'overlay';
    sctx.drawImage(grainImg, 0, 0, 480, 300);
    sctx.globalAlpha = 1;
    sctx.globalCompositeOperation = 'source-over';
  }
}

const grainImg = new Image();
grainImg.onload = () => paintStone(true);
grainImg.src = '/assets/noise.png';
paintStone(false);

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  F = Math.round(W * FONT_SIZE);
  if (fontsReady) measure();
}

function measure() {
  ctx.font = `700 ${F}px "Mona Sans Var"`;
  textW = ctx.measureText(HEADLINE).width;
  textX = W / 2 - textW / 2;
  textY = H * 0.5;
}

document.fonts.load(`700 ${Math.round(W * FONT_SIZE)}px "Mona Sans Var"`).then(() => {
  fontsReady = true;
  measure();
});
layout();
window.addEventListener('resize', layout);

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const phase = (p, [a, b]) => clamp01((p - a) / (b - a));
const swell = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2); // cubic in-out
const lerp = (a, b, t) => a + (b - a) * t;

function spawnChips(x, y) {
  for (let i = 0; i < 7; i++) {
    chips.push({
      x, y,
      vx: (Math.random() - 0.28) * 460,
      vy: -120 - Math.random() * 430,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 14,
      size: 3 + Math.random() * 4.5,
      life: 0.42 + Math.random() * 0.2,
      max: 0.6,
      shade: STONE_SHADES[(Math.random() * STONE_SHADES.length) | 0],
    });
  }
  for (let i = 0; i < 3; i++) {
    dusts.push({
      x: x + (Math.random() - 0.5) * 26,
      y: y + (Math.random() - 0.5) * 44,
      r: 5 + Math.random() * 7,
      vy: -14 - Math.random() * 22,
      life: 0.55 + Math.random() * 0.3,
      max: 0.85,
    });
  }
}

function draw(dt) {
  const p = state.p;
  const expand = swell(phase(p, EXPAND));
  const carveP = phase(p, CARVE);
  const brushP = phase(p, BRUSH);
  const slabX = lerp(W * 0.19, 0, expand);
  const slabY = lerp(H * 0.32, 0, expand);
  const slabW = lerp(W * 0.62, W, expand);
  const slabH = lerp(H * 0.5, H, expand);

  ctx.clearRect(0, 0, W, H);

  // Drop shadow while the slab still reads as an object on the wall.
  if (expand < 0.99) {
    ctx.fillStyle = 'rgba(40, 30, 16, 0.22)';
    ctx.fillRect(slabX + 12, slabY + 16, slabW, slabH);
  }
  ctx.drawImage(stone, slabX, slabY, slabW, slabH);
  ctx.strokeStyle = 'rgba(84, 66, 44, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(slabX + 1.5, slabY + 1.5, slabW - 3, slabH - 3);
  ctx.strokeStyle = 'rgba(240, 228, 200, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(slabX + 5, slabY + 5, slabW - 10, slabH - 10);

  if (fontsReady && carveP > 0) {
    const carved = carveP * textW;
    ctx.save();
    ctx.beginPath();
    ctx.rect(textX - 6, textY - F * 0.82, carved + 12, F * 1.16);
    ctx.clip();
    // V-cut: shadow above the blade's path, light catching the lower bevel, dark cut between.
    ctx.font = `700 ${F}px "Mona Sans Var"`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(30, 20, 10, 0.45)';
    ctx.fillText(HEADLINE, textX, textY - F * 0.022);
    ctx.fillStyle = 'rgba(255, 246, 226, 0.5)';
    ctx.fillText(HEADLINE, textX, textY + F * 0.026);
    ctx.fillStyle = '#4a3826';
    ctx.fillText(HEADLINE, textX, textY);
    ctx.restore();

    const idx = Math.floor(carved / STRIKE_EVERY);
    if (carveP < 1 && idx > lastStrike && carved > 0) {
      lastStrike = idx;
      jolt = 1;
      spawnChips(textX + carved, textY - F * 0.2);
    } else if (carveP < 1 && Math.random() < 0.4) {
      dusts.push({
        x: textX + carved + (Math.random() - 0.5) * 20,
        y: textY + (Math.random() - 0.5) * F * 0.7,
        r: 4 + Math.random() * 6,
        vy: -12 - Math.random() * 18,
        life: 0.5, max: 0.5,
      });
    }

    // The chisel and mallet, riding the strike edge.
    if (carveP < 1) {
      jolt = Math.max(0, jolt - dt * 9);
      const ex = textX + carved;
      const ey = textY - F * 0.22;
      ctx.save();
      ctx.translate(ex - jolt * 9, ey);
      ctx.rotate(-0.3);
      ctx.fillStyle = '#31363c';
      ctx.fillRect(-4, -34, 9, 44);
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(-46, -48, 30, 34);
      ctx.fillStyle = '#5c4326';
      ctx.fillRect(-52, -50, 8, 38);
      ctx.restore();
    }
  }

  // Chips and dust.
  for (let i = chips.length - 1; i >= 0; i--) {
    const c = chips[i];
    c.life -= dt;
    if (c.life <= 0) { chips.splice(i, 1); continue; }
    c.vy += 1900 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    ctx.save();
    ctx.globalAlpha = clamp01(c.life / c.max);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.shade;
    ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.7);
    ctx.restore();
  }
  for (let i = dusts.length - 1; i >= 0; i--) {
    const d = dusts[i];
    d.life -= dt;
    if (d.life <= 0) { dusts.splice(i, 1); continue; }
    d.y += d.vy * dt;
    d.r += 24 * dt;
    ctx.globalAlpha = 0.3 * clamp01(d.life / d.max);
    ctx.fillStyle = '#e2d5bc';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The brush pass sweeps the dust off and lifts the stone a touch.
  if (brushP > 0) {
    dusts.length = 0;
    const bx = -280 + brushP * (W + 560);
    const g = ctx.createLinearGradient(bx, 0, bx + 280, 0);
    g.addColorStop(0, 'rgba(255, 250, 240, 0)');
    g.addColorStop(0.5, 'rgba(255, 250, 240, 0.3)');
    g.addColorStop(1, 'rgba(255, 250, 240, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx, 0, 280, H);
    if (brushP >= 1) {
      ctx.fillStyle = 'rgba(255, 248, 236, 0.07)';
      ctx.fillRect(0, 0, W, H);
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  draw(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const master = gsap.to(state, { p: 1, duration: PASS, ease: 'none', paused: true });

function play() {
  if (master.isActive()) return;
  state.p = 0;
  lastStrike = -1;
  chips.length = 0;
  dusts.length = 0;
  master.restart();
  gsap.fromTo(copyA, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.3, delay: 0.05, ease: 'power2.in' });
  gsap.fromTo(copyB, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.32, delay: 0.72, ease: 'power2.out' });
}

document.querySelectorAll('.play').forEach((button) => button.addEventListener('click', play));
