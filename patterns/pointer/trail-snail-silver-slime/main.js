/**
 * Snail slime trail. The pointer is followed by a slow, smoothed "snail head" that keeps
 * gliding for a moment after the cursor stops, stamping glossy silver slime beads along
 * its path. Each bead shrinks and evaporates over a couple of seconds and occasionally
 * throws off a twinkle, so a fresh trail always reads wet and an old one dries away.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 4.4; // how lazily the snail head chases the pointer (higher = tighter)
const EVAPORATE_SECONDS = 2.8; // seconds for a slime bead to evaporate
const STAMP_SPACING = 7; // px of travel between slime beads
const BEAD_RADIUS = [13, 19]; // min / max bead radius in px
const MAX_BEADS = 340; // ring-buffer capacity
const GLINT_CHANCE = 0.16; // chance a fresh bead throws off a twinkle
const MAX_GLINTS = 70;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-trail]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// One glossy bead sprite: an off-centre radial gradient gives the wet silver highlight
// for free, so the frame loop only blits images.
const sprite = document.createElement('canvas');
sprite.width = 96;
sprite.height = 96;
{
  const s = sprite.getContext('2d');
  const g = s.createRadialGradient(38, 34, 3, 48, 52, 44);
  g.addColorStop(0, 'rgba(244, 248, 252, 0.98)');
  g.addColorStop(0.32, 'rgba(196, 208, 224, 0.62)');
  g.addColorStop(0.68, 'rgba(126, 138, 158, 0.3)');
  g.addColorStop(1, 'rgba(110, 120, 140, 0)');
  s.fillStyle = g;
  s.fillRect(0, 0, 96, 96);
}

const beads = [];
const glints = [];
const pointer = { x: W / 2, y: H / 2, seen: false };
const head = { x: W / 2, y: H / 2, stampX: W / 2, stampY: H / 2 };

hero.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  if (!pointer.seen) {
    head.x = pointer.x;
    head.y = pointer.y;
    head.stampX = pointer.x;
    head.stampY = pointer.y;
    pointer.seen = true;
  }
});
hero.addEventListener('pointerleave', () => {
  pointer.seen = false;
});

function stamp(x, y, t) {
  if (beads.length >= MAX_BEADS) beads.shift();
  const r = BEAD_RADIUS[0] + Math.random() * (BEAD_RADIUS[1] - BEAD_RADIUS[0]);
  beads.push({ x: x + (Math.random() - 0.5) * 3, y: y + (Math.random() - 0.5) * 3, r, born: t });
  if (Math.random() < GLINT_CHANCE && glints.length < MAX_GLINTS) {
    const a = Math.random() * Math.PI * 2;
    const d = r + 6 + Math.random() * 16;
    glints.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, born: t, life: 1.3, size: 1.4 + Math.random() * 1.8 });
  }
}

function update(dt, t) {
  const k = 1 - Math.exp(-dt * GLIDE);
  head.x += (pointer.x - head.x) * k;
  head.y += (pointer.y - head.y) * k;
  if (pointer.seen && Math.hypot(head.x - head.stampX, head.y - head.stampY) > STAMP_SPACING) {
    stamp(head.x, head.y, t);
    head.stampX = head.x;
    head.stampY = head.y;
  }
  for (let i = glints.length - 1; i >= 0; i--) {
    if (t - glints[i].born > glints[i].life) glints.splice(i, 1);
  }
}

function drawShell(t) {
  const bob = Math.sin(t * 6.4) * 1.2;
  ctx.save();
  ctx.translate(head.x, head.y + bob);

  // Body slug
  ctx.fillStyle = '#d9c9a8';
  ctx.beginPath();
  ctx.ellipse(2, 8, 17, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye stalks leaning toward the direction of travel
  ctx.strokeStyle = '#d9c9a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, 4);
  ctx.lineTo(19, -6);
  ctx.moveTo(16, 6);
  ctx.lineTo(24, -2);
  ctx.stroke();
  ctx.fillStyle = '#2a2a30';
  ctx.beginPath();
  ctx.arc(19.6, -7, 1.8, 0, Math.PI * 2);
  ctx.arc(24.6, -3, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Shell: a two-tone spiral disc
  ctx.fillStyle = '#e8d3ab';
  ctx.beginPath();
  ctx.arc(0, -6, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a9764e';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 3.4; a += 0.2) {
    const r = 1.4 + a * 1.62;
    const px = Math.cos(a) * r;
    const py = -6 + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function render(t) {
  ctx.clearRect(0, 0, W, H);

  // Continuous slime ribbon under the beads: join neighbouring fresh beads with a
  // tapered silver stroke so the trail reads as one glossy streak, not separate dots.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < beads.length; i++) {
    const a = beads[i - 1];
    const b = beads[i];
    const lifeA = Math.max(0, 1 - (t - a.born) / EVAPORATE_SECONDS);
    const lifeB = Math.max(0, 1 - (t - b.born) / EVAPORATE_SECONDS);
    const life = Math.min(lifeA, lifeB);
    if (life <= 0.05) continue;
    if (Math.hypot(b.x - a.x, b.y - a.y) > 26) continue;
    ctx.strokeStyle = `rgba(198, 209, 224, ${life * 0.45})`;
    ctx.lineWidth = Math.min(a.r, b.r) * 1.5 * (0.6 + 0.4 * life);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  // Slime beads, oldest first so fresh slime paints over it
  for (const b of beads) {
    const age = t - b.born;
    const life = Math.max(0, 1 - age / EVAPORATE_SECONDS);
    if (life <= 0) continue;
    const s = b.r * 2 * (0.55 + 0.45 * life);
    ctx.globalAlpha = Math.pow(life, 1.15) * 0.9;
    ctx.drawImage(sprite, b.x - s / 2, b.y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;

  // Twinkles thrown off by fresh slime
  for (const g of glints) {
    const age = (t - g.born) / g.life;
    const a = Math.sin(Math.PI * Math.min(1, age)) * 0.9;
    ctx.fillStyle = `rgba(240, 246, 252, ${a})`;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.size, 0, Math.PI * 2);
    ctx.fill();
  }

  drawShell(t);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.09, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  update(dt, t);
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
