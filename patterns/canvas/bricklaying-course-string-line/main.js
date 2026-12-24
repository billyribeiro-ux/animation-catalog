import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  courses: 10,
  colsPerCourse: 6,
  mortarRatio: 0.16,
  seed: 204,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });

const phaseDot = document.getElementById('phaseDot');
const phaseLabel = document.getElementById('phaseLabel');
const courseVal = document.getElementById('courseVal');
const brickVal = document.getElementById('brickVal');
const jointVal = document.getElementById('jointVal');
const scrollHint = document.getElementById('scrollHint');
const stepEls = [
  document.getElementById('step0'),
  document.getElementById('step1'),
  document.getElementById('step2'),
];
const fillEls = [
  document.getElementById('fill0'),
  document.getElementById('fill1'),
  document.getElementById('fill2'),
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let width = 1280;
let height = 720;
let dpr = 1;
let wall = { x: 0, y: 0, w: 0, h: 0, brickW: 0, brickH: 0, mortar: 0, footingY: 0, footingH: 0 };

const bgCanvas = document.createElement('canvas');

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Pre-compute kiln-fired terracotta brick data & mortar squeeze blobs (zero allocations per frame)
const BRICK_PALETTE = [
  [172, 76, 52],
  [156, 65, 44],
  [184, 88, 58],
  [144, 60, 42],
  [164, 72, 48],
  [136, 56, 40],
];

const bricks = [];
const dustMotes = [];

function buildBrickData() {
  bricks.length = 0;
  const rand = mulberry32(CONFIG.seed);
  let idx = 0;
  for (let row = 0; row < CONFIG.courses; row++) {
    const isOdd = row % 2 === 1;
    // Running bond: even rows have 6 full stretchers; odd rows have half-bat + 5 full + half-bat
    const count = isOdd ? CONFIG.colsPerCourse + 1 : CONFIG.colsPerCourse;
    for (let col = 0; col < count; col++) {
      const unitW = isOdd && (col === 0 || col === count - 1) ? 0.5 : 1.0;
      const base = BRICK_PALETTE[Math.floor(rand() * BRICK_PALETTE.length)];
      const shift = Math.round((rand() - 0.5) * 18);
      const specks = [];
      const nSp = 12;
      for (let s = 0; s < nSp; s++) {
        specks.push({
          u: 0.06 + rand() * 0.88,
          v: 0.1 + rand() * 0.8,
          sz: 1 + rand() * 1.8,
          dark: rand() > 0.35,
        });
      }
      // Authentic mortar squeeze-out beads before joints are struck flush
      const blobs = [];
      const nBlobs = unitW > 0.6 ? 4 : 2;
      for (let b = 0; b < nBlobs; b++) {
        blobs.push({
          u: 0.12 + (b / nBlobs) * 0.78 + (rand() - 0.5) * 0.08,
          rx: 4 + rand() * 5,
          ry: 2.2 + rand() * 2.4,
          dy: (rand() - 0.5) * 1.6,
        });
      }
      bricks.push({
        row,
        col,
        idx,
        unitW,
        r: Math.min(255, Math.max(0, base[0] + shift)),
        g: Math.min(255, Math.max(0, base[1] + Math.round(shift * 0.6))),
        b: Math.min(255, Math.max(0, base[2] + Math.round(shift * 0.45))),
        specks,
        blobs,
      });
      idx++;
    }
  }

  dustMotes.length = 0;
  for (let i = 0; i < 42; i++) {
    dustMotes.push({
      u: rand(),
      v: rand(),
      r: 1 + rand() * 1.9,
      alpha: 0.25 + rand() * 0.45,
    });
  }
}

const TOTAL_BRICKS = CONFIG.courses * CONFIG.colsPerCourse + Math.floor(CONFIG.courses / 2);

function computeLayout() {
  const narrow = width <= 780;
  if (narrow) {
    const ww = Math.min(width * 0.84, 500);
    const mortar = Math.max(4, Math.round((ww / (CONFIG.colsPerCourse * 7.2)) * CONFIG.mortarRatio * 6));
    const brickW = (ww - mortar * (CONFIG.colsPerCourse - 1)) / CONFIG.colsPerCourse;
    const brickH = brickW * 0.34;
    const wh = CONFIG.courses * brickH + CONFIG.courses * mortar;
    const footingH = 28;
    const footingY = height - 46 - footingH;
    wall = {
      x: (width - ww) * 0.5,
      y: footingY - wh,
      w: ww,
      h: wh,
      brickW,
      brickH,
      mortar,
      footingY,
      footingH,
    };
  } else {
    const leftReserve = Math.min(width * 0.36, 455);
    const rightPad = Math.max(48, width * 0.06);
    const availW = width - leftReserve - rightPad;
    const availH = height - 154;
    // Target handsome architectural wall proportion (~1.62:1)
    let ww = Math.min(availW * 0.88, availH * 1.62);
    const mortar = Math.max(5, Math.round(ww * 0.0115));
    const brickW = (ww - mortar * (CONFIG.colsPerCourse - 1)) / CONFIG.colsPerCourse;
    const brickH = brickW * 0.355;
    let wh = CONFIG.courses * brickH + CONFIG.courses * mortar;
    if (wh > availH) {
      const k = availH / wh;
      ww *= k;
      wh *= k;
    }
    const finalMortar = Math.max(5, Math.round(ww * 0.0115));
    const finalBrickW = (ww - finalMortar * (CONFIG.colsPerCourse - 1)) / CONFIG.colsPerCourse;
    const finalBrickH = finalBrickW * 0.355;
    const finalW = CONFIG.colsPerCourse * finalBrickW + (CONFIG.colsPerCourse - 1) * finalMortar;
    const finalWh = CONFIG.courses * finalBrickH + CONFIG.courses * finalMortar;
    const footingH = 38;
    const footingY = Math.round((height + finalWh) * 0.5) - 6;
    wall = {
      x: Math.round(leftReserve + (availW - finalW) * 0.5),
      y: footingY - finalWh,
      w: finalW,
      h: finalWh,
      brickW: finalBrickW,
      brickH: finalBrickH,
      mortar: finalMortar,
      footingY,
      footingH,
    };
  }
}

function buildBackdrop() {
  bgCanvas.width = Math.round(width * dpr);
  bgCanvas.height = Math.round(height * dpr);
  const b = bgCanvas.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Bright sunlit drafting limestone / plaster studio backdrop
  const sky = b.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#dde4e9');
  sky.addColorStop(0.55, '#e9e4da');
  sky.addColorStop(1, '#dfd7c8');
  b.fillStyle = sky;
  b.fillRect(0, 0, width, height);

  // Soft warm diagonal daylight shaft from upper-left
  const sun = b.createRadialGradient(
    wall.x + wall.w * 0.2,
    wall.y - 40,
    40,
    wall.x + wall.w * 0.5,
    wall.y + wall.h * 0.45,
    Math.max(width, height) * 0.72
  );
  sun.addColorStop(0, 'rgba(255, 252, 244, 0.52)');
  sun.addColorStop(0.55, 'rgba(255, 248, 232, 0.14)');
  sun.addColorStop(1, 'rgba(218, 206, 186, 0)');
  b.fillStyle = sun;
  b.fillRect(0, 0, width, height);

  // Subtle architectural elevation plumb/course guide lines behind the wall bay
  b.strokeStyle = 'rgba(72, 62, 52, 0.08)';
  b.lineWidth = 1;
  for (let r = 0; r <= CONFIG.courses; r++) {
    const gy = Math.round(wall.footingY - r * (wall.brickH + wall.mortar)) + 0.5;
    b.beginPath();
    b.moveTo(wall.x - 36, gy);
    b.lineTo(wall.x + wall.w + 36, gy);
    b.stroke();
  }

  // Ground apron / yard datum line beneath footing slab
  const groundY = wall.footingY + wall.footingH;
  const gGrad = b.createLinearGradient(0, groundY, 0, height);
  gGrad.addColorStop(0, '#cfc5b4');
  gGrad.addColorStop(1, '#beb3a0');
  b.fillStyle = gGrad;
  b.fillRect(0, groundY, width, height - groundY);

  b.strokeStyle = 'rgba(42, 34, 28, 0.24)';
  b.lineWidth = 1.5;
  b.beginPath();
  b.moveTo(0, groundY + 0.5);
  b.lineTo(width, groundY + 0.5);
  b.stroke();
}

function drawFootingAndProfiles() {
  const { x, w, footingY, footingH, h, brickH, mortar } = wall;

  // Cast shadow on yard ground
  ctx.fillStyle = 'rgba(44, 34, 24, 0.16)';
  ctx.fillRect(x - 16, footingY + footingH, w + 46, 12);

  // Heavy chamfered concrete footing beam
  const pad = 22;
  const fx = x - pad;
  const fw = w + pad * 2;
  const fg = ctx.createLinearGradient(0, footingY, 0, footingY + footingH);
  fg.addColorStop(0, '#aba59a');
  fg.addColorStop(0.18, '#958f85');
  fg.addColorStop(1, '#6f6a61');
  ctx.fillStyle = fg;
  ctx.fillRect(fx, footingY, fw, footingH);

  // Footing top sunlight lip & subtle aggregate speckle
  ctx.fillStyle = 'rgba(255, 252, 246, 0.45)';
  ctx.fillRect(fx, footingY, fw, 2.5);
  ctx.strokeStyle = 'rgba(30, 25, 22, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(fx + 0.5, footingY + 0.5, fw - 1, footingH - 1);

  // Timber story poles / corner gauge profiles flanking left and right of wall
  const poleW = 14;
  const poleTop = wall.y - 44;
  const poleH = footingY + 6 - poleTop;
  const poles = [x - poleW - 14, x + w + 14];
  for (let i = 0; i < poles.length; i++) {
    const px = poles[i];
    ctx.fillStyle = 'rgba(38, 28, 18, 0.14)';
    ctx.fillRect(px + 4, poleTop + 4, poleW, poleH);

    const wg = ctx.createLinearGradient(px, 0, px + poleW, 0);
    wg.addColorStop(0, '#d8b482');
    wg.addColorStop(0.55, '#b88c58');
    wg.addColorStop(1, '#8c6438');
    ctx.fillStyle = wg;
    ctx.fillRect(px, poleTop, poleW, poleH);

    // Course-gauge tick marks every single course height (75mm architectural gauge)
    ctx.fillStyle = 'rgba(38, 26, 16, 0.65)';
    for (let c = 0; c <= CONFIG.courses; c++) {
      const ty = Math.round(footingY - c * (brickH + mortar));
      ctx.fillRect(i === 0 ? px + poleW - 6 : px, ty, 6, 1.5);
    }

    // Steel base bracket holding story pole to footing
    ctx.fillStyle = '#474c52';
    ctx.fillRect(px - 2, footingY - 8, poleW + 4, 12);
    ctx.fillStyle = '#cfd4d8';
    ctx.fillRect(px + 2, footingY - 5, 3, 3);
    ctx.fillRect(px + poleW - 5, footingY - 5, 3, 3);

    ctx.strokeStyle = 'rgba(54, 36, 18, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, poleTop + 0.5, poleW - 1, poleH - 1);
  }
}

function drawBrickRect(bx, by, bw, bh, brick, lift = 0) {
  if (lift > 0.5) {
    ctx.fillStyle = `rgba(38, 24, 14, ${(0.22 * (1 - lift / 90)).toFixed(3)})`;
    ctx.fillRect(bx + 6, by + 10, bw, bh);
  }

  // Subtle kiln-fired terracotta top-lit gradient
  const r = brick.r;
  const g = brick.g;
  const b = brick.b;
  const bg = ctx.createLinearGradient(bx, by, bx, by + bh);
  bg.addColorStop(0, `rgb(${Math.min(255, r + 16)}, ${Math.min(255, g + 12)}, ${Math.min(255, b + 10)})`);
  bg.addColorStop(0.55, `rgb(${r}, ${g}, ${b})`);
  bg.addColorStop(1, `rgb(${Math.max(0, r - 24)}, ${Math.max(0, g - 18)}, ${Math.max(0, b - 14)})`);
  ctx.fillStyle = bg;
  ctx.fillRect(bx, by, bw, bh);

  // Subtle clay sand speckle texture
  for (let i = 0; i < brick.specks.length; i++) {
    const sp = brick.specks[i];
    ctx.fillStyle = sp.dark ? 'rgba(58, 24, 16, 0.24)' : 'rgba(242, 198, 168, 0.22)';
    ctx.fillRect(bx + sp.u * bw, by + sp.v * bh, sp.sz, sp.sz);
  }

  // Top sunlit arris highlight & recessed bottom shadow edge
  ctx.fillStyle = 'rgba(255, 224, 196, 0.32)';
  ctx.fillRect(bx, by, bw, 1.5);
  ctx.fillStyle = 'rgba(42, 18, 12, 0.28)';
  ctx.fillRect(bx, by + bh - 1.5, bw, 1.5);
}

// Fresh wet buttered mortar bed with scalloped steel-trowel groove ripples
function drawWetMortarBed(bx, by, bw, bh, progressWidth = 1) {
  const mw = bw * clamp01(progressWidth);
  if (mw <= 2) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(bx, by + bh);
  ctx.lineTo(bx, by + 2);
  // Organic wavy buttered ridge top profile
  const steps = Math.max(8, Math.round(mw / 16));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const xx = bx + t * mw;
    const wave = Math.sin(t * steps * 2.2) * 2.8 + Math.cos(t * steps * 1.1) * 1.2;
    ctx.lineTo(xx, by + wave);
  }
  ctx.lineTo(bx + mw, by + bh);
  ctx.closePath();

  const mg = ctx.createLinearGradient(0, by - 3, 0, by + bh);
  mg.addColorStop(0, '#cfc8bb');
  mg.addColorStop(0.55, '#aba395');
  mg.addColorStop(1, '#857e71');
  ctx.fillStyle = mg;
  ctx.fill();

  // Scalloped wet trowel rib shadows along the mortar bed
  ctx.strokeStyle = 'rgba(64, 58, 48, 0.32)';
  ctx.lineWidth = 1.4;
  for (let gx = bx + 10; gx < bx + mw - 6; gx += 18) {
    ctx.beginPath();
    ctx.moveTo(gx, by + bh - 1);
    ctx.quadraticCurveTo(gx + 6, by + bh * 0.35, gx + 12, by + 1);
    ctx.stroke();
  }
  ctx.restore();
}

// Mason's diamond-blade steel pointing trowel
function drawTrowel(x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Soft cast shadow
  ctx.fillStyle = 'rgba(30, 22, 16, 0.22)';
  ctx.beginPath();
  ctx.moveTo(2, 10);
  ctx.lineTo(54, -10);
  ctx.lineTo(86, 10);
  ctx.lineTo(54, 24);
  ctx.closePath();
  ctx.fill();

  // Gleaming forged steel diamond blade
  const bl = ctx.createLinearGradient(0, -16, 78, 16);
  bl.addColorStop(0, '#e6ebef');
  bl.addColorStop(0.45, '#b6bec5');
  bl.addColorStop(1, '#788088');
  ctx.fillStyle = bl;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(52, -18);
  ctx.lineTo(82, 0);
  ctx.lineTo(52, 18);
  ctx.closePath();
  ctx.fill();

  // Mortar smudge resting on leading edge of blade
  ctx.fillStyle = 'rgba(182, 174, 160, 0.88)';
  ctx.beginPath();
  ctx.moveTo(14, -4);
  ctx.quadraticCurveTo(38, -12, 54, -6);
  ctx.quadraticCurveTo(40, 2, 18, 2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(42, 48, 54, 0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(52, -18);
  ctx.lineTo(82, 0);
  ctx.lineTo(52, 18);
  ctx.closePath();
  ctx.stroke();

  // Cranked steel tang & brass ferrule
  ctx.strokeStyle = '#687078';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(80, 0);
  ctx.lineTo(94, -4);
  ctx.lineTo(106, -4);
  ctx.stroke();

  ctx.fillStyle = '#d3a962';
  ctx.fillRect(104, -10, 10, 12);

  // Turned ash wood handle
  const wd = ctx.createLinearGradient(114, -12, 114, 6);
  wd.addColorStop(0, '#c89c68');
  wd.addColorStop(0.5, '#92673a');
  wd.addColorStop(1, '#583b1c');
  ctx.fillStyle = wd;
  ctx.beginPath();
  ctx.moveTo(114, -10);
  ctx.lineTo(164, -12);
  ctx.arc(164, -4, 8, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(114, 2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Convex steel brick jointer used to strike flush concave mortar seams
function drawJointer(x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.strokeStyle = 'rgba(30, 22, 16, 0.24)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, 6);
  ctx.lineTo(96, 6);
  ctx.stroke();

  const bar = ctx.createLinearGradient(0, -4, 0, 4);
  bar.addColorStop(0, '#f4f7f9');
  bar.addColorStop(0.5, '#9aa3ac');
  bar.addColorStop(1, '#4c535a');
  ctx.strokeStyle = bar;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(86, 0);
  ctx.stroke();

  ctx.fillStyle = '#d9431d';
  ctx.fillRect(72, -5.5, 22, 11);
  ctx.restore();
}

// Taut vermilion mason's string line pinned to the timber story profiles
function drawStringLine(lineY, pinAlpha = 1) {
  const { x, w } = wall;
  const xL = x - 18;
  const xR = x + w + 18;

  ctx.save();
  ctx.globalAlpha = pinAlpha;

  // Subtle shadow directly beneath taut twine
  ctx.strokeStyle = 'rgba(38, 20, 12, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(xL, lineY + 3);
  ctx.lineTo(xR, lineY + 3);
  ctx.stroke();

  // Taut waxed vermilion chalk cord
  ctx.strokeStyle = '#e0421b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(xL, lineY);
  ctx.lineTo(xR, lineY);
  ctx.stroke();

  // Crisp bright highlight on upper cord fibers
  ctx.strokeStyle = 'rgba(255, 198, 174, 0.65)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(xL, lineY - 0.6);
  ctx.lineTo(xR, lineY - 0.6);
  ctx.stroke();

  // Corner steel line pins clamped onto both timber story profiles
  const pins = [xL, xR];
  for (let i = 0; i < pins.length; i++) {
    const px = pins[i];
    ctx.fillStyle = '#3c4147';
    ctx.fillRect(px - 4, lineY - 6, 8, 12);
    ctx.fillStyle = '#e0421b';
    ctx.beginPath();
    ctx.arc(px, lineY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function updateUI(p, activeCourse, laidCount, strikeAmt) {
  courseVal.textContent = `${activeCourse} / ${CONFIG.courses}`;
  brickVal.textContent = `${laidCount}`;
  jointVal.textContent = strikeAmt > 0.82 ? 'Struck' : strikeAmt > 0.2 ? 'Tooling' : 'Wet';

  let active = 0;
  if (p < 0.2) {
    active = 0;
    phaseLabel.textContent = '01 / Mortar Bed';
    phaseDot.style.background = '#9f9687';
  } else if (p < 0.78) {
    active = 1;
    phaseLabel.textContent = '02 / Courses Climbing';
    phaseDot.style.background = '#b84c32';
  } else {
    active = 2;
    phaseLabel.textContent = '03 / Joints Struck';
    phaseDot.style.background = '#d9431d';
  }

  for (let i = 0; i < 3; i++) {
    stepEls[i].classList.toggle('active', i === active);
  }
  fillEls[0].style.width = `${clamp01(p / 0.33) * 100}%`;
  fillEls[1].style.width = `${clamp01((p - 0.33) / 0.34) * 100}%`;
  fillEls[2].style.width = `${clamp01((p - 0.66) / 0.34) * 100}%`;
  scrollHint.style.opacity = `${1 - smoothstep(0.02, 0.14, p)}`;
}

function render(progress) {
  const p = clamp01(progress);
  const { x, w, brickW, brickH, mortar, footingY } = wall;

  // Tailored 3-still progression:
  // p = 0.00 -> fresh ridged lime mortar bed + taut string line at Course 1 + steel pointing trowel
  // p = 0.50 -> 5 full courses + active 6th course mid-lay with wet squeeze-out mortar blobs & climbing string line
  // p = 1.00 -> full 10-course struck wall with razor-crisp concave flush joints & bright sunlit sheen
  const buildProg = clamp01((p - 0.08) / 0.78);
  const exactBricks = buildProg * TOTAL_BRICKS;
  const fullLaid = Math.floor(exactBricks);
  const activeFrac = exactBricks - fullLaid;
  const strikeProg = smoothstep(0.84, 0.98, p);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(bgCanvas, 0, 0, width, height);
  drawFootingAndProfiles();

  // Base mortar bed thickness sitting directly on concrete footing (always visible!)
  const bedTopY = footingY - mortar;
  const bedWidthFrac = p < 0.08 ? 0.86 + smoothstep(0, 0.08, p) * 0.14 : 1.0;

  // Track highest active course to place the taut mason's string line
  let activeRow = 0;
  let hoverPos = null;

  // Background mortar wall plane for completed courses (gives continuous crisp joints!)
  const highestFullRow =
    fullLaid >= TOTAL_BRICKS
      ? CONFIG.courses
      : fullLaid > 0
      ? bricks[Math.min(fullLaid - 1, bricks.length - 1)].row + 1
      : 0;

  if (highestFullRow > 0) {
    // Draw clean cured/wet mortar bed backing strictly between laid brick courses (flush at top crest!)
    const wallSoFarH =
      fullLaid >= TOTAL_BRICKS
        ? CONFIG.courses * (brickH + mortar) - mortar
        : Math.max(0, highestFullRow - 1) * (brickH + mortar) + mortar;
    const curedTone = strikeProg;
    const mR = Math.round(176 + curedTone * 34);
    const mG = Math.round(169 + curedTone * 32);
    const mB = Math.round(156 + curedTone * 30);
    ctx.fillStyle = `rgb(${mR}, ${mG}, ${mB})`;
    ctx.fillRect(x, footingY - wallSoFarH, w, wallSoFarH);
  }

  // Fresh wavy buttered mortar bed on footing when p is near 0
  if (p < 0.08 || fullLaid < 6) {
    drawWetMortarBed(x, bedTopY - 2, w, mortar + 2, bedWidthFrac);
  }

  // Render every laid brick in authentic running bond (strictly none before p >= 0.08!)
  if (p >= 0.08) {
  for (let i = 0; i < bricks.length; i++) {
    const br = bricks[i];
    if (i > fullLaid) break;

    const isOdd = br.row % 2 === 1;
    let bx = x;
    if (isOdd) {
      if (br.col === 0) bx = x;
      else if (br.col === 1) bx = x + brickW * 0.5 + mortar * 0.5;
      else bx = x + brickW * 0.5 + mortar * 0.5 + (br.col - 1) * (brickW + mortar);
    } else {
      bx = x + br.col * (brickW + mortar);
    }
    const bw =
      isOdd && (br.col === 0 || br.col === CONFIG.colsPerCourse)
        ? brickW * 0.5 - mortar * 0.5
        : brickW;
    const by = footingY - (br.row + 1) * (brickH + mortar);

    // Track current active course for the taut string line
    if (i === fullLaid || (i === bricks.length - 1 && fullLaid >= TOTAL_BRICKS)) {
      activeRow = br.row;
    }

    // Draw mortar bed ahead of the actively climbing course!
    if (i === fullLaid && fullLaid < TOTAL_BRICKS) {
      const courseBaseY = by + brickH;
      drawWetMortarBed(x, courseBaseY - 1, w, mortar + 1, 1.0);
    }

    // Subtle lift/drop animation on the active brick being lowered onto the mortar bed
    let drawY = by;
    let lift = 0;
    if (i === fullLaid && fullLaid < TOTAL_BRICKS) {
      const drop = smoothstep(0.1, 0.9, activeFrac);
      lift = (1 - drop) * 34;
      drawY = by - lift;
      hoverPos = { x: bx + bw * 0.5, y: drawY };
    }

    // Crisp recessed concave mortar joint shadow along brick perimeter once joints are struck!
    if (strikeProg > 0.08) {
      ctx.fillStyle = `rgba(82, 74, 62, ${(0.42 * strikeProg).toFixed(3)})`;
      ctx.fillRect(bx, by - 2.2, bw, 2.2);
      ctx.fillStyle = `rgba(248, 244, 236, ${(0.52 * strikeProg).toFixed(3)})`;
      ctx.fillRect(bx, by + brickH, bw, 1.8);
    }

    drawBrickRect(bx, drawY, bw, brickH, br, lift);

    // Vertical head joint shadow line once struck
    if (strikeProg > 0.15) {
      ctx.fillStyle = `rgba(84, 76, 64, ${(0.34 * strikeProg).toFixed(3)})`;
      ctx.fillRect(bx - 1.5, by, 1.5, brickH);
    }

    // Un-struck ragged wet mortar squeeze-out beads along fresh courses!
    // Smoothly trimmed and wiped away as strikeProg sweeps from 0 -> 1
    const beadStrength = (1 - strikeProg) * clamp01(0.45 + (br.row / Math.max(1, activeRow)) * 0.55);
    if (beadStrength > 0.08 && i < fullLaid) {
      ctx.fillStyle = `rgba(196, 190, 178, ${(0.9 * beadStrength).toFixed(3)})`;
      for (let b = 0; b < br.blobs.length; b++) {
        const bl = br.blobs[b];
        ctx.beginPath();
        ctx.ellipse(
          bx + bl.u * bw,
          by + brickH + mortar * 0.5 + bl.dy,
          bl.rx * (0.45 + beadStrength * 0.55),
          bl.ry * beadStrength,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  }
  } // end if (p >= 0.08)

  // Subtle sunlit relief gleam across completed struck wall at final stage
  if (strikeProg > 0.2) {
    const gx = x - w * 0.2 + strikeProg * w * 0.85;
    const gleam = ctx.createLinearGradient(gx - 80, wall.y, gx + 120, footingY);
    gleam.addColorStop(0, 'rgba(255,250,240,0)');
    gleam.addColorStop(0.5, `rgba(255,248,232,${(0.18 * strikeProg).toFixed(3)})`);
    gleam.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, wall.y, w, wall.h);
    ctx.clip();
    ctx.fillStyle = gleam;
    ctx.fillRect(x, wall.y, w, wall.h);
    ctx.restore();
  }

  // Clean architectural cap shadow / top course arris at final state
  const currentCourseDisplay =
    fullLaid >= TOTAL_BRICKS ? CONFIG.courses : p < 0.08 ? 0 : activeRow + 1;

  // Taut vermilion string line climbs along the top arris of the active course!
  const lineRow = fullLaid >= TOTAL_BRICKS ? CONFIG.courses : Math.max(0, activeRow);
  const lineY = footingY - (lineRow + 1) * (brickH + mortar);
  const stringY =
    fullLaid >= TOTAL_BRICKS
      ? wall.y - 16 // raised clearly above finished wall crest
      : lineY;
  drawStringLine(stringY, 1.0);

  // Subtle lime dust crumbs near footing during active trowel / jointing work
  if (p > 0.04) {
    ctx.fillStyle = `rgba(218, 210, 196, ${(0.55 * (1 - strikeProg * 0.5)).toFixed(3)})`;
    for (let i = 0; i < dustMotes.length; i++) {
      const m = dustMotes[i];
      ctx.fillRect(x + m.u * w, footingY - 2 + m.v * 6, m.r, m.r * 0.8);
    }
  }

  // Position masonry tools cleanly outside text copy lane
  if (p < 0.08) {
    // Pointing trowel actively buttering the wet mortar bed
    drawTrowel(x + w * 0.44 + p * 80, bedTopY - 8, -0.24);
  } else if (fullLaid < TOTAL_BRICKS && hoverPos) {
    // Trowel hovering neatly beside the active brick being placed (kept inside wall bay!)
    drawTrowel(Math.min(x + w - 150, hoverPos.x + brickW * 0.45), hoverPos.y + brickH * 0.25, -0.28);
  } else {
    // Concave steel brick jointer resting beside the struck crisp top course
    drawJointer(x + w - 118, wall.y + brickH * 0.5 + mortar, -0.05 - (1 - strikeProg) * 0.14);
  }

  updateUI(p, currentCourseDisplay, Math.min(fullLaid, TOTAL_BRICKS), strikeProg);
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  computeLayout();
  buildBackdrop();
  render(proxy.p);
}

buildBrickData();
resize();

window.addEventListener('resize', resize);

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : CONFIG.scrub,
  },
  onUpdate: () => render(proxy.p),
});
