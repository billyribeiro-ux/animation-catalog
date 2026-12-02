/**
 * Radar scope. A beam sweeps the disc once every SWEEP_SECONDS and trails an afterglow that
 * is rendered once, off-screen, as a conic gradient and from then on only rotated. Every
 * contact is lit by how long ago the beam passed it, so the whole scope is a pure function of
 * the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SECONDS = 4; // seconds for one full rotation
const TAIL = 75; // degrees of afterglow trailing the beam
const DECAY = 1.4; // seconds a blip takes to fade to about a third of its brightness
const CONTACTS = 9; // blips inside the sector
const RINGS = 4; // range rings
const RANGE_KM = 240; // range of the outer ring, used by the labels
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const PALETTE = {
  bg: '#04110c', line: '#5eea7a', beam: '#c6ffdb', dim: '#5f9c82', ink: '#d9f5e6', faint: 'rgba(94, 234, 122, 0.15)',
};
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const bearing = document.querySelector('[data-bearing]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// The afterglow, drawn once: brightest along the beam's edge (pointing up), fading back.
const wedge = document.createElement('canvas');
wedge.width = wedge.height = 480;
{
  const g = wedge.getContext('2d');
  const gradient = g.createConicGradient(-Math.PI / 2, 240, 240);
  const bright = 'rgba(94, 234, 122, 0.5)';
  const dark = 'rgba(94, 234, 122, 0)';
  gradient.addColorStop(0, bright);
  gradient.addColorStop(0.004, dark);
  gradient.addColorStop(1 - TAIL / 360, dark);
  gradient.addColorStop(1, bright);
  g.fillStyle = gradient;
  g.beginPath();
  g.arc(240, 240, 239, 0, TAU);
  g.fill();
}

// Contacts wander on slow circles of their own; a seeded generator keeps them the same each visit.
let seed = 5;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const radius = new Float32Array(CONTACTS);
const heading = new Float32Array(CONTACTS);
const drift = new Float32Array(CONTACTS);
const wobble = new Float32Array(CONTACTS);
const phase = new Float32Array(CONTACTS);
const labels = [];
const shownRange = new Int16Array(CONTACTS);
for (let index = 0; index < CONTACTS; index++) {
  radius[index] = 0.2 + random() * 0.62;
  heading[index] = random() * TAU;
  drift[index] = (random() - 0.5) * 0.08;
  wobble[index] = 0.03 + random() * 0.04;
  phase[index] = random() * TAU;
  labels.push(`${'KXQRAV'[index % 6]}${2 + Math.floor(random() * 7)}-${110 + Math.floor(random() * 870)}`);
}

const scope = { x: 0, y: 0, r: 100 };
let width = 1;
let height = 1;
let unit = 1;
let face = null;
let shownBearing = -1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.4, height / 720));
  const stacked = width < 900;
  scope.r = Math.min(height * (stacked ? 0.26 : 0.4), width * 0.3);
  scope.x = width * (stacked ? 0.5 : 0.7);
  scope.y = height * (stacked ? 0.68 : 0.5);
  face = ctx.createRadialGradient(scope.x, scope.y, 0, scope.x, scope.y, scope.r);
  face.addColorStop(0, '#0a2a1d');
  face.addColorStop(1, '#05170f');
}

function render(now) {
  const turn = (now / SWEEP_SECONDS) * TAU; // radians clockwise from north
  const beam = turn - Math.PI / 2; // the same direction in canvas terms (0 = east)
  const { x, y, r } = scope;
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  // Face, range rings, crosshair and rim.
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = PALETTE.faint;
  ctx.beginPath();
  for (let ring = 1; ring <= RINGS; ring++) {
    ctx.moveTo(x + (r * ring) / RINGS, y);
    ctx.arc(x, y, (r * ring) / RINGS, 0, TAU);
  }
  ctx.moveTo(x - r, y);
  ctx.lineTo(x + r, y);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(94, 234, 122, 0.55)';
  ctx.lineWidth = 1.5 * unit;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();

  // Bearing ticks every 10°, numbered every 30°.
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(94, 234, 122, 0.45)';
  ctx.beginPath();
  for (let degree = 0; degree < 360; degree += 10) {
    const angle = (degree / 180) * Math.PI - Math.PI / 2;
    const inner = r + 8 * unit;
    const outer = r + (degree % 30 ? 14 : 20) * unit;
    ctx.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
    ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.dim;
  for (let degree = 0; degree < 360; degree += 30) {
    const angle = (degree / 180) * Math.PI - Math.PI / 2;
    ctx.fillText(String(degree).padStart(3, '0'), x + Math.cos(angle) * (r + 38 * unit), y + Math.sin(angle) * (r + 38 * unit));
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(95, 156, 130, 0.75)';
  for (let ring = 1; ring <= RINGS; ring++) {
    ctx.fillText(String((RANGE_KM * ring) / RINGS), x + 7 * unit, y - (r * ring) / RINGS + 11 * unit);
  }

  // Afterglow and beam: the wedge image points up, so it is turned to the beam's direction.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(beam + Math.PI / 2);
  ctx.drawImage(wedge, -r, -r, r * 2, r * 2);
  ctx.globalAlpha = 0.2;
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 10 * unit;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -r);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = PALETTE.beam;
  ctx.lineWidth = 2 * unit;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 2 - r);
  ctx.stroke();
  ctx.fillStyle = PALETTE.beam;
  ctx.beginPath();
  ctx.arc(0, 4 * unit - r, 3.5 * unit, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Contacts: a ping ring right after the beam passes, then a slow fade until the next pass.
  const omega = TAU / SWEEP_SECONDS;
  ctx.textAlign = 'left';
  ctx.lineWidth = 1;
  for (let index = 0; index < CONTACTS; index++) {
    const angle = heading[index] + drift[index] * now;
    const distance = radius[index] + wobble[index] * Math.sin(now * 0.21 + phase[index]);
    const bx = x + Math.cos(angle) * distance * r;
    const by = y + Math.sin(angle) * distance * r;
    const since = ((((beam - angle) % TAU) + TAU) % TAU) / omega;
    const glow = Math.exp(-since / DECAY);
    const km = Math.round(distance * RANGE_KM);
    if (km !== shownRange[index]) {
      shownRange[index] = km;
      labels[index] = `${labels[index].split('  ')[0]}  ${km} km`;
    }
    ctx.globalAlpha = Math.max(0, 0.7 - since * 0.2);
    ctx.strokeStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(bx, by, (6 + since * 30) * unit, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.3 + glow * 0.7;
    ctx.fillStyle = PALETTE.beam;
    ctx.beginPath();
    ctx.arc(bx, by, (3 + glow * 2.2) * unit, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.3 + glow * 0.7;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(labels[index], bx + 15 * unit, by - 11 * unit);
    ctx.strokeStyle = 'rgba(217, 245, 230, 0.5)';
    ctx.beginPath();
    ctx.moveTo(bx + 5 * unit, by - 4 * unit);
    ctx.lineTo(bx + 12 * unit, by - 8 * unit);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const degrees = Math.floor(((turn / TAU) * 360) % 360);
  if (degrees !== shownBearing) {
    shownBearing = degrees;
    bearing.textContent = `${String(degrees).padStart(3, '0')}°`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
