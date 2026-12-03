/**
 * Spinning sparkler wheel (Catherine wheel) on 2D canvas.
 *
 * A steel pinwheel armature with four tangential pyrotechnic jets rotates around its axle,
 * shedding dense tangential arcs of blackbody-colored sparks that curve under gravity,
 * occasionally split into tiny iron-spark star forks, and cool smoothly to burnout.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NOZZLES = 4; // tangential sparkler jets mounted on the rim
const WHEEL_RADIUS = 96; // wheel radius in px at 1280x720
const BASE_OMEGA = 5.4; // average angular velocity in rad/s
const JET_SPEED = 420; // tangential ejection speed of sparks in px/s
const GRAVITY = 480; // downward gravity curving the spark arcs in px/s^2
const DRAG = 1.05; // air resistance slowing sparks as they cool
const EMIT_RATE = 460; // sparks emitted per second across all nozzles
const MAX_SPARKS = 950; // pre-allocated spark pool size
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rpmOut = document.querySelector('[data-rpm]');

// Pre-bake warm ember glow sprite so no radial gradients are created during animation.
function makeGlow(inner, mid, outer) {
  const s = document.createElement('canvas');
  s.width = 96;
  s.height = 96;
  const gctx = s.getContext('2d');
  const grad = gctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(0.68, outer);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 96, 96);
  return s;
}

const jetGlow = makeGlow('rgba(255,255,245,1)', 'rgba(255,204,104,0.75)', 'rgba(255,102,28,0.16)');
const hubGlow = makeGlow('rgba(255,176,84,0.42)', 'rgba(255,96,24,0.16)', 'rgba(180,38,10,0.03)');

let width = 1280;
let height = 720;
let scale = 1;
let angle = 0;
let simTime = 0;
let emitCarry = 0;

let seed = 77319;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const sparks = Array.from({ length: MAX_SPARKS }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  age: 0,
  life: 0.9,
  size: 1.5,
  canFork: false,
  forked: false,
}));

let cursor = 0;

function spawnSpark(x, y, vx, vy, life, size, canFork) {
  const sp = sparks[cursor];
  cursor = (cursor + 1) % MAX_SPARKS;
  sp.active = true;
  sp.x = x;
  sp.y = y;
  sp.vx = vx;
  sp.vy = vy;
  sp.age = 0;
  sp.life = life;
  sp.size = size;
  sp.canFork = canFork;
  sp.forked = false;
}

function wheelCenter() {
  return { cx: width * 0.65, cy: height * 0.46, r: WHEEL_RADIUS * scale };
}

function step(dt) {
  simTime += dt;
  // Slight surge in angular speed as burning nozzles pulse with thrust.
  const omega = BASE_OMEGA + Math.sin(simTime * 2.1) * 1.15 + Math.cos(simTime * 0.9) * 0.45;
  angle += omega * dt;

  const { cx, cy, r } = wheelCenter();
  emitCarry += EMIT_RATE * dt;
  const toEmit = Math.min(48, Math.floor(emitCarry));
  emitCarry -= toEmit;

  for (let i = 0; i < toEmit; i++) {
    const nIdx = i % NOZZLES;
    const na = angle + (nIdx / NOZZLES) * Math.PI * 2;
    const nx = cx + Math.cos(na) * r;
    const ny = cy + Math.sin(na) * r;

    // Tangential ejection direction opposite to thrust, plus wheel rim velocity.
    const tangA = na - Math.PI * 0.5 + (rand() - 0.5) * 0.36;
    const spd = (JET_SPEED * (0.55 + rand() * 0.72) + omega * r * 0.35) * scale;
    const vx = Math.cos(tangA) * spd;
    const vy = Math.sin(tangA) * spd;

    spawnSpark(nx, ny, vx, vy, 0.42 + rand() * 0.72, 1.1 + rand() * 1.4, rand() < 0.12);
  }

  const damp = Math.exp(-DRAG * dt);
  for (let i = 0; i < MAX_SPARKS; i++) {
    const sp = sparks[i];
    if (!sp.active) continue;
    sp.age += dt;
    if (sp.age >= sp.life) {
      sp.active = false;
      continue;
    }

    // Iron-spark carbon fork near mid-burnout.
    if (sp.canFork && !sp.forked && sp.age > sp.life * 0.52) {
      sp.forked = true;
      for (let f = 0; f < 3; f++) {
        const fa = rand() * Math.PI * 2;
        const fspd = (65 + rand() * 85) * scale;
        spawnSpark(
          sp.x,
          sp.y,
          sp.vx * 0.35 + Math.cos(fa) * fspd,
          sp.vy * 0.35 + Math.sin(fa) * fspd,
          0.16 + rand() * 0.14,
          1.0,
          false
        );
      }
    }

    sp.vx *= damp;
    sp.vy *= damp;
    sp.vy += GRAVITY * dt * scale;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;

    // Floor bounce sparks at bottom edge.
    const floorY = height * 0.94;
    if (sp.y > floorY) {
      sp.y = floorY;
      sp.vy = -Math.abs(sp.vy) * 0.35;
      sp.vx *= 0.75;
    }
  }
}

// Blackbody cooling ramp from incandescent white -> gold -> orange -> deep ember red.
function sparkColor(cool) {
  if (cool < 0.22) return '#fff9e6';
  if (cool < 0.5) return '#ffd06b';
  if (cool < 0.78) return '#ff7a24';
  return '#b83110';
}

function render() {
  const { cx, cy, r } = wheelCenter();
  const omega = BASE_OMEGA + Math.sin(simTime * 2.1) * 1.15 + Math.cos(simTime * 0.9) * 0.45;
  rpmOut.textContent = `${Math.round((omega * 60) / (Math.PI * 2))} RPM`;

  ctx.fillStyle = '#090808';
  ctx.fillRect(0, 0, width, height);

  // Warm ambient back-glow centered on the spinning wheel.
  const glowR = r * 4.2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(hubGlow, cx - glowR, cy - glowR, glowR * 2, glowR * 2);
  ctx.restore();

  // Subtle industrial mounting post behind the hub.
  ctx.fillStyle = '#181615';
  ctx.fillRect(cx - 5 * scale, cy, 10 * scale, height - cy);

  // Forged dark-steel wheel armature.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  ctx.strokeStyle = '#2d2926';
  ctx.lineWidth = 4.5 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Spokes and tangential sparkler tubes.
  for (let i = 0; i < NOZZLES; i++) {
    const a = (i / NOZZLES) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);

    ctx.strokeStyle = '#38322e';
    ctx.lineWidth = 3.5 * scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();

    // Tangential wrapped paper/steel driver tube at rim tip.
    ctx.fillStyle = '#4a3d34';
    ctx.fillRect(r - 4 * scale, -18 * scale, 8 * scale, 24 * scale);
    ctx.restore();
  }

  // Central axle hub & bolt highlight.
  ctx.fillStyle = '#24201d';
  ctx.beginPath();
  ctx.arc(0, 0, 15 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6c5848';
  ctx.lineWidth = 1.8 * scale;
  ctx.stroke();
  ctx.fillStyle = '#a38972';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Additive glowing nozzle cores and flying motion-streaked sparks.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  // Incandescent spinning rim aura.
  ctx.strokeStyle = 'rgba(255, 198, 102, 0.34)';
  ctx.lineWidth = 5 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Bright burning nozzle tips.
  for (let i = 0; i < NOZZLES; i++) {
    const na = angle + (i / NOZZLES) * Math.PI * 2;
    const nx = cx + Math.cos(na) * r;
    const ny = cy + Math.sin(na) * r;
    const jr = 34 * scale;
    ctx.globalAlpha = 0.92;
    ctx.drawImage(jetGlow, nx - jr, ny - jr, jr * 2, jr * 2);
  }

  // Arcing sparks with velocity-aligned motion blur streaks.
  for (let i = 0; i < MAX_SPARKS; i++) {
    const sp = sparks[i];
    if (!sp.active) continue;
    const cool = sp.age / sp.life;
    const alpha = Math.pow(1 - cool, 1.25);
    const tail = 0.048;
    const tx = sp.x - sp.vx * tail;
    const ty = sp.y - sp.vy * tail;

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sparkColor(cool);
    ctx.lineWidth = sp.size * (1 - cool * 0.45) * scale;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(sp.x, sp.y);
    ctx.stroke();

    // Hot white pinpoint head for fresh sparks.
    if (cool < 0.25) {
      ctx.globalAlpha = (1 - cool * 4) * 0.8;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sp.x - 1, sp.y - 1, 2.2, 2.2);
    }
  }
  ctx.restore();
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
}

new ResizeObserver(resize).observe(hero);
resize();

// Warm-start so the wheel is already throwing a full golden shower on first capture.
for (let i = 0; i < 48; i++) step(0.025);
render();

let lastMs = performance.now();
function frame(nowMs) {
  const wallDt = Math.min(0.45, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  const subSteps = Math.max(1, Math.min(10, Math.ceil(wallDt / 0.02)));
  const subDt = wallDt / subSteps;
  for (let s = 0; s < subSteps; s++) step(subDt);

  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
