/**
 * EV charge-session handshake, drawn on canvas as a pure function of a loop clock.
 * Stages: docked idle, plug flight out of its coiled cable, seated handshake with a
 * breathing amber LED and a click, then charging with a green flow running the whole
 * cable and a climbing kWh meter, before the plug returns to its dock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 10.4;         // seconds in one full session loop
const READY_END = 0.8;     // the plug leaves its dock
const SEAT_T = 2.3;        // the plug seats in the socket (click)
const HANDSHAKE_END = 3.6; // charging starts
const UNPLUG_T = 8.4;      // the plug starts back to the dock
const RETURN_END = 9.6;    // docked again, session complete
const KWH_RATE = 0.9;      // session kWh added per second while charging
const FLOW_SPEED = 150;    // px per second of the green flow along the cable
// ---------------------------------------------------------------------------------------------

const DESIGN_W = 730;
const DESIGN_H = 700;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const card = document.querySelector('.card');
const chipEls = {
  pilot: document.querySelector('[data-chip="pilot"]'),
  hand: document.querySelector('[data-chip="hand"]'),
  charge: document.querySelector('[data-chip="charge"]'),
};
const kwhEl = document.querySelector('[data-kwh]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let ox = 0;
let oy = 0;
let s = 1;
let chipKey = null;
let kwhText = '';

// Scene geometry, in a 730x700 design space scaled to sit beside the copy card.
const GY = 676;                                   // floor line
const PARK_NOSE = [300, 388];                     // plug nose while docked at the wallbox flank
const BEZ_CTRL = [340, 610];                      // flight path control point
const SEAT_NOSE = [468, 500];                     // plug nose when seated in the socket
const CABLE_EXIT = [206, 440];                    // where the coil hands the cable off
const LED_POS = [208, 116];                       // wallbox LED strip centre
const COLLAR = [-52, 0];                          // plug space: ring where barrel meets grip
const GRIP_OUT = [-96, 44];                       // plug space: cable meets the grip butt

// The copy card is fixed CSS (4.5vw left, 442px wide; a compact band under 700px), so the
// scene offset is derived from the viewport size itself and refreshed every frame.
function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  const pw = Math.round(W * DPR);
  const ph = Math.round(H * DPR);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (W < 700) {
    s = Math.max(0.14, Math.min((W - 16) / DESIGN_W, (H - 290) / DESIGN_H));
    ox = Math.max(8, (W - DESIGN_W * s) / 2);
    oy = Math.max(190, H - 10 - GY * s);
  } else {
    ox = Math.min(W * 0.045 + 470, W * 0.52);
    s = Math.max(0.2, Math.min((W - ox - 10) / DESIGN_W, (H - 30) / DESIGN_H, 1.5));
    oy = H - 14 - GY * s;
  }
}

const easeInOut = (p) => {
  const c = Math.min(1, Math.max(0, p));
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
};

function stage(t) {
  if (t < READY_END || t >= RETURN_END) return 'idle';
  if (t < SEAT_T) return 'flight';
  if (t < HANDSHAKE_END) return 'hand';
  if (t < UNPLUG_T) return 'charge';
  return 'return';
}

function kwh(t) {
  if (t < HANDSHAKE_END) return 0;
  if (t <= UNPLUG_T) return (t - HANDSHAKE_END) * KWH_RATE;
  return (UNPLUG_T - HANDSHAKE_END) * KWH_RATE;
}

function bez(u) {
  const a = (1 - u) * (1 - u);
  const b = 2 * u * (1 - u);
  const c = u * u;
  return [
    a * PARK_NOSE[0] + b * BEZ_CTRL[0] + c * SEAT_NOSE[0],
    a * PARK_NOSE[1] + b * BEZ_CTRL[1] + c * SEAT_NOSE[1],
  ];
}

function bezd(u) {
  return [
    2 * (1 - u) * (BEZ_CTRL[0] - PARK_NOSE[0]) + 2 * u * (SEAT_NOSE[0] - BEZ_CTRL[0]),
    2 * (1 - u) * (BEZ_CTRL[1] - PARK_NOSE[1]) + 2 * u * (SEAT_NOSE[1] - BEZ_CTRL[1]),
  ];
}

function plugPose(t, st) {
  if (st === 'flight') {
    const u = easeInOut((t - READY_END) / (SEAT_T - READY_END));
    const p = bez(u);
    const d = bezd(u);
    return { p, a: Math.atan2(d[1], d[0]) };
  }
  if (st === 'hand' || st === 'charge') return { p: SEAT_NOSE, a: 0.06 };
  if (st === 'return') {
    const u = 1 - easeInOut((t - UNPLUG_T) / (RETURN_END - UNPLUG_T));
    const p = bez(u);
    const d = bezd(u);
    return { p, a: Math.atan2(d[1], d[0]) };
  }
  return { p: PARK_NOSE, a: 1.36 };
}

// a plug-space point turned into world space for the current pose
function plugPoint(pose, off) {
  const c = Math.cos(pose.a);
  const sn = Math.sin(pose.a);
  return [
    pose.p[0] + off[0] * c - off[1] * sn,
    pose.p[1] + off[0] * sn + off[1] * c,
  ];
}

function ledState(t, st) {
  if (st === 'hand') {
    const b = 0.5 + 0.5 * Math.sin(((t - SEAT_T) / 1.1) * Math.PI * 2);
    return { c: '255,180,84', a: 0.45 + 0.55 * b };
  }
  if (st === 'charge') {
    const b = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 0.9);
    return { c: '70,215,140', a: 0.75 + 0.25 * b };
  }
  if (st === 'flight') return { c: '255,180,84', a: 0.3 };
  if (st === 'return') return { c: '230,236,242', a: 0.6 };
  return { c: '120,130,142', a: 0.35 };
}

function displayLines(st, kwhV) {
  const k = `${kwhV.toFixed(1)} KWH`;
  if (st === 'idle') return [['READY', '#46d78c'], ['AC 32A · 50HZ', '#6b7683'], [k, '#6b7683']];
  if (st === 'flight') return [['CONNECTING', '#ffb454'], ['SLAC · CP B2', '#6b7683'], [k, '#6b7683']];
  if (st === 'hand') return [['HANDSHAKE', '#ffb454'], ['CP 9% · PP OK', '#6b7683'], [k, '#6b7683']];
  if (st === 'charge') return [['CHARGING', '#46d78c'], ['32 A · 240 V', '#6b7683'], [k, '#dfe5ec']];
  return [['COMPLETE', '#dfe5ec'], ['SESSION END', '#6b7683'], [k, '#6b7683']];
}

function blob(x, y, r, rgb, alpha) {
  if (alpha <= 0.004) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function dot(x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function cablePath(tailX, tailY) {
  const p = new Path2D();
  // lead from the wallbox underside into the coil
  p.moveTo(150, 330);
  p.quadraticCurveTo(150, 372, 168, 398);
  // the coil itself
  for (let i = 0; i < 4; i++) {
    p.moveTo(208, 410 + i * 28);
    p.ellipse(168, 410 + i * 28, 40, 13, 0, -0.2, Math.PI * 2 + 0.2);
  }
  // free run from the coil to the plug grip
  p.moveTo(CABLE_EXIT[0], CABLE_EXIT[1]);
  const dist = Math.hypot(tailX - CABLE_EXIT[0], tailY - CABLE_EXIT[1]);
  const cx = (CABLE_EXIT[0] + tailX) / 2 + 12;
  const cy = (CABLE_EXIT[1] + tailY) / 2 + 26 + dist * 0.07;
  p.quadraticCurveTo(cx, cy, tailX, tailY);
  return p;
}

function drawPlug(x, y, a, led) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  // pistol grip, angled down and back from the barrel
  ctx.save();
  ctx.translate(-62, 10);
  ctx.rotate(2.38);
  ctx.fillStyle = '#2e3742';
  ctx.beginPath();
  ctx.roundRect(-6, -16, 62, 32, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  // strain relief where the cable enters the grip butt
  ctx.fillStyle = '#232b34';
  ctx.beginPath();
  ctx.roundRect(-112, 32, 18, 24, 8);
  ctx.fill();
  // barrel body
  ctx.fillStyle = '#3d4653';
  ctx.beginPath();
  ctx.roundRect(-62, -24, 76, 48, 13);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // collar seam between barrel and grip
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(-68, -24, 7, 48);
  // nose cone with the pin face
  ctx.fillStyle = '#2a323d';
  ctx.beginPath();
  ctx.roundRect(8, -15, 18, 30, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  dot(20, -8, 4, '#07090d');
  dot(20, 8, 4, '#07090d');
  dot(24.5, 0, 3.5, '#07090d');
  if (led.a > 0.05) {
    blob(-52, 0, 42, led.c, led.a * 0.6);
  }
  ctx.restore();
}

function drawCar(charging, pulse) {
  // ground shadow and faint floor reflection
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(600, 682, 300, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  const refl = ctx.createLinearGradient(0, 676, 0, 736);
  refl.addColorStop(0, 'rgba(120,140,165,0.10)');
  refl.addColorStop(1, 'rgba(120,140,165,0)');
  ctx.fillStyle = refl;
  ctx.fillRect(380, 676, 560, 60);

  const body = ctx.createLinearGradient(0, 380, 0, 640);
  body.addColorStop(0, '#4d5560');
  body.addColorStop(1, '#2f353e');
  ctx.beginPath();
  ctx.moveTo(428, 618);
  ctx.lineTo(423, 548);
  ctx.quadraticCurveTo(425, 522, 452, 513);
  ctx.quadraticCurveTo(480, 504, 508, 499);
  ctx.quadraticCurveTo(526, 420, 586, 386);
  ctx.lineTo(660, 382);
  ctx.quadraticCurveTo(724, 386, 766, 448);
  ctx.quadraticCurveTo(798, 470, 850, 486);
  ctx.quadraticCurveTo(906, 502, 914, 532);
  ctx.lineTo(912, 592);
  ctx.lineTo(880, 618);
  ctx.lineTo(808, 618);
  ctx.arc(752, 618, 56, 0, Math.PI, true);
  ctx.lineTo(580, 618);
  ctx.arc(524, 618, 56, 0, Math.PI, true);
  ctx.lineTo(428, 618);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // roof highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(508, 499);
  ctx.quadraticCurveTo(526, 420, 586, 386);
  ctx.lineTo(660, 382);
  ctx.quadraticCurveTo(724, 386, 766, 448);
  ctx.stroke();

  // glass band with a pillar
  ctx.fillStyle = '#1a2029';
  ctx.beginPath();
  ctx.moveTo(538, 402);
  ctx.lineTo(654, 394);
  ctx.lineTo(714, 446);
  ctx.lineTo(538, 450);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a424d';
  ctx.fillRect(646, 396, 9, 52);

  // door seams and handles
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(600, 456);
  ctx.lineTo(600, 610);
  ctx.moveTo(716, 470);
  ctx.lineTo(716, 610);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.roundRect(612, 512, 26, 7, 3.5);
  ctx.roundRect(728, 512, 26, 7, 3.5);
  ctx.fill();

  // wheels
  for (const wx of [524, 752]) {
    dot(wx, 626, 50, '#10131a');
    ctx.strokeStyle = '#262c35';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx, 626, 50, 0, Math.PI * 2);
    ctx.stroke();
    dot(wx, 626, 26, '#46505d');
    ctx.strokeStyle = '#232a33';
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5 + 0.4;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(ang) * 7, 626 + Math.sin(ang) * 7);
      ctx.lineTo(wx + Math.cos(ang) * 19, 626 + Math.sin(ang) * 19);
      ctx.stroke();
    }
    dot(wx, 626, 6, '#5a6470');
  }

  // charge port recess on the rear quarter
  ctx.fillStyle = '#12161d';
  ctx.beginPath();
  ctx.roundRect(456, 470, 56, 48, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();
  dot(484, 484, 4, '#06080c');
  dot(484, 506, 4, '#06080c');
  dot(496, 495, 5, '#06080c');

  // open flap
  ctx.save();
  ctx.translate(456, 470);
  ctx.rotate(-1.3);
  ctx.fillStyle = '#3a424d';
  ctx.fillRect(0, -6, 56, 6);
  ctx.restore();

  // port indicator LED
  if (st0 === 'hand' || charging) {
    const c = charging ? '70,215,140' : '255,180,84';
    const a = charging ? 0.5 + 0.5 * pulse : 0.3 + 0.5 * pulse;
    blob(450, 460, 44, c, a * 0.8);
    dot(450, 460, 5, `rgba(${c},${Math.min(1, a + 0.3)})`);
  }
}

let st0 = 'idle';

function draw(t) {
  const st = stage(t);
  st0 = st;
  const kwhV = kwh(t);
  const led = ledState(t, st);
  const pose = plugPose(t, st);
  const breathing = 0.5 + 0.5 * Math.sin(t * Math.PI * 2);

  // the scene lives in a 730x700 design space, scaled to sit right of the copy card
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);

  // backdrop: garage wall and floor
  const wall = ctx.createLinearGradient(0, -80, 0, GY);
  wall.addColorStop(0, '#181d25');
  wall.addColorStop(1, '#11151b');
  ctx.fillStyle = wall;
  ctx.fillRect(-4000, -4000, 9000, GY + 4000);
  ctx.fillStyle = '#0b0e12';
  ctx.fillRect(-4000, GY, 9000, 3000);
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.fillRect(-4000, GY, 9000, 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const sx = -20 + i * 215;
    ctx.beginPath();
    ctx.moveTo(sx, -400);
    ctx.lineTo(sx, GY);
    ctx.stroke();
  }

  // dock bracket on the wallbox flank
  ctx.fillStyle = '#3a424d';
  ctx.fillRect(226, 292, 16, 10);
  ctx.fillRect(236, 300, 8, 30);

  // coiled cable and the free run to the plug
  const tail = plugPoint(pose, GRIP_OUT);
  const cable = cablePath(tail[0], tail[1]);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1e242d';
  ctx.lineWidth = 16;
  ctx.stroke(cable);
  ctx.strokeStyle = '#454f5c';
  ctx.lineWidth = 9;
  ctx.stroke(cable);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2.5;
  ctx.stroke(cable);

  // wallbox body
  const wb = ctx.createLinearGradient(0, 52, 0, 332);
  wb.addColorStop(0, '#2e353f');
  wb.addColorStop(1, '#20262e');
  ctx.beginPath();
  ctx.roundRect(36, 52, 190, 280, 20);
  ctx.fillStyle = wb;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(50, 60);
  ctx.lineTo(212, 60);
  ctx.stroke();
  if (st === 'hand' || st === 'charge') {
    blob(140, 210, 215, led.c, led.a * 0.14);
  }

  // display
  ctx.fillStyle = '#0b0f14';
  ctx.beginPath();
  ctx.roundRect(56, 96, 140, 92, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.stroke();
  const lines = displayLines(st, kwhV);
  if (st === 'hand' || st === 'charge') {
    ctx.fillStyle = `rgba(${led.c},0.06)`;
    ctx.beginPath();
    ctx.roundRect(56, 96, 140, 92, 10);
    ctx.fill();
  }
  ctx.font = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, i) => {
    ctx.fillStyle = line[1];
    ctx.fillText(line[0], 66, 124 + i * 25);
  });

  // brand and vents
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('GRIDSIDE · AC-11', 58, 246);
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(58, 272 + i * 11);
    ctx.lineTo(186, 272 + i * 11);
    ctx.stroke();
  }

  // LED strip on the wallbox, large and bright
  ctx.fillStyle = '#141920';
  ctx.beginPath();
  ctx.roundRect(197, 69, 22, 94, 11);
  ctx.fill();
  blob(LED_POS[0], LED_POS[1], 120, led.c, led.a * 0.8);
  blob(LED_POS[0], LED_POS[1], 200, led.c, led.a * 0.22);
  ctx.fillStyle = `rgba(${led.c},${Math.min(1, led.a + 0.2)})`;
  ctx.beginPath();
  ctx.roundRect(200, 72, 16, 88, 8);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${led.a * 0.35})`;
  ctx.beginPath();
  ctx.roundRect(203.5, 76, 9, 80, 4.5);
  ctx.fill();

  drawCar(st === 'charge', breathing);

  // amber tint running the cable during the handshake
  if (st === 'hand') {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,180,84,0.18)';
    ctx.lineWidth = 12;
    ctx.stroke(cable);
    ctx.restore();
  }

  // green energy flow along the whole cable while charging
  if (st === 'charge') {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(70,215,140,0.16)';
    ctx.lineWidth = 26;
    ctx.stroke(cable);
    ctx.strokeStyle = 'rgba(88,232,154,0.45)';
    ctx.lineWidth = 13;
    ctx.stroke(cable);
    ctx.setLineDash([30, 26]);
    ctx.lineDashOffset = (-(t * FLOW_SPEED) % 56 + 56) % 56;
    ctx.strokeStyle = 'rgba(160,255,205,0.95)';
    ctx.lineWidth = 6.5;
    ctx.stroke(cable);
    ctx.restore();
    blob(168, 452, 110, '70,215,140', 0.3 + 0.15 * breathing);
  }

  // the plug itself
  drawPlug(pose.p[0], pose.p[1], pose.a, led);

  // bright ring at the collar once the plug is seated
  if (st === 'hand' || st === 'charge') {
    const ring = plugPoint(pose, COLLAR);
    blob(ring[0], ring[1], 95, led.c, led.a * 0.55);
    blob(ring[0], ring[1], 170, led.c, led.a * 0.2);
    ctx.strokeStyle = `rgba(${led.c},${Math.min(1, led.a + 0.25)})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(ring[0], ring[1], 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${led.c},${led.a * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ring[0], ring[1], 40, 0, Math.PI * 2);
    ctx.stroke();
  }

  // seat click ring
  if (t >= SEAT_T && t < SEAT_T + 0.42) {
    const p = (t - SEAT_T) / 0.42;
    ctx.strokeStyle = `rgba(255,214,160,${0.9 * (1 - p)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(SEAT_NOSE[0] + 14, SEAT_NOSE[1], 10 + 80 * p, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  // DOM readouts
  const kText = kwhV.toFixed(1);
  if (kText !== kwhText) {
    kwhText = kText;
    kwhEl.textContent = kText;
  }
  let plan;
  if (st === 'hand') plan = ['hand', ' c-warm'];
  else if (st === 'charge') plan = ['charge', ' c-ok'];
  else if (st === 'idle' || st === 'flight') plan = ['pilot', ''];
  else plan = ['', ''];
  const key = plan[0] + plan[1];
  if (key !== chipKey) {
    chipKey = key;
    for (const name in chipEls) {
      chipEls[name].className = 'chip' + (name === plan[0] ? ' on' + plan[1] : '');
    }
  }
}

function frame(nowMs) {
  layout();
  const t = (((nowMs / 1000) % LOOP) + LOOP) % LOOP;
  draw(t);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
