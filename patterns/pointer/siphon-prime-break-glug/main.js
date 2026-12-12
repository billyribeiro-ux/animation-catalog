/**
 * Siphon prime and break. Drag the glass tube's mouth down into the upper tank: once the
 * mouth is under the surface the amber column climbs the riser, rounds the bend and gravity
 * takes over, running unaided down the long leg into the jar. Lift the mouth clear while it
 * runs and the siphon breaks with a glug, gulping air up the tube. Pure 2D canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAGE_W = 1280;
const STAGE_H = 720;
const TANK = { x: 120, y: 150, w: 420, h: 208 }; // glass box, open top
const WATER_Y = 232; // tank fluid surface
const MOUTH_X = 320;
const MOUTH_TOP = 180; // rest y of the mouth (in the air above the water)
const MOUTH_MIN = 165; // highest the mouth can be lifted
const MOUTH_MAX = 310; // lowest, still above the tank floor
const BEND_Y = 84; // the tube crown, above the tank rim
const OUTLET_X = 1150;
const OUTLET_Y = 548;
const TUBE_R = 28; // corner radius of the tube run
const TUBE_W = 26;
const FLUID_W = 12;
const JAR = { x: 1080, y: 575, w: 150, h: 110 };
const CLIMB_BASE = 170; // px/s of column climb at the surface
const CLIMB_PER_PX = 3; // extra climb speed per px of mouth depth
const FALL_V0 = 260; // the descending column once gravity takes over
const FALL_ACC = 6000;
const FLOW_BASE = 30; // ml/s at the surface
const FLOW_PER_PX = 1.0; // extra ml/s per px of mouth depth
const ML_TO_PX = 0.3; // jar level px per ml
const ML_MAX = 300;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const mlEl = document.querySelector('[data-ml]');
const handle = document.querySelector('[data-handle]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let viewS = 1;
let viewOX = 0;
let viewOY = 0;
let wall = null;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let my = MOUTH_TOP;
let grab = false;
let front = 0; // px of fluid column along the tube, measured from the mouth
let vFall = 0;
let flowing = false;
let ml = 0;
let mode = 'clear';
let breakT = 0;
let bubbleTimer = 0;
const bubbles = [];
let lastStatus = '';
let lastMl = '';
let tubeGlass = null;
let glassMy = -1;

function lens(ym) {
  const riser = ym - (BEND_Y + TUBE_R);
  const run = OUTLET_X - TUBE_R - (MOUTH_X + TUBE_R);
  const drop = OUTLET_Y - (BEND_Y + TUBE_R);
  const arc = (Math.PI * TUBE_R) / 2;
  return { riser, run, drop, arc, total: riser + arc + run + arc + drop };
}

function tubePoint(ym, s, L) {
  if (s <= L.riser) return { x: MOUTH_X, y: ym - s };
  let u = s - L.riser;
  if (u < L.arc) {
    const a = Math.PI + (u / L.arc) * (Math.PI / 2);
    return { x: MOUTH_X + TUBE_R + Math.cos(a) * TUBE_R, y: BEND_Y + TUBE_R + Math.sin(a) * TUBE_R };
  }
  u -= L.arc;
  if (u < L.run) return { x: MOUTH_X + TUBE_R + u, y: BEND_Y };
  u -= L.run;
  if (u < L.arc) {
    const a = 1.5 * Math.PI + (u / L.arc) * (Math.PI / 2);
    return { x: OUTLET_X - TUBE_R + Math.cos(a) * TUBE_R, y: BEND_Y + TUBE_R + Math.sin(a) * TUBE_R };
  }
  u -= L.arc;
  return { x: OUTLET_X, y: BEND_Y + TUBE_R + Math.min(u, L.drop) };
}

function rebuildGlass() {
  tubeGlass = new Path2D();
  tubeGlass.moveTo(MOUTH_X, my);
  tubeGlass.lineTo(MOUTH_X, BEND_Y + TUBE_R);
  tubeGlass.arcTo(MOUTH_X, BEND_Y, OUTLET_X, BEND_Y, TUBE_R);
  tubeGlass.lineTo(OUTLET_X - TUBE_R, BEND_Y);
  tubeGlass.arcTo(OUTLET_X, BEND_Y, OUTLET_X, OUTLET_Y, TUBE_R);
  tubeGlass.lineTo(OUTLET_X, OUTLET_Y);
  glassMy = my;
}

function paintWall() {
  const w = canvas.width;
  const h = canvas.height;
  wall = document.createElement('canvas');
  wall.width = w;
  wall.height = h;
  const b = wall.getContext('2d');
  b.setTransform(DPR * viewS, 0, 0, DPR * viewS, DPR * viewOX, DPR * viewOY);
  const x0 = -viewOX / viewS;
  const y0 = -viewOY / viewS;
  const cw = w / DPR / viewS;
  const ch = h / DPR / viewS;
  b.fillStyle = '#ece3cf';
  b.fillRect(x0, y0, cw, ch);
  // faint wall panels
  b.strokeStyle = 'rgba(120,98,60,0.14)';
  b.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const y = 90 + i * 210;
    b.beginPath();
    b.moveTo(x0, y);
    b.lineTo(x0 + cw, y);
    b.stroke();
  }
  // baseboard
  b.fillStyle = 'rgba(120,98,60,0.16)';
  b.fillRect(x0, 648, cw, 14);
  // soft ground shadows
  b.fillStyle = 'rgba(90,70,40,0.18)';
  b.beginPath();
  b.ellipse(330, 402, 230, 14, 0, 0, TAU);
  b.fill();
  b.beginPath();
  b.ellipse(JAR.x + JAR.w / 2, JAR.y + JAR.h + 8, 96, 12, 0, 0, TAU);
  b.fill();
  // shelf under the tank
  b.fillStyle = '#8a683c';
  b.fillRect(100, TANK.y + TANK.h, 440, 20);
  b.fillStyle = 'rgba(60,42,18,0.35)';
  b.fillRect(100, TANK.y + TANK.h + 18, 440, 4);
  b.fillStyle = '#7a5c34';
  b.beginPath();
  b.moveTo(112, TANK.y + TANK.h + 20);
  b.lineTo(152, TANK.y + TANK.h + 20);
  b.lineTo(132, TANK.y + TANK.h + 52);
  b.closePath();
  b.fill();
  b.beginPath();
  b.moveTo(488, TANK.y + TANK.h + 20);
  b.lineTo(528, TANK.y + TANK.h + 20);
  b.lineTo(508, TANK.y + TANK.h + 52);
  b.closePath();
  b.fill();
  // tank glass sides and rim lips
  b.strokeStyle = 'rgba(122,136,146,0.85)';
  b.lineWidth = 3;
  b.beginPath();
  b.moveTo(TANK.x, TANK.y - 8);
  b.lineTo(TANK.x, TANK.y + TANK.h);
  b.lineTo(TANK.x + TANK.w, TANK.y + TANK.h);
  b.lineTo(TANK.x + TANK.w, TANK.y - 8);
  b.stroke();
  b.lineWidth = 5;
  b.beginPath();
  b.moveTo(TANK.x - 6, TANK.y - 6);
  b.lineTo(TANK.x + 8, TANK.y - 6);
  b.moveTo(TANK.x + TANK.w - 8, TANK.y - 6);
  b.lineTo(TANK.x + TANK.w + 6, TANK.y - 6);
  b.stroke();
  b.strokeStyle = 'rgba(255,255,255,0.35)';
  b.lineWidth = 2;
  b.beginPath();
  b.moveTo(TANK.x + 14, TANK.y + 16);
  b.lineTo(TANK.x + 14, TANK.y + TANK.h - 14);
  b.stroke();
  // jar glass and volume ticks
  b.strokeStyle = 'rgba(122,136,146,0.85)';
  b.lineWidth = 3;
  b.beginPath();
  b.moveTo(JAR.x, JAR.y);
  b.lineTo(JAR.x, JAR.y + JAR.h);
  b.lineTo(JAR.x + JAR.w, JAR.y + JAR.h);
  b.lineTo(JAR.x + JAR.w, JAR.y);
  b.stroke();
  b.fillStyle = 'rgba(122,136,146,0.9)';
  b.font = '500 9px "Inter Var", Inter, sans-serif';
  b.textAlign = 'right';
  for (let m = 100; m <= 300; m += 100) {
    const y = JAR.y + JAR.h - 6 - m * ML_TO_PX;
    b.fillRect(JAR.x + 4, y - 1, 10, 2);
    b.fillText(String(m), JAR.x + 20, y + 3);
  }
  b.textAlign = 'left';
}

function placeHandle() {
  handle.style.left = (MOUTH_X - 36) * viewS + viewOX + 'px';
  handle.style.top = (MOUTH_TOP - 36) * viewS + viewOY + 'px';
  handle.style.width = 72 * viewS + 'px';
  handle.style.height = 72 * viewS + 'px';
}

function resize() {
  const w = Math.max(320, window.innerWidth);
  const h = Math.max(320, window.innerHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  viewS = Math.min(w / STAGE_W, h / STAGE_H);
  viewOX = (w - STAGE_W * viewS) / 2;
  viewOY = (h - STAGE_H * viewS) / 2;
  paintWall();
  placeHandle();
  rebuildGlass();
}
window.addEventListener('resize', resize);

handle.addEventListener('pointerdown', (e) => {
  grab = true;
  e.preventDefault();
});
window.addEventListener('pointermove', (e) => {
  if (!grab) return;
  const y = (e.clientY - viewOY) / viewS;
  my = Math.max(MOUTH_MIN, Math.min(MOUTH_MAX, y));
});
window.addEventListener('pointerup', () => {
  grab = false;
});
window.addEventListener('pointercancel', () => {
  grab = false;
});

function update(dt) {
  const depth = my - WATER_Y;
  if (glassMy !== my) rebuildGlass();
  const L = lens(my);

  if (depth > 2 && front < L.total) {
    if (front < L.riser + L.arc) {
      front += (CLIMB_BASE + CLIMB_PER_PX * depth) * dt;
    } else {
      vFall = Math.min(3200, vFall + FALL_ACC * dt);
      front += (FALL_V0 + vFall) * dt;
    }
    if (front >= L.total) {
      front = L.total;
      flowing = true;
    }
    mode = flowing ? 'flow' : 'prime';
  } else if (depth <= 2 && front > 0) {
    mode = 'break';
    breakT += dt;
    front -= 620 * dt;
    flowing = false;
    vFall = 0;
    bubbleTimer -= dt;
    if (bubbleTimer <= 0) {
      bubbles.push({ s: 8 });
      bubbleTimer = 0.11;
    }
    if (front <= 0) {
      front = 0;
      mode = 'clear';
      bubbles.length = 0;
    }
  } else if (flowing) {
    mode = 'flow';
    ml = Math.min(ML_MAX, ml + (FLOW_BASE + FLOW_PER_PX * depth) * dt);
  } else {
    mode = 'clear';
  }

  for (let i = bubbles.length - 1; i >= 0; i--) {
    bubbles[i].s += 320 * dt;
    if (bubbles[i].s > L.riser + L.arc) bubbles.splice(i, 1);
  }

  const status =
    mode === 'clear'
      ? 'MOUTH CLEAR'
      : mode === 'prime'
        ? 'PRIMING · CLIMBING THE BEND'
        : mode === 'flow'
          ? 'FLOWING · GRAVITY FEED'
          : 'BREAKING · GLUG';
  const mlText = String(Math.round(ml)).padStart(3, '0') + ' ml';
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
  if (mlText !== lastMl) {
    mlEl.textContent = mlText;
    lastMl = mlText;
  }
}

function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (wall) ctx.drawImage(wall, 0, 0);
  ctx.setTransform(DPR * viewS, 0, 0, DPR * viewS, DPR * viewOX, DPR * viewOY);
  const L = lens(my);

  // tank fluid
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, TANK.y + TANK.h);
  grad.addColorStop(0, '#c47616');
  grad.addColorStop(1, '#8a440c');
  ctx.fillStyle = grad;
  ctx.fillRect(TANK.x + 3, WATER_Y, TANK.w - 6, TANK.y + TANK.h - WATER_Y - 3);
  ctx.strokeStyle = 'rgba(255,224,150,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(TANK.x + 3, WATER_Y);
  ctx.lineTo(TANK.x + TANK.w - 3, WATER_Y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,0.22)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const y = WATER_Y + 12 + i * 9;
    ctx.beginPath();
    for (let x = TANK.x + 8; x <= TANK.x + TANK.w - 8; x += 12) {
      const yy = y + Math.sin(t * 1.6 + x * 0.03 + i * 2) * 1.6;
      if (x === TANK.x + 8) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // glass tube
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(150,168,180,0.38)';
  ctx.lineWidth = TUBE_W;
  ctx.stroke(tubeGlass);
  ctx.strokeStyle = 'rgba(232,242,248,0.20)';
  ctx.lineWidth = TUBE_W - 4;
  ctx.stroke(tubeGlass);
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 2;
  ctx.stroke(tubeGlass);

  // amber column inside the tube, growing from the mouth
  if (front > 1) {
    ctx.beginPath();
    let first = true;
    for (let s = 0; s <= front; s += 7) {
      const p = tubePoint(my, Math.min(s, front), L);
      if (first) {
        ctx.moveTo(p.x, p.y);
        first = false;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.strokeStyle = '#b35c10';
    ctx.lineWidth = FLUID_W;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,56,6,0.6)';
    ctx.lineWidth = FLUID_W * 0.45;
    ctx.stroke();
    const tip = tubePoint(my, front, L);
    ctx.fillStyle = '#c47616';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, FLUID_W * 0.62, 0, TAU);
    ctx.fill();
  }

  // air gulping up the riser while the siphon breaks
  for (const bub of bubbles) {
    const p = tubePoint(my, bub.s, L);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.4, 0, TAU);
    ctx.stroke();
  }

  // mouth hardware
  ctx.fillStyle = '#6b4d20';
  ctx.beginPath();
  ctx.arc(MOUTH_X, my, 13, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#c59a4a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(MOUTH_X, my, 13, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,236,190,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(MOUTH_X, my, 9, -2.4, -0.9);
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,26,8,0.7)';
  ctx.beginPath();
  ctx.arc(MOUTH_X, my, 4.5, 0, TAU);
  ctx.fill();

  // the falling stream once the siphon runs
  const level = JAR.y + JAR.h - 6 - ml * ML_TO_PX;
  const sputter = mode === 'break' && breakT < 0.5 ? (Math.sin(t * 22) > 0 ? 0.8 : 0.1) : 1;
  if ((flowing || (mode === 'break' && front > L.total * 0.55)) && sputter > 0.2) {
    const topY = OUTLET_Y + 6;
    ctx.beginPath();
    ctx.moveTo(OUTLET_X - 5, topY);
    for (let y = topY; y <= level; y += 14) {
      ctx.lineTo(OUTLET_X - 5 + Math.sin(t * 9 + y * 0.05) * 1.6, y);
    }
    for (let y = level; y >= topY; y -= 14) {
      ctx.lineTo(OUTLET_X + 5 + Math.sin(t * 9 + y * 0.05) * 1.6, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(179,92,16,0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,160,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(OUTLET_X, topY);
    ctx.lineTo(OUTLET_X + Math.sin(t * 9 + level * 0.05) * 1.6, level);
    ctx.stroke();
    // splash rings where the stream lands
    for (let k = 0; k < 2; k++) {
      const p = ((t * 2.1 + k * 0.5) % 1);
      ctx.strokeStyle = 'rgba(255,232,180,' + ((1 - p) * 0.5).toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(OUTLET_X, level + 2, 6 + p * 22, (6 + p * 22) * 0.32, 0, 0, TAU);
      ctx.stroke();
    }
  }

  // collected amber in the jar
  if (ml > 0.5) {
    const g2 = ctx.createLinearGradient(0, level, 0, JAR.y + JAR.h);
    g2.addColorStop(0, '#c47616');
    g2.addColorStop(1, '#8a440c');
    ctx.fillStyle = g2;
    ctx.fillRect(JAR.x + 3, level, JAR.w - 6, JAR.y + JAR.h - 3 - level);
    ctx.strokeStyle = 'rgba(255,224,150,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(JAR.x + 3, level);
    ctx.lineTo(JAR.x + JAR.w - 3, level);
    ctx.stroke();
  }
}

resize();
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;
  const t = nowMs / 1000; // one division: the clock enters here in seconds
  update(dt);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
