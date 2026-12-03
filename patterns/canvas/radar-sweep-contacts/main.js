/**
 * Phosphor green/cyan 360-degree radar sweep with fading echo blips and range rings.
 *
 * The conical phosphor sweep wedge is pre-baked onto an offscreen canvas on layout and rotated
 * with a single drawImage call each frame. Contact blips evaluate their angular lag behind the
 * beam analytically so every echo flashes on contact and fades smoothly across the full sweep.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SPEED = 1.65; // radar beam angular speed in radians per second
const WEDGE_ARC = 1.15; // phosphor afterglow trail span in radians
const RANGE_RINGS = 4; // concentric nautical distance rings
const CONTACT_COUNT = 14; // active radar echoes inside the sweep radius
const CENTER_X_RATIO = 0.65; // horizontal scope center on wide viewports
const RADIUS_SCALE = 0.41; // scope radius as a share of viewport height
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const TWO_PI = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const azEl = document.querySelector('[data-az]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let radius = 200;
let wedgeCanvas = null;
let scopeGlow = null;

// Deterministic contact echoes with subtle orbital/heading drift.
let seed = 7713;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const contacts = [];
for (let i = 0; i < CONTACT_COUNT; i++) {
  contacts.push({
    angle: (i / CONTACT_COUNT) * TWO_PI + (rand() - 0.5) * 0.25,
    dist: 0.22 + rand() * 0.72,
    driftA: (rand() - 0.5) * 0.04,
    driftR: (rand() - 0.5) * 0.012,
    code: `V-${String(104 + i * 7).padStart(3, '0')}`,
    size: i % 4 === 0 ? 4.4 : 3.2,
  });
}

function buildWedge(r) {
  const size = Math.ceil(r * 2) + 4;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const mid = size / 2;

  const slices = 44;
  for (let i = 0; i < slices; i++) {
    const f0 = i / slices;
    const f1 = (i + 1) / slices;
    const a0 = -f1 * WEDGE_ARC;
    const a1 = -f0 * WEDGE_ARC;
    const strength = Math.pow(1 - f0, 2.2);
    g.fillStyle = `rgba(54, 248, 198, ${strength * 0.34})`;
    g.beginPath();
    g.moveTo(mid, mid);
    g.arc(mid, mid, r, a0, a1);
    g.closePath();
    g.fill();
  }

  // Crisp phosphor leading beam edge at angle 0.
  const beamGrad = g.createLinearGradient(mid, mid, mid + r, mid);
  beamGrad.addColorStop(0, 'rgba(180, 255, 236, 0.95)');
  beamGrad.addColorStop(0.7, 'rgba(59, 242, 184, 0.92)');
  beamGrad.addColorStop(1, 'rgba(72, 236, 255, 0.98)');
  g.strokeStyle = beamGrad;
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(mid, mid);
  g.lineTo(mid + r, mid);
  g.stroke();

  return off;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cx = width >= 900 ? width * CENTER_X_RATIO : width * 0.5;
  cy = height * 0.5;
  radius = Math.max(90, Math.min(width * 0.36, height * RADIUS_SCALE));
  wedgeCanvas = buildWedge(radius);

  scopeGlow = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, radius * 1.18);
  scopeGlow.addColorStop(0, 'rgba(22, 108, 92, 0.24)');
  scopeGlow.addColorStop(0.75, 'rgba(8, 44, 39, 0.16)');
  scopeGlow.addColorStop(1, 'rgba(4, 12, 11, 0)');
}

function render(now) {
  const t = now + 0.85;
  const sweep = (t * SWEEP_SPEED) % TWO_PI;

  if (azEl) {
    const deg = Math.floor((((sweep + Math.PI / 2) % TWO_PI) * 180) / Math.PI);
    azEl.textContent = `${String(deg).padStart(3, '0')}°`;
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#040c0b';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = scopeGlow;
  ctx.fillRect(0, 0, width, height);

  // Scope circular dish background.
  ctx.fillStyle = 'rgba(5, 22, 20, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TWO_PI);
  ctx.fill();

  // Concentric range rings and radial bearing lines.
  ctx.strokeStyle = 'rgba(66, 232, 188, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= RANGE_RINGS; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (radius * i) / RANGE_RINGS, 0, TWO_PI);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(66, 232, 188, 0.13)';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    ctx.moveTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.lineTo(cx - Math.cos(a) * radius, cy - Math.sin(a) * radius);
  }
  ctx.stroke();

  // Outer compass bezel ticks.
  ctx.strokeStyle = 'rgba(72, 242, 198, 0.36)';
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TWO_PI;
    const major = i % 6 === 0;
    const r0 = radius + 4;
    const r1 = radius + (major ? 12 : 7);
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
  }
  ctx.stroke();

  // Range ring distance labels.
  ctx.font = `500 10px ${MONO}`;
  ctx.fillStyle = 'rgba(110, 234, 198, 0.56)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 1; i <= RANGE_RINGS; i++) {
    ctx.fillText(`${i * 25}NM`, cx + 6, cy - (radius * i) / RANGE_RINGS + 10);
  }

  // Rotated pre-baked phosphor sweep beam.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sweep);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(wedgeCanvas, -wedgeCanvas.width / 2, -wedgeCanvas.height / 2);
  ctx.restore();

  // Illuminated fading radar echo contacts.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < contacts.length; i++) {
    const c = contacts[i];
    const ca = (c.angle + t * c.driftA) % TWO_PI;
    const cr = (c.dist + Math.sin(t * 0.4 + i) * 0.02) * radius;
    const x = cx + Math.cos(ca) * cr;
    const y = cy + Math.sin(ca) * cr;

    // Angular lag behind the leading sweep edge (0 = just pinged, TWO_PI = oldest).
    const lag = (((sweep - ca) % TWO_PI) + TWO_PI) % TWO_PI;
    const decay = Math.exp(-(lag * 1.15));
    const brightness = Math.max(0.08, decay);

    // Expanding echo ring right after the sweep crosses the contact.
    if (lag < 0.75) {
      const pingT = lag / 0.75;
      ctx.strokeStyle = `rgba(92, 255, 220, ${(1 - pingT) * 0.78})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, c.size + pingT * 18, 0, TWO_PI);
      ctx.stroke();
    }

    // Phosphor echo glow & core dot.
    ctx.fillStyle = `rgba(54, 248, 200, ${brightness * 0.32})`;
    ctx.beginPath();
    ctx.arc(x, y, c.size * (2.2 + brightness * 1.4), 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = `rgba(186, 255, 240, ${brightness})`;
    ctx.beginPath();
    ctx.arc(x, y, c.size, 0, TWO_PI);
    ctx.fill();

    if (brightness > 0.36) {
      ctx.font = `500 10px ${MONO}`;
      ctx.fillStyle = `rgba(136, 255, 224, ${brightness * 0.9})`;
      ctx.fillText(c.code, x + 9, y - 6);
    }
  }

  // Center scope origin reticle.
  ctx.fillStyle = '#c8fff0';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, TWO_PI);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
