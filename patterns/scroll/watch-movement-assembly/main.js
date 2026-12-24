/**
 * Watch Movement Assembly.
 *
 * A split-frame watchmaker's product page with the movement cross-section pinned to the right
 * half of the viewport. Scroll drives the full build sequence from a bare rhodium mainplate
 * with components laid out on the bench tray, through mainspring coiling, tooth-by-tooth wheel
 * train seating, bridge lowering and ruby jewel pressing, to the finished cream-dial movement
 * beating with hands mounted at ten past ten.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the assembly lags behind scroll
const BEAT_VPH = 28800; // display frequency of the finished balance wheel
const DIAL_HAND_HOUR_DEG = 305; // 10:10 hour hand angle from 12 o'clock
const DIAL_HAND_MIN_DEG = 60; // 10:10 minute hand angle from 12 o'clock
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageTitleEl = document.querySelector('[data-stage-title]');
const stageDescEl = document.querySelector('[data-stage-desc]');
const pctEl = document.querySelector('[data-pct]');
const stepEls = [...document.querySelectorAll('[data-steps] .step')];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 716;
let height = 720;
let dpr = 1;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);
const seg = (p, a, b) => smooth(clamp01((p - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;

function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  width = Math.max(300, rect.width);
  height = Math.max(300, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(state.progress);
}

// Draw a precision blush-gold gear wheel with involute-style teeth and spokes.
function drawGear(cx, cy, outerR, teeth, rot, spokes = 5, fill = '#d9a882', stroke = '#8f6241') {
  const rootR = outerR * 0.84;
  const innerRimR = outerR * 0.66;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.25) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
    const a3 = ((i + 0.75) / teeth) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * rootR, Math.sin(a3) * rootR);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Cutout sectors between spokes
  ctx.fillStyle = '#3c4048';
  for (let i = 0; i < spokes; i++) {
    const startA = (i / spokes) * Math.PI * 2 + 0.16;
    const endA = ((i + 1) / spokes) * Math.PI * 2 - 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, innerRimR, startA, endA);
    ctx.arc(0, 0, outerR * 0.26, endA, startA, true);
    ctx.closePath();
    ctx.fill();
  }

  // Center arbor
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = '#c8cfd8';
  ctx.fill();
  ctx.restore();
}

function drawRuby(x, y, r) {
  ctx.save();
  // Gold chaton ring
  ctx.beginPath();
  ctx.arc(x, y, r * 1.48, 0, Math.PI * 2);
  ctx.fillStyle = '#e0b38d';
  ctx.fill();
  ctx.strokeStyle = '#7e5436';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Synthetic ruby jewel
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.15, x, y, r);
  grad.addColorStop(0, '#ff6b98');
  grad.addColorStop(0.5, '#c81d4e');
  grad.addColorStop(1, '#6f0928');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Pivot hole
  ctx.beginPath();
  ctx.arc(x, y, r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = '#d5dbe3';
  ctx.fill();
  ctx.restore();
}

function drawMainplate(mx, my, R) {
  ctx.save();
  // Outer rhodium case shadow
  ctx.beginPath();
  ctx.arc(mx, my, R * 1.07, 0, Math.PI * 2);
  ctx.fillStyle = '#121418';
  ctx.fill();

  // Rhodium-plated mainplate bezel
  const plateGrad = ctx.createLinearGradient(mx - R, my - R, mx + R, my + R);
  plateGrad.addColorStop(0, '#9fa6b0');
  plateGrad.addColorStop(0.48, '#7a818b');
  plateGrad.addColorStop(1, '#585e67');
  ctx.beginPath();
  ctx.arc(mx, my, R, 0, Math.PI * 2);
  ctx.fillStyle = plateGrad;
  ctx.fill();
  ctx.strokeStyle = '#c4cbd4';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner recessed rhodium floor with subtle perlage rings
  ctx.beginPath();
  ctx.arc(mx, my, R * 0.90, 0, Math.PI * 2);
  ctx.fillStyle = '#535861';
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(mx, my, R * 0.89, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(218, 224, 232, 0.14)';
  ctx.lineWidth = 1;
  const step = R * 0.24;
  for (let gx = -R; gx <= R; gx += step) {
    for (let gy = -R; gy <= R; gy += step) {
      ctx.beginPath();
      ctx.arc(mx + gx, my + gy, R * 0.14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Milled recesses for barrel, train wheels, and balance
  const recesses = [
    [-0.32, -0.34, 0.36],
    [0.0, 0.0, 0.28],
    [0.36, -0.18, 0.22],
    [0.34, 0.24, 0.20],
    [-0.08, 0.44, 0.30],
  ];
  for (const [rx, ry, rr] of recesses) {
    ctx.beginPath();
    ctx.arc(mx + rx * R, my + ry * R, rr * R, 0, Math.PI * 2);
    ctx.fillStyle = '#3b3f47';
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 188, 198, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBenchTray(tx, ty, tw, th, label) {
  ctx.save();
  ctx.fillStyle = '#15171b';
  ctx.strokeStyle = 'rgba(217, 168, 130, 0.32)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 10);
  ctx.fill();
  ctx.stroke();

  // Tray compartments
  ctx.strokeStyle = 'rgba(180, 186, 194, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const x = tx + (tw / 4) * i;
    ctx.beginPath();
    ctx.moveTo(x, ty + 24);
    ctx.lineTo(x, ty + th - 10);
    ctx.stroke();
  }

  ctx.fillStyle = '#9aa0aa';
  ctx.font = '600 10px "Mona Sans Var", sans-serif';
  ctx.fillText(label, tx + 14, ty + 16);
  ctx.restore();
}

function drawMainspringBarrel(x, y, r, coilT) {
  ctx.save();
  ctx.translate(x, y);
  // Barrel drum
  drawGear(0, 0, r, 34, coilT * 0.4, 1, '#c89770', '#7e5536');
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
  ctx.fillStyle = '#2d3138';
  ctx.fill();

  // Coiling blued-steel mainspring spiral
  const turns = 1.8 + coilT * 3.4;
  ctx.beginPath();
  const steps = 90;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = u * turns * Math.PI * 2;
    const rad = lerp(r * 0.16, r * 0.68, u);
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#6da4d8';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Barrel arbor
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#e5c1a3';
  ctx.fill();
  ctx.restore();
}

function drawBridge(mx, my, R, bridgeT) {
  // bridgeT: 0 = resting on tray, 0.5 = hovering mid-descent over movement, 1 = seated flush
  const liftY = (1 - bridgeT) * -32;
  const liftX = (1 - bridgeT) * 58;
  const shadowOffset = (1 - bridgeT) * 20;

  ctx.save();
  ctx.translate(mx + liftX, my + liftY);

  // Open-worked blush-gold gear-train bridge that frames the barrel and lets meshed wheels show
  const tracePath = () => {
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.86, -Math.PI * 0.42, Math.PI * 0.24);
    ctx.quadraticCurveTo(R * 0.34, R * 0.34, R * 0.14, R * 0.08);
    ctx.quadraticCurveTo(-R * 0.04, -R * 0.06, -R * 0.28, -R * 0.24);
    ctx.quadraticCurveTo(-R * 0.06, -R * 0.56, Math.cos(-Math.PI * 0.42) * R * 0.86, Math.sin(-Math.PI * 0.42) * R * 0.86);
    ctx.closePath();
  };

  if (bridgeT < 0.99) {
    ctx.save();
    ctx.translate(-shadowOffset * 0.45, shadowOffset);
    tracePath();
    ctx.fillStyle = `rgba(8, 10, 14, ${(0.45 * (1 - bridgeT * 0.6)).toFixed(3)})`;
    ctx.fill();
    ctx.restore();
  }

  // Blush-gold bridge body with Geneva stripes
  const grad = ctx.createLinearGradient(-R * 0.4, -R * 0.8, R * 0.9, R * 0.5);
  grad.addColorStop(0, '#e8c4a6');
  grad.addColorStop(0.5, '#d6a27c');
  grad.addColorStop(1, '#b07b55');
  tracePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#f5dec9';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Côtes de Genève stripes
  ctx.save();
  tracePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 244, 232, 0.22)';
  ctx.lineWidth = 6;
  for (let sx = -R; sx <= R; sx += 16) {
    ctx.beginPath();
    ctx.moveTo(sx, -R);
    ctx.lineTo(sx, R);
    ctx.stroke();
  }
  ctx.restore();

  // Blued steel screws on bridge perimeter
  const screws = [[0.20, -0.64], [0.64, -0.14], [0.54, 0.36]];
  for (const [sx, sy] of screws) {
    ctx.beginPath();
    ctx.arc(sx * R, sy * R, R * 0.048, 0, Math.PI * 2);
    ctx.fillStyle = '#3b6ca8';
    ctx.fill();
    ctx.strokeStyle = '#9ec4ef';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx * R - R * 0.032, sy * R - R * 0.015);
    ctx.lineTo(sx * R + R * 0.032, sy * R + R * 0.015);
    ctx.strokeStyle = '#182c48';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.restore();
}

function drawBalanceWheel(x, y, r, oscAngle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(oscAngle);

  // Outer gold balance rim with timing poise weights
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#e7c2a3';
  ctx.lineWidth = 4.2;
  ctx.stroke();

  // Crossbar
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.strokeStyle = '#d49f77';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Timing weights around rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (r + 2.5), Math.sin(a) * (r + 2.5), 2, 0, Math.PI * 2);
    ctx.fillStyle = '#f3d8bf';
    ctx.fill();
  }

  // Blued hairspring spiral
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const a = u * 3.6 * Math.PI * 2;
    const sr = lerp(r * 0.14, r * 0.62, u);
    const px = Math.cos(a) * sr;
    const py = Math.sin(a) * sr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = '#6fb0eb';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  drawRuby(0, 0, r * 0.19);
  ctx.restore();
}

function drawCreamDialAndHands(mx, my, R, dialT, handT) {
  if (dialT <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = dialT;

  // Cream enamel dial with open-heart aperture at 6 o'clock so the beating balance stays visible
  ctx.beginPath();
  ctx.arc(mx, my, R * 0.96, 0, Math.PI * 2);
  // Cut out open-heart aperture at 6 o'clock (counter-clockwise)
  ctx.moveTo(mx - 0.08 * R + 0.30 * R, my + 0.44 * R);
  ctx.arc(mx - 0.08 * R, my + 0.44 * R, 0.30 * R, 0, Math.PI * 2, true);
  // Secondary small aperture at 10 o'clock showing ruby chaton & barrel edge
  ctx.moveTo(mx - 0.32 * R + 0.16 * R, my - 0.34 * R);
  ctx.arc(mx - 0.32 * R, my - 0.34 * R, 0.16 * R, 0, Math.PI * 2, true);
  ctx.fillStyle = '#f3ede0';
  ctx.fill('evenodd');

  // Blush-gold bezel around open-heart aperture
  ctx.beginPath();
  ctx.arc(mx - 0.08 * R, my + 0.44 * R, 0.30 * R, 0, Math.PI * 2);
  ctx.strokeStyle = '#d9a882';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(mx - 0.32 * R, my - 0.34 * R, 0.16 * R, 0, Math.PI * 2);
  ctx.strokeStyle = '#d9a882';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Outer railway minute track
  ctx.beginPath();
  ctx.arc(mx, my, R * 0.89, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(28, 30, 34, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hour batons in blush gold & charcoal
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r1 = R * (isHour ? 0.77 : 0.85);
    const r2 = R * 0.89;
    ctx.beginPath();
    ctx.moveTo(mx + Math.cos(a) * r1, my + Math.sin(a) * r1);
    ctx.lineTo(mx + Math.cos(a) * r2, my + Math.sin(a) * r2);
    ctx.strokeStyle = isHour ? '#23262c' : 'rgba(35, 38, 44, 0.38)';
    ctx.lineWidth = isHour ? 2.6 : 1;
    ctx.stroke();
  }

  // Dial signature at 12 o'clock
  ctx.fillStyle = '#24272d';
  ctx.textAlign = 'center';
  ctx.font = '700 11px "Mona Sans Var", sans-serif';
  ctx.fillText('CALIBRE 412', mx, my - R * 0.46);
  ctx.fillStyle = '#8b6a50';
  ctx.font = '500 9px "Inter Var", sans-serif';
  ctx.fillText('GENÈVE', mx, my - R * 0.36);

  ctx.restore();

  // Mount hands last, sweeping smoothly into 10:10
  if (handT > 0.01) {
    ctx.save();
    ctx.globalAlpha = handT;
    ctx.translate(mx, my);

    const hourRad = ((lerp(245, DIAL_HAND_HOUR_DEG, handT) - 90) * Math.PI) / 180;
    const minRad = ((lerp(0, DIAL_HAND_MIN_DEG, handT) - 90) * Math.PI) / 180;
    const secRad = ((lerp(140, 212, handT) - 90) * Math.PI) / 180;

    // Dauphine Hour Hand
    ctx.save();
    ctx.rotate(hourRad);
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(0, -6);
    ctx.lineTo(R * 0.50, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fillStyle = '#20232a';
    ctx.fill();
    ctx.strokeStyle = '#d9a882';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Dauphine Minute Hand
    ctx.save();
    ctx.rotate(minRad);
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(0, -4.5);
    ctx.lineTo(R * 0.74, 0);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fillStyle = '#20232a';
    ctx.fill();
    ctx.strokeStyle = '#d9a882';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Ruby-tipped seconds hand
    ctx.save();
    ctx.rotate(secRad);
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(R * 0.78, 0);
    ctx.strokeStyle = '#c81d4e';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Center cannon pinion cap
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#d9a882';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#20232a';
    ctx.fill();

    ctx.restore();
  }
}

function draw(rawP) {
  const p = clamp01(rawP);

  // Assembly choreography across [0..1]:
  // 0.00 -> 0.22: Mainspring coils onto barrel & barrel seats
  // 0.18 -> 0.44: Wheel train drops tooth by tooth into mainplate
  // 0.42 -> 0.66: Blush-gold bridge lowers & ruby jewels press into settings (p=0.50 is mid-descent!)
  // 0.64 -> 0.84: Balance wheel mounts and spins up
  // 0.80 -> 1.00: Cream dial seats and hands mount to 10:10
  const barrelT = seg(p, 0.02, 0.22);
  const wheel1T = seg(p, 0.16, 0.30);
  const wheel2T = seg(p, 0.24, 0.38);
  const wheel3T = seg(p, 0.30, 0.44);
  const bridgeT = seg(p, 0.40, 0.64);
  const jewelT = seg(p, 0.46, 0.68);
  const balanceT = seg(p, 0.62, 0.82);
  const dialT = seg(p, 0.78, 0.92);
  const handT = seg(p, 0.84, 1.0);

  const R = Math.min(width * 0.34, height * 0.31);
  const mx = width * 0.50;
  // When tray fades out at the end, mainplate settles smoothly toward vertical center
  const trayFade = 1 - seg(p, 0.78, 0.94);
  const my = lerp(height * 0.38, height * 0.50, 1 - trayFade);

  const trayW = Math.min(width - 64, R * 2.55);
  const trayH = Math.min(138, height * 0.20);
  const trayX = mx - trayW / 2;
  const trayY = height - trayH - 30;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Rhodium-charcoal watchmaker's mat background
  const bg = ctx.createRadialGradient(mx, my, R * 0.2, mx, my, Math.max(width, height) * 0.85);
  bg.addColorStop(0, '#2a2e35');
  bg.addColorStop(1, '#191b1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle technical crosshair behind mainplate
  ctx.strokeStyle = 'rgba(217, 168, 130, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mx - R * 1.25, my);
  ctx.lineTo(mx + R * 1.25, my);
  ctx.moveTo(mx, my - R * 1.25);
  ctx.lineTo(mx, my + R * 1.25);
  ctx.stroke();

  // 1. Bench tray (visible at p=0 and p=0.5, clears out as finished dial completes)
  if (trayFade > 0.02) {
    ctx.save();
    ctx.globalAlpha = trayFade;
    drawBenchTray(trayX, trayY, trayW, trayH, 'PARTS TRAY · CALIBRE 412');
    ctx.restore();
  }

  // 2. Bare rhodium mainplate
  drawMainplate(mx, my, R);

  // Tray slot anchor positions
  const slot1X = trayX + trayW * 0.13;
  const slot2X = trayX + trayW * 0.38;
  const slot3X = trayX + trayW * 0.63;
  const slot4X = trayX + trayW * 0.87;
  const slotY = trayY + trayH * 0.58;

  // 3. Mainspring barrel (tray slot 1 -> mainplate 11 o'clock)
  const bx = lerp(slot1X, mx - 0.32 * R, barrelT);
  const by = lerp(slotY, my - 0.34 * R, barrelT);
  const br = lerp(R * 0.24, R * 0.34, barrelT);
  drawMainspringBarrel(bx, by, br, barrelT);

  // 4. Wheel train (center, third, fourth wheels dropping tooth by tooth)
  const trainSpin = p * Math.PI * 1.4;
  const w1x = lerp(slot2X - 24, mx, wheel1T);
  const w1y = lerp(slotY - 6, my, wheel1T);
  drawGear(w1x, w1y, lerp(R * 0.18, R * 0.26, wheel1T), 24, trainSpin, 5, '#e0b38d', '#8c5f3d');

  const w2x = lerp(slot2X + 24, mx + 0.36 * R, wheel2T);
  const w2y = lerp(slotY + 12, my - 0.18 * R, wheel2T);
  drawGear(w2x, w2y, lerp(R * 0.15, R * 0.21, wheel2T), 20, -trainSpin * 1.2, 5, '#d5a179', '#825636');

  const w3x = lerp(slot2X + 4, mx + 0.34 * R, wheel3T);
  const w3y = lerp(slotY + 28, my + 0.24 * R, wheel3T);
  drawGear(w3x, w3y, lerp(R * 0.13, R * 0.18, wheel3T), 18, trainSpin * 1.35, 4, '#e6c09f', '#8c5f3d');

  // 5. Three-quarter blush-gold bridge (tray slot 3 -> hovering mid-build at p=0.5 -> seated)
  if (bridgeT <= 0.02) {
    // Mini bridge resting in tray slot 3
    ctx.save();
    ctx.translate(slot3X, slotY);
    ctx.scale(0.32, 0.32);
    drawBridge(0, 0, R, 1);
    ctx.restore();
  } else {
    // Guide alignment pins visible while bridge is lowering
    if (bridgeT < 0.96) {
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 196, 166, 0.55)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.3;
      for (const [px, py] of [[0, 0], [0.36, -0.18], [0.34, 0.24]]) {
        ctx.beginPath();
        ctx.moveTo(mx + px * R, my + py * R);
        ctx.lineTo(mx + px * R + (1 - bridgeT) * 58, my + py * R - (1 - bridgeT) * 32);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawBridge(mx, my, R, bridgeT);
  }

  // 6. Synthetic ruby jewels pressing into the bridge chatons
  const jewelTargets = [
    [-0.32, -0.34, false],
    [0.0, 0.0, true],
    [0.36, -0.18, true],
    [0.34, 0.24, true],
  ];
  jewelTargets.forEach(([jx, jy, onBridge], idx) => {
    const jt = seg(p, 0.44 + idx * 0.04, 0.60 + idx * 0.04);
    const ox = onBridge ? (1 - bridgeT) * 58 : 0;
    const oy = onBridge ? -(1 - bridgeT) * 32 : 0;
    const rx = lerp(slot3X - 24 + idx * 16, mx + jx * R + ox, jt);
    const ry = lerp(slotY + 32, my + jy * R + oy, jt);
    drawRuby(rx, ry, lerp(4.5, 6.2, jt));
  });

  // 7. Balance wheel & hairspring (tray slot 4 -> 6 o'clock open-heart seat, oscillating!)
  const balX = lerp(slot4X, mx - 0.08 * R, balanceT);
  const balY = lerp(slotY, my + 0.44 * R, balanceT);
  const balR = lerp(R * 0.19, R * 0.26, balanceT);
  const oscAngle = balanceT > 0.5 ? Math.sin(p * 34) * 0.45 : 0;
  drawBalanceWheel(balX, balY, balR, oscAngle);

  // Subtle oscillation beat arc around balance when finished
  if (balanceT > 0.85) {
    ctx.save();
    ctx.strokeStyle = 'rgba(200, 29, 78, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(balX, balY, balR + 9, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.stroke();
    ctx.restore();
  }

  // 8. Cream dial & 10:10 hands
  drawCreamDialAndHands(mx, my, R, dialT, handT);

  // Hands waiting on tray slot 4 before they mount
  if (handT < 0.05 && trayFade > 0.1) {
    ctx.save();
    ctx.globalAlpha = trayFade;
    ctx.strokeStyle = '#f3ede0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(slot4X - 26, slotY + 36);
    ctx.lineTo(slot4X + 26, slotY + 36);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Update copy and step indicators
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  const activeIndex = p < 0.2 ? 0 : p < 0.42 ? 1 : p < 0.66 ? 2 : p < 0.84 ? 3 : 4;
  stepEls.forEach((el, idx) => {
    el.classList.toggle('active', idx === activeIndex);
    el.classList.toggle('done', idx < activeIndex);
  });

  if (p < 0.28) {
    stageTitleEl.textContent = '01 · Bare Mainplate & Bench Tray';
    stageDescEl.textContent =
      'The rhodium-plated mainplate rests empty beside the bench tray where the mainspring barrel, blush-gold wheel train, bridge, and ruby bearings await assembly.';
  } else if (p < 0.72) {
    stageTitleEl.textContent = '02 · Train Seated & Bridge Lowering';
    stageDescEl.textContent =
      'With the mainspring coiled and the blush-gold wheel train meshed tooth by tooth, the three-quarter bridge descends onto the alignment pins as ruby jewels press home.';
  } else {
    stageTitleEl.textContent = `03 · Calibre Beating · 10:10 (${BEAT_VPH.toLocaleString()} vph)`;
    stageDescEl.textContent =
      'The balance wheel spins up through the open-heart aperture beneath the cream enamel dial, with dauphine hands mounted and set to ten past ten.';
  }
}

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
  onUpdate() {
    draw(state.progress);
  },
});

timeline.to(state, { progress: 1 }, 0);

window.addEventListener('resize', resize);
resize();
