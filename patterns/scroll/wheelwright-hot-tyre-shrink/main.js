/**
 * Wheelwright Hot Tyre Shrink.
 *
 * Scroll drives a single scrubbed timeline from 0 to 1:
 *  - 0.00 : Bare trued ash-timber wheel pinned on the tyring stand; glowing iron ring on the forge.
 *  - 0.50 : Incandescent orange ring lifted and mid-drop over the felloes with visible heat expansion.
 *  - 1.00 : Cooled dark-iron tyre shrunk tight onto the wheel, with quench steam wisps, creak marks
 *           and struck alignment fit marks across every felloe joint.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the shrink sequence lags behind scroll
const SPOKE_COUNT = 12; // tapered ash spokes in the trued wheel
const FELLOE_COUNT = 6; // curved wooden felloe arcs forming the rim
const EXPANSION_PX = 14; // extra radial clearance in pixels when the iron ring is red-hot
const STEAM_WISPS = 9; // rising quench steam plumes drawn when the tyre cools
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copyEl = document.querySelector('[data-copy]');
const tempEl = document.querySelector('[data-temp]');
const fitEl = document.querySelector('[data-fit]');
const stepEls = [...document.querySelectorAll('[data-step]')];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const STAGE_COPY = [
  'The trued ash wheel stands bare on the tyring stool while the forged iron hoop comes to cherry orange on the hearth.',
  'Lifted with tongs, the expanded orange ring drops squarely over the ash felloes with heat clearance to spare.',
  'Quenched at once, the iron contracts around the timber with rising steam, radial creak marks and struck fit marks.',
];

// Virtual drafting space (1280 x 720) mapped cleanly into any viewport
const VW = 1280;
const VH = 720;
const WHEEL_X = 650;
const WHEEL_Y = 392;
const WHEEL_R = 176;
const FELLOE_THICK = 28;
const TYRE_THICK = 13;
const FORGE_X = 1045;
const FORGE_Y = 445;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mixColor = (c1, c2, t) => {
  const k = clamp01(t);
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r}, ${g}, ${b})`;
};

let width = 1280;
let height = 720;
let dpr = 1;
const state = { p: 0 };

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(state.p);
}

function drawBackdrop(p) {
  // Deep ink navy studio backdrop with subtle workshop warmth
  const bg = ctx.createLinearGradient(0, 0, VW, VH);
  bg.addColorStop(0, '#0f1726');
  bg.addColorStop(0.55, '#141f33');
  bg.addColorStop(1, '#182234');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VW, VH);

  // Subtle architectural drafting lines in the art zone
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 205, 192, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 420; x <= 1240; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 36);
    ctx.lineTo(x, 684);
    ctx.stroke();
  }
  for (let y = 60; y <= 660; y += 60) {
    ctx.beginPath();
    ctx.moveTo(420, y);
    ctx.lineTo(1240, y);
    ctx.stroke();
  }
  ctx.restore();

  // Shop floor datum line
  ctx.save();
  ctx.fillStyle = '#0c121e';
  ctx.fillRect(410, 616, 845, 76);
  ctx.strokeStyle = 'rgba(212, 205, 192, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(410, 616);
  ctx.lineTo(1255, 616);
  ctx.stroke();
  ctx.restore();

  // Warm ambient forge glow on the right
  const forgeIntensity = lerp(0.52, 0.16, smooth(0.45, 1.0, p));
  const forgeGlow = ctx.createRadialGradient(FORGE_X, FORGE_Y - 25, 15, FORGE_X, FORGE_Y - 25, 290);
  forgeGlow.addColorStop(0, `rgba(255, 118, 36, ${forgeIntensity})`);
  forgeGlow.addColorStop(0.5, `rgba(215, 68, 18, ${forgeIntensity * 0.38})`);
  forgeGlow.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = forgeGlow;
  ctx.fillRect(720, 120, 560, 520);
}

function drawForge(p) {
  const heat = 1 - smooth(0.42, 0.96, p) * 0.68;

  ctx.save();
  // Brick/stone circular tyre hearth base
  ctx.fillStyle = '#202b3d';
  ctx.strokeStyle = '#40506b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(FORGE_X - 132, FORGE_Y + 28, 264, 143, [8, 8, 2, 2]);
  ctx.fill();
  ctx.stroke();

  // Masonry courses on hearth
  ctx.strokeStyle = 'rgba(13, 20, 32, 0.55)';
  ctx.lineWidth = 1.5;
  for (let row = 0; row < 4; row++) {
    const ry = FORGE_Y + 56 + row * 28;
    ctx.beginPath();
    ctx.moveTo(FORGE_X - 130, ry);
    ctx.lineTo(FORGE_X + 130, ry);
    ctx.stroke();
    const offset = row % 2 === 0 ? 0 : 24;
    for (let bx = FORGE_X - 104 + offset; bx < FORGE_X + 120; bx += 48) {
      ctx.beginPath();
      ctx.moveTo(bx, ry - 28);
      ctx.lineTo(bx, ry);
      ctx.stroke();
    }
  }

  // Iron hearth rim collar
  ctx.fillStyle = '#2a364a';
  ctx.strokeStyle = '#536582';
  ctx.beginPath();
  ctx.roundRect(FORGE_X - 142, FORGE_Y + 14, 284, 18, 4);
  ctx.fill();
  ctx.stroke();

  // Glowing ember bed mound
  const emberGrad = ctx.createRadialGradient(FORGE_X, FORGE_Y + 8, 8, FORGE_X, FORGE_Y + 10, 118);
  emberGrad.addColorStop(0, `rgba(255, 224, 130, ${0.95 * heat})`);
  emberGrad.addColorStop(0.45, `rgba(255, 108, 26, ${0.92 * heat})`);
  emberGrad.addColorStop(0.85, `rgba(148, 38, 14, ${0.85 * heat})`);
  emberGrad.addColorStop(1, '#26181a');
  ctx.fillStyle = emberGrad;
  ctx.beginPath();
  ctx.moveTo(FORGE_X - 122, FORGE_Y + 14);
  ctx.quadraticCurveTo(FORGE_X, FORGE_Y - 42, FORGE_X + 122, FORGE_Y + 14);
  ctx.closePath();
  ctx.fill();

  // Individual glowing coals & tongues of flame
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const cx = lerp(FORGE_X - 96, FORGE_X + 96, t);
    const cy = FORGE_Y + 8 - Math.sin(t * Math.PI) * 18 + ((i * 19) % 7) - 3;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 196, 86, ${0.85 * heat})` : `rgba(42, 24, 24, 0.72)`;
    ctx.beginPath();
    ctx.arc(cx, cy, 5 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized ember sparks rising over the forge
  for (let i = 0; i < 10; i++) {
    const sx = FORGE_X - 74 + i * 16 + Math.sin(i * 2.1 + p * 6) * 8;
    const sy = FORGE_Y - 26 - ((i * 29 + p * 80) % 95);
    const alpha = Math.max(0, (1 - (FORGE_Y - 26 - sy) / 95) * heat * 0.9);
    ctx.fillStyle = `rgba(255, 180, 74, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Forge label
  ctx.fillStyle = '#8b99b0';
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TYRE HEARTH · COKE FIRE', FORGE_X, FORGE_Y + 196);
  ctx.restore();
}

function drawWheelStand() {
  ctx.save();
  // Heavy timber & iron tyring stool holding the trued wheel pinned
  ctx.fillStyle = '#253145';
  ctx.strokeStyle = '#485a78';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(WHEEL_X - 115, 616);
  ctx.lineTo(WHEEL_X - 88, 562);
  ctx.lineTo(WHEEL_X + 88, 562);
  ctx.lineTo(WHEEL_X + 115, 616);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iron clamping dogs on the stand
  ctx.fillStyle = '#182233';
  ctx.fillRect(WHEEL_X - 70, 554, 140, 12);

  // Label below stand
  ctx.fillStyle = '#8b99b0';
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TRUED ASH WHEEL · PINNED', WHEEL_X, 641);
  ctx.restore();
}

function drawWoodenWheel(p) {
  const dropHeat = Math.sin(smooth(0.25, 0.72, p) * Math.PI);
  const tight = smooth(0.72, 1.0, p);

  ctx.save();
  ctx.translate(WHEEL_X, WHEEL_Y);

  // Subtle warm rim illumination when glowing ring drops over the wheel
  if (dropHeat > 0.02) {
    const glow = ctx.createRadialGradient(0, -18, WHEEL_R - 45, 0, -18, WHEEL_R + 55);
    glow.addColorStop(0, 'rgba(255, 110, 32, 0)');
    glow.addColorStop(0.6, `rgba(255, 118, 36, ${dropHeat * 0.34})`);
    glow.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -18, WHEEL_R + 55, 0, Math.PI * 2);
    ctx.fill();
  }

  // 12 Tapered ash-grey timber spokes
  const innerR = 34;
  const outerSpokeR = WHEEL_R - FELLOE_THICK + 4;
  for (let i = 0; i < SPOKE_COUNT; i++) {
    const a = (i / SPOKE_COUNT) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    const spGrad = ctx.createLinearGradient(0, -8, 0, 8);
    spGrad.addColorStop(0, '#cfc7b9');
    spGrad.addColorStop(0.5, '#a89f90');
    spGrad.addColorStop(1, '#7c7467');
    ctx.fillStyle = spGrad;
    ctx.strokeStyle = '#4e4941';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(innerR, -7.5);
    ctx.lineTo(outerSpokeR, -4.6);
    ctx.lineTo(outerSpokeR, 4.6);
    ctx.lineTo(innerR, 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle wood grain center ridge
    ctx.strokeStyle = 'rgba(244, 238, 226, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerR + 10, -1.5);
    ctx.lineTo(outerSpokeR - 8, -1);
    ctx.stroke();
    ctx.restore();
  }

  // 6 Curved ash-grey timber felloes forming the wooden rim
  const felloeInner = WHEEL_R - FELLOE_THICK;
  const felloeOuter = WHEEL_R;
  for (let i = 0; i < FELLOE_COUNT; i++) {
    const a0 = (i / FELLOE_COUNT) * Math.PI * 2;
    const a1 = ((i + 1) / FELLOE_COUNT) * Math.PI * 2;
    const gap = lerp(0.016, 0.004, tight); // felloes pull tighter together on shrink!

    ctx.beginPath();
    ctx.arc(0, 0, felloeOuter, a0 + gap, a1 - gap);
    ctx.arc(0, 0, felloeInner, a1 - gap, a0 + gap, true);
    ctx.closePath();

    // Alternating subtle ash timber grain values per felloe
    const shade = i % 2 === 0 ? '#b7afa1' : '#a9a092';
    ctx.fillStyle = shade;
    ctx.fill();

    // Beveled inner/outer timber highlights
    ctx.strokeStyle = '#5c554b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Subtle curved wood grain arc inside each felloe
    ctx.strokeStyle = 'rgba(242, 236, 224, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, (felloeInner + felloeOuter) * 0.5, a0 + 0.08, a1 - 0.08);
    ctx.stroke();

    // Felloe joint dowels
    const jx = Math.cos(a0) * (felloeInner + FELLOE_THICK * 0.5);
    const jy = Math.sin(a0) * (felloeInner + FELLOE_THICK * 0.5);
    ctx.fillStyle = '#3c3731';
    ctx.beginPath();
    ctx.arc(jx, jy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ash timber hub (nave) with iron nave bands
  const hubGrad = ctx.createRadialGradient(-8, -8, 4, 0, 0, 40);
  hubGrad.addColorStop(0, '#d7cfc1');
  hubGrad.addColorStop(0.7, '#9e9587');
  hubGrad.addColorStop(1, '#686157');
  ctx.fillStyle = hubGrad;
  ctx.strokeStyle = '#38342e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iron nave collar & axle box
  ctx.strokeStyle = '#253042';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#121a28';
  ctx.strokeStyle = '#596b88';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawIronTyre(p) {
  // Motion choreography across scroll 0 -> 0.5 -> 1.0:
  // p = 0.00 : Ring rests at the forge hearth (FORGE_X, FORGE_Y - 125), hot orange
  // p = 0.50 : Ring is mid-drop above the wheel (WHEEL_X, WHEEL_Y - 68), glowing bright orange & expanded
  // p = 1.00 : Ring is seated concentrically on the wheel (WHEEL_X, WHEEL_Y), shrunk tight & quenched dark steel

  const carryT = smooth(0.02, 0.44, p);
  const seatT = smooth(0.54, 0.82, p);
  const shrinkT = smooth(0.78, 1.0, p);
  const coolT = smooth(0.68, 0.98, p);

  // Position interpolation: Forge -> Mid-drop over felloes -> Concentric seated
  let rx;
  let ry;
  if (p <= 0.5) {
    // Arc lift off the fire and over to above the wheel
    const u = carryT;
    rx = lerp(FORGE_X, WHEEL_X, u);
    ry = lerp(FORGE_Y - 118, WHEEL_Y - 70, u) - Math.sin(u * Math.PI) * 58;
  } else {
    rx = WHEEL_X;
    ry = lerp(WHEEL_Y - 70, WHEEL_Y, seatT);
  }

  // Radius: expanded when red-hot, shrinks tight to flush WHEEL_R on quench
  const radius = WHEEL_R + lerp(EXPANSION_PX, 0.5, shrinkT);

  // Colour transitions: bright ember orange -> incandescent drop -> dark forged iron navy
  const hotOuter = [255, 102, 24];
  const hotCore = [255, 206, 108];
  const coolOuter = [38, 52, 74];
  const coolCore = [82, 102, 134];

  const outerCol = mixColor(hotOuter, coolOuter, coolT);
  const coreCol = mixColor(hotCore, coolCore, coolT);
  const glowAlpha = (1 - coolT) * 0.72;

  ctx.save();
  ctx.translate(rx, ry);

  // Hot radiant halo around the iron ring
  if (glowAlpha > 0.02) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 114, 30, ${glowAlpha * 0.45})`;
    ctx.lineWidth = TYRE_THICK + 22;
    ctx.beginPath();
    ctx.arc(0, 0, radius + TYRE_THICK * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 168, 66, ${glowAlpha * 0.55})`;
    ctx.lineWidth = TYRE_THICK + 9;
    ctx.beginPath();
    ctx.arc(0, 0, radius + TYRE_THICK * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Main forged iron band
  ctx.strokeStyle = outerCol;
  ctx.lineWidth = TYRE_THICK;
  ctx.beginPath();
  ctx.arc(0, 0, radius + TYRE_THICK * 0.5, 0, Math.PI * 2);
  ctx.stroke();

  // Inner bright heat core / metallic sheen highlight
  ctx.strokeStyle = coreCol;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius + TYRE_THICK * 0.5, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp outer bevel edge when cooled
  if (coolT > 0.3) {
    ctx.strokeStyle = `rgba(176, 194, 222, ${(coolT - 0.3) * 0.65})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius + TYRE_THICK, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();
  }

  // Blacksmith tongs gripping the top of the ring during lift & drop (fade out once seated)
  const tongsAlpha = 1 - smooth(0.68, 0.84, p);
  if (tongsAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = tongsAlpha;
    ctx.strokeStyle = '#6c7c96';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    // Left tong jaw & handle
    ctx.beginPath();
    ctx.moveTo(-18, -(radius + 2));
    ctx.lineTo(-10, -(radius + 26));
    ctx.lineTo(-34, -(radius + 78));
    ctx.stroke();
    // Right tong jaw & handle
    ctx.beginPath();
    ctx.moveTo(18, -(radius + 2));
    ctx.lineTo(10, -(radius + 26));
    ctx.lineTo(34, -(radius + 78));
    ctx.stroke();
    // Pivot rivet
    ctx.fillStyle = '#c4cedf';
    ctx.beginPath();
    ctx.arc(0, -(radius + 36), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Expansion clearance callout during mid-drop (p around 0.5)
  const dropCallout = Math.sin(smooth(0.32, 0.68, p) * Math.PI);
  if (dropCallout > 0.05) {
    ctx.save();
    ctx.globalAlpha = dropCallout;
    const callX = radius + 24;
    const callY = -28;
    ctx.strokeStyle = '#ff9d4d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(radius + 4, callY);
    ctx.lineTo(callX + 18, callY - 14);
    ctx.lineTo(callX + 145, callY - 14);
    ctx.stroke();
    ctx.fillStyle = '#ffb36b';
    ctx.font = '600 11px "Inter Var", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('HOT EXPANSION +6 mm', callX + 20, callY - 22);
    ctx.restore();
  }

  ctx.restore();
}

function drawQuenchEffects(p) {
  const quenchT = smooth(0.76, 1.0, p);
  if (quenchT <= 0.01) return;

  ctx.save();
  ctx.translate(WHEEL_X, WHEEL_Y);

  // 1. Radiating creak / compressive tension marks around the contracted tyre
  const creakAngles = [
    -2.55, -2.15, -1.78, -1.32, -0.88, -0.42,
    0.22, 0.68, 1.18, 1.92, 2.38, 2.86,
  ];
  ctx.strokeStyle = `rgba(255, 146, 68, ${quenchT * 0.9})`;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  creakAngles.forEach((a, idx) => {
    const r0 = WHEEL_R + TYRE_THICK + 9;
    const len = idx % 2 === 0 ? 15 : 10;
    const r1 = r0 + len * quenchT;
    // Paired creak ticks
    [-0.025, 0.025].forEach((da) => {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a + da) * r0, Math.sin(a + da) * r0);
      ctx.lineTo(Math.cos(a + da) * r1, Math.sin(a + da) * r1);
      ctx.stroke();
    });
  });

  // 2. Struck wheelwright's fit marks (crisp witness lines across each of the 6 felloe joints)
  for (let i = 0; i < FELLOE_COUNT; i++) {
    const a = (i / FELLOE_COUNT) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = `rgba(245, 240, 230, ${quenchT})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(WHEEL_R - 14, 0);
    ctx.lineTo(WHEEL_R + TYRE_THICK + 3, 0);
    ctx.stroke();

    // Small struck chisel chevron on the iron rim
    ctx.fillStyle = `rgba(255, 134, 56, ${quenchT})`;
    ctx.beginPath();
    ctx.moveTo(WHEEL_R + TYRE_THICK + 5, 0);
    ctx.lineTo(WHEEL_R + TYRE_THICK + 12, -4);
    ctx.lineTo(WHEEL_R + TYRE_THICK + 12, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 3. Rising quench steam wisps curling cleanly from the upper half of the cooled tyre
  for (let i = 0; i < STEAM_WISPS; i++) {
    const u = i / (STEAM_WISPS - 1);
    const baseAngle = lerp(-Math.PI * 0.88, -Math.PI * 0.12, u);
    const sx = Math.cos(baseAngle) * (WHEEL_R + TYRE_THICK + 4);
    const sy = Math.sin(baseAngle) * (WHEEL_R + TYRE_THICK + 4);
    const rise = (74 + (i % 3) * 34) * quenchT;
    const sway = Math.sin(i * 1.9) * 20;

    ctx.strokeStyle = `rgba(226, 232, 240, ${quenchT * (0.28 + (i % 2) * 0.14)})`;
    ctx.lineWidth = 10 + (i % 3) * 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.bezierCurveTo(
      sx + sway,
      sy - rise * 0.35,
      sx - sway * 0.8,
      sy - rise * 0.72,
      sx + sway * 0.45,
      sy - rise
    );
    ctx.stroke();

    // Crisp inner steam highlight curl
    ctx.strokeStyle = `rgba(248, 245, 238, ${quenchT * 0.36})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 4);
    ctx.bezierCurveTo(
      sx + sway * 0.9,
      sy - rise * 0.38,
      sx - sway * 0.7,
      sy - rise * 0.74,
      sx + sway * 0.4,
      sy - rise * 0.95
    );
    ctx.stroke();
  }

  // Callout annotation for fit marks struck (clear of wheel & copy)
  ctx.save();
  ctx.globalAlpha = quenchT;
  ctx.strokeStyle = '#f3eee5';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(WHEEL_R + 24, 0);
  ctx.lineTo(WHEEL_R + 48, -24);
  ctx.lineTo(WHEEL_R + 186, -24);
  ctx.stroke();
  ctx.fillStyle = '#f3eee5';
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FIT MARKS STRUCK', WHEEL_R + 52, -32);
  ctx.fillStyle = '#ff9d4d';
  ctx.fillText('QUENCHED · TIGHT GRIP', WHEEL_R + 52, -8);
  ctx.restore();

  ctx.restore();
}

function updateUI(p) {
  const stageIdx = p < 0.28 ? 0 : p < 0.76 ? 1 : 2;
  if (copyEl.textContent !== STAGE_COPY[stageIdx]) {
    copyEl.textContent = STAGE_COPY[stageIdx];
  }
  stepEls.forEach((el, i) => {
    el.classList.toggle('is-active', i === stageIdx);
  });

  // Live temperature & clearance readouts derived directly from shrink progress
  const transferCool = smooth(0.05, 0.68, p) * 105;
  const quenchCool = smooth(0.68, 0.98, p) * 641;
  const temp = Math.round(790 - transferCool - quenchCool);
  const clearance = lerp(6.2, 5.1, smooth(0.05, 0.65, p)) - smooth(0.72, 1.0, p) * 6.3;

  tempEl.textContent = `${temp} °C`;
  tempEl.classList.toggle('hot', temp > 260);
  fitEl.textContent = clearance >= 0 ? `+${clearance.toFixed(1)} mm` : `${clearance.toFixed(1)} mm TIGHT`;
}

function draw(p) {
  const clamped = clamp01(p);
  ctx.save();
  ctx.scale(dpr, dpr);

  // Fill full viewport with deep ink navy first
  ctx.fillStyle = '#101826';
  ctx.fillRect(0, 0, width, height);

  // Uniformly fit 1280x720 virtual stage into viewport
  const scale = Math.min(width / VW, height / VH);
  const ox = (width - VW * scale) * 0.5;
  const oy = (height - VH * scale) * 0.5;

  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawBackdrop(clamped);
  drawForge(clamped);
  drawWheelStand();
  drawWoodenWheel(clamped);
  drawIronTyre(clamped);
  drawQuenchEffects(clamped);

  ctx.restore();
  updateUI(clamped);
}

resize();

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
  onUpdate() {
    draw(state.p);
  },
});
tl.to(state, { p: 1 }, 0);

window.addEventListener('resize', resize);
