/**
 * Yo-Yo Sleep & Tricks.
 * Clock-driven 2D canvas choreography covering a complete yo-yo routine: fast vertical
 * unwind, high-RPM sleeper with floor sparks ("walk the dog"), a wide 360-degree Around-
 * the-World orbit with a glowing ribbon trail, and a transverse string-tug bind & climb.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 4.2; // seconds per complete routine
const WARMUP = 1.2; // seconds into routine on first frame
const YOYO_RADIUS = 38; // outer yo-yo diameter half-width at 1280x720
const STRING_LEN = 290; // full unwound cord length at 1280x720
const SLEEP_RPM = 6800; // displayed peak bearing speed
const TRAIL_POINTS = 28; // ribbon samples during orbital trick
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trickEl = document.querySelector('[data-trick]');
const rpmEl = document.querySelector('[data-rpm]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let unit = 1;
let anchorX = 860;
let anchorY = 185;
let bgGlow = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.65, Math.min(1.25, Math.min(width / 1280, height / 720)));
  anchorX = width >= 920 ? width * 0.69 : width * 0.5;
  anchorY = height * 0.34;

  bgGlow = ctx.createRadialGradient(anchorX, height * 0.52, 20, anchorX, height * 0.52, Math.max(width, height) * 0.52);
  bgGlow.addColorStop(0, 'rgba(86, 216, 255, 0.14)');
  bgGlow.addColorStop(0.5, 'rgba(255, 77, 90, 0.08)');
  bgGlow.addColorStop(1, 'rgba(13, 16, 24, 0)');
}

function routineAt(t) {
  const ct = ((t % CYCLE) + CYCLE) % CYCLE;
  const L = Math.min(STRING_LEN * unit, height * 0.44);
  const deckY = anchorY + L + YOYO_RADIUS * unit + 8 * unit;

  let hx = anchorX;
  let hy = anchorY;
  let x = anchorX;
  let y = anchorY;
  let spin = t * 28;
  let rpm = SLEEP_RPM;
  let trick = 'UNWIND';
  let stringWave = 0;
  let sleeping = false;
  let orbiting = false;
  let orbitProgress = 0;

  if (ct < 0.85) {
    // Phase 1: Drop & Unwind
    const p = ct / 0.85;
    const ease = 1 - (1 - p) * (1 - p) * (1 - p);
    hy = anchorY - Math.sin(p * Math.PI) * 18 * unit;
    y = hy + ease * L;
    x = anchorX + Math.sin(p * Math.PI * 2) * 8 * unit * (1 - p);
    spin = p * 30;
    rpm = Math.round(1400 + p * (SLEEP_RPM - 1400));
    trick = 'UNWIND';
  } else if (ct < 1.8) {
    // Phase 2: Long Sleeper + Walk the Dog
    const p = (ct - 0.85) / 0.95;
    const walk = Math.sin(p * Math.PI * 2) * 105 * unit;
    hx = anchorX + walk * 0.48;
    hy = anchorY + Math.sin(p * Math.PI * 4) * 5 * unit;
    x = anchorX + walk;
    y = anchorY + L;
    spin = 30 + (ct - 0.85) * 44;
    rpm = Math.round(SLEEP_RPM - p * 650);
    trick = p > 0.22 && p < 0.82 ? 'WALK THE DOG' : 'SLEEPER';
    sleeping = true;
  } else if (ct < 3.2) {
    // Phase 3: Around the World 360-degree orbital loop
    const p = (ct - 1.8) / 1.4;
    const smooth = p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2;
    const theta = Math.PI / 2 - smooth * Math.PI * 2;
    const orbitR = L * 0.82;
    hx = anchorX + Math.cos(theta) * 16 * unit;
    hy = anchorY + Math.sin(theta) * 12 * unit;
    x = hx + Math.cos(theta) * orbitR;
    y = hy + Math.sin(theta) * orbitR;
    spin = 72 + (ct - 1.8) * 38;
    rpm = Math.round(6150 - p * 900);
    trick = 'AROUND THE WORLD';
    orbiting = true;
    orbitProgress = p;
  } else if (ct < 3.9) {
    // Phase 4: Crisp Bind Tug & Rapid Climb
    const p = (ct - 3.2) / 0.7;
    const tug = p < 0.26 ? Math.sin((p / 0.26) * Math.PI) : 0;
    const climb = p < 0.16 ? 0 : Math.pow((p - 0.16) / 0.84, 1.3);
    hy = anchorY - tug * 34 * unit;
    const currentLen = L * (1 - climb);
    x = anchorX;
    y = hy + currentLen;
    stringWave = tug;
    spin = 125 - climb * 38;
    rpm = Math.round(5250 * (1 - climb * 0.85));
    trick = p < 0.28 ? 'BIND TUG' : 'CLIMB RETURN';
  } else {
    // Phase 5: Damped Catch & Next Throw Anticipation
    const p = (ct - 3.9) / 0.3;
    const bob = Math.sin(p * Math.PI * 2) * 14 * unit * (1 - p * 0.5);
    hy = anchorY + bob;
    x = anchorX;
    y = hy + 18 * unit + Math.max(0, p - 0.55) * 40 * unit;
    spin = 87 + p * 8;
    rpm = Math.round(800 + p * 900);
    trick = 'CATCH';
  }

  return { hx, hy, x, y, spin, rpm, trick, stringWave, sleeping, orbiting, orbitProgress, L, deckY };
}

function drawYoYo(x, y, spin, sleeping, orbiting) {
  const r = YOYO_RADIUS * unit;
  ctx.save();
  ctx.translate(x, y);

  // Outer gyroscopic aura while spinning fast
  if (sleeping || orbiting) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.34, 0, Math.PI * 2);
    ctx.strokeStyle = orbiting ? 'rgba(86, 216, 255, 0.34)' : 'rgba(255, 200, 87, 0.34)';
    ctx.lineWidth = 2 * unit;
    ctx.setLineDash([10 * unit, 8 * unit]);
    ctx.rotate(spin * 0.35);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.rotate(-spin * 0.35);
  }

  ctx.rotate(spin);

  // Outer crimson anodized shell
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ff4d5a';
  ctx.fill();
  ctx.lineWidth = 2.4 * unit;
  ctx.strokeStyle = '#f7efe2';
  ctx.stroke();

  // Machined cream rim weight ring
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.fillStyle = '#181d2b';
  ctx.fill();

  // 6 high-contrast radial spokes so rotation speed reads unmistakably
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.74, a, a + 0.34);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#56d8ff' : '#f7efe2';
    ctx.fill();
  }

  // Center steel ball-bearing hub
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1018';
  ctx.fill();
  ctx.lineWidth = 2 * unit;
  ctx.strokeStyle = '#ffc857';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = '#f7efe2';
  ctx.fill();

  ctx.restore();
}

function render(now) {
  const t = now + WARMUP;
  const s = routineAt(t);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric calibration orbit circle centered on anchor
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4 * unit, 7 * unit]);
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, s.L * 0.84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Floor deck line under sleeper height
  ctx.strokeStyle = 'rgba(86, 216, 255, 0.22)';
  ctx.lineWidth = 1.2 * unit;
  ctx.beginPath();
  ctx.moveTo(anchorX - 230 * unit, s.deckY);
  ctx.lineTo(anchorX + 230 * unit, s.deckY);
  ctx.stroke();
  ctx.restore();

  // Glowing motion ribbon trail during orbit or rapid drop/climb
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < TRAIL_POINTS; i++) {
    const p0 = routineAt(t - (i - 1) * 0.026);
    const p1 = routineAt(t - i * 0.026);
    const dist = Math.hypot(p0.x - p1.x, p0.y - p1.y);
    if (dist > 120 * unit) continue;
    const alpha = (1 - i / TRAIL_POINTS) * (s.orbiting ? 0.62 : 0.28);
    ctx.strokeStyle = s.orbiting
      ? `rgba(86, 216, 255, ${alpha})`
      : `rgba(255, 77, 90, ${alpha})`;
    ctx.lineWidth = (1 - i / TRAIL_POINTS) * 14 * unit;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();

  // String with optional transverse bind-tug wave
  ctx.save();
  ctx.strokeStyle = '#f4efe6';
  ctx.lineWidth = 2.2 * unit;
  ctx.beginPath();
  const segs = 20;
  const dx = s.x - s.hx;
  const dy = s.y - s.hy;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const wave = s.stringWave * Math.sin(f * Math.PI * 3) * Math.sin(f * Math.PI) * 18 * unit;
    const px = s.hx + dx * f + nx * wave;
    const py = s.hy + dy * f + ny * wave;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();

  // Floor friction sparks during Walk the Dog / Sleeper
  if (s.sleeping) {
    ctx.save();
    for (let sp = 0; sp < 7; sp++) {
      const life = ((t * 4.5 + sp * 0.37) % 1);
      const sx = s.x - (20 + life * 75) * unit * (sp % 2 === 0 ? 1 : -0.6);
      const sy = s.deckY - Math.sin(life * Math.PI) * (16 + (sp % 3) * 10) * unit;
      ctx.fillStyle = sp % 2 === 0
        ? `rgba(255, 200, 87, ${(1 - life) * 0.9})`
        : `rgba(86, 216, 255, ${(1 - life) * 0.85})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (2.6 - life * 1.8) * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Stylized finger loop / hand anchor node
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.hx, s.hy, 11 * unit, 0, Math.PI * 2);
  ctx.fillStyle = '#192030';
  ctx.fill();
  ctx.lineWidth = 2.4 * unit;
  ctx.strokeStyle = '#f4efe6';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(s.hx, s.hy, 3.5 * unit, 0, Math.PI * 2);
  ctx.fillStyle = '#ff4d5a';
  ctx.fill();
  ctx.restore();

  // Yo-yo disc
  drawYoYo(s.x, s.y, s.spin, s.sleeping, s.orbiting);

  trickEl.textContent = s.trick;
  rpmEl.textContent = `${s.rpm.toLocaleString()} RPM`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
