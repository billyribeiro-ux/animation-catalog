/**
 * Letter burn: scroll drives a burn front that climbs a pinned sheet of typed paper.
 * Everything on the canvas is a pure function of scroll progress, so the page settles
 * the moment the scroll stops: eaten lines, jagged char edge, ember glow, smoke and
 * ash are all derived from the same progress value. The fire eats upward, so the sheet
 * is drawn clipped to the region ABOVE the burn edge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PAPER_W = 500; // paper width in px at 720p reference size
const PAPER_H = 660; // paper height
const STUB = 84; // px of scorched stub left at the top when progress reaches 1
const SMOKE_COUNT = 26; // smoke particles along the ember line
const SMOKE_RISE = 300; // how far smoke climbs, px
const ASH_COUNT = 24; // ash flakes curling off the edge
const CHAR_BAND = 34; // width of the charred band above the edge, px
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const LETTER = [
  'Dear Mira,',
  '',
  'The orchard kept its promise again this',
  'year. I have counted the jars twice and',
  'it still reads like a lie, so I will simply',
  'say it: the autumn was kind to us.',
  '',
  'Your mother laughs the way she did',
  'before, and the fault line in the garden',
  'wall has finally been pointed. Small',
  'mercies, stacked like cordwood.',
  '',
  'Come before the first frost. Bring the',
  'grey scarf and no arguments.',
  '',
  'Ever yours,',
  '  J.',
];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1; // scale factor against the 1280x720 reference
let progress = -1;

function hash(n) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.min(W / 1280, H / 720);
}

// Deterministic jagged burn edge offset for a paper-local x position (x from paper left).
function jag(x, p) {
  return (
    11 * Math.sin(x * 0.042 + 1.7) +
    6.5 * Math.sin(x * 0.089 + 4.2 + p * 2.1) +
    3.5 * Math.sin(x * 0.21 + 2.9) +
    2 * Math.sin(x * 0.53 + 0.6)
  );
}

// Draw the match lying at the foot of the sheet; head burning, then carbonised.
function drawMatch(x, y, angle, p) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const len = 132 * unit;
  const grad = ctx.createLinearGradient(0, -4, 0, 4);
  grad.addColorStop(0, '#e6bd8c');
  grad.addColorStop(1, '#b08756');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-len, -3.2 * unit, len - 16 * unit, 6.4 * unit, 3 * unit);
  ctx.fill();
  const burn = Math.min(1, Math.max(0, (p - 0.06) / 0.22));
  ctx.fillStyle = mix('#b3342c', '#211d1a', burn);
  ctx.beginPath();
  ctx.ellipse(-len + 7 * unit, 0, 9.5 * unit, 7 * unit, 0, 0, Math.PI * 2);
  ctx.fill();
  // the match flame, alive at scroll 0 and handed to the paper as the burn begins
  const flame = Math.max(0, 1 - p / 0.12);
  if (flame > 0.02) {
    const h = 40 * unit * (0.8 + 0.3 * flame);
    ctx.save();
    ctx.translate(-len + 7 * unit, -4 * unit);
    ctx.shadowColor = 'rgba(255, 150, 50, 0.95)';
    ctx.shadowBlur = 34 * unit;
    ctx.fillStyle = '#ffb45e';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.quadraticCurveTo(9 * unit, -h * 0.35, 0, 0);
    ctx.quadraticCurveTo(-9 * unit, -h * 0.35, 0, -h);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.3, 3.4 * unit, h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function draw() {
  const p = Math.max(0, Math.min(1, progress));
  ctx.clearRect(0, 0, W, H);

  // Desk: warm walnut under lamp light, dark at the edges but never black.
  const desk = ctx.createLinearGradient(0, 0, 0, H);
  desk.addColorStop(0, '#2a241f');
  desk.addColorStop(1, '#1d1813');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 0, W, H);
  const pool = ctx.createRadialGradient(W * 0.5, H * 0.3, 60, W * 0.5, H * 0.35, H * 1.35);
  pool.addColorStop(0, 'rgba(214, 164, 96, 0.4)');
  pool.addColorStop(0.45, 'rgba(140, 106, 64, 0.2)');
  pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  const pw = PAPER_W * unit;
  const ph = PAPER_H * unit;
  const cx = W * 0.615;
  const cy = H * 0.52;
  const angle = -0.028;
  const x0 = cx - pw / 2;
  const y0 = cy - ph / 2;

  // burn front: from just above the bottom edge up to STUB below the top edge
  const burnY = ph - 26 * unit + p * ((26 + STUB) * unit - ph);

  // soft paper shadow on the desk
  const shadow = ctx.createRadialGradient(cx + 18 * unit, cy + 26 * unit, 20, cx + 18 * unit, cy + 26 * unit, pw * 0.72);
  shadow.addColorStop(0, 'rgba(0,0,0,0.42)');
  shadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(cx + 18 * unit, cy + 26 * unit, pw * 0.66, ph * 0.56, angle, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // jagged edge, sampled in paper-local coordinates centred on the sheet
  const steps = 46;
  const edge = new Path2D();
  const edgeAt = (lx) => burnY - ph / 2 + jag(lx + pw / 2, 0.3);
  edge.moveTo(-pw / 2, edgeAt(-pw / 2));
  for (let i = 1; i <= steps; i++) {
    const lx = -pw / 2 + (i / steps) * pw;
    edge.lineTo(lx, edgeAt(lx));
  }

  // clip to everything ABOVE the burn edge: the sheet that is still intact
  const above = new Path2D(edge);
  above.lineTo(pw / 2, -ph / 2 - 4);
  above.lineTo(-pw / 2, -ph / 2 - 4);
  above.closePath();
  ctx.clip(above);

  // paper body
  const sheet = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
  sheet.addColorStop(0, '#f6efdf');
  sheet.addColorStop(1, '#eadfc6');
  ctx.fillStyle = sheet;
  ctx.fillRect(-pw / 2, -ph / 2, pw, ph);

  // letterhead
  ctx.fillStyle = '#8a7f68';
  ctx.font = `500 ${11 * unit}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL & VINE — STATIONERS', 0, -ph / 2 + 42 * unit);
  ctx.strokeStyle = 'rgba(90, 78, 58, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-pw / 2 + 34 * unit, -ph / 2 + 54 * unit);
  ctx.lineTo(pw / 2 - 34 * unit, -ph / 2 + 54 * unit);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6f675a';
  ctx.fillText('Lowfields, 14 October', -pw / 2 + 34 * unit, -ph / 2 + 82 * unit);

  // typed body
  ctx.font = `${16 * unit}px ${MONO}`;
  ctx.fillStyle = '#2f2c26';
  const lineH = 28 * unit;
  const textTop = -ph / 2 + 124 * unit;
  LETTER.forEach((line, i) => {
    if (line) ctx.fillText(line, -pw / 2 + 34 * unit, textTop + i * lineH);
  });

  // char band hugging the upper side of the edge, fading into clean paper
  const offset = (dy) => {
    const path = new Path2D();
    path.moveTo(-pw / 2, edgeAt(-pw / 2) + dy);
    for (let i = 1; i <= steps; i++) {
      const lx = -pw / 2 + (i / steps) * pw;
      path.lineTo(lx, edgeAt(lx) + dy);
    }
    return path;
  };
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(43, 28, 18, 0.5)';
  ctx.lineWidth = CHAR_BAND * unit;
  ctx.stroke(offset(-CHAR_BAND * 0.62));
  ctx.strokeStyle = 'rgba(20, 12, 8, 0.85)';
  ctx.lineWidth = CHAR_BAND * 0.55 * unit;
  ctx.stroke(offset(-CHAR_BAND * 0.32));
  ctx.strokeStyle = 'rgba(8, 5, 4, 0.95)';
  ctx.lineWidth = CHAR_BAND * 0.2 * unit;
  ctx.stroke(offset(-1));
  ctx.restore();

  // ember edge with glow, only while the fire lives
  const fire = Math.max(0, Math.min(1, (p - 0.01) / 0.05)) * (1 - Math.max(0, (p - 0.985) / 0.015));
  if (fire > 0.01) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(255, 106, 30, 0.95)';
    ctx.shadowBlur = 26 * unit;
    ctx.strokeStyle = 'rgba(255, 138, 60, 0.95)';
    ctx.lineWidth = 3.4 * unit;
    ctx.stroke(edge);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 222, 170, 0.9)';
    ctx.lineWidth = 1.4 * unit;
    ctx.stroke(edge);
    ctx.restore();

    // smoke: deterministic particles riding just above the front
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const seed = hash(i * 3.7);
      const sx = x0 + (i / SMOKE_COUNT) * pw;
      const local = burnY + jag(sx - x0, 0.3);
      const phase = (p * 3.2 + seed) % 1;
      const rise = phase * SMOKE_RISE * unit;
      const wob = Math.sin(phase * 7 + seed * 9) * (10 + 26 * phase) * unit;
      const alpha = 0.24 * (1 - phase) * Math.min(1, phase / 0.06) * fire;
      ctx.fillStyle = `rgba(206, 206, 214, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx + wob, y0 + local - 8 * unit - rise, (5 + 24 * phase) * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // ash flakes curling up off the edge
    for (let i = 0; i < ASH_COUNT; i++) {
      const seed = hash(i * 9.1 + 4);
      const phase = (p * 2.6 + seed) % 1;
      const ax = x0 + seed * pw;
      const local = burnY + jag(ax - x0, 0.3);
      const rise = phase * 150 * unit;
      const curl = Math.sin(phase * 6 + seed * 8) * 34 * unit;
      ctx.save();
      ctx.translate(ax + curl, y0 + local - 10 * unit - rise);
      ctx.rotate(phase * 7 + seed * 5);
      ctx.fillStyle = `rgba(219, 208, 189, ${0.55 * (1 - phase) * fire})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.4 * unit, 1.8 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawMatch(x0 + pw + 36 * unit, y0 + ph + 4 * unit, 0.26, p);

  // brass pin holding the stub
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.arc(cx, y0 + 12 * unit, 7.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  const pin = ctx.createRadialGradient(cx - 2, y0 + 10 * unit, 1, cx, y0 + 12 * unit, 6.5 * unit);
  pin.addColorStop(0, '#e9c887');
  pin.addColorStop(1, '#7d5f2e');
  ctx.fillStyle = pin;
  ctx.beginPath();
  ctx.arc(cx, y0 + 12 * unit, 6 * unit, 0, Math.PI * 2);
  ctx.fill();
}

function frame() {
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', () => {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  progress = range > 0 ? window.scrollY / range : 0;
  const shown = Math.round(progress * 100);
  readout.textContent = String(shown).padStart(3, '0');
  fill.style.transform = `scaleX(${progress})`;
}, { passive: true });

window.addEventListener('resize', () => {
  resize();
  draw();
});
resize();
window.dispatchEvent(new Event('scroll'));
frame();
