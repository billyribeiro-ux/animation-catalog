/**
 * Scroll-scrubbed cutaway of the Colosseum's hypogeum. Scroll cracks the arena
 * trapdoor panels open, ignites the corridor wall lamps one by one, and winds the
 * windlass that hauls a leopard cage up the shaft until it stands half-risen in the
 * blazing arena sand. Everything on the canvas is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ----------------------------------------------------------------------------
const SCRUB = 0.4;        // seconds the drawing lags behind the scroll
const TRACK_VH = 700;     // scroll track height, viewport heights
const TRAPDOOR_A = 0.16;  // progress when the trapdoor panels start swinging
const TRAPDOOR_B = 0.44;  // progress when they hang fully open
const BEAM_AT = 0.34;     // progress when the light shaft starts falling in
const LAMP_START = 0.1;   // progress when the first wall lamp ignites
const LAMP_STEP = 0.066;  // progress between lamp ignitions (12 lamps)
const CAGE_A = 0.36;      // progress when the cage leaves the shaft foot
const CAGE_B = 0.99;      // progress when it stands half-risen in the opening
const CAGE_REST = 600;    // cage platform y at the shaft foot (design px)
const CAGE_HIGH = 190;    // cage platform y when half-risen (design px)
const LIFT_METERS = 12.8; // lift readout at the last stop
// ------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const speckles = [];
{
  const r = seeded(9);
  for (let i = 0; i < 70; i++) speckles.push([372 + r() * 900, 132 + r() * 42, 3 + r() * 7, r() * Math.PI]);
}
const motes = [];
{
  const r = seeded(31);
  for (let i = 0; i < 12; i++) motes.push([r(), r(), 0.8 + r() * 1.2]);
}
const SPOTS = [];
{
  const r = seeded(77);
  for (let i = 0; i < 14; i++) SPOTS.push([r() * 2 - 1, r() * 2 - 1]);
}

const LAMP_XY = [
  [430, 352], [545, 352], [655, 352],
  [985, 352], [1095, 352], [1205, 352],
  [430, 540], [545, 540], [655, 540],
  [985, 540], [1095, 540], [1205, 540],
];
const LAMP_ORDER = [0, 3, 1, 4, 2, 5, 6, 9, 7, 10, 8, 11];

let cssW = 1;
let cssH = 1;
let dpr = 1;
let sc = 1;
let ox = 0;
let oy = 0;

function resize() {
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  sc = Math.min(cssW / W, cssH / H);
  ox = (cssW - W * sc) / 2;
  oy = (cssH - H * sc) / 2;
}

function plate(text, x, y, anchor, tx, ty) {
  ctx.font = '600 11px Inter, sans-serif';
  ctx.letterSpacing = '2px';
  const w = ctx.measureText(text).width;
  const px = anchor === 'left' ? x : x - w;
  ctx.fillStyle = 'rgba(12, 8, 5, 0.66)';
  ctx.beginPath();
  ctx.roundRect(px - 9, y - 13, w + 18, 24, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 207, 158, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#e8cf9e';
  ctx.fillText(text, px, y + 4);
  ctx.letterSpacing = '0px';
  if (tx !== undefined) {
    ctx.strokeStyle = 'rgba(232, 207, 158, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + w / 2, y + 11);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = 'rgba(232, 207, 158, 0.9)';
    ctx.beginPath();
    ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function cat(x, y, s, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (flip ? -1 : 1), s);
  ctx.fillStyle = '#b07a3c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(17, -7, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(13, -12);
  ctx.lineTo(15, -17);
  ctx.lineTo(17, -12);
  ctx.closePath();
  ctx.moveTo(19, -12);
  ctx.lineTo(22, -16);
  ctx.lineTo(23, -11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#b07a3c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-14, 2);
  ctx.quadraticCurveTo(-24, -4, -26, -14);
  ctx.stroke();
  ctx.strokeStyle = '#7a4c20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, 7);
  ctx.lineTo(-8, 13);
  ctx.moveTo(-2, 8);
  ctx.lineTo(-2, 13);
  ctx.moveTo(6, 8);
  ctx.lineTo(6, 13);
  ctx.moveTo(12, 7);
  ctx.lineTo(12, 13);
  ctx.stroke();
  ctx.fillStyle = '#3d2410';
  for (const [sx, sy] of SPOTS) {
    ctx.beginPath();
    ctx.arc(sx * 12, sy * 5 - 1, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1c0f06';
  ctx.beginPath();
  ctx.arc(19, -8, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function corridor(x0, x1, yTop, floorY) {
  const g = ctx.createLinearGradient(0, yTop, 0, floorY);
  g.addColorStop(0, '#191009');
  g.addColorStop(1, '#2a1c11');
  ctx.fillStyle = g;
  ctx.fillRect(x0, yTop, x1 - x0, floorY - yTop);
  // vaulted ceiling band
  ctx.strokeStyle = 'rgba(122, 92, 60, 0.22)';
  ctx.lineWidth = 1.5;
  for (let x = x0 + 30; x < x1; x += 64) {
    ctx.beginPath();
    ctx.arc(x, yTop + 4, 26, Math.PI, 0);
    ctx.stroke();
  }
  // pillars and arches
  const pillarH = 94;
  const top = floorY - pillarH;
  for (let x = x0 - 6; x < x1 + 10; x += 96) {
    ctx.fillStyle = '#3a2b1c';
    ctx.fillRect(x, top, 11, pillarH);
    ctx.strokeStyle = 'rgba(140, 106, 66, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 5, top);
    ctx.quadraticCurveTo(x + 53, top - 34, x + 101, top);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(150, 114, 72, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, floorY);
  ctx.lineTo(x1, floorY);
  ctx.stroke();
}

function amphora(x, y, s) {
  ctx.fillStyle = '#5e3d20';
  ctx.beginPath();
  ctx.ellipse(x, y, 9 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 3 * s, y - 17 * s, 6 * s, 7 * s);
  ctx.fillStyle = '#3d2712';
  ctx.fillRect(x - 5 * s, y - 19 * s, 10 * s, 3 * s);
}

function draw(p) {
  const blaze = smooth(0.35, 0.95, p);
  const swing = smooth(TRAPDOOR_A, TRAPDOOR_B, p);
  const beam = smooth(BEAM_AT, BEAM_AT + 0.22, p);
  const rise = (CAGE_REST - CAGE_HIGH) * smooth(CAGE_A, CAGE_B, p);
  const py = CAGE_REST - rise;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0d0a08';
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);

  ctx.save();
  ctx.beginPath();
  ctx.rect(372, 0, 908, H);
  ctx.clip();

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#1c1008');
  sky.addColorStop(0.55, '#7a3d16');
  sky.addColorStop(1, '#e89a48');
  ctx.fillStyle = sky;
  ctx.fillRect(372, 0, 908, 128);
  const glareR = 60 + 120 * blaze;
  const glare = ctx.createRadialGradient(830, 134, 6, 830, 134, glareR);
  glare.addColorStop(0, `rgba(255, 222, 150, ${0.55 + 0.35 * blaze})`);
  glare.addColorStop(1, 'rgba(255, 222, 150, 0)');
  ctx.fillStyle = glare;
  ctx.fillRect(372, 0, 908, 130);
  // distant upper arcade of the amphitheatre
  ctx.fillStyle = '#33200f';
  ctx.fillRect(372, 96, 908, 32);
  ctx.fillStyle = '#7a3d16';
  for (let x = 384; x < 1280; x += 46) ctx.fillRect(x, 101, 30, 27);

  // Arena parapet and sand
  ctx.fillStyle = '#8a6440';
  ctx.fillRect(372, 118, 908, 10);
  ctx.fillStyle = '#5e4226';
  ctx.fillRect(372, 126, 908, 2);
  const sand = ctx.createLinearGradient(0, 128, 0, 176);
  sand.addColorStop(0, '#caa05e');
  sand.addColorStop(1, '#8a5c2c');
  ctx.fillStyle = sand;
  ctx.fillRect(372, 128, 908, 48);
  ctx.fillStyle = `rgba(255, 196, 100, ${0.4 * blaze})`;
  ctx.fillRect(372, 128, 908, 48);
  ctx.strokeStyle = 'rgba(94, 62, 30, 0.5)';
  ctx.lineWidth = 1;
  for (const [sx, sy, sl, sa] of speckles) {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(sa) * sl, sy + Math.sin(sa) * sl * 0.4);
    ctx.stroke();
  }
  // trapdoor slot: the void only shows as the panels swing open
  ctx.globalAlpha = swing;
  ctx.fillStyle = '#120c08';
  ctx.fillRect(780, 130, 100, 46);
  ctx.globalAlpha = 1;
  // trapdoor panels: hinged at the outer edges, swinging down into the shaft
  ctx.save();
  ctx.translate(782, 132);
  ctx.rotate((96 * swing * Math.PI) / 180);
  ctx.fillStyle = '#5a3f26';
  ctx.fillRect(0, -5, 48, 10);
  ctx.strokeStyle = '#2e1f10';
  ctx.lineWidth = 1;
  ctx.strokeRect(0, -5, 48, 10);
  ctx.restore();
  ctx.save();
  ctx.translate(878, 132);
  ctx.rotate(((180 - 90 * swing) * Math.PI) / 180);
  ctx.fillStyle = '#5a3f26';
  ctx.fillRect(0, -5, 48, 10);
  ctx.strokeStyle = '#2e1f10';
  ctx.strokeRect(0, -5, 48, 10);
  ctx.restore();
  // centre seam between the closed panels
  ctx.strokeStyle = `rgba(46, 31, 16, ${1 - swing})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(830, 128);
  ctx.lineTo(830, 138);
  ctx.stroke();

  // Vault ceiling band of the hypogeum
  ctx.fillStyle = '#3e2e20';
  ctx.fillRect(372, 176, 388, 36);
  ctx.fillRect(900, 176, 380, 36);
  ctx.fillStyle = '#241a12';
  for (let x = 396; x < 730; x += 92) {
    ctx.beginPath();
    ctx.arc(x + 36, 212, 34, Math.PI, 0);
    ctx.fill();
  }
  for (let x = 916; x < 1240; x += 92) {
    ctx.beginPath();
    ctx.arc(x + 36, 212, 34, Math.PI, 0);
    ctx.fill();
  }

  // Lift shaft
  const shaftG = ctx.createLinearGradient(0, 176, 0, 640);
  shaftG.addColorStop(0, '#2a1c11');
  shaftG.addColorStop(1, '#120c07');
  ctx.fillStyle = shaftG;
  ctx.fillRect(760, 176, 140, 464);
  ctx.strokeStyle = 'rgba(122, 92, 60, 0.16)';
  ctx.lineWidth = 1;
  for (let y = 200; y < 624; y += 26) {
    ctx.beginPath();
    ctx.moveTo(762, y);
    ctx.lineTo(898, y);
    ctx.stroke();
  }
  // shaft foot: timber baulks the cage rests on
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(764, 602, 132, 10);
  ctx.fillRect(764, 614, 132, 10);

  // Pier walls flanking the shaft
  for (const px of [700, 900]) {
    ctx.fillStyle = '#3a2c1f';
    ctx.fillRect(px, 212, 60, 412);
    ctx.strokeStyle = 'rgba(20, 13, 8, 0.5)';
    for (let y = 232; y < 620; y += 24) {
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px + 60, y);
      ctx.stroke();
    }
  }

  // Four corridors
  corridor(372, 700, 212, 410);
  corridor(960, 1280, 212, 410);
  corridor(372, 700, 446, 624);
  corridor(960, 1280, 446, 624);

  // Props
  amphora(475, 596, 1);
  amphora(620, 600, 0.8);
  amphora(1060, 598, 1.1);
  amphora(1235, 600, 0.85);
  ctx.fillStyle = '#4e3620';
  ctx.fillRect(505, 372, 34, 28);
  ctx.strokeStyle = '#2c1d0e';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(505, 372, 34, 28);
  ctx.beginPath();
  ctx.moveTo(505, 386);
  ctx.lineTo(539, 386);
  ctx.stroke();

  // Mid slab between the levels
  ctx.fillStyle = '#453424';
  ctx.fillRect(372, 410, 328, 36);
  ctx.fillRect(960, 410, 320, 36);
  ctx.fillStyle = 'rgba(20, 13, 8, 0.4)';
  ctx.fillRect(372, 410, 328, 3);
  ctx.fillRect(960, 410, 320, 3);

  // Bedrock and cistern channels
  ctx.fillStyle = '#1c130c';
  ctx.fillRect(372, 624, 908, 96);
  ctx.strokeStyle = 'rgba(122, 92, 60, 0.1)';
  for (let y = 640; y < 716; y += 18) {
    ctx.beginPath();
    ctx.moveTo(372, y);
    ctx.lineTo(1280, y);
    ctx.stroke();
  }
  for (const cx0 of [470, 950]) {
    ctx.fillStyle = '#14303a';
    ctx.beginPath();
    ctx.moveTo(cx0, 668);
    ctx.bezierCurveTo(cx0 + 90, 652, cx0 + 170, 684, cx0 + 260, 668);
    ctx.lineTo(cx0 + 260, 694);
    ctx.bezierCurveTo(cx0 + 170, 710, cx0 + 90, 678, cx0, 694);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 190, 200, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx0 + 30, 676);
    ctx.bezierCurveTo(cx0 + 100, 664, cx0 + 180, 686, cx0 + 240, 674);
    ctx.stroke();
  }
  // access stairs at the far left
  ctx.fillStyle = '#2c1d10';
  for (let i = 0; i < 4; i++) ctx.fillRect(372, 560 + i * 16, 44 - i * 8, 16);

  // Light shaft through the open trapdoor
  if (beam > 0.01) {
    const bgrad = ctx.createLinearGradient(0, 130, 0, 600);
    bgrad.addColorStop(0, `rgba(255, 214, 140, ${0.34 * beam})`);
    bgrad.addColorStop(1, 'rgba(255, 214, 140, 0)');
    ctx.fillStyle = bgrad;
    ctx.beginPath();
    ctx.moveTo(782, 130);
    ctx.lineTo(878, 130);
    ctx.lineTo(858, 600);
    ctx.lineTo(802, 600);
    ctx.closePath();
    ctx.fill();
    for (const [mx, my, mr] of motes) {
      const yy = 140 + ((my * 440 - p * 300) % 440 + 440) % 440;
      ctx.fillStyle = `rgba(255, 230, 180, ${0.5 * beam})`;
      ctx.beginPath();
      ctx.arc(792 + mx * 76, yy, mr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Wall lamps, ignited one by one
  LAMP_ORDER.forEach((lampIndex, order) => {
    const [lx, ly] = LAMP_XY[lampIndex];
    const t0 = LAMP_START + order * LAMP_STEP;
    const lit = smooth(t0, t0 + 0.045, p);
    const flare = Math.exp(-(((p - t0 - 0.02) / 0.03) ** 2)) * lit;
    if (lit <= 0 && flare <= 0) {
      ctx.fillStyle = 'rgba(140, 106, 66, 0.55)';
      ctx.fillRect(lx - 2, ly - 2, 4, 8);
      ctx.beginPath();
      ctx.arc(lx, ly - 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const glowR = 46 * (0.3 + 0.7 * lit) * (1 + 0.7 * flare);
    const glow = ctx.createRadialGradient(lx, ly - 6, 2, lx, ly - 6, glowR);
    glow.addColorStop(0, `rgba(255, 180, 90, ${0.4 * Math.min(1, lit + flare)})`);
    glow.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - glowR, ly - 6 - glowR, glowR * 2, glowR * 2);
    ctx.fillStyle = '#6b5236';
    ctx.fillRect(lx - 2, ly, 4, 9);
    ctx.fillStyle = '#e08a2e';
    ctx.beginPath();
    ctx.ellipse(lx, ly - 6, 3.4, 7 * (0.6 + 0.4 * lit), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7c05a';
    ctx.beginPath();
    ctx.ellipse(lx, ly - 5, 1.8, 4 * (0.6 + 0.4 * lit), 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Windlass beam and drum, geared to the cage
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(752, 192, 156, 10);
  ctx.strokeStyle = '#2c1d0e';
  ctx.strokeRect(752, 192, 156, 10);
  const drumAng = rise / 15;
  ctx.save();
  ctx.translate(830, 197);
  ctx.rotate(drumAng);
  ctx.fillStyle = '#5f4426';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c1d0e';
  ctx.lineWidth = 1.4;
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos((k * Math.PI) / 2) * 12, Math.sin((k * Math.PI) / 2) * 12);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#2c1d0e';
  ctx.beginPath();
  ctx.arc(830, 197, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Chains
  ctx.strokeStyle = '#8a7350';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(819, 199);
  ctx.lineTo(784, py - 124);
  ctx.moveTo(841, 199);
  ctx.lineTo(876, py - 124);
  ctx.stroke();
  ctx.setLineDash([]);

  // The cage
  ctx.fillStyle = '#5a3f26';
  ctx.fillRect(782, py - 6, 96, 9);
  ctx.strokeStyle = '#2e1f10';
  ctx.lineWidth = 1;
  for (let bx = 790; bx < 878; bx += 12) {
    ctx.beginPath();
    ctx.moveTo(bx, py - 6);
    ctx.lineTo(bx, py + 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b5236';
  ctx.fillRect(782, py - 126, 96, 7);
  ctx.strokeStyle = '#6b5236';
  ctx.lineWidth = 2.6;
  for (let bx = 782; bx <= 878; bx += 16) {
    ctx.beginPath();
    ctx.moveTo(bx, py - 119);
    ctx.lineTo(bx, py - 6);
    ctx.stroke();
  }
  // two leopards looking at the light
  cat(812, py - 22, 1.35, false);
  cat(850, py - 20, 1.15, true);

  // Diagram labels
  plate('TRAPDOOR', 918, 104, 'left', 878, 134);
  plate('ARENA SAND', 1044, 104, 'left', 1100, 142);
  plate('HYPOGEUM · TWO LEVELS', 396, 612, 'left');
  plate('CISTERN', 1140, 646, 'left', 1090, 676);

  ctx.restore();

  // Left margin column behind the copy
  ctx.fillStyle = '#0d0a08';
  ctx.fillRect(-40 / sc, -oy / sc, 412 / sc, H + 2 * oy / sc);
  const seam = ctx.createLinearGradient(372, 0, 410, 0);
  seam.addColorStop(0, 'rgba(13, 10, 8, 1)');
  seam.addColorStop(1, 'rgba(13, 10, 8, 0)');
  ctx.fillStyle = seam;
  ctx.fillRect(372, -oy / sc, 38, H + 2 * oy / sc);
  ctx.fillStyle = 'rgba(242, 180, 92, 0.26)';
  ctx.fillRect(372, -oy / sc, 1, H + 2 * oy / sc);
}

function render(p) {
  draw(p);
  const meters = smooth(CAGE_A, CAGE_B, p) * LIFT_METERS;
  readout.textContent = `${meters.toFixed(1)} M`;
  fillBar.style.transform = `scaleX(${p})`;
  const t0 = smooth(0.33, 0.43, p);
  const t1 = smooth(0.67, 0.77, p);
  const ops = [1 - t0, t0 * (1 - t1), t1];
  chapters.forEach((el, i) => {
    el.style.opacity = String(ops[i]);
    el.style.transform = `translateY(${(1 - ops[i]) * 10}px)`;
  });
}

resize();
const state = { p: 0 };
render(0);

gsap.to(state, {
  p: 1,
  ease: 'none',
  scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    render(state.p);
  },
});

window.addEventListener('resize', () => {
  resize();
  render(state.p);
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render(state.p));
