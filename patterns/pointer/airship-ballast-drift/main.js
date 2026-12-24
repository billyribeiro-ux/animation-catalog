const canvas = document.getElementById('scene');
const stage = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const hudAlt = document.getElementById('hud-alt');
const hudBags = document.getElementById('hud-bags');
const hudPitch = document.getElementById('hud-pitch');
const reloadBtn = document.getElementById('reload-btn');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tunable knobs
const driftEase = 1.6;
const swayFreq = 12.5;
const ballastLift = 198;

const W = 1280;
const H = 720;
const MAX_BAGS = 6;
const BASE_Y = 416;

let viewScale = 1;
let offsetX = 0;
let offsetY = 0;

function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  const cw = Math.max(1, window.innerWidth);
  const ch = Math.max(1, window.innerHeight);
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  viewScale = Math.max(cw / W, ch / H);
  offsetX = (cw - W * viewScale) * 0.5;
  offsetY = (ch - H * viewScale) * 0.5;
}

window.addEventListener('resize', resize);
resize();

// Cirrus cloud wisps (deterministic)
const clouds = [
  { x: 180, y: 158, w: 310, h: 18, speed: 6 },
  { x: 820, y: 112, w: 360, h: 14, speed: 4.5 },
  { x: 520, y: 268, w: 280, h: 12, speed: 5.2 },
  { x: 1080, y: 312, w: 240, h: 15, speed: 3.8 },
  { x: 60, y: 342, w: 210, h: 11, speed: 4.0 },
];

// Chimney smoke puffs
const smoke = [];
for (let i = 0; i < 18; i++) {
  smoke.push({
    originX: i % 3 === 0 ? 316 : i % 3 === 1 ? 824 : 1094,
    originY: i % 3 === 0 ? 556 : i % 3 === 1 ? 548 : 562,
    phase: (i / 18) * 10,
    drift: 0.6 + (i % 4) * 0.14,
  });
}

// Airship state
const ship = {
  x: 696,
  y: BASE_Y,
  vx: 0,
  vy: 0,
  tx: 696,
  ty: BASE_Y,
  pitch: 0,
  swayAngle: 0,
  swayVel: 0,
  propAngle: 0,
  bagsRemaining: MAX_BAGS,
  buoyancyOffset: 0,
  lastDropTime: -10,
};

const fallingBags = [];
const dust = [];

let time = 0;
let lastHudAlt = -1;
let lastHudBags = -1;
let lastHudPitch = '';

function clientToWorld(cx, cy) {
  return {
    x: (cx - offsetX) / viewScale,
    y: (cy - offsetY) / viewScale,
  };
}

function reloadBallast() {
  ship.bagsRemaining = MAX_BAGS;
  ship.buoyancyOffset = 0;
  ship.ty = BASE_Y;
  ship.tx = 696;
  fallingBags.length = 0;
  dust.length = 0;
}

reloadBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  reloadBallast();
});

stage.addEventListener('pointermove', (e) => {
  const p = clientToWorld(e.clientX, e.clientY);
  ship.tx = Math.max(430, Math.min(930, p.x));
  const desiredBase = Math.max(220, Math.min(415, p.y));
  ship.ty = Math.max(198, desiredBase - ship.buoyancyOffset);
});

stage.addEventListener('click', (e) => {
  if (e.target === reloadBtn) return;
  if (ship.bagsRemaining <= 0) {
    reloadBallast();
    return;
  }

  // Jettison one canvas sandbag from the forward gondola rail
  const bagIndex = MAX_BAGS - ship.bagsRemaining;
  const localRailX = 48 - bagIndex * 18;
  const spawnX = ship.x + localRailX + Math.sin(ship.swayAngle) * 102;
  const spawnY = ship.y + 124;

  fallingBags.push({
    x: spawnX,
    y: spawnY,
    vx: ship.vx * 0.25 - 12 + (bagIndex % 2) * 10,
    vy: 18,
    rot: 0.12,
    vr: (bagIndex % 2 === 0 ? 1 : -1) * 1.9,
    age: 0,
    landed: false,
  });

  // Burst of soft golden ballast sand dust right below rail
  for (let i = 0; i < 12; i++) {
    dust.push({
      x: spawnX + (Math.random() - 0.5) * 14,
      y: spawnY + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 42,
      vy: 12 + Math.random() * 34,
      r: 3.5 + Math.random() * 5,
      alpha: 0.42,
      life: 0.72 + Math.random() * 0.42,
      age: 0,
    });
  }

  ship.bagsRemaining -= 1;
  ship.lastDropTime = time;

  // Immediate dramatic buoyant lift!
  ship.buoyancyOffset = Math.min(220, ship.buoyancyOffset + (ballastLift - bagIndex * 18));
  ship.ty = Math.max(192, BASE_Y - ship.buoyancyOffset);
  ship.tx = Math.max(ship.tx, 718); // drift slightly clear of upper-left headline while climbing
  ship.vy -= 115; // lively initial upward heave when bag cuts loose
  ship.swayVel += 0.42; // crisp recoil sway on gondola
});

function drawSky() {
  const sky = ctx.createLinearGradient(0, 0, 0, 610);
  sky.addColorStop(0, '#5f8eb2');
  sky.addColorStop(0.38, '#8fb4cf');
  sky.addColorStop(0.76, '#c9d7de');
  sky.addColorStop(1, '#f0e4ce');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Soft golden afternoon sun glow on right horizon
  const sun = ctx.createRadialGradient(1040, 520, 20, 1040, 520, 480);
  sun.addColorStop(0, 'rgba(255, 244, 212, 0.72)');
  sun.addColorStop(0.42, 'rgba(248, 224, 178, 0.28)');
  sun.addColorStop(1, 'rgba(248, 224, 178, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);

  // High-altitude clean cirrus streaks
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const cx = ((c.x + time * c.speed) % (W + 460)) - 230;
    const g = ctx.createLinearGradient(cx - c.w * 0.5, c.y, cx + c.w * 0.5, c.y);
    g.addColorStop(0, 'rgba(255, 250, 240, 0)');
    g.addColorStop(0.3, 'rgba(255, 250, 240, 0.34)');
    g.addColorStop(0.7, 'rgba(255, 250, 240, 0.28)');
    g.addColorStop(1, 'rgba(255, 250, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRooftops() {
  // Distant hazy ridge/town layer
  ctx.fillStyle = '#90a6b8';
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.lineTo(0, 594);
  ctx.lineTo(90, 594);
  ctx.lineTo(135, 570);
  ctx.lineTo(185, 594);
  ctx.lineTo(360, 590);
  ctx.lineTo(420, 558);
  ctx.lineTo(475, 592);
  ctx.lineTo(665, 592);
  ctx.lineTo(712, 566);
  ctx.lineTo(758, 592);
  ctx.lineTo(960, 588);
  ctx.lineTo(1040, 566);
  ctx.lineTo(1110, 592);
  ctx.lineTo(W, 586);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Gentle drifting chimney smoke curls
  for (let i = 0; i < smoke.length; i++) {
    const s = smoke[i];
    const t = ((time * s.drift + s.phase) % 6) / 6;
    const sx = s.originX + t * 44 + Math.sin(time + s.phase) * 4;
    const sy = s.originY - t * 46;
    const sr = 5 + t * 14;
    ctx.fillStyle = `rgba(244, 240, 232, ${(1 - t) * 0.34})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Primary European slate-and-terracotta rooftop blocks
  const buildings = [
    // x, w, roofTop, wallTop, wallColor, roofColor, mansard
    [0, 148, 590, 628, '#3d5164', '#2a3c4c', true],
    [138, 126, 610, 640, '#4f5968', '#7e4b3d', false],
    [252, 162, 574, 618, '#36485a', '#243545', true],
    [404, 114, 608, 636, '#5a6370', '#314456', false],
    [508, 140, 586, 622, '#3d4f62', '#8a5242', true],
    [640, 128, 602, 632, '#4a5869', '#2b3e50', false],
    [760, 148, 568, 612, '#324455', '#213242', true],
    [898, 126, 598, 630, '#555d68', '#7b493c', false],
    [1014, 152, 582, 620, '#3a4d5f', '#28394a', true],
    [1156, 124, 606, 636, '#485566', '#834f40', false],
  ];

  // Copper church spire offset cleanly to left side so airship gondola never crosses it
  ctx.save();
  ctx.fillStyle = '#334657';
  ctx.fillRect(424, 536, 46, 110);
  // Verdigris copper dome & steeple
  ctx.fillStyle = '#5f8b85';
  ctx.beginPath();
  ctx.moveTo(420, 536);
  ctx.quadraticCurveTo(447, 502, 474, 536);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#476b66';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(447, 514);
  ctx.lineTo(447, 468);
  ctx.stroke();
  ctx.fillStyle = '#c89e4b';
  ctx.beginPath();
  ctx.arc(447, 467, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (let i = 0; i < buildings.length; i++) {
    const [bx, bw, rTop, wTop, wallCol, roofCol, mansard] = buildings[i];
    // Roof shape
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    if (mansard) {
      ctx.moveTo(bx - 4, wTop);
      ctx.lineTo(bx + 16, rTop);
      ctx.lineTo(bx + bw - 16, rTop);
      ctx.lineTo(bx + bw + 4, wTop);
    } else {
      ctx.moveTo(bx - 4, wTop);
      ctx.lineTo(bx + bw * 0.5, rTop);
      ctx.lineTo(bx + bw + 4, wTop);
    }
    ctx.closePath();
    ctx.fill();

    // Facade wall
    ctx.fillStyle = wallCol;
    ctx.fillRect(bx, wTop, bw, H - wTop);

    // Subtle stone cornice line
    ctx.fillStyle = 'rgba(235, 226, 206, 0.25)';
    ctx.fillRect(bx - 3, wTop - 2, bw + 6, 4);

    // Dormer or lit attic windows
    const winCols = Math.max(2, Math.floor((bw - 24) / 30));
    for (let c = 0; c < winCols; c++) {
      const wx = bx + 18 + c * 28;
      const lit = (i + c) % 3 !== 0;
      ctx.fillStyle = lit ? 'rgba(255, 219, 146, 0.72)' : 'rgba(26, 38, 50, 0.6)';
      ctx.fillRect(wx, wTop + 16, 12, 18);
      if (wTop + 56 < H) {
        ctx.fillStyle = (i + c) % 4 === 0 ? 'rgba(255, 210, 130, 0.56)' : 'rgba(22, 34, 46, 0.65)';
        ctx.fillRect(wx, wTop + 50, 12, 18);
      }
    }
  }

  // Chimneys for smoke origins
  ctx.fillStyle = '#253545';
  ctx.fillRect(306, 558, 18, 26);
  ctx.fillRect(814, 550, 18, 26);
  ctx.fillRect(1084, 564, 18, 26);
  ctx.fillStyle = '#804c3e';
  ctx.fillRect(304, 555, 22, 5);
  ctx.fillRect(812, 547, 22, 5);
  ctx.fillRect(1082, 561, 22, 5);
}

function drawFallingBagsAndDust() {
  // Golden sand dust plume
  for (let i = 0; i < dust.length; i++) {
    const d = dust[i];
    const t = d.age / d.life;
    ctx.fillStyle = `rgba(218, 182, 108, ${d.alpha * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * (0.8 + t * 1.6), 0, Math.PI * 2);
    ctx.fill();
  }

  // Tumbling canvas sandbags
  for (let i = 0; i < fallingBags.length; i++) {
    const b = fallingBags[i];
    if (b.landed) continue;

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);

    // Subtle trail ribbon behind tumbling bag
    ctx.strokeStyle = 'rgba(232, 204, 138, 0.55)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -48);
    ctx.stroke();

    // Rounded canvas sandbag pouch
    ctx.fillStyle = '#c8aa74';
    ctx.strokeStyle = '#6c5634';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 2, 11.5, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tied neck & brass grommet rope
    ctx.fillStyle = '#a88a56';
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.lineTo(6, -10);
    ctx.lineTo(8, -16);
    ctx.lineTo(-8, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a4326';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -10);
    ctx.lineTo(7, -10);
    ctx.stroke();

    ctx.restore();
  }
}

function drawAirship() {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.pitch);

  // Subtle shadow offset on hull underside + envelope dimensions
  const rx = 258;
  const ry = 88;

  // Far horizontal tail fin (behind envelope)
  ctx.fillStyle = '#c5b89c';
  ctx.strokeStyle = '#7b6c52';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-175, -18);
  ctx.lineTo(-266, -42);
  ctx.lineTo(-258, -12);
  ctx.lineTo(-190, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper vertical tail fin
  const topFin = ctx.createLinearGradient(-260, -106, -168, -28);
  topFin.addColorStop(0, '#eee4cf');
  topFin.addColorStop(1, '#c8b99b');
  ctx.fillStyle = topFin;
  ctx.beginPath();
  ctx.moveTo(-148, -68);
  ctx.lineTo(-254, -108);
  ctx.lineTo(-264, -36);
  ctx.lineTo(-192, -32);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7d6e53';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Vermilion tail stripe
  ctx.fillStyle = '#b94432';
  ctx.beginPath();
  ctx.moveTo(-212, -92);
  ctx.lineTo(-234, -100);
  ctx.lineTo(-244, -38);
  ctx.lineTo(-222, -36);
  ctx.closePath();
  ctx.fill();

  // Lower vertical tail fin
  ctx.fillStyle = '#b6a789';
  ctx.beginPath();
  ctx.moveTo(-148, 66);
  ctx.lineTo(-250, 98);
  ctx.lineTo(-260, 32);
  ctx.lineTo(-192, 28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6f6148';
  ctx.stroke();

  // Main rigid cream-canvas envelope
  const hull = ctx.createLinearGradient(0, -ry, 0, ry);
  hull.addColorStop(0, '#fbf6eb');
  hull.addColorStop(0.28, '#f0e6d2');
  hull.addColorStop(0.62, '#d5c7ab');
  hull.addColorStop(0.86, '#ab9d81');
  hull.addColorStop(1, '#8c8067');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Longitudinal canvas gore rib shading (clipped to envelope)
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.strokeStyle = 'rgba(116, 98, 70, 0.24)';
  ctx.lineWidth = 1.4;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.99, Math.abs(i) * 24 + 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Transverse structural bulkhead rings
  for (let x = -210; x <= 210; x += 46) {
    ctx.strokeStyle = 'rgba(124, 106, 78, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, 0, 14, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Editorial navy & vermilion livery stripe along flank
  ctx.fillStyle = '#20384f';
  ctx.fillRect(-rx, 10, rx * 2, 12);
  ctx.fillStyle = '#be4633';
  ctx.fillRect(-rx, 24, rx * 2, 5);
  ctx.fillStyle = '#d4a652';
  ctx.fillRect(-rx, 6, rx * 2, 2.5);

  // Subtle brass nose cone cap
  const nose = ctx.createLinearGradient(206, -34, 258, 34);
  nose.addColorStop(0, '#f0d08a');
  nose.addColorStop(0.5, '#b88a3e');
  nose.addColorStop(1, '#6f4e1d');
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.ellipse(250, 0, 34, 52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Registration stencil on canvas flank
  ctx.fillStyle = 'rgba(32, 56, 79, 0.85)';
  ctx.font = '700 22px "Mona Sans Var", system-ui, sans-serif';
  ctx.fillText('N-04', 92, -6);

  ctx.restore();

  // Envelope perimeter ink outline
  ctx.strokeStyle = 'rgba(92, 76, 54, 0.52)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Brass mooring spike on prow
  ctx.strokeStyle = '#8b662b';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(286, 0);
  ctx.stroke();
  ctx.fillStyle = '#f3d28b';
  ctx.beginPath();
  ctx.arc(287, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Near horizontal stabilizer fin
  ctx.fillStyle = '#dfd3ba';
  ctx.strokeStyle = '#75644a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-162, 10);
  ctx.lineTo(-270, 26);
  ctx.lineTo(-266, 0);
  ctx.lineTo(-184, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Underslung swaying mahogany-and-brass gondola (pendulum hinge at keel)
  ctx.save();
  ctx.translate(6, 82);
  ctx.rotate(ship.swayAngle);

  // Suspension rigging cables
  ctx.strokeStyle = 'rgba(62, 52, 38, 0.62)';
  ctx.lineWidth = 1.25;
  const cables = [
    [-64, -6, -50, 28],
    [-28, -2, -26, 28],
    [16, -2, 18, 28],
    [54, -4, 48, 28],
    [-76, -8, -38, 28],
    [70, -6, 36, 28],
  ];
  for (let i = 0; i < cables.length; i++) {
    const c = cables[i];
    ctx.beginPath();
    ctx.moveTo(c[0], c[1]);
    ctx.lineTo(c[2], c[3]);
    ctx.stroke();
  }

  // Mahogany cabin hull
  const cab = ctx.createLinearGradient(0, 26, 0, 58);
  cab.addColorStop(0, '#6e472b');
  cab.addColorStop(0.55, '#4b2d1b');
  cab.addColorStop(1, '#2b190f');
  ctx.fillStyle = cab;
  ctx.beginPath();
  ctx.moveTo(-58, 28);
  ctx.lineTo(62, 28);
  ctx.quadraticCurveTo(80, 38, 66, 54);
  ctx.lineTo(-48, 56);
  ctx.quadraticCurveTo(-72, 46, -58, 28);
  ctx.closePath();
  ctx.fill();

  // Brass upper trim band
  ctx.strokeStyle = '#d4a652';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-58, 29);
  ctx.lineTo(62, 29);
  ctx.stroke();

  // Warm lit arched observation windows
  for (let wx = -42; wx <= 44; wx += 17) {
    ctx.fillStyle = '#f8d78e';
    ctx.beginPath();
    ctx.roundRect(wx, 34, 11, 11, [4, 4, 1, 1]);
    ctx.fill();
    ctx.strokeStyle = '#c99b49';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Aft spinning brass propeller blur disc
  ctx.save();
  ctx.translate(-68, 42);
  ctx.strokeStyle = 'rgba(220, 186, 112, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 4, 18, 0, 0, Math.PI * 2);
  ctx.stroke();
  const bladeH = 16 * Math.sin(ship.propAngle);
  ctx.strokeStyle = '#8b662b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -bladeH);
  ctx.lineTo(0, bladeH);
  ctx.stroke();
  ctx.restore();

  // Hanging canvas sandbags strapped along the outer rail
  for (let i = 0; i < ship.bagsRemaining; i++) {
    const bx = 42 - i * 18;
    const by = 58;
    const bagSway = Math.sin(time * 3.1 + i * 0.7) * 0.08 - ship.swayAngle * 0.5;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(bagSway);
    ctx.strokeStyle = '#4e3c24';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 3);
    ctx.stroke();
    ctx.fillStyle = '#cbb079';
    ctx.strokeStyle = '#6f5935';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 9, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // end gondola
  ctx.restore(); // end airship
}

function updateHud() {
  const alt = Math.max(40, Math.round((560 - ship.y) * 0.92));
  if (alt !== lastHudAlt) {
    hudAlt.textContent = `${alt} ft`;
    lastHudAlt = alt;
  }
  if (ship.bagsRemaining !== lastHudBags) {
    hudBags.textContent = `${ship.bagsRemaining} / ${MAX_BAGS}`;
    lastHudBags = ship.bagsRemaining;
  }
  // Display nose-up pitch positively
  const pitchDeg = (-ship.pitch * 180) / Math.PI;
  const pitchStr = `${pitchDeg >= 0 ? '+' : ''}${pitchDeg.toFixed(1)}°`;
  if (pitchStr !== lastHudPitch) {
    hudPitch.textContent = pitchStr;
    lastHudPitch = pitchStr;
  }
}

function update(dt) {
  time += dt;
  ship.propAngle += dt * 24;

  // Gentle ambient idle bobbing
  const bob = Math.sin(time * 1.1) * 5;
  const targetY = ship.ty + bob;

  // Immense slow buoyant mass spring dynamics
  const k = driftEase;
  const ax = (ship.tx - ship.x) * k * k;
  const ay = (targetY - ship.y) * (k * 1.08) * (k * 1.08);
  const dampX = 1.95 * k;
  const dampY = 1.65 * k;
  ship.vx += (ax - ship.vx * dampX) * dt;
  ship.vy += (ay - ship.vy * dampY) * dt;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Nose dips into downward dives and lifts gently during buoyant climbs
  const climbPitch = Math.max(-0.18, Math.min(0.2, ship.vy * 0.00105));
  const turnDip = Math.max(-0.07, Math.min(0.07, ship.vx * 0.00025));
  const desiredPitch = climbPitch + turnDip;
  ship.pitch += (desiredPitch - ship.pitch) * Math.min(1, dt * 3.8);

  // Gondola pendulum sway driven by horizontal acceleration
  const swayTorque = -ax * 0.0011 - Math.sin(ship.swayAngle) * swayFreq - ship.swayVel * 2.2;
  ship.swayVel += swayTorque * dt;
  ship.swayAngle += ship.swayVel * dt;

  // Update falling sandbags
  for (let i = 0; i < fallingBags.length; i++) {
    const b = fallingBags[i];
    if (b.landed) continue;
    b.age += dt;
    b.vy += 120 * dt; // poised drop speed so bag reads clearly mid-air in sky gap
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += b.vr * dt;

    // Emit delicate dissipating golden sand dust trail while falling
    if (Math.random() < 0.72 && dust.length < 95) {
      dust.push({
        x: b.x + (Math.random() - 0.5) * 10,
        y: b.y - 12,
        vx: -b.vx * 0.25 + (Math.random() - 0.5) * 26,
        vy: -6 + Math.random() * 14,
        r: 3 + Math.random() * 4.5,
        alpha: 0.36,
        life: 0.72 + Math.random() * 0.38,
        age: 0,
      });
    }

    if (b.y > 700) {
      b.landed = true;
    }
  }

  // Update sand dust particles
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= 0.96;
    d.vy *= 0.96;
    if (d.age >= d.life) dust.splice(i, 1);
  }

  updateHud();
}

function render() {
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  ctx.clearRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(viewScale, viewScale);

  drawSky();
  drawFallingBagsAndDust();
  drawRooftops();
  drawAirship();

  ctx.restore();
}

// Wait — draw falling sandbags & dust AFTER rooftops only when near/above? Actually drawing sandbags behind foreground roofs looks grounded when dropping behind skyline!
// Even better: override render order so sandbags pop clearly against the roofs AND sky!
function renderLayered() {
  const cw = window.innerWidth;
  const ch = window.innerHeight;
  ctx.clearRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(viewScale, viewScale);

  drawSky();
  drawRooftops();
  drawFallingBagsAndDust();
  drawAirship();

  ctx.restore();
}

if (reducedMotion) {
  ship.x = 716;
  ship.y = 310;
  ship.pitch = -0.07;
  ship.bagsRemaining = 5;
  hudAlt.textContent = '230 ft';
  hudBags.textContent = '5 / 6';
  hudPitch.textContent = '+4.0°';
  renderLayered();
  window.addEventListener('resize', renderLayered);
} else {
  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
    prev = now;
    update(dt);
    renderLayered();
    requestAnimationFrame(frame);
  }
  renderLayered();
  requestAnimationFrame(frame);
}
