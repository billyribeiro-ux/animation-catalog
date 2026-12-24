/**
 * Spring & Neap Tide Alignment.
 *
 * Scroll scrubs the Moon from Full Moon (opposite the Sun) through First Quarter (90 degrees)
 * to New Moon (in line with the Sun). The resultant lunar + solar tidal bulge stretches during
 * syzygy and slackens during quadrature, driving the water level in a sand-floored harbour gauge.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the orbital state lags behind scroll
const SOLAR_RATIO = 0.46; // relative strength of solar tide to lunar tide
const SPRING_HEIGHT_M = 4.8; // harbour water depth at spring high tide (meters)
const NEAP_HEIGHT_M = 1.3; // harbour water depth at neap low tide (meters)
const STAR_COUNT = 140; // background star count in ink-blue space
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const badgeEl = document.querySelector('[data-badge]');
const dayEl = document.querySelector('[data-day]');
const levelEl = document.querySelector('[data-level]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { progress: 0 };

// Deterministic starfield
let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const stars = Array.from({ length: STAR_COUNT }, () => ({
  x: rand(),
  y: rand(),
  r: 0.6 + rand() * 1.3,
  a: 0.25 + rand() * 0.65,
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

function updateHud(p) {
  // Angle goes from PI (full moon, left) -> 3*PI/2 (first quarter, top) -> 2*PI (new moon, right)
  const angle = Math.PI + p * Math.PI;
  const align = Math.abs(Math.cos(angle)); // 1 at spring, 0 at neap
  const tideMeters = NEAP_HEIGHT_M + (SPRING_HEIGHT_M - NEAP_HEIGHT_M) * Math.pow(align, 1.35);
  const lunarDay = p * 14.8;

  if (p < 0.28) {
    phaseEl.textContent = 'Full Moon · Syzygy';
  } else if (p < 0.72) {
    phaseEl.textContent = 'First Quarter · 90°';
  } else {
    phaseEl.textContent = 'New Moon · Syzygy';
  }

  const isNeap = align < 0.45;
  badgeEl.textContent = isNeap ? 'Neap Tide' : 'Spring Tide';
  badgeEl.classList.toggle('neap', isNeap);
  dayEl.textContent = lunarDay.toFixed(1).padStart(4, '0');
  levelEl.textContent = `${tideMeters.toFixed(1)} m`;
}

function drawSpace() {
  const bg = ctx.createRadialGradient(width * 0.68, height * 0.5, 40, width * 0.62, height * 0.5, width * 0.75);
  bg.addColorStop(0, '#102140');
  bg.addColorStop(0.55, '#0a162c');
  bg.addColorStop(1, '#060d1c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.fillStyle = `rgba(244, 238, 225, ${s.a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSun(sunX, cy, scale) {
  const sunR = 112 * scale;
  ctx.save();

  // Soft wide solar glow (radial, no rectangular edges)
  const wideGlow = ctx.createRadialGradient(sunX, cy, sunR * 0.6, sunX, cy, sunR * 3.1);
  wideGlow.addColorStop(0, 'rgba(255, 214, 128, 0.42)');
  wideGlow.addColorStop(0.45, 'rgba(244, 178, 72, 0.14)');
  wideGlow.addColorStop(1, 'rgba(244, 178, 72, 0)');
  ctx.fillStyle = wideGlow;
  ctx.beginPath();
  ctx.arc(sunX, cy, sunR * 3.1, 0, Math.PI * 2);
  ctx.fill();

  // Subtle sunlight arrow indicators
  ctx.strokeStyle = 'rgba(244, 198, 108, 0.36)';
  ctx.lineWidth = 1.4 * scale;
  const rayOffsets = [-115, -45, 45, 115];
  rayOffsets.forEach((dy) => {
    const y = cy + dy * scale;
    const x1 = sunX - sunR - 14 * scale;
    const x2 = x1 - 54 * scale;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.lineTo(x2 + 8 * scale, y - 4.5 * scale);
    ctx.moveTo(x2, y);
    ctx.lineTo(x2 + 8 * scale, y + 4.5 * scale);
    ctx.stroke();
  });

  // Solar disc
  const disc = ctx.createRadialGradient(sunX - sunR * 0.35, cy, sunR * 0.1, sunX, cy, sunR);
  disc.addColorStop(0, '#fff7d6');
  disc.addColorStop(0.55, '#f6be58');
  disc.addColorStop(1, '#d98424');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(sunX, cy, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Label
  ctx.fillStyle = '#f7d894';
  ctx.font = `600 ${Math.max(10, Math.round(12 * scale))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('SUN', width - 18 * scale, cy - sunR - 14 * scale);
  ctx.restore();
}

function drawEarthAndBulges(cx, cy, moonAngle, orbitR, scale) {
  const earthR = 66 * scale;
  const align = Math.abs(Math.cos(moonAngle));

  // Orbit circle
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 238, 225, 0.2)';
  ctx.lineWidth = 1.4 * scale;
  ctx.setLineDash([6 * scale, 6 * scale]);
  ctx.beginPath();
  ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Phase reference dots on the orbit (Full, First Quarter, New)
  const refStops = [
    { a: Math.PI, label: 'FULL' },
    { a: Math.PI * 1.5, label: '1ST QTR' },
    { a: Math.PI * 2, label: 'NEW' },
  ];
  ctx.font = `600 ${Math.max(9, Math.round(10.5 * scale))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  refStops.forEach(({ a, label }) => {
    const px = cx + Math.cos(a) * orbitR;
    const py = cy + Math.sin(a) * orbitR;
    ctx.fillStyle = 'rgba(244, 238, 225, 0.35)';
    ctx.beginPath();
    ctx.arc(px, py, 3 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Hide the dim reference label when the Moon is right on top of this stop
    if (Math.abs(moonAngle - a) > 0.25) {
      const lx = cx + Math.cos(a) * (orbitR + 30 * scale);
      const ly = cy + Math.sin(a) * (orbitR + 24 * scale) + 4 * scale;
      ctx.fillStyle = 'rgba(244, 238, 225, 0.45)';
      ctx.fillText(label, lx, ly);
    }
  });

  // Alignment axis line (Earth -> Sun and Earth -> Moon)
  const moonX = cx + Math.cos(moonAngle) * orbitR;
  const moonY = cy + Math.sin(moonAngle) * orbitR;

  ctx.strokeStyle = align > 0.65 ? 'rgba(244, 198, 108, 0.42)' : 'rgba(126, 200, 227, 0.32)';
  ctx.lineWidth = 1.5 * scale;
  ctx.setLineDash([4 * scale, 5 * scale]);
  ctx.beginPath();
  ctx.moveTo(cx - orbitR - 12 * scale, cy);
  ctx.lineTo(width - 90 * scale, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(moonX, moonY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Right-angle marker when near quadrature
  if (align < 0.35) {
    const sq = 20 * scale;
    ctx.strokeStyle = 'rgba(126, 200, 227, 0.72)';
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(cx + sq, cy);
    ctx.lineTo(cx + sq, cy - sq);
    ctx.lineTo(cx, cy - sq);
    ctx.stroke();
  }

  // Solar tidal component (subtle amber outline)
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 190, 94, 0.4)';
  ctx.lineWidth = 1.4 * scale;
  ctx.setLineDash([5 * scale, 4 * scale]);
  ctx.beginPath();
  ctx.ellipse(cx, cy, earthR + 30 * scale, earthR + 10 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Combined resultant tidal bulge using physical cos(2*theta) superposition
  const samples = 128;
  const bulgePath = new Path2D();
  for (let i = 0; i <= samples; i++) {
    const th = (i / samples) * Math.PI * 2;
    const lunar = Math.cos(2 * (th - moonAngle));
    const solar = SOLAR_RATIO * Math.cos(2 * th);
    const total = lunar + solar; // max 1.46 at spring, min -1.46; max 0.54 at neap
    const r = earthR + (32 + total * 31) * scale;
    const x = cx + Math.cos(th) * r;
    const y = cy + Math.sin(th) * r;
    if (i === 0) bulgePath.moveTo(x, y);
    else bulgePath.lineTo(x, y);
  }
  bulgePath.closePath();

  const bulgeGrad = ctx.createRadialGradient(cx, cy, earthR * 0.9, cx, cy, earthR + 82 * scale);
  bulgeGrad.addColorStop(0, 'rgba(65, 168, 214, 0.58)');
  bulgeGrad.addColorStop(0.6, 'rgba(54, 148, 196, 0.34)');
  bulgeGrad.addColorStop(1, 'rgba(126, 208, 238, 0.14)');
  ctx.fillStyle = bulgeGrad;
  ctx.fill(bulgePath);

  ctx.strokeStyle = '#7ed0ee';
  ctx.lineWidth = 2.4 * scale;
  ctx.stroke(bulgePath);

  // Subtle inner tidal contour
  ctx.beginPath();
  for (let i = 0; i <= samples; i++) {
    const th = (i / samples) * Math.PI * 2;
    const total = Math.cos(2 * (th - moonAngle)) + SOLAR_RATIO * Math.cos(2 * th);
    const r = earthR + (20 + total * 18) * scale;
    const x = cx + Math.cos(th) * r;
    const y = cy + Math.sin(th) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(164, 224, 245, 0.35)';
  ctx.lineWidth = 1.1 * scale;
  ctx.stroke();

  // Earth body
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, earthR, 0, Math.PI * 2);
  ctx.clip();

  // Ocean base (lit from the right by the Sun)
  const oceanGrad = ctx.createRadialGradient(cx + earthR * 0.45, cy - earthR * 0.15, earthR * 0.1, cx, cy, earthR * 1.25);
  oceanGrad.addColorStop(0, '#2d7fb3');
  oceanGrad.addColorStop(0.55, '#194d78');
  oceanGrad.addColorStop(1, '#0b223d');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(cx - earthR, cy - earthR, earthR * 2, earthR * 2);

  // Stylized continents
  ctx.fillStyle = '#4e8a6b';
  const drawBlob = (ox, oy, rx, ry, rot) => {
    ctx.beginPath();
    ctx.ellipse(cx + ox * earthR, cy + oy * earthR, rx * earthR, ry * earthR, rot, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlob(-0.28, -0.25, 0.34, 0.24, -0.35);
  drawBlob(0.26, -0.18, 0.28, 0.36, 0.22);
  drawBlob(0.18, 0.34, 0.32, 0.18, -0.15);
  drawBlob(-0.32, 0.36, 0.22, 0.16, 0.4);

  // Night-side terminator shadow on the left hemisphere (away from Sun on right)
  const term = ctx.createLinearGradient(cx - earthR, cy, cx + earthR * 0.35, cy);
  term.addColorStop(0, 'rgba(4, 10, 22, 0.72)');
  term.addColorStop(0.55, 'rgba(4, 10, 22, 0.22)');
  term.addColorStop(1, 'rgba(4, 10, 22, 0)');
  ctx.fillStyle = term;
  ctx.fillRect(cx - earthR, cy - earthR, earthR * 2, earthR * 2);
  ctx.restore();

  // Earth atmospheric rim
  ctx.strokeStyle = 'rgba(155, 218, 246, 0.65)';
  ctx.lineWidth = 1.6 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy, earthR, 0, Math.PI * 2);
  ctx.stroke();

  // Earth label
  ctx.fillStyle = 'rgba(244, 238, 225, 0.85)';
  ctx.font = `600 ${Math.max(10, Math.round(11 * scale))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EARTH', cx, cy + earthR + 124 * scale);

  // Moon (always sunlit on its RIGHT hemisphere facing the Sun)
  const moonR = 26 * scale;
  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fillStyle = '#202b3d';
  ctx.fill();
  ctx.clip();

  // Sunlit right half of Moon
  const moonLit = ctx.createRadialGradient(moonX + moonR * 0.45, moonY - moonR * 0.15, moonR * 0.1, moonX + moonR * 0.15, moonY, moonR * 1.1);
  moonLit.addColorStop(0, '#faf4e6');
  moonLit.addColorStop(0.7, '#d8cfb8');
  moonLit.addColorStop(1, '#aba28f');
  ctx.fillStyle = moonLit;
  ctx.fillRect(moonX, moonY - moonR, moonR, moonR * 2);

  // Subtle lunar maria craters
  ctx.fillStyle = 'rgba(54, 62, 76, 0.22)';
  ctx.beginPath();
  ctx.arc(moonX + moonR * 0.34, moonY - moonR * 0.22, moonR * 0.24, 0, Math.PI * 2);
  ctx.arc(moonX + moonR * 0.42, moonY + moonR * 0.28, moonR * 0.18, 0, Math.PI * 2);
  ctx.arc(moonX - moonR * 0.32, moonY + moonR * 0.12, moonR * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Moon outline
  ctx.strokeStyle = 'rgba(247, 241, 227, 0.65)';
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.stroke();

  // Moon label positioned outward from center so it never collides with Earth or edges
  const labelDist = orbitR + moonR + 26 * scale;
  const mLx = clamp(cx + Math.cos(moonAngle) * labelDist, 420 * scale, width - 56 * scale);
  const mLy = clamp(cy + Math.sin(moonAngle) * labelDist + 4 * scale, 26 * scale, height - 22 * scale);
  ctx.fillStyle = '#f7f1e3';
  ctx.font = `600 ${Math.max(10, Math.round(11.5 * scale))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('MOON', mLx, mLy);

  ctx.restore();
}

function drawHarbour(p, scale) {
  const angle = Math.PI + p * Math.PI;
  const align = Math.abs(Math.cos(angle)); // 1 = spring high, 0 = neap low
  const tideNorm = Math.pow(align, 1.35);

  const boxX = clamp(width * 0.034, 24, 48);
  const boxW = clamp(width * 0.265, 240, 344);
  const boxH = clamp(height * 0.325, 165, 238);
  const boxY = height - boxH - clamp(height * 0.045, 20, 38);

  ctx.save();

  // Card frame with rounded clip
  const r = 12 * scale;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, r);
  ctx.save();
  ctx.clip();

  // Dusk ink-blue harbour sky
  const sky = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH * 0.55);
  sky.addColorStop(0, '#0d1b33');
  sky.addColorStop(1, '#183254');
  ctx.fillStyle = sky;
  ctx.fillRect(boxX, boxY, boxW, boxH);

  // Harbour water level coordinates
  const quayTopY = boxY + boxH * 0.33;
  const floorBaseY = boxY + boxH * 0.86;
  const highWaterY = quayTopY + boxH * 0.055; // nearly awash!
  const lowWaterY = boxY + boxH * 0.78; // harbour floor prominently showing!
  const waterY = lowWaterY - (lowWaterY - highWaterY) * tideNorm;

  // Sandy harbour floor (sloping down from left quay so wide sand bank emerges at neap tide)
  const sandGrad = ctx.createLinearGradient(boxX, boxY + boxH * 0.6, boxX, boxY + boxH);
  sandGrad.addColorStop(0, '#e6cfa3');
  sandGrad.addColorStop(0.5, '#cfaF79');
  sandGrad.addColorStop(1, '#9d7f4f');
  ctx.fillStyle = sandGrad;
  ctx.beginPath();
  ctx.moveTo(boxX + boxW * 0.26, boxY + boxH * 0.62);
  ctx.quadraticCurveTo(boxX + boxW * 0.56, boxY + boxH * 0.68, boxX + boxW, boxY + boxH * 0.84);
  ctx.lineTo(boxX + boxW, boxY + boxH);
  ctx.lineTo(boxX, boxY + boxH);
  ctx.closePath();
  ctx.fill();

  // Sand ripple lines (clearly visible at neap tide when floor shows)
  ctx.strokeStyle = 'rgba(138, 108, 62, 0.48)';
  ctx.lineWidth = 1.2 * scale;
  for (let i = 0; i < 4; i++) {
    const ry = boxY + boxH * (0.68 + i * 0.056);
    ctx.beginPath();
    ctx.moveTo(boxX + boxW * 0.31, ry);
    ctx.quadraticCurveTo(boxX + boxW * 0.58, ry + 5 * scale, boxX + boxW * 0.92, ry + 10 * scale);
    ctx.stroke();
  }

  // Timber piling in the harbour
  const pilingX = boxX + boxW * 0.78;
  ctx.fillStyle = '#5a4330';
  ctx.fillRect(pilingX - 4 * scale, quayTopY + 12 * scale, 8 * scale, floorBaseY - quayTopY);
  ctx.fillStyle = '#735740';
  ctx.fillRect(pilingX - 4 * scale, quayTopY + 12 * scale, 3 * scale, floorBaseY - quayTopY);

  // Small moored boat resting on water (or sitting tilted on exposed sand when water is low)
  const boatX = boxX + boxW * 0.52;
  const sandAtBoat = boxY + boxH * 0.69;
  const boatY = Math.min(waterY, sandAtBoat - 4 * scale);
  ctx.save();
  ctx.translate(boatX, boatY);
  ctx.rotate(waterY > sandAtBoat - 6 * scale ? 0.14 : Math.sin(p * Math.PI * 4) * 0.03);
  ctx.fillStyle = '#f2eadb';
  ctx.beginPath();
  ctx.moveTo(-24 * scale, -4 * scale);
  ctx.lineTo(24 * scale, -4 * scale);
  ctx.lineTo(16 * scale, 8 * scale);
  ctx.lineTo(-17 * scale, 8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b94e34';
  ctx.fillRect(-21 * scale, -4 * scale, 42 * scale, 3.5 * scale);
  // Small mast
  ctx.strokeStyle = '#d9c5a0';
  ctx.lineWidth = 1.6 * scale;
  ctx.beginPath();
  ctx.moveTo(0, -4 * scale);
  ctx.lineTo(0, -24 * scale);
  ctx.stroke();
  ctx.restore();

  // Harbour water volume (translucent coastal teal-blue so sand floor shows underneath)
  const waterGrad = ctx.createLinearGradient(boxX, waterY, boxX, boxY + boxH);
  waterGrad.addColorStop(0, 'rgba(62, 162, 202, 0.84)');
  waterGrad.addColorStop(0.45, 'rgba(30, 106, 146, 0.82)');
  waterGrad.addColorStop(1, 'rgba(15, 58, 92, 0.88)');
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  const quayEdgeX = boxX + boxW * 0.28;
  ctx.moveTo(quayEdgeX, waterY);
  const segs = 24;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const wx = quayEdgeX + t * (boxW - boxW * 0.28);
    const wy = waterY + Math.sin(t * Math.PI * 5 + p * 8) * (2.2 * scale);
    ctx.lineTo(wx, wy);
  }
  ctx.lineTo(boxX + boxW, boxY + boxH);
  ctx.lineTo(quayEdgeX, boxY + boxH);
  ctx.closePath();
  ctx.fill();

  // Crisp foam surface line
  ctx.strokeStyle = '#dff5fc';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const wx = quayEdgeX + t * (boxW - boxW * 0.28);
    const wy = waterY + Math.sin(t * Math.PI * 5 + p * 8) * (2.2 * scale);
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.stroke();

  // Stone harbour quay wall on the left
  ctx.fillStyle = '#c8b491';
  ctx.fillRect(boxX, quayTopY, boxW * 0.28, boxY + boxH - quayTopY);
  // Darker stone courses
  ctx.strokeStyle = 'rgba(72, 60, 44, 0.35)';
  ctx.lineWidth = 1 * scale;
  for (let row = 0; row < 6; row++) {
    const cyRow = quayTopY + (row + 1) * ((boxY + boxH - quayTopY) / 6);
    ctx.beginPath();
    ctx.moveTo(boxX, cyRow);
    ctx.lineTo(quayEdgeX, cyRow);
    ctx.stroke();
  }
  // Coping stone cap
  ctx.fillStyle = '#e3d3b6';
  ctx.fillRect(boxX, quayTopY - 4 * scale, boxW * 0.295, 7 * scale);
  // Iron mooring bollard on quay
  ctx.fillStyle = '#2b323d';
  ctx.fillRect(boxX + boxW * 0.16, quayTopY - 14 * scale, 10 * scale, 10 * scale);
  ctx.fillRect(boxX + boxW * 0.145, quayTopY - 17 * scale, 13 * scale, 4 * scale);

  // Tide gauge ruler on quay edge
  const gaugeX = quayEdgeX - 10 * scale;
  ctx.fillStyle = 'rgba(12, 22, 38, 0.72)';
  ctx.fillRect(gaugeX, quayTopY + 4 * scale, 9 * scale, boxY + boxH * 0.76 - quayTopY);
  ctx.fillStyle = '#f4eee1';
  for (let m = 0; m <= 4; m++) {
    const ty = lowWaterY - (lowWaterY - highWaterY) * (m / 4);
    ctx.fillRect(gaugeX + 1 * scale, ty, 6 * scale, 1.5 * scale);
  }
  // Current water marker triangle
  ctx.fillStyle = tideNorm > 0.5 ? '#f4c96b' : '#8fd2eb';
  ctx.beginPath();
  ctx.moveTo(quayEdgeX + 2 * scale, waterY);
  ctx.lineTo(quayEdgeX + 10 * scale, waterY - 4.5 * scale);
  ctx.lineTo(quayEdgeX + 10 * scale, waterY + 4.5 * scale);
  ctx.closePath();
  ctx.fill();

  // Inset header caption
  ctx.fillStyle = 'rgba(244, 238, 225, 0.85)';
  ctx.font = `600 ${Math.max(9, Math.round(10 * scale))}px "Inter Var", sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('HARBOUR SECTION', boxX + 14 * scale, boxY + 20 * scale);

  ctx.fillStyle = tideNorm > 0.5 ? '#f4c96b' : '#8fd2eb';
  ctx.textAlign = 'right';
  ctx.fillText(tideNorm > 0.5 ? 'WALL NEARLY AWASH' : 'FLOOR EXPOSED', boxX + boxW - 14 * scale, boxY + 20 * scale);

  ctx.restore();

  // Crisp outer border
  ctx.strokeStyle = 'rgba(244, 238, 225, 0.22)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, r);
  ctx.stroke();

  ctx.restore();
}

function render(rawProgress) {
  const p = clamp(Number.isFinite(rawProgress) ? rawProgress : 0, 0, 1);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const scale = Math.min(width / 1280, height / 720);
  drawSpace();

  // Earth + Moon orbit occupy roughly two-thirds of the right side of the frame
  const orbitCenterX = width * 0.625;
  const orbitCenterY = height * 0.52;
  const orbitR = Math.min(width * 0.205, height * 0.355);
  const sunX = width + 18 * scale;
  const moonAngle = Math.PI + p * Math.PI; // PI (left/full) -> 3*PI/2 (top/1st qtr) -> 2*PI (right/new)

  drawSun(sunX, orbitCenterY, scale);
  drawEarthAndBulges(orbitCenterX, orbitCenterY, moonAngle, orbitR, scale);
  drawHarbour(p, scale);
  updateHud(p);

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
