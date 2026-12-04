/**
 * Scratch-card foil reveal.
 *
 * The foil is a canvas painted once with a metallic gradient, embossed "scratch to reveal"
 * rows and grain. Pointer travel is stamped with destination-out radial brushes, so the
 * layer erases cleanly wherever the cursor passes and the artwork below shows through.
 * Stamp areas feed an exponential estimate of the revealed share, read out under the card;
 * past the threshold the whole foil fades away. Sparkle particles spawn at the brush edge
 * on a tiny canvas that only animates while particles are alive.
 */

const card = document.querySelector('[data-card]');
const foil = document.querySelector('[data-foil]');
const spark = document.querySelector('[data-spark]');
const pctEl = document.querySelector('[data-pct]');
const ctxF = foil.getContext('2d');
const ctxS = spark.getContext('2d');

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH = 46; // radius of the erasing stamp
const STAMP_SPACING = 11; // px between stamps along the pointer path
const REVEAL_ALL = 0.62; // revealed share at which the whole foil fades away
const OVERLAP_FACTOR = 0.5; // share of a stamp's area that is genuinely new
// ---------------------------------------------------------------------------------------------

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let cardW = 1;
let cardH = 1;
let revealedArea = 0;
let done = false;
const particles = [];
let sparkRaf = 0;

function paintFoil() {
  const w = cardW;
  const h = cardH;
  ctxF.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctxF.globalCompositeOperation = 'source-over';
  const metal = ctxF.createLinearGradient(0, 0, w, h);
  metal.addColorStop(0, '#b9bdc7');
  metal.addColorStop(0.28, '#eef0f4');
  metal.addColorStop(0.5, '#9aa0ac');
  metal.addColorStop(0.72, '#f4f5f8');
  metal.addColorStop(1, '#c3c7d0');
  ctxF.fillStyle = metal;
  ctxF.fillRect(0, 0, w, h);

  const noise = document.querySelector('link[href="/shared/base.css"]'); // noise is an asset, not css
  void noise;
  const image = new Image();
  image.onload = () => {
    ctxF.globalAlpha = 0.2;
    ctxF.globalCompositeOperation = 'overlay';
    for (let y = 0; y < h; y += 512) {
      for (let x = 0; x < w; x += 512) ctxF.drawImage(image, x, y, 512, 512);
    }
    ctxF.globalAlpha = 1;
    ctxF.globalCompositeOperation = 'source-over';
  };
  image.src = '/assets/noise.png';

  // Embossed label rows.
  ctxF.save();
  ctxF.translate(w / 2, h / 2);
  ctxF.rotate(-0.24);
  const size = Math.max(12, Math.round(w * 0.021));
  ctxF.font = `700 ${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  const label = 'SCRATCH TO REVEAL   ✦   ';
  const step = Math.max(size * 3, ctxF.measureText(label).width);
  for (let y = -h; y <= h; y += size * 3.2) {
    for (let x = -w; x <= w; x += step) {
      ctxF.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctxF.fillText(label, x, y - 1);
      ctxF.fillStyle = 'rgba(28, 30, 38, 0.16)';
      ctxF.fillText(label, x, y);
    }
  }
  ctxF.restore();

  ctxF.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctxF.lineWidth = 1.5;
  ctxF.strokeRect(8.5, 8.5, w - 17, h - 17);
}

function sizeCanvases() {
  const rect = card.getBoundingClientRect();
  cardW = Math.max(1, rect.width);
  cardH = Math.max(1, rect.height);
  for (const c of [foil, spark]) {
    c.width = Math.round(cardW * DPR);
    c.height = Math.round(cardH * DPR);
  }
  ctxS.setTransform(DPR, 0, 0, DPR, 0, 0);
  revealedArea = 0;
  done = false;
  card.classList.remove('done');
  paintFoil();
  updatePct();
}

function updatePct() {
  const estimate = 1 - Math.exp(-revealedArea / (cardW * cardH));
  pctEl.textContent = String(Math.min(99, Math.round(estimate * 100)));
  if (!done && estimate >= REVEAL_ALL) {
    done = true;
    card.classList.add('done');
  }
}

function eraseAt(x, y) {
  ctxF.globalCompositeOperation = 'destination-out';
  const brush = ctxF.createRadialGradient(x, y, BRUSH * 0.55, x, y, BRUSH);
  brush.addColorStop(0, 'rgba(0, 0, 0, 1)');
  brush.addColorStop(0.8, 'rgba(0, 0, 0, 0.9)');
  brush.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctxF.fillStyle = brush;
  ctxF.beginPath();
  ctxF.arc(x, y, BRUSH, 0, Math.PI * 2);
  ctxF.fill();
  ctxF.globalCompositeOperation = 'source-over';
  revealedArea += Math.PI * BRUSH * BRUSH * OVERLAP_FACTOR;
}

function sparkleLoop() {
  ctxS.clearRect(0, 0, cardW, cardH);
  for (const p of particles) {
    p.life -= 0.035;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.05;
    ctxS.fillStyle = `rgba(255, 242, 214, ${(Math.max(p.life, 0) * 0.9).toFixed(3)})`;
    ctxS.fillRect(p.x, p.y, 2, 2);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
  if (particles.length > 0) {
    sparkRaf = requestAnimationFrame(sparkleLoop);
  } else {
    sparkRaf = 0;
    ctxS.clearRect(0, 0, cardW, cardH);
  }
}

function spawnSparkles(x, y) {
  for (let i = 0; i < 2; i++) {
    if (particles.length > 120) return;
    const angle = Math.random() * Math.PI * 2;
    particles.push({
      x: x + Math.cos(angle) * BRUSH * 0.9,
      y: y + Math.sin(angle) * BRUSH * 0.9,
      vx: (Math.random() - 0.5) * 3,
      vy: -(0.6 + Math.random() * 1.8),
      life: 1,
    });
  }
  if (!sparkRaf) sparkRaf = requestAnimationFrame(sparkleLoop);
}

let last = null;

card.addEventListener('pointermove', (e) => {
  if (done) return;
  const rect = card.getBoundingClientRect();
  const p = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  if (!last) {
    last = p;
  }
  const dist = Math.hypot(p.x - last.x, p.y - last.y);
  const stamps = Math.max(1, Math.floor(dist / STAMP_SPACING));
  for (let i = 1; i <= stamps; i++) {
    const x = last.x + ((p.x - last.x) * i) / stamps;
    const y = last.y + ((p.y - last.y) * i) / stamps;
    eraseAt(x, y);
    spawnSparkles(x, y);
  }
  last = p;
  updatePct();
});
card.addEventListener('pointerleave', () => {
  last = null;
});
window.addEventListener('resize', () => {
  sizeCanvases();
  last = null;
});

sizeCanvases();
