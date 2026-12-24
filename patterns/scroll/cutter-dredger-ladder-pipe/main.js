/**
 * Cutter Suction Dredger — Side Section.
 *
 * Scroll drives three clear operational states:
 *  - 0.00 : Ladder raised above the water, cutter clear, winch cable hauled in, pipe clear.
 *  - 0.50 : Winch paid out, ladder resting on the seabed, cutter head spinning, pipe still clear.
 *  - 1.00 : Slurry of sand climbs the suction and floating discharge pipe all the way to the shore
 *           as a plume, with dredged sand settling behind the ship.
 * The HUD chip reads DEPTH and FLOW directly from the live geometry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.45; // seconds the dredging sequence lags behind scroll
const LADDER_LENGTH = 290; // suction ladder length in virtual pixels
const MAX_DEPTH_M = 11.4; // seabed depth in metres when the cutter touches bottom
const MAX_FLOW_M3S = 4.6; // peak slurry discharge rate in m³/s
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthEl = document.querySelector('[data-depth]');
const flowEl = document.querySelector('[data-flow]');
const statusEl = document.querySelector('[data-status]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const VW = 1280;
const VH = 720;
const WATER_Y = 342;
const SEABED_Y = 582;

// Dredger vessel geometry
const TRUNNION_X = 468;
const TRUNNION_Y = 344;
const GANTRY_TOP_X = 478;
const GANTRY_TOP_Y = 206;
const ANGLE_RAISED = 0.24; // radians above horizontal (pointing left-up)
const ANGLE_BED = -0.96; // radians below horizontal (pointing left-down to seabed)

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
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

// Compute discharge pipe polyline from hull stern over floating pontoons to shore outlet
function getDischargePoints() {
  return [
    { x: 758, y: 318 },
    { x: 806, y: 318 },
    { x: 834, y: 334 },
    { x: 912, y: 336 },
    { x: 988, y: 334 },
    { x: 1054, y: 306 },
    { x: 1106, y: 288 },
  ];
}

function samplePolyline(pts, frac) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segs.push(len);
    total += len;
  }
  const target = clamp01(frac) * total;
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (acc + segs[i] >= target || i === segs.length - 1) {
      const local = segs[i] > 0 ? (target - acc) / segs[i] : 0;
      return {
        x: lerp(pts[i].x, pts[i + 1].x, local),
        y: lerp(pts[i].y, pts[i + 1].y, local),
      };
    }
    acc += segs[i];
  }
  return pts[pts.length - 1];
}

function drawEnvironment(p, cutterX, cutterY, flowFrac) {
  // Pale sea-mist sky above waterline
  const skyGrad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  skyGrad.addColorStop(0, '#dae3e1');
  skyGrad.addColorStop(1, '#c6d4d2');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, VW, WATER_Y);

  // Subtle horizontal elevation datum lines in sky
  ctx.strokeStyle = 'rgba(34, 54, 56, 0.08)';
  ctx.lineWidth = 1;
  for (let y = 180; y < WATER_Y; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VW, y);
    ctx.stroke();
  }

  // Sea green-grey water column
  const waterGrad = ctx.createLinearGradient(0, WATER_Y, 0, SEABED_Y + 40);
  waterGrad.addColorStop(0, '#5a7d7b');
  waterGrad.addColorStop(0.55, '#3e5e5e');
  waterGrad.addColorStop(1, '#294142');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, WATER_Y, VW, VH - WATER_Y);

  // Depth scale ticks along the left margin
  ctx.save();
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334a4d';
  ctx.fillText('WL 0m', 22, WATER_Y - 10);

  ctx.strokeStyle = 'rgba(218, 232, 230, 0.28)';
  ctx.fillStyle = 'rgba(218, 232, 230, 0.78)';
  for (let m = 3; m <= 12; m += 3) {
    const ty = lerp(WATER_Y, SEABED_Y, m / MAX_DEPTH_M);
    if (ty <= SEABED_Y + 6) {
      ctx.beginPath();
      ctx.moveTo(22, ty);
      ctx.lineTo(38, ty);
      ctx.stroke();
      ctx.fillText(`-${m}m`, 44, ty + 3);
    }
  }
  ctx.restore();

  // Seabed + rising shore dyke on the right (with dredged pocket at cutter when cutting)
  const cutDepth = smooth(0.42, 0.95, p) * 20;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, VH);
  ctx.lineTo(0, SEABED_Y);
  ctx.lineTo(220, SEABED_Y);
  // Dredged trench right under the cutter head
  ctx.quadraticCurveTo(302, SEABED_Y + cutDepth, 395, SEABED_Y);
  ctx.lineTo(920, SEABED_Y);
  // Slope up to shore dyke
  ctx.bezierCurveTo(990, SEABED_Y, 1025, 315, 1090, 305);
  ctx.lineTo(VW, 305);
  ctx.lineTo(VW, VH);
  ctx.closePath();

  const sandGrad = ctx.createLinearGradient(0, 305, 0, VH);
  sandGrad.addColorStop(0, '#b9a382');
  sandGrad.addColorStop(0.45, '#968062');
  sandGrad.addColorStop(0.72, '#73604a');
  sandGrad.addColorStop(1, '#4b3f33');
  ctx.fillStyle = sandGrad;
  ctx.fill();

  // Crisp geological hatch lines in seabed
  ctx.strokeStyle = 'rgba(42, 34, 26, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, SEABED_Y + 34);
  ctx.lineTo(940, SEABED_Y + 34);
  ctx.moveTo(0, SEABED_Y + 72);
  ctx.lineTo(980, SEABED_Y + 72);
  ctx.stroke();

  // Seabed top crest line
  ctx.strokeStyle = '#3f3429';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, SEABED_Y);
  ctx.lineTo(220, SEABED_Y);
  ctx.quadraticCurveTo(302, SEABED_Y + cutDepth, 395, SEABED_Y);
  ctx.lineTo(920, SEABED_Y);
  ctx.bezierCurveTo(990, SEABED_Y, 1025, 315, 1090, 305);
  ctx.lineTo(VW, 305);
  ctx.stroke();
  ctx.restore();

  // Settled sand plume & underwater sediment settling behind the ship (at p -> 1)
  if (flowFrac > 0.35) {
    const settleT = smooth(0.35, 1.0, flowFrac);
    ctx.save();
    // Underwater settling sediment cloud behind the ship & shore slope
    const cloud = ctx.createRadialGradient(935, 495, 15, 910, 520, 155);
    cloud.addColorStop(0, `rgba(206, 172, 114, ${settleT * 0.52})`);
    cloud.addColorStop(0.6, `rgba(178, 144, 92, ${settleT * 0.28})`);
    cloud.addColorStop(1, 'rgba(178, 144, 92, 0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.ellipse(905, 515, 145 * settleT, 72 * settleT, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Settling sand grains drifting downward behind the ship
    ctx.fillStyle = `rgba(222, 190, 134, ${settleT * 0.78})`;
    for (let i = 0; i < 26; i++) {
      const gx = 800 + ((i * 37) % 210);
      const gy = 395 + ((i * 53 + p * 120) % 175);
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Freshly deposited sand mound on the shore
    ctx.fillStyle = '#d4b47c';
    ctx.strokeStyle = '#8b6d42';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(1088, 305);
    ctx.quadraticCurveTo(1168, 305 - 52 * settleT, 1265, 305);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Crisp waterline wave surface
  ctx.save();
  ctx.strokeStyle = '#dce8e6';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 0; x <= 1042; x += 12) {
    const wy = WATER_Y + Math.sin(x * 0.04 + p * 8) * 2.2;
    if (x === 0) ctx.moveTo(x, wy);
    else ctx.lineTo(x, wy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawLadderAndCutter(p, angle, cutterX, cutterY, ladderSlurry) {
  const spinT = smooth(0.36, 1.0, p);
  const spinAngle = spinT * Math.PI * 10;

  ctx.save();
  // Winch cable from A-frame gantry top to ladder hoist bail
  const bailDist = LADDER_LENGTH * 0.78;
  const bailX = TRUNNION_X - Math.cos(angle) * bailDist;
  const bailY = TRUNNION_Y - Math.sin(angle) * bailDist;

  // Dual hoist wire ropes
  ctx.strokeStyle = '#243236';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(GANTRY_TOP_X - 4, GANTRY_TOP_Y + 6);
  ctx.lineTo(bailX - 3, bailY);
  ctx.moveTo(GANTRY_TOP_X + 4, GANTRY_TOP_Y + 6);
  ctx.lineTo(bailX + 3, bailY);
  ctx.stroke();

  // Ladder truss girder + rust-brown suction pipe mounted inside it
  ctx.save();
  ctx.translate(TRUNNION_X, TRUNNION_Y);
  ctx.rotate(Math.PI + angle); // local +x runs from trunnion out to cutter head

  // Steel ladder side-frame truss
  ctx.fillStyle = '#314145';
  ctx.strokeStyle = '#1b2629';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(0, -16, LADDER_LENGTH - 18, 32);
  ctx.fill();
  ctx.stroke();

  // Diagonal truss bracing
  ctx.strokeStyle = '#4e6369';
  ctx.lineWidth = 1.6;
  for (let x = 14; x < LADDER_LENGTH - 36; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, -14);
    ctx.lineTo(x + 28, 14);
    ctx.moveTo(x + 28, -14);
    ctx.lineTo(x, 14);
    ctx.stroke();
  }

  // Rust-brown suction pipe along ladder centerline (cutaway view)
  const pipeLen = LADDER_LENGTH - 12;
  ctx.fillStyle = '#8b4628';
  ctx.strokeStyle = '#522513';
  ctx.lineWidth = 1.8;
  ctx.fillRect(0, -8, pipeLen, 16);
  ctx.strokeRect(0, -8, pipeLen, 16);

  // Cutaway window inside suction pipe: clear (pale aqua) vs full of sand slurry (golden ochre)
  ctx.fillStyle = '#435b5d';
  ctx.fillRect(8, -4.5, pipeLen - 16, 9);
  if (ladderSlurry > 0.01) {
    const fillW = (pipeLen - 16) * ladderSlurry;
    // Slurry climbs from cutter (right end of local coords) toward hull (0)
    const startX = pipeLen - 8 - fillW;
    ctx.fillStyle = '#d9a452';
    ctx.fillRect(startX, -4.5, fillW, 9);

    // Moving sand grains inside the pipe
    ctx.fillStyle = '#6d4418';
    for (let gx = startX + 6; gx < pipeLen - 12; gx += 14) {
      const shift = (p * 180) % 14;
      const px = gx - shift;
      if (px > startX && px < pipeLen - 10) {
        ctx.fillRect(px, -2, 5, 4);
      }
    }
  }

  // Pipe flange collars
  ctx.fillStyle = '#5c2c18';
  for (let fx = 42; fx < pipeLen - 20; fx += 64) {
    ctx.fillRect(fx - 3, -11, 6, 22);
  }

  // Hoist bail bracket on ladder
  ctx.fillStyle = '#e8591c';
  ctx.fillRect(bailDist - 8, -22, 16, 10);

  // Cutter head crown at tip of ladder
  ctx.translate(LADDER_LENGTH, 0);
  // Agitated sand cloud when cutter spins on the seabed
  if (spinT > 0.08) {
    const puff = Math.min(1, spinT * 1.4);
    const cloud = ctx.createRadialGradient(0, 0, 10, 0, 0, 56 * puff);
    cloud.addColorStop(0, `rgba(218, 182, 122, ${0.65 * puff})`);
    cloud.addColorStop(1, 'rgba(218, 182, 122, 0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.arc(0, 0, 56 * puff, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rotating cutter head basket & helical blades
  ctx.save();
  ctx.rotate(spinAngle);
  ctx.fillStyle = '#d9531e';
  ctx.strokeStyle = '#1b2629';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, -24);
  ctx.quadraticCurveTo(22, -22, 30, 0);
  ctx.quadraticCurveTo(22, 22, -16, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Helical cutting blades & teeth
  ctx.strokeStyle = '#f3ede2';
  ctx.lineWidth = 2.4;
  for (let b = -1; b <= 1; b++) {
    ctx.beginPath();
    ctx.moveTo(-12, b * 14);
    ctx.quadraticCurveTo(8, b * 8 + 5, 25, b * 3);
    ctx.stroke();
  }
  ctx.restore();

  // Spin direction arc indicator when spinning on seabed
  if (spinT > 0.1) {
    ctx.strokeStyle = `rgba(255, 226, 168, ${Math.min(0.95, spinT * 1.2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(4, 0, 36, -0.9, 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4, 0, 36, Math.PI - 0.9, Math.PI + 0.9);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawDredgerHull(p, hullSlurry) {
  ctx.save();

  // Stern spud pole anchoring the dredger into the seabed
  ctx.fillStyle = '#334247';
  ctx.strokeStyle = '#192326';
  ctx.lineWidth = 2;
  ctx.fillRect(754, 248, 14, SEABED_Y - 238);
  ctx.strokeRect(754, 248, 14, SEABED_Y - 238);

  // Forward A-frame gantry & winch house
  ctx.strokeStyle = '#243236';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(492, 314);
  ctx.lineTo(GANTRY_TOP_X, GANTRY_TOP_Y);
  ctx.lineTo(548, 314);
  ctx.stroke();

  // Top sheave pulley on A-frame
  ctx.fillStyle = '#e8591c';
  ctx.strokeStyle = '#1a2427';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(GANTRY_TOP_X, GANTRY_TOP_Y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Winch drum on foredeck (rotates as cable pays out)
  const winchRot = smooth(0, 0.5, p) * Math.PI * 6;
  ctx.save();
  ctx.translate(534, 300);
  ctx.fillStyle = '#2d3b40';
  ctx.strokeStyle = '#151e21';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(winchRot);
  ctx.strokeStyle = '#d9e3e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(9, 0);
  ctx.moveTo(0, -9);
  ctx.lineTo(0, 9);
  ctx.stroke();
  ctx.restore();

  // Superstructure / deckhouse & wheelhouse
  ctx.fillStyle = '#f0eee8';
  ctx.strokeStyle = '#223034';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(574, 258, 142, 56, [4, 4, 0, 0]);
  ctx.fill();
  ctx.stroke();

  // Bridge windows
  ctx.fillStyle = '#2b4247';
  ctx.fillRect(584, 268, 34, 16);
  ctx.fillRect(626, 268, 34, 16);
  ctx.fillRect(668, 268, 34, 16);

  // Exhaust funnel in safety orange + charcoal cap
  ctx.fillStyle = '#e8591c';
  ctx.fillRect(718, 240, 22, 74);
  ctx.strokeRect(718, 240, 22, 74);
  ctx.fillStyle = '#233034';
  ctx.fillRect(716, 236, 26, 12);

  // Safety orange hull (side section)
  ctx.fillStyle = '#e8591c';
  ctx.strokeStyle = '#1c2629';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(462, 314);
  ctx.lineTo(784, 314);
  ctx.lineTo(774, 372);
  ctx.lineTo(482, 372);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark charcoal anti-fouling lower hull band
  ctx.fillStyle = '#222f33';
  ctx.beginPath();
  ctx.moveTo(475, 352);
  ctx.lineTo(777, 352);
  ctx.lineTo(774, 372);
  ctx.lineTo(482, 372);
  ctx.closePath();
  ctx.fill();

  // Cutaway pump room inside hull showing rust-brown dredge pump & riser pipe
  ctx.fillStyle = '#1d292d';
  ctx.strokeStyle = '#4f6469';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(520, 322, 168, 38, 4);
  ctx.fill();
  ctx.stroke();

  // Internal rust-brown pipe from bow trunnion through centrifugal pump to stern
  ctx.strokeStyle = '#8b4628';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(TRUNNION_X, TRUNNION_Y);
  ctx.lineTo(596, 342);
  ctx.lineTo(664, 318);
  ctx.lineTo(760, 318);
  ctx.stroke();

  // Cutaway slurry core inside hull pipe
  ctx.strokeStyle = hullSlurry > 0.1 ? '#d9a452' : '#435b5d';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(TRUNNION_X, TRUNNION_Y);
  ctx.lineTo(596, 342);
  ctx.lineTo(664, 318);
  ctx.lineTo(760, 318);
  ctx.stroke();

  // Centrifugal dredge pump housing
  ctx.fillStyle = '#8b4628';
  ctx.strokeStyle = '#2b160d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(602, 342, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Trunnion hinge pin
  ctx.fillStyle = '#f0eee8';
  ctx.strokeStyle = '#1b2629';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(TRUNNION_X, TRUNNION_Y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawDischargePipeAndPlume(p, dischargeSlurry) {
  const pts = getDischargePoints();

  ctx.save();
  // Floating safety-orange pontoon collars supporting the rust-brown pipe across the water
  [852, 926, 998].forEach((px) => {
    ctx.fillStyle = '#e8591c';
    ctx.strokeStyle = '#1e282b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(px - 16, WATER_Y - 5, 32, 16, 4);
    ctx.fill();
    ctx.stroke();
  });

  // Outer rust-brown discharge pipe
  ctx.strokeStyle = '#522513';
  ctx.lineWidth = 18;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  ctx.strokeStyle = '#8b4628';
  ctx.lineWidth = 14;
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  // Hollow/clear cutaway interior
  ctx.strokeStyle = '#465e60';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  // Flowing golden-ochre sand slurry filling the pipe progressively toward shore
  if (dischargeSlurry > 0.01) {
    const steps = 40;
    const maxStep = Math.max(1, Math.round(steps * dischargeSlurry));
    ctx.strokeStyle = '#d9a452';
    ctx.lineWidth = 7;
    ctx.beginPath();
    for (let i = 0; i <= maxStep; i++) {
      const pt = samplePolyline(pts, i / steps);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    // Animated slurry grain dashes inside the pipe
    ctx.strokeStyle = '#7b4d1d';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 10]);
    ctx.lineDashOffset = -p * 260;
    ctx.beginPath();
    for (let i = 0; i <= maxStep; i++) {
      const pt = samplePolyline(pts, i / steps);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Shore discharge plume arcing from the pipe mouth onto the sand embankment
  if (dischargeSlurry > 0.72) {
    const plumeT = smooth(0.72, 1.0, dischargeSlurry);
    const mouth = pts[pts.length - 1];

    // Main arcing slurry jet
    ctx.strokeStyle = '#d8a04c';
    ctx.lineWidth = 11 * plumeT;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mouth.x + 2, mouth.y);
    ctx.quadraticCurveTo(mouth.x + 52 * plumeT, mouth.y - 26 * plumeT, mouth.x + 98 * plumeT, 296);
    ctx.stroke();

    // Bright sand spray mist & droplets
    ctx.fillStyle = `rgba(222, 178, 104, ${0.85 * plumeT})`;
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const sx = mouth.x + 12 + t * 110 * plumeT;
      const sy = mouth.y - Math.sin(t * Math.PI) * 34 * plumeT + ((i * 17) % 15) - 6;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Shore plume label
    ctx.fillStyle = '#33281d';
    ctx.font = '600 11px "Inter Var", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('SHORE SLURRY PLUME', 1244, 240);
  }

  ctx.restore();
}

function updateReadouts(p, cutterY, flowRate) {
  const depthMeters = ((cutterY - WATER_Y) / (SEABED_Y - WATER_Y)) * MAX_DEPTH_M;

  if (depthMeters <= 0.1) {
    depthEl.textContent = 'CLEAR';
  } else {
    depthEl.textContent = `${Math.min(MAX_DEPTH_M, depthMeters).toFixed(1)} m`;
  }
  flowEl.textContent = `${flowRate.toFixed(1)} m³/s`;

  if (p < 0.25) {
    statusEl.textContent = 'Ladder hoisted clear above the waterline with the cutter head idle and discharge line dry.';
  } else if (p < 0.68) {
    statusEl.textContent = 'Winch paid out: cutter head seated on the seabed and spinning while the suction line primes.';
  } else {
    statusEl.textContent = 'Sand slurry climbs the rust-brown pipe to the shore plume while fine silt settles behind the ship.';
  }
}

function draw(p) {
  const clamped = clamp01(p);

  // Stage 1 (0.00 -> 0.48): winch pays out, ladder lowers from raised above water to seabed
  const lowerT = smooth(0.0, 0.46, clamped);
  const angle = lerp(ANGLE_RAISED, ANGLE_BED, lowerT);
  const cutterX = TRUNNION_X - Math.cos(angle) * LADDER_LENGTH;
  const cutterY = TRUNNION_Y - Math.sin(angle) * LADDER_LENGTH;

  // Stage 2 (0.50 -> 1.00): slurry fills ladder pipe, hull pump, then floating discharge pipe to shore
  // Keep pipe completely clear at p = 0.50!
  const ladderSlurry = smooth(0.54, 0.72, clamped);
  const hullSlurry = smooth(0.66, 0.78, clamped);
  const dischargeSlurry = smooth(0.70, 0.96, clamped);
  const flowRate = MAX_FLOW_M3S * smooth(0.58, 0.96, clamped);

  ctx.save();
  ctx.scale(dpr, dpr);

  ctx.fillStyle = '#d8e1df';
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(width / VW, height / VH);
  const ox = (width - VW * scale) * 0.5;
  const oy = (height - VH * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawEnvironment(clamped, cutterX, cutterY, dischargeSlurry);
  drawLadderAndCutter(clamped, angle, cutterX, cutterY, ladderSlurry);
  drawDischargePipeAndPlume(clamped, dischargeSlurry);
  drawDredgerHull(clamped, hullSlurry);

  ctx.restore();
  updateReadouts(clamped, cutterY, flowRate);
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
