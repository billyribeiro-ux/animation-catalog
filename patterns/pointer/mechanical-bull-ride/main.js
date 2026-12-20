/**
 * Mechanical bull ride. The bull bucks on an escalating scripted schedule while the pointer
 * steers the rider's counter-lean. The grip dial drains with every lunge; at zero the rider
 * is launched into a dust cloud, sulks in it, then walks back and mounts again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIDE_LOOP = 10.4; // seconds for a full ride: mount, bucking, throw, dust, remount
const MOUNT_END = 2.6; // ride time the first lunge lands
const THROW_AT = 3.9; // ride time the grip gives out
const FLIGHT = 0.7; // seconds the rider is airborne
const LAND_AT = THROW_AT + FLIGHT;
const WALK_AT = 9.0; // ride time the rider gets up
const MOUNT_AT = 9.85; // ride time he hops back into the saddle
const MAX_LEAN = 24; // degrees the pointer can tip the rider
const FOLLOW = 7; // how fast the lean chases the pointer
const DUST_LIFE = 3.2; // seconds the dust cloud hangs
const BX = 800; // bull pivot x, 1280x720 reference frame
const PIVOT_Y = 490; // bull pivot y
const DEG = Math.PI / 180;
// Lunge schedule: [rideTime, pitchDegrees, hopPixels]
const LUNGES = [
  [2.72, 15, 10],
  [3.02, -21, 16],
  [3.28, 26, 22],
  [3.5, -33, 30],
  [3.68, 38, 36],
  [3.86, -42, 44],
];
// ---------------------------------------------------------------------------------------------

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

const stage = document.querySelector('.arena');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const elClock = document.querySelector('[data-clock]');
const elGrip = document.querySelector('[data-grip]');
const elGripNum = document.querySelector('[data-gripnum]');
const elStatus = document.querySelector('[data-status]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');

const sceneX = (c) => c.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

function paintBG() {
  const r = seeded(9);
  sceneX(bgx);
  const vx0 = -OX / S;
  const vy0 = -OY / S;
  const vw = W / S;
  const vh = H / S;
  // Night sky over the arena.
  const sky = bgx.createLinearGradient(0, 0, 0, 320);
  sky.addColorStop(0, '#170f0a');
  sky.addColorStop(1, '#31201290');
  bgx.fillStyle = '#191009';
  bgx.fillRect(vx0, vy0, vw, Math.min(vh, 320 - vy0));
  const sky2 = bgx.createLinearGradient(0, 0, 0, 320);
  sky2.addColorStop(0, 'rgba(46,30,18,0)');
  sky2.addColorStop(1, '#2e1e12');
  bgx.fillStyle = sky2;
  bgx.fillRect(vx0, Math.max(vy0, 140), vw, 180);
  // Hanging lamps and their spot cones.
  [320, 640, 960].forEach((x) => {
    const g = bgx.createRadialGradient(x, 26, 4, x, 26, 130);
    g.addColorStop(0, 'rgba(255,196,124,0.32)');
    g.addColorStop(1, 'rgba(255,196,124,0)');
    bgx.fillStyle = g;
    bgx.fillRect(x - 130, -20, 260, 260);
    bgx.fillStyle = '#ffd9a8';
    bgx.beginPath();
    bgx.arc(x, 26, 7, 0, Math.PI * 2);
    bgx.fill();
  });
  bgx.fillStyle = 'rgba(255,192,122,0.055)';
  bgx.beginPath();
  bgx.moveTo(600, -10);
  bgx.lineTo(470, 590);
  bgx.lineTo(1130, 590);
  bgx.closePath();
  bgx.fill();
  bgx.fillStyle = 'rgba(255,192,122,0.04)';
  bgx.beginPath();
  bgx.moveTo(980, -10);
  bgx.lineTo(690, 620);
  bgx.lineTo(1170, 620);
  bgx.closePath();
  bgx.fill();
  // Crowd band with warm dot lights.
  bgx.fillStyle = '#1d120c';
  bgx.fillRect(vx0, 250, vw, 62);
  for (let i = 0; i < 52; i++) {
    const x = vx0 + r() * vw;
    const y = 258 + r() * 20;
    bgx.fillStyle = '#241610';
    bgx.beginPath();
    bgx.arc(x, y, 11 + r() * 13, Math.PI, 0);
    bgx.fill();
  }
  for (let i = 0; i < 46; i++) {
    const x = vx0 + r() * vw;
    const y = 256 + r() * 44;
    bgx.globalAlpha = 0.35 + r() * 0.5;
    bgx.fillStyle = r() > 0.25 ? '#ffcf8a' : '#ff9d6b';
    bgx.beginPath();
    bgx.arc(x, y, 1.4 + r() * 1.8, 0, Math.PI * 2);
    bgx.fill();
  }
  bgx.globalAlpha = 1;
  // Two pennant strings.
  const flagColors = ['#b5451d', '#e8a04c', '#d9d3c7'];
  [
    [0, 118, 1280, 152],
    [0, 148, 1280, 122],
  ].forEach(([x0, y0, x1, y1], si) => {
    bgx.strokeStyle = 'rgba(214,178,130,0.4)';
    bgx.lineWidth = 1.4;
    bgx.beginPath();
    bgx.moveTo(x0, y0);
    bgx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 44, x1, y1);
    bgx.stroke();
    for (let i = 1; i < 16; i++) {
      const t = i / 16;
      const mx = lerp(x0, x1, t);
      const my = lerp(y0, y1, t) + 44 * 2 * t * (1 - t) * 0.5 + 22 * t * (1 - t);
      bgx.fillStyle = flagColors[(i + si) % 3];
      bgx.beginPath();
      bgx.moveTo(mx - 11, my);
      bgx.lineTo(mx + 11, my);
      bgx.lineTo(mx, my + 24);
      bgx.closePath();
      bgx.fill();
    }
  });
  // Arena fence.
  bgx.fillStyle = '#4a3527';
  for (let x = 24; x < 1280; x += 128) bgx.fillRect(x, 300, 11, 70);
  [312, 334, 356].forEach((y, i) => {
    bgx.fillStyle = ['#61462f', '#59402c', '#513926'][i];
    bgx.fillRect(vx0, y, vw, 8);
  });
  // Dirt floor with a lit pool under the rig.
  const floor = bgx.createLinearGradient(0, 360, 0, 720);
  floor.addColorStop(0, '#7c5236');
  floor.addColorStop(0.55, '#6a4529');
  floor.addColorStop(1, '#4e341f');
  bgx.fillStyle = floor;
  bgx.fillRect(vx0, 360, vw, Math.max(0, vh - 360));
  const pool = bgx.createRadialGradient(800, 600, 30, 800, 600, 330);
  pool.addColorStop(0, 'rgba(228,168,106,0.34)');
  pool.addColorStop(1, 'rgba(228,168,106,0)');
  bgx.fillStyle = pool;
  bgx.save();
  bgx.translate(800, 600);
  bgx.scale(1, 0.42);
  bgx.beginPath();
  bgx.arc(0, 0, 330, 0, Math.PI * 2);
  bgx.fill();
  bgx.restore();
  for (let i = 0; i < 150; i++) {
    const x = vx0 + r() * vw;
    const y = 366 + r() * (vh - 366);
    bgx.globalAlpha = 0.05 + r() * 0.1;
    bgx.fillStyle = r() > 0.5 ? '#2e1d10' : '#c99a66';
    bgx.beginPath();
    bgx.arc(x, y, 1 + r() * 2.2, 0, Math.PI * 2);
    bgx.fill();
  }
  bgx.globalAlpha = 1;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  bg.width = canvas.width;
  bg.height = canvas.height;
  S = Math.min(W / 1280, H / 720);
  OX = (W - 1280 * S) / 2;
  OY = (H - 720 * S) / 2;
  paintBG();
}

// --- Pointer ----------------------------------------------------------------------------------
const ptr = { x: 0.5, y: 0.5, seen: false };
window.addEventListener('pointermove', (e) => {
  ptr.x = clamp(e.clientX / Math.max(1, W), 0, 1);
  ptr.y = clamp(e.clientY / Math.max(1, H), 0, 1);
  ptr.seen = true;
});

// --- Ride choreography ------------------------------------------------------------------------
function bullPose(tau) {
  let pitch = 0;
  let hop = 0;
  let surge = 0;
  if (tau < MOUNT_END) {
    pitch = Math.sin(tau * 1.4) * 1.2;
    hop = Math.sin(tau * 2.2) * 2;
  } else if (tau < THROW_AT) {
    const ramp = smooth((tau - MOUNT_END) / (THROW_AT - MOUNT_END));
    for (const [t, a, h] of LUNGES) {
      const g = Math.exp(-(((tau - t) / 0.135) ** 2));
      pitch += a * g;
      hop += h * 0.55 * Math.exp(-(((tau - t) / 0.17) ** 2));
      surge += -a * 0.6 * g;
    }
    pitch += Math.sin(tau * 7.3) * 5 * ramp;
    hop += Math.abs(Math.sin(tau * 6.1)) * 7 * ramp;
  } else if (tau < WALK_AT) {
    const k = Math.max(0, 1 - (tau - LAND_AT) / 1.6);
    pitch = Math.sin(tau * 5.1) * 9 * k;
    hop = Math.abs(Math.sin(tau * 4.3)) * 8 * k;
  } else {
    pitch = Math.sin(tau * 1.1) * 1.5;
    hop = Math.sin(tau * 1.7) * 2;
  }
  return { pitch: pitch * DEG, hop, surge };
}

function gripAt(tau) {
  if (tau >= MOUNT_AT) return 100;
  if (tau <= MOUNT_END) return 100;
  if (tau >= THROW_AT) return 0;
  return Math.round(100 * (1 - (tau - MOUNT_END) / (THROW_AT - MOUNT_END)));
}

function statusAt(tau) {
  if (tau < MOUNT_END) return 'MOUNTED';
  if (tau < THROW_AT) return 'RIDING';
  if (tau < MOUNT_AT) return 'THROWN';
  return 'REMOUNT';
}

// Dust cloud: puffs are seeded once and replayed after every throw.
const PUFFS = [];
{
  const r = seeded(11);
  for (let i = 0; i < 32; i++) {
    PUFFS.push({
      delay: i * 0.02,
      vx: (r() - 0.5) * 420,
      vy: -(r() * 110 + 26),
      size: 16 + r() * 26,
      life: DUST_LIFE * (0.55 + r() * 0.5),
    });
  }
}
const FLECKS = [];
{
  const r = seeded(23);
  for (let i = 0; i < 12; i++) {
    FLECKS.push({ vx: (r() - 0.5) * 460, vy: -(140 + r() * 240), life: 0.5 + r() * 0.4 });
  }
}
const MOTES = [];
{
  const r = seeded(31);
  for (let i = 0; i < 14; i++) {
    MOTES.push({ x: 500 + r() * 620, y: 210 + r() * 340, p: r() * 6.28, s: 0.4 + r() * 0.8 });
  }
}

// --- Drawing ----------------------------------------------------------------------------------
function drawRope(a, b, sag) {
  ctx.strokeStyle = '#d9c49a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]);
  ctx.stroke();
}

function drawPedestal(pose) {
  const px = BX + pose.surge;
  const py = PIVOT_Y + pose.hop;
  // Shadow
  ctx.fillStyle = 'rgba(20,10,6,0.4)';
  ctx.beginPath();
  ctx.ellipse(BX, 655, 250, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Arm
  const top = rot(0, -20, pose.pitch);
  const ax = px + top[0];
  const ay = py + top[1];
  ctx.strokeStyle = '#939ba3';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(px - 40, 592);
  ctx.lineTo(ax - 14, ay);
  ctx.moveTo(px + 40, 592);
  ctx.lineTo(ax + 14, ay);
  ctx.stroke();
  ctx.fillStyle = '#59616b';
  ctx.beginPath();
  ctx.arc(ax, ay, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8e979e';
  ctx.beginPath();
  ctx.arc(ax, ay, 6, 0, Math.PI * 2);
  ctx.fill();
  // Base
  ctx.fillStyle = '#23252b';
  ctx.beginPath();
  ctx.roundRect(BX - 140, 586, 280, 74, 12);
  ctx.fill();
  ctx.fillStyle = '#2e3138';
  ctx.beginPath();
  ctx.roundRect(BX - 150, 578, 300, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#c23b2a';
  ctx.fillRect(BX - 140, 622, 280, 13);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 6; i++) ctx.fillRect(BX - 134 + i * 46, 622, 10, 13);
}

function drawBull(pose, now, tau) {
  const ramp = tau < MOUNT_END ? 0 : clamp((tau - MOUNT_END) / 1.2, 0, 1);
  ctx.save();
  ctx.translate(BX + pose.surge, PIVOT_Y + pose.hop);
  ctx.rotate(pose.pitch);
  // Far legs
  ctx.fillStyle = '#3a2a20';
  [-88, 118].forEach((x, i) => {
    const k = Math.sin(now * 9 + i * 1.7) * 0.2 * ramp;
    ctx.save();
    ctx.translate(x, 24);
    ctx.rotate(k);
    ctx.beginPath();
    ctx.roundRect(-11, 0, 22, 62, 9);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.roundRect(-11, 54, 22, 14, 5);
    ctx.fill();
    ctx.fillStyle = '#3a2a20';
    ctx.restore();
  });
  // Tail
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(168, -92);
  ctx.bezierCurveTo(200, -50, 196, -20, 190, 8);
  ctx.stroke();
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath();
  ctx.arc(190, 14, 9, 0, Math.PI * 2);
  ctx.fill();
  // Body with belly light
  ctx.fillStyle = '#4a3126';
  ctx.beginPath();
  ctx.ellipse(0, -70, 172, 98, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -70, 172, 98, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#664837';
  ctx.beginPath();
  ctx.ellipse(4, -22, 150, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Hump
  ctx.fillStyle = '#4a3126';
  ctx.beginPath();
  ctx.ellipse(112, -124, 64, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Near legs
  [-112, 142].forEach((x, i) => {
    const k = Math.sin(now * 9 + i * 1.7 + 2.4) * 0.24 * ramp;
    ctx.save();
    ctx.translate(x, 26);
    ctx.rotate(k);
    ctx.fillStyle = '#4f362a';
    ctx.beginPath();
    ctx.roundRect(-12, 0, 24, 64, 9);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    ctx.beginPath();
    ctx.roundRect(-12, 56, 24, 15, 5);
    ctx.fill();
    ctx.restore();
  });
  // Neck and head
  ctx.strokeStyle = '#4a3126';
  ctx.lineWidth = 46;
  ctx.beginPath();
  ctx.moveTo(-150, -116);
  ctx.lineTo(-196, -146);
  ctx.stroke();
  ctx.fillStyle = '#452e24';
  ctx.beginPath();
  ctx.arc(-210, -140, 45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38251c';
  ctx.beginPath();
  ctx.roundRect(-264, -136, 38, 28, 9);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(-252, -126, 2.6, 0, Math.PI * 2);
  ctx.arc(-238, -124, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Horns
  ctx.strokeStyle = '#e8dcc4';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-234, -176);
  ctx.quadraticCurveTo(-262, -198, -272, -184);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-204, -182);
  ctx.quadraticCurveTo(-198, -210, -182, -202);
  ctx.stroke();
  // Eye and ear
  ctx.fillStyle = '#f2e3c8';
  ctx.beginPath();
  ctx.arc(-216, -148, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1209';
  ctx.beginPath();
  ctx.arc(-218, -148, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#452e24';
  ctx.beginPath();
  ctx.ellipse(-176, -166, 12, 7, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Saddle blanket
  ctx.save();
  ctx.translate(-10, -158);
  ctx.rotate(-0.06);
  ctx.fillStyle = '#8a3325';
  ctx.beginPath();
  ctx.roundRect(-84, -24, 172, 42, 7);
  ctx.fill();
  ctx.strokeStyle = '#e8a04c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-76, -12);
  ctx.lineTo(80, -12);
  ctx.moveTo(-76, 4);
  ctx.lineTo(80, 4);
  ctx.stroke();
  ctx.restore();
  // Seat, horn, stirrups
  ctx.fillStyle = '#b06a2e';
  ctx.beginPath();
  ctx.roundRect(-46, -192, 118, 30, 14);
  ctx.fill();
  ctx.strokeStyle = '#d18a4a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-36, -186);
  ctx.lineTo(60, -186);
  ctx.stroke();
  ctx.fillStyle = '#8a4b26';
  ctx.beginPath();
  ctx.arc(-48, -198, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6e3d1f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-20, -164);
  ctx.lineTo(-12, -70);
  ctx.moveTo(58, -164);
  ctx.lineTo(66, -70);
  ctx.stroke();
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath();
  ctx.roundRect(-22, -66, 18, 22, 5);
  ctx.roundRect(58, -66, 18, 22, 5);
  ctx.fill();
  ctx.restore();
}

function seatWorld(pose) {
  const p = rot(2, -176, pose.pitch);
  return [BX + pose.surge + p[0], PIVOT_Y + pose.hop + p[1]];
}
function hornWorld(pose) {
  const p = rot(-48, -198, pose.pitch);
  return [BX + pose.surge + p[0], PIVOT_Y + pose.hop + p[1]];
}

function drawRiderMounted(seat, angle, now, tau) {
  ctx.save();
  ctx.translate(seat[0], seat[1]);
  ctx.rotate(angle);
  // Far leg
  ctx.strokeStyle = '#2a4058';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -2);
  ctx.quadraticCurveTo(38, 30, 30, 62);
  ctx.stroke();
  // Near leg
  ctx.strokeStyle = '#33506b';
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.quadraticCurveTo(26, 32, 18, 64);
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.roundRect(10, 58, 22, 15, 6);
  ctx.roundRect(22, 56, 22, 15, 6);
  ctx.fill();
  // Torso
  ctx.strokeStyle = '#d94f30';
  ctx.lineWidth = 30;
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(4, -60);
  ctx.stroke();
  // Rear arm to the rein
  ctx.strokeStyle = '#b97a4e';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-2, -50);
  ctx.quadraticCurveTo(-20, -26, 28, -8);
  ctx.stroke();
  // Front arm: waving on the mount, gripping through the storm
  const wave = tau < MOUNT_END ? Math.sin(now * 5) * 0.25 : 0;
  ctx.save();
  ctx.translate(4, -52);
  ctx.rotate(tau < MOUNT_END ? -2.2 + wave : -0.9);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -42);
  ctx.stroke();
  ctx.fillStyle = '#b97a4e';
  ctx.beginPath();
  ctx.arc(0, -46, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Head and hat
  ctx.fillStyle = '#b97a4e';
  ctx.beginPath();
  ctx.arc(6, -82, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6d3ac';
  ctx.beginPath();
  ctx.ellipse(6, -93, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-7, -116, 26, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#8a3325';
  ctx.fillRect(-7, -99, 26, 6);
  ctx.restore();
}

function drawRiderFly(fx, fy, tumble) {
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(tumble);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#d94f30';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(2, 4);
  ctx.stroke();
  ctx.strokeStyle = '#33506b';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(28, 20);
  ctx.moveTo(0, 2);
  ctx.lineTo(-24, 28);
  ctx.stroke();
  ctx.strokeStyle = '#b97a4e';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(32, -40);
  ctx.moveTo(0, -18);
  ctx.lineTo(-30, -6);
  ctx.stroke();
  ctx.fillStyle = '#b97a4e';
  ctx.beginPath();
  ctx.arc(1, -50, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(1, -62);
  ctx.rotate(0.4);
  ctx.fillStyle = '#e6d3ac';
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-12, -21, 24, 22, 5);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function star(x, y, r, phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(phase);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = (i / 8) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.restore();
}

function drawRiderLanded(landX, now, age) {
  ctx.save();
  ctx.translate(landX, 648);
  ctx.strokeStyle = '#33506b';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(46, -2);
  ctx.moveTo(0, -4);
  ctx.lineTo(52, 12);
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.roundRect(40, -10, 22, 14, 6);
  ctx.roundRect(46, 6, 22, 14, 6);
  ctx.fill();
  ctx.strokeStyle = '#d94f30';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(-6, -46);
  ctx.stroke();
  ctx.strokeStyle = '#b97a4e';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-2, -36);
  ctx.lineTo(-34, -8);
  ctx.stroke();
  ctx.fillStyle = '#b97a4e';
  ctx.beginPath();
  ctx.arc(-10, -62, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(-12, -78);
  ctx.rotate(0.5);
  ctx.fillStyle = '#e6d3ac';
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-12, -21, 24, 22, 5);
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const a = now * 3 + i * 2.1;
    star(-10 + Math.cos(a) * 32, -94 + Math.sin(a) * 12, 9, a);
  }
  ctx.restore();
}

function drawRiderWalk(wx, now) {
  ctx.save();
  ctx.translate(wx, 648);
  const sw = Math.sin(now * 8) * 14;
  ctx.strokeStyle = '#33506b';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(sw * 0.6 + 6, 0);
  ctx.moveTo(0, -52);
  ctx.lineTo(-sw * 0.6 + 6, 0);
  ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.roundRect(sw * 0.6, -10, 22, 12, 5);
  ctx.roundRect(-sw * 0.6 - 4, -10, 22, 12, 5);
  ctx.fill();
  ctx.strokeStyle = '#d94f30';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(0, -50);
  ctx.lineTo(4, -102);
  ctx.stroke();
  ctx.strokeStyle = '#b97a4e';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(2, -92);
  ctx.lineTo(14 - sw * 0.4, -62);
  ctx.moveTo(2, -92);
  ctx.lineTo(-10 + sw * 0.4, -62);
  ctx.stroke();
  ctx.fillStyle = '#b97a4e';
  ctx.beginPath();
  ctx.arc(6, -118, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6d3ac';
  ctx.beginPath();
  ctx.ellipse(6, -128, 27, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-6, -150, 24, 22, 5);
  ctx.fill();
  ctx.restore();
}

function drawDust(tau, landX, front) {
  const age0 = tau - LAND_AT;
  if (age0 < 0 || age0 > DUST_LIFE + 0.6) return;
  if (!front) {
    // Ground haze the puffs rise out of
    const ha = Math.min(1, age0 * 3) * (1 - clamp((age0 - DUST_LIFE * 0.6) / (DUST_LIFE * 0.4), 0, 1));
    ctx.fillStyle = `rgba(206,170,132,${(ha * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(landX, 636, 220, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const range = front ? [22, 32] : [0, 22];
  for (let i = range[0]; i < range[1]; i++) {
    const p = PUFFS[i];
    const age = age0 - p.delay;
    if (age < 0 || age > p.life) continue;
    const k = age / p.life;
    const e = 1 - (1 - k) * (1 - k);
    const x = landX + p.vx * e * 0.6;
    const y = 610 + p.vy * e - 16 * k;
    const r = p.size * (0.7 + k * 1.5);
    const a = (1 - k) ** 1.2 * 0.88;
    ctx.fillStyle = `rgba(206,170,132,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(238,213,186,${(a * 0.8).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x - r * 0.26, y - r * 0.3, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!front) {
    for (const f of FLECKS) {
      if (age0 > f.life) continue;
      const x = landX + f.vx * age0;
      const y = 600 + f.vy * age0 + 900 * age0 * age0;
      const a = 1 - age0 / f.life;
      ctx.strokeStyle = `rgba(74,48,28,${(a * 0.8).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - f.vx * 0.03, y - f.vy * 0.03);
      ctx.stroke();
    }
  }
}

// --- Frame ------------------------------------------------------------------------------------
let lean = 0;
let last = -1;
let lastClock = '';
let lastStatus = '';

function draw(now, tau, pose) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  sceneX(ctx);
  // Dust motes in the spotlights
  ctx.fillStyle = 'rgba(255,217,168,0.16)';
  for (const m of MOTES) {
    const y = m.y + Math.sin(now * m.s + m.p) * 26;
    const x = m.x + Math.sin(now * m.s * 0.6 + m.p * 2) * 34;
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  drawPedestal(pose);
  drawBull(pose, now, tau);
  const seat = seatWorld(pose);
  const horn = hornWorld(pose);
  const mode = tau < THROW_AT ? 'on' : tau < LAND_AT ? 'fly' : tau < WALK_AT ? 'down' : tau < MOUNT_AT ? 'walk' : 'hop';
  const landX = BX - 242;
  if (mode === 'on') {
    const target = (ptr.x - 0.5) * 2 * MAX_LEAN;
    lean += (target - lean) * Math.min(1, last > 0 ? 0.016 * FOLLOW : 1);
    drawRope([seat[0] - 6, seat[1] - 46], horn, 10);
    drawRiderMounted(seat, (lean - pose.pitch * 0.45) * DEG, now, tau);
  } else if (mode === 'fly') {
    const t = tau - THROW_AT;
    drawRiderFly(seat[0] - 346 * t, seat[1] - 480 * t + 1364 * t * t, t * 10);
  } else if (mode === 'down') {
    drawDust(tau, landX, false);
    drawRiderLanded(landX, now, tau - LAND_AT);
    drawDust(tau, landX, true);
  } else if (mode === 'walk') {
    const p = smooth((tau - WALK_AT) / (MOUNT_AT - WALK_AT));
    drawRiderWalk(lerp(landX, BX - 150, p), now);
  } else {
    const p = (tau - MOUNT_AT) / (RIDE_LOOP - MOUNT_AT);
    const x = lerp(BX - 150, seat[0], smooth(p));
    const y = seat[1] - Math.sin(Math.min(1, p) * Math.PI) * 80;
    drawRiderMounted([x, y], 0, now, tau);
  }
}

function readouts(tau) {
  const t = Math.min(tau, THROW_AT);
  const mm = Math.floor(t / 60);
  const ss = (t % 60).toFixed(1).padStart(4, '0');
  const clock = `${mm}:${ss}`;
  if (clock !== lastClock) {
    elClock.textContent = clock;
    lastClock = clock;
  }
  const grip = gripAt(tau);
  elGrip.style.transform = `scaleX(${grip / 100})`;
  elGripNum.textContent = String(grip);
  const st = statusAt(tau);
  if (st !== lastStatus) {
    elStatus.textContent = st;
    lastStatus = st;
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  last = last < 0 ? now : now;
  const tau = now % RIDE_LOOP;
  const pose = bullPose(tau);
  draw(now, tau, pose);
  readouts(tau);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
frame(performance.now());
