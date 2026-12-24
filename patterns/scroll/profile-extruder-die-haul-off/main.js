/**
 * Profile Extruder — Die, Cooling Bath, Haul-Off & Saw.
 *
 * Scroll extrudes a terracotta window-frame profile left-to-right:
 * 0.0 -> melt just exiting the shaped die, short and soft with die swell,
 * 0.5 -> profile passing through the blue water cooling bath with a haze of steam,
 * 1.0 -> long rigid glossy profile pulled through the caterpillar haul-off and cut square by the saw.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the extrusion line lags behind scroll
const MAX_LENGTH_M = 3.6; // full extruded profile length read on the counter (meters)
const DIE_SWELL = 0.24; // fractional thickness swell right as molten PVC exits the die
const STEAM_PUFFS = 28; // rising steam plumes above the blue cooling bath
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lengthEl = document.querySelector('[data-length]');
const stageEl = document.querySelector('[data-stage]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

// Deterministic steam puff seeds
let seed = 109;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const steamSeeds = Array.from({ length: STEAM_PUFFS }, () => ({
  u: rand(),
  phase: rand(),
  rad: 18 + rand() * 34,
  drift: (rand() - 0.5) * 32,
}));

let width = 0;
let height = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  render(state.progress);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function drawCharcoalBox(x, y, w, h, radius = 4) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#3a3f48');
  g.addColorStop(0.5, '#272b32');
  g.addColorStop(1, '#1c1f24');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = '#14161a';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawProfileSegment(xStart, xEnd, centerY, baseH, dieX, bathStartX, bathEndX, s, isSoftEnd) {
  if (xEnd <= xStart + 1) return;
  const steps = Math.max(12, Math.round((xEnd - xStart) / 6));

  const halfHeightAt = (x) => {
    const distFromDie = Math.max(0, x - dieX);
    // Die swell bell curve right outside the die exit
    const swell = Math.exp(-(((distFromDie - 28 * s) / (30 * s)) ** 2)) * DIE_SWELL;
    // Slight soft taper at the very tip when still molten
    let tipFactor = 1;
    if (isSoftEnd && xEnd - x < 18 * s) {
      const u = clamp((xEnd - x) / (18 * s), 0, 1);
      tipFactor = 0.65 + 0.35 * Math.sqrt(u);
    }
    return (baseH * 0.5) * (1 + swell) * tipFactor;
  };

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const x = xStart + (i / steps) * (xEnd - xStart);
    const hh = halfHeightAt(x);
    if (i === 0) ctx.moveTo(x, centerY - hh);
    else ctx.lineTo(x, centerY - hh);
  }
  for (let i = steps; i >= 0; i--) {
    const x = xStart + (i / steps) * (xEnd - xStart);
    const hh = halfHeightAt(x);
    ctx.lineTo(x, centerY + hh);
  }
  ctx.closePath();

  // Horizontal terracotta gradient: warm glowing soft melt near die -> rich rigid terracotta after bath
  const pGrad = ctx.createLinearGradient(dieX, centerY, bathEndX + 180 * s, centerY);
  pGrad.addColorStop(0, '#e36f48');
  pGrad.addColorStop(0.18, '#d45d39');
  pGrad.addColorStop(0.58, '#c24e2d');
  pGrad.addColorStop(1, '#b64626');
  ctx.fillStyle = pGrad;
  ctx.fill();

  // Clip inside profile to draw longitudinal architectural window-frame channels and glossy highlight
  ctx.save();
  ctx.clip();

  // Upper shadow bevel & lower rebate groove
  ctx.fillStyle = 'rgba(112, 34, 14, 0.34)';
  ctx.fillRect(xStart, centerY + baseH * 0.14, xEnd - xStart, baseH * 0.16);
  ctx.fillRect(xStart, centerY - baseH * 0.48, xEnd - xStart, baseH * 0.1);

  // Glossy specular highlight strip that intensifies once cooled past the water bath
  const glossStart = Math.max(xStart, bathStartX + 40 * s);
  if (xEnd > glossStart) {
    const gGrad = ctx.createLinearGradient(glossStart, centerY, bathEndX + 120 * s, centerY);
    gGrad.addColorStop(0, 'rgba(255, 226, 208, 0.08)');
    gGrad.addColorStop(0.5, 'rgba(255, 232, 218, 0.45)');
    gGrad.addColorStop(1, 'rgba(255, 240, 230, 0.72)');
    ctx.fillStyle = gGrad;
    ctx.fillRect(glossStart, centerY - baseH * 0.28, xEnd - glossStart, baseH * 0.13);

    // Secondary crisp specular hairline on rigid section
    ctx.fillStyle = 'rgba(255, 248, 242, 0.55)';
    ctx.fillRect(Math.max(xStart, bathEndX), centerY - baseH * 0.24, Math.max(0, xEnd - Math.max(xStart, bathEndX)), 2.2 * s);
  }
  ctx.restore();

  // Crisp outer contour
  ctx.strokeStyle = '#7c2b14';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();

  ctx.restore();
}

function drawCrossSectionInset(x, y, size, s) {
  ctx.save();
  const boxW = size * 2.35;
  ctx.fillStyle = '#efe8da';
  ctx.strokeStyle = '#c4b8a4';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, size, 8 * s);
  ctx.fill();
  ctx.stroke();

  // Multi-chamber window-frame PVC profile cross-section
  const cx = x + size * 0.48;
  const cy = y + size * 0.52;
  const pw = size * 0.54;
  const ph = size * 0.58;

  ctx.fillStyle = '#c24e2d';
  ctx.strokeStyle = '#7a2a14';
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.moveTo(cx - pw * 0.5, cy + ph * 0.5);
  ctx.lineTo(cx - pw * 0.5, cy - ph * 0.5);
  ctx.lineTo(cx + pw * 0.1, cy - ph * 0.5);
  ctx.lineTo(cx + pw * 0.1, cy - ph * 0.12);
  ctx.lineTo(cx + pw * 0.5, cy - ph * 0.12);
  ctx.lineTo(cx + pw * 0.5, cy + ph * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hollow thermal chambers inside the window profile
  ctx.fillStyle = '#efe8da';
  ctx.fillRect(cx - pw * 0.36, cy - ph * 0.36, pw * 0.32, ph * 0.3);
  ctx.fillRect(cx - pw * 0.36, cy + ph * 0.04, pw * 0.32, ph * 0.32);
  ctx.fillRect(cx + pw * 0.08, cy + ph * 0.04, pw * 0.28, ph * 0.32);

  // Label beside section (comfortably inside the widened box)
  const textX = x + size * 0.92;
  ctx.fillStyle = '#332f29';
  ctx.font = `600 ${Math.max(9, Math.round(10 * s))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('DIE PROFILE', textX, y + size * 0.38);
  ctx.fillStyle = '#6b6459';
  ctx.font = `500 ${Math.max(8, Math.round(9.5 * s))}px "Inter Var", sans-serif`;
  ctx.fillText('3-Chamber PVC', textX, y + size * 0.59);
  ctx.fillText('Window Frame', textX, y + size * 0.78);

  ctx.restore();
}

function render(rawProgress) {
  const p = clamp(Number.isFinite(rawProgress) ? rawProgress : 0, 0, 1);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Cream page background
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(0, 0, width, height);

  const s = Math.min(width / 1280, height / 720);
  const centerY = height * 0.575; // profile axis
  const baseH = 44 * s; // profile height
  const floorY = centerY + 178 * s;

  const dieExitX = width * 0.228;
  const bathStartX = width * 0.295;
  const bathEndX = width * 0.59;
  const haulStartX = width * 0.622;
  const haulEndX = width * 0.768;
  const sawX = width * 0.858;
  const outEndX = width * 0.955;

  // Floor line
  ctx.strokeStyle = '#dfd6c6';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(32 * s, floorY);
  ctx.lineTo(width - 32 * s, floorY);
  ctx.stroke();

  // --- Extrusion tip position ---
  // p = 0.0 -> short soft melt (dieExitX + 76*s)
  // p = 0.5 -> through the blue water bath into haul-off entrance
  // p = 1.0 -> full long rigid profile past the saw
  const tipX = dieExitX + 76 * s + (outEndX - (dieExitX + 76 * s)) * p;
  // Saw descends through the profile at p = 0.80..0.90, then lifts slightly by p = 1.0 to reveal the crisp square cut
  const sawDown = smoothstep(0.80, 0.90, p);
  const sawRetract = smoothstep(0.92, 1.0, p) * 0.52;
  const cutT = sawDown * (1 - sawRetract);
  const cutDone = p >= 0.88;
  const partedGap = smoothstep(0.88, 1.0, p) * 24 * s;

  // --- 1. Extruder Barrel & Shaped Die (left, charcoal machine) ---
  const barrelW = dieExitX - 44 * s;
  const barrelH = 124 * s;
  // Support pedestal
  drawCharcoalBox(56 * s, centerY + barrelH * 0.45, barrelW - 30 * s, floorY - (centerY + barrelH * 0.45), 4 * s);
  // Feed hopper above barrel
  ctx.fillStyle = '#2d323a';
  ctx.beginPath();
  ctx.moveTo(64 * s, centerY - barrelH * 0.5);
  ctx.lineTo(138 * s, centerY - barrelH * 0.5);
  ctx.lineTo(156 * s, centerY - barrelH * 0.5 - 72 * s);
  ctx.lineTo(46 * s, centerY - barrelH * 0.5 - 72 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#15181c';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Main extruder barrel
  drawCharcoalBox(44 * s, centerY - barrelH * 0.5, barrelW - 44 * s, barrelH, 5 * s);
  // Warm brass heater bands around barrel
  for (let b = 0; b < 3; b++) {
    const bx = 76 * s + b * 44 * s;
    ctx.fillStyle = '#c48337';
    ctx.fillRect(bx, centerY - barrelH * 0.5 - 3 * s, 22 * s, barrelH + 6 * s);
    ctx.strokeStyle = '#734a1a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx, centerY - barrelH * 0.5 - 3 * s, 22 * s, barrelH + 6 * s);
  }
  // Bolted shaped die head
  drawCharcoalBox(dieExitX - 54 * s, centerY - 94 * s, 54 * s, 188 * s, 5 * s);
  // Die bolts
  ctx.fillStyle = '#6f7784';
  [-74, -42, 42, 74].forEach((dy) => {
    ctx.beginPath();
    ctx.arc(dieExitX - 18 * s, centerY + dy * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  });

  // --- 2. Blue Water Cooling Bath (back glass & frame) ---
  const tankTopY = centerY - 78 * s;
  const tankBotY = centerY + 96 * s;
  const tankW = bathEndX - bathStartX;
  const waterSurfaceY = centerY - 46 * s;

  // Tank legs
  drawCharcoalBox(bathStartX + 14 * s, tankBotY, 16 * s, floorY - tankBotY, 2 * s);
  drawCharcoalBox(bathEndX - 30 * s, tankBotY, 16 * s, floorY - tankBotY, 2 * s);
  // Tank back wall (light blue-tinted glass)
  ctx.fillStyle = 'rgba(182, 220, 242, 0.42)';
  ctx.fillRect(bathStartX, tankTopY, tankW, tankBotY - tankTopY);

  // Calibration sizing rings inside the tank (behind profile)
  for (let r = 0; r < 3; r++) {
    const rx = bathStartX + (0.2 + r * 0.3) * tankW;
    ctx.fillStyle = '#3b434e';
    ctx.fillRect(rx - 4 * s, centerY - 42 * s, 8 * s, 84 * s);
  }

  // --- 3. Extruded Terracotta Window-Frame Profile ---
  if (cutDone && tipX > sawX) {
    // Main continuous rigid profile up to the square saw cut
    drawProfileSegment(dieExitX, sawX - 2 * s, centerY, baseH, dieExitX, bathStartX, bathEndX, s, false);
    // Freshly cut square segment shifted slightly right on the run-out rollers
    const segStart = sawX + 2 * s + partedGap;
    const segEnd = Math.min(outEndX + partedGap, tipX + partedGap);
    drawProfileSegment(segStart, segEnd, centerY, baseH, dieExitX, bathStartX, bathEndX, s, false);

    // Crisp square cut face highlight on both parted ends
    ctx.fillStyle = '#f2c1a8';
    ctx.fillRect(sawX - 4 * s, centerY - baseH * 0.48, 3 * s, baseH * 0.96);
    ctx.fillRect(segStart, centerY - baseH * 0.48, 3 * s, baseH * 0.96);
  } else {
    drawProfileSegment(dieExitX, tipX, centerY, baseH, dieExitX, bathStartX, bathEndX, s, p < 0.7);
  }

  // --- Blue Water Overlay inside Cooling Bath (semi-transparent over the submerged profile) ---
  ctx.save();
  const wGrad = ctx.createLinearGradient(bathStartX, waterSurfaceY, bathStartX, tankBotY);
  wGrad.addColorStop(0, 'rgba(62, 164, 222, 0.52)');
  wGrad.addColorStop(0.55, 'rgba(34, 122, 184, 0.56)');
  wGrad.addColorStop(1, 'rgba(20, 86, 138, 0.64)');
  ctx.fillStyle = wGrad;
  ctx.beginPath();
  ctx.moveTo(bathStartX, waterSurfaceY);
  const wSegs = 28;
  const rippleAmp = tipX > bathStartX ? 3.2 * s : 1.0 * s;
  for (let i = 0; i <= wSegs; i++) {
    const u = i / wSegs;
    const wx = bathStartX + u * tankW;
    const wy = waterSurfaceY + Math.sin(u * Math.PI * 7 + p * 14) * rippleAmp;
    ctx.lineTo(wx, wy);
  }
  ctx.lineTo(bathEndX, tankBotY);
  ctx.lineTo(bathStartX, tankBotY);
  ctx.closePath();
  ctx.fill();

  // Bright water surface line
  ctx.strokeStyle = '#9dd8f7';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  for (let i = 0; i <= wSegs; i++) {
    const u = i / wSegs;
    const wx = bathStartX + u * tankW;
    const wy = waterSurfaceY + Math.sin(u * Math.PI * 7 + p * 14) * rippleAmp;
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();

  // Tank charcoal frame rim
  ctx.strokeStyle = '#252930';
  ctx.lineWidth = 4 * s;
  ctx.strokeRect(bathStartX, tankTopY, tankW, tankBotY - tankTopY);
  // Rubber end seals where profile enters/exits bath
  ctx.fillStyle = '#1d2026';
  ctx.fillRect(bathStartX - 5 * s, centerY - 34 * s, 10 * s, 68 * s);
  ctx.fillRect(bathEndX - 5 * s, centerY - 34 * s, 10 * s, 68 * s);
  ctx.restore();

  // --- Rising Steam Haze above Cooling Bath (strongest at p ~ 0.5 when hot profile is in bath) ---
  const submergedFrac = clamp((tipX - bathStartX) / tankW, 0, 1);
  if (submergedFrac > 0.05) {
    // Peak steam density at mid-scroll, lighter steady haze once cooled at 1.0
    const steamStrength = submergedFrac * (1 - smoothstep(0.68, 1.0, p) * 0.5);
    ctx.save();
    // Soft blue-grey mist band clinging just above the warm water surface
    const mistGrad = ctx.createLinearGradient(bathStartX, waterSurfaceY - 90 * s, bathStartX, waterSurfaceY + 4 * s);
    mistGrad.addColorStop(0, 'rgba(170, 202, 222, 0)');
    mistGrad.addColorStop(0.65, `rgba(176, 208, 228, ${(0.28 * steamStrength).toFixed(3)})`);
    mistGrad.addColorStop(1, `rgba(214, 234, 246, ${(0.42 * steamStrength).toFixed(3)})`);
    ctx.fillStyle = mistGrad;
    ctx.fillRect(bathStartX + 4 * s, waterSurfaceY - 90 * s, (tankW - 8 * s) * submergedFrac, 94 * s);

    for (let i = 0; i < steamSeeds.length; i++) {
      const st = steamSeeds[i];
      if (st.u > submergedFrac) continue;
      const rise = ((st.phase + p * 1.9) % 1);
      const sx = bathStartX + 18 * s + st.u * (tankW - 36 * s) + Math.sin(rise * 5 + i) * st.drift * s;
      const sy = waterSurfaceY - 12 * s - rise * 136 * s;
      const sr = (st.rad * (0.7 + rise * 0.9)) * s;
      const alpha = Math.sin(rise * Math.PI) * 0.44 * steamStrength;
      if (alpha <= 0.005) continue;

      const sGrad = ctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
      sGrad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 1.15).toFixed(3)})`);
      sGrad.addColorStop(0.5, `rgba(176, 208, 226, ${(alpha * 0.8).toFixed(3)})`);
      sGrad.addColorStop(1, 'rgba(176, 208, 226, 0)');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // --- 4. Caterpillar Haul-Off Unit (charcoal upper & lower grip belts) ---
  const haulW = haulEndX - haulStartX;
  const beltH = 44 * s;
  const upperBeltY = centerY - baseH * 0.5 - beltH - 3 * s;
  const lowerBeltY = centerY + baseH * 0.5 + 3 * s;

  // Pedestal base under haul-off
  drawCharcoalBox(haulStartX + 10 * s, lowerBeltY + beltH, haulW - 20 * s, floorY - (lowerBeltY + beltH), 4 * s);
  // Upper & lower caterpillar track housings
  drawCharcoalBox(haulStartX, upperBeltY, haulW, beltH, 18 * s);
  drawCharcoalBox(haulStartX, lowerBeltY, haulW, beltH, 18 * s);

  // Moving rubber tread cleats on both belts
  const cleatShift = (p * 140 * s) % (18 * s);
  ctx.fillStyle = '#575f6d';
  for (let cx = haulStartX + 16 * s + cleatShift; cx < haulEndX - 16 * s; cx += 18 * s) {
    ctx.fillRect(cx - 3 * s, upperBeltY + beltH - 4 * s, 6 * s, 6 * s);
    ctx.fillRect(cx - 3 * s, lowerBeltY - 2 * s, 6 * s, 6 * s);
  }
  // Drive rollers at ends of caterpillar tracks
  [haulStartX + 22 * s, haulEndX - 22 * s].forEach((rx) => {
    [upperBeltY + beltH * 0.5, lowerBeltY + beltH * 0.5].forEach((ry) => {
      ctx.fillStyle = '#8b93a0';
      ctx.beginPath();
      ctx.arc(rx, ry, 10 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b1e23';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  });

  // --- 5. Run-Out Roller Table & Cut-Off Saw ---
  const tableStartX = haulEndX + 18 * s;
  const rollerY = centerY + baseH * 0.5 + 10 * s;
  drawCharcoalBox(tableStartX, rollerY + 8 * s, outEndX - tableStartX + 12 * s, 14 * s, 3 * s);
  drawCharcoalBox(tableStartX + 16 * s, rollerY + 22 * s, 12 * s, floorY - (rollerY + 22 * s), 2 * s);
  drawCharcoalBox(outEndX - 22 * s, rollerY + 22 * s, 12 * s, floorY - (rollerY + 22 * s), 2 * s);
  // Steel support rollers
  for (let rx = tableStartX + 14 * s; rx <= outEndX; rx += 26 * s) {
    ctx.fillStyle = '#8c94a1';
    ctx.beginPath();
    ctx.arc(rx, rollerY, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#252930';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Traveling Circular Cut-Off Saw
  const sawRestY = centerY - 122 * s;
  const sawCutY = centerY + 6 * s;
  const sawY = sawRestY + (sawCutY - sawRestY) * cutT;
  const bladeR = 44 * s;

  // Vertical saw guide gantry
  drawCharcoalBox(sawX - 18 * s, centerY - 178 * s, 36 * s, 54 * s, 4 * s);
  ctx.fillStyle = '#757d8a';
  ctx.fillRect(sawX - 4 * s, centerY - 124 * s, 8 * s, sawY - (centerY - 124 * s));

  // Spinning circular saw blade
  ctx.save();
  ctx.translate(sawX, sawY);
  ctx.rotate(p * Math.PI * 12);
  ctx.beginPath();
  const teeth = 24;
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? bladeR : bladeR - 6 * s;
    const bx = Math.cos(a) * rad;
    const by = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(bx, by);
    else ctx.lineTo(bx, by);
  }
  ctx.closePath();
  ctx.fillStyle = '#cfd5de';
  ctx.fill();
  ctx.strokeStyle = '#3b414c';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Charcoal upper saw guard hood
  ctx.save();
  ctx.beginPath();
  ctx.arc(sawX, sawY, bladeR + 6 * s, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#252930';
  ctx.fill();
  ctx.strokeStyle = '#121418';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Center arbor hub
  ctx.fillStyle = '#b94a29';
  ctx.beginPath();
  ctx.arc(sawX, sawY, 9 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Cross-section inset badge at bottom-left
  drawCrossSectionInset(44 * s, floorY - 82 * s, 74 * s, s);

  // Station captions along the floor line
  ctx.fillStyle = '#5c564c';
  ctx.font = `600 ${Math.max(9, Math.round(10.5 * s))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  const labelY = floorY + 22 * s;
  ctx.fillText('SHAPED DIE', dieExitX - 24 * s, labelY);
  ctx.fillText('WATER COOLING BATH', (bathStartX + bathEndX) * 0.5, labelY);
  ctx.fillText('HAUL-OFF BELTS', (haulStartX + haulEndX) * 0.5, labelY);
  ctx.fillText('CUT-OFF SAW', sawX, labelY);

  // Update HUD counter & stage
  const extrudedMeters = 0.2 + (MAX_LENGTH_M - 0.2) * p;
  lengthEl.textContent = extrudedMeters.toFixed(2);
  if (p < 0.25) {
    stageEl.textContent = 'Die Swell · Soft';
    stageEl.className = 'counter-stage';
  } else if (p < 0.78) {
    stageEl.textContent = 'Cooling Bath · Steam';
    stageEl.className = 'counter-stage bath';
  } else {
    stageEl.textContent = 'Rigid · Cut Square';
    stageEl.className = 'counter-stage rigid';
  }

  ctx.restore();
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? 0 : SCRUB,
  },
  onUpdate() {
    render(state.progress);
  },
});

timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', resize);
resize();
