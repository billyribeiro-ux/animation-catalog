/**
 * Radar Cone Scanner.
 *
 * A luminous phosphor radar cone pivots smoothly around the scope hub to lock onto the
 * pointer's bearing angle. Hidden coordinate blips across the field illuminate brightly
 * inside the cone and decay with realistic phosphor persistence once swept.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CONE_HALF_ANGLE = 0.5; // radians half-width of the illuminated radar cone (~57° full cone)
const LOCK_RATE = 9.5; // angular tracking speed toward pointer bearing
const REST_ANGLE = 1.08; // radians initial resting azimuth (~62° SSE) before pointer entry
const PHOSPHOR_DECAY = 1.35; // decay rate per second for recently swept blips
const HUB_POS = [0.43, 0.54]; // normalized scope hub coordinates
const BLIP_SPECS = [
  { code: 'N-01', deg: -96, dist: 0.72, warn: false },
  { code: 'NE-04', deg: -44, dist: 0.54, warn: false },
  { code: 'NE-08', deg: -26, dist: 0.82, warn: true },
  { code: 'E-11', deg: -12, dist: 0.44, warn: false },
  { code: 'E-16', deg: 14, dist: 0.76, warn: false },
  { code: 'SE-07', deg: 48, dist: 0.62, warn: false },
  { code: 'SE-19', deg: 64, dist: 0.84, warn: true },
  { code: 'S-14', deg: 82, dist: 0.46, warn: false },
  { code: 'S-21', deg: 112, dist: 0.78, warn: false },
  { code: 'SW-08', deg: 138, dist: 0.58, warn: false },
  { code: 'SW-15', deg: 152, dist: 0.83, warn: true },
  { code: 'W-22', deg: 168, dist: 0.48, warn: false },
  { code: 'W-05', deg: -172, dist: 0.74, warn: false },
  { code: 'NW-12', deg: -146, dist: 0.64, warn: false },
  { code: 'NW-18', deg: -124, dist: 0.85, warn: true },
  { code: 'N-09', deg: -72, dist: 0.36, warn: false },
  { code: 'SE-03', deg: 34, dist: 0.34, warn: false },
  { code: 'SW-11', deg: 144, dist: 0.34, warn: false },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const bearingEl = document.querySelector('[data-bearing]');
const angleEl = document.querySelector('[data-angle]');
const countEl = document.querySelector('[data-count]');
const listEl = document.querySelector('[data-list]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

let width = 1;
let height = 1;
let hubX = 0;
let hubY = 0;
let radius = 240;

const blips = BLIP_SPECS.map((spec) => ({
  ...spec,
  rad: (spec.deg * Math.PI) / 180,
  glow: 0,
  ping: 0,
}));

const target = { angle: REST_ANGLE, active: false, px: 0, py: 0 };
let beamAngle = REST_ANGLE;

function wrapAngle(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  hubX = width * HUB_POS[0];
  hubY = height * HUB_POS[1];
  radius = Math.min(width * 0.25, height * 0.39);
}

resize();
new ResizeObserver(resize).observe(stage);

// Seed initial illumination inside resting cone so frame 0 reads crisply
for (const b of blips) {
  const diff = Math.abs(wrapAngle(b.rad - beamAngle));
  if (diff < CONE_HALF_ANGLE) {
    b.glow = 1 - (diff / CONE_HALF_ANGLE) * 0.35;
  }
}

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  target.active = true;
  target.px = px;
  target.py = py;
  const dx = px - hubX;
  const dy = py - hubY;
  if (Math.hypot(dx, dy) > 8) {
    target.angle = Math.atan2(dy, dx);
  }
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const t = now * 0.001;

  const desired = target.active ? target.angle : REST_ANGLE + Math.sin(t * 0.6) * 0.06;
  const delta = wrapAngle(desired - beamAngle);
  beamAngle = wrapAngle(beamAngle + delta * (1 - Math.exp(-LOCK_RATE * dt)));

  ctx.clearRect(0, 0, width, height);

  // Subtle background tactical coordinate grid
  ctx.save();
  ctx.strokeStyle = 'rgba(70, 245, 167, 0.045)';
  ctx.lineWidth = 1;
  const step = 64;
  ctx.beginPath();
  for (let x = hubX % step; x < width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = hubY % step; y < height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Concentric radar range rings & radial crosshair
  ctx.fillStyle = 'rgba(8, 24, 18, 0.64)';
  ctx.beginPath();
  ctx.arc(hubX, hubY, radius, 0, Math.PI * 2);
  ctx.fill();

  for (let r = 1; r <= 4; r++) {
    const rr = (radius * r) / 4;
    ctx.strokeStyle = r === 4 ? 'rgba(70, 245, 167, 0.34)' : 'rgba(70, 245, 167, 0.15)';
    ctx.lineWidth = r === 4 ? 1.5 : 1;
    ctx.beginPath();
    ctx.arc(hubX, hubY, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree ticks along outer perimeter
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI * 2) / 36;
    const major = i % 3 === 0;
    const r0 = radius - (major ? 11 : 6);
    ctx.strokeStyle = major ? 'rgba(70, 245, 167, 0.38)' : 'rgba(70, 245, 167, 0.16)';
    ctx.lineWidth = major ? 1.4 : 1;
    ctx.beginPath();
    ctx.moveTo(hubX + Math.cos(a) * r0, hubY + Math.sin(a) * r0);
    ctx.lineTo(hubX + Math.cos(a) * radius, hubY + Math.sin(a) * radius);
    ctx.stroke();
  }

  // Crosshair axes
  ctx.strokeStyle = 'rgba(70, 245, 167, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hubX - radius, hubY);
  ctx.lineTo(hubX + radius, hubY);
  ctx.moveTo(hubX, hubY - radius);
  ctx.lineTo(hubX, hubY + radius);
  ctx.stroke();

  // Layered luminous radar cone centered on beamAngle
  const slices = 18;
  for (let s = 0; s < slices; s++) {
    const u0 = s / slices;
    const u1 = (s + 1) / slices;
    const a0 = beamAngle - CONE_HALF_ANGLE + u0 * CONE_HALF_ANGLE * 2;
    const a1 = beamAngle - CONE_HALF_ANGLE + u1 * CONE_HALF_ANGLE * 2;
    const centerWeight = 1 - Math.abs((u0 + u1) * 0.5 - 0.5) * 2;
    const alpha = 0.04 + centerWeight * centerWeight * 0.24;

    const grad = ctx.createRadialGradient(hubX, hubY, 8, hubX, hubY, radius);
    grad.addColorStop(0, `rgba(70, 245, 167, ${(alpha * 1.45).toFixed(3)})`);
    grad.addColorStop(0.65, `rgba(46, 212, 146, ${(alpha * 0.95).toFixed(3)})`);
    grad.addColorStop(1, `rgba(26, 168, 118, ${(alpha * 0.35).toFixed(3)})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.arc(hubX, hubY, radius, a0, a1);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp cone edge rays & bright centerline lock ray
  for (const edge of [-CONE_HALF_ANGLE, CONE_HALF_ANGLE]) {
    const ea = beamAngle + edge;
    ctx.strokeStyle = 'rgba(70, 245, 167, 0.42)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(hubX + Math.cos(ea) * radius, hubY + Math.sin(ea) * radius);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(174, 255, 222, 0.88)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(hubX, hubY);
  ctx.lineTo(hubX + Math.cos(beamAngle) * radius, hubY + Math.sin(beamAngle) * radius);
  ctx.stroke();

  // Outer arc highlight spanning the locked cone
  ctx.strokeStyle = 'rgba(116, 255, 198, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(hubX, hubY, radius, beamAngle - CONE_HALF_ANGLE, beamAngle + CONE_HALF_ANGLE);
  ctx.stroke();

  // Update & draw coordinate blips (hidden outside cone, glowing brightly inside cone)
  const activeCodes = [];
  ctx.font = `500 11px ${MONO}`;
  ctx.textBaseline = 'middle';

  for (const b of blips) {
    const diff = Math.abs(wrapAngle(b.rad - beamAngle));
    const inside = diff <= CONE_HALF_ANGLE;
    if (inside) {
      const targetGlow = 0.55 + (1 - diff / CONE_HALF_ANGLE) * 0.45;
      b.glow = Math.max(b.glow, targetGlow);
      b.ping = (b.ping + dt * 1.4) % 1;
      activeCodes.push(b.code);
    } else {
      b.glow = Math.max(0, b.glow - PHOSPHOR_DECAY * dt);
    }

    const bx = hubX + Math.cos(b.rad) * (radius * b.dist);
    const by = hubY + Math.sin(b.rad) * (radius * b.dist);

    if (b.glow < 0.03) {
      // Barely-visible latent dot hinting at hidden coordinates
      ctx.fillStyle = 'rgba(70, 245, 167, 0.08)';
      ctx.beginPath();
      ctx.arc(bx, by, 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    const hue = b.warn ? '255, 188, 76' : '78, 255, 178';

    // Expanding radar ping ring
    if (inside) {
      const pingR = 7 + b.ping * 22;
      ctx.strokeStyle = `rgba(${hue}, ${((1 - b.ping) * b.glow * 0.72).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx, by, pingR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft phosphor bloom
    ctx.fillStyle = `rgba(${hue}, ${(b.glow * 0.3).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();

    // Bright blip core
    ctx.fillStyle = `rgba(${hue}, ${Math.min(1, b.glow * 1.1).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx, by, 4.4, 0, Math.PI * 2);
    ctx.fill();

    // Coordinate callout tag for illuminated blips
    if (b.glow > 0.28) {
      ctx.fillStyle = `rgba(${hue}, ${Math.min(0.95, b.glow).toFixed(3)})`;
      ctx.fillText(b.code, bx + 11, by - 7);
    }
  }

  // Center emitter hub
  ctx.fillStyle = '#071711';
  ctx.strokeStyle = '#68ffbd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hubX, hubY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pointer target reticle when active
  if (target.active) {
    ctx.strokeStyle = 'rgba(174, 255, 222, 0.62)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(target.px, target.py, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  const normDeg = ((beamAngle * 180) / Math.PI + 360) % 360;
  bearingEl.textContent = `${String(Math.round(normDeg)).padStart(3, '0')}°`;
  angleEl.textContent = `${normDeg.toFixed(1).padStart(5, '0')}°`;
  countEl.textContent = String(activeCodes.length).padStart(2, '0');
  listEl.textContent = activeCodes.length ? activeCodes.slice(0, 4).join(' · ') : 'Scanning...';

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
