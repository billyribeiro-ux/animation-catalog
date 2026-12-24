import gsap from 'gsap';

const COLS = 14;
const BASE_ROWS = 5;
const MAX_ROWS = 16;
const RUSH_SPEED = 420; // px/s threshold that slips a stitch

const stage = document.getElementById('knit-stage');
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const ui = {
  pill: document.getElementById('state-pill'),
  rows: document.getElementById('rows-val'),
  tension: document.getElementById('tension-val'),
  gauge: document.getElementById('gauge-fill'),
  sts: document.getElementById('sts-val'),
  drop: document.getElementById('drop-val'),
  len: document.getElementById('len-val'),
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const PALETTE = {
  slate: { base: '#2e4259', light: '#4e6782', dark: '#1a2634', fuzz: '#6c859f' },
  rust: { base: '#b44a2f', light: '#d67452', dark: '#732917', fuzz: '#df8c6f' },
  cream: { base: '#dfd3bc', light: '#f4ede0', dark: '#a79678', fuzz: '#fbf6ec' },
};

function colColor(c) {
  if (c <= 1 || c >= COLS - 2) return PALETTE.slate;
  if (c >= 5 && c <= 8) return PALETTE.cream;
  return PALETTE.rust;
}

let width = 1280;
let height = 720;
let dpr = 1;
let linenTile = null;

// Knitting state
const state = {
  rows: BASE_ROWS,
  partialCol: 0, // progress across the next active row (0..COLS)
  hovering: false,
  pointerX: 880,
  pointerY: 220,
  needleX: 880,
  needleY: 162,
  lastPX: 0,
  lastPY: 0,
  lastPTime: 0,
  speed: 0,
  peakSpeed: 0,
  tensionLevel: 0.22,
  droppedCol: -1, // -1 means none; otherwise column index with run
  droppedDepth: 0, // how many rows unraveled down from top
  droppedFromRow: 0,
  yarnPulse: 0,
  knitAccum: 0,
  ambient: 0,
  rushCount: 0,
  moveCount: 0,
  hoverEnteredAt: 0,
};

const sprites = {};

function buildLinen() {
  const tile = document.createElement('canvas');
  tile.width = 72;
  tile.height = 72;
  const g = tile.getContext('2d');
  g.fillStyle = '#f0e9dc';
  g.fillRect(0, 0, 72, 72);
  for (let i = 0; i < 72; i += 3) {
    g.fillStyle = i % 6 === 0 ? 'rgba(130, 114, 90, 0.045)' : 'rgba(255, 252, 245, 0.08)';
    g.fillRect(0, i, 72, 1);
    g.fillRect(i, 0, 1, 72);
  }
  linenTile = ctx.createPattern(tile, 'repeat');
}

// Pre-render high-craft single V-stitch sprite with S/Z wool twist striations
function buildStitchSprite(key, pal) {
  const sw = 44;
  const sh = 42;
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const g = off.getContext('2d');

  // Deep valley shadow behind V
  g.fillStyle = pal.dark;
  g.globalAlpha = 0.26;
  g.beginPath();
  g.ellipse(sw / 2, sh / 2 + 2, 16, 15, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;

  const drawPly = (dir) => {
    g.save();
    g.translate(sw / 2 + dir * 7.2, sh / 2);
    g.rotate(dir * 0.44);

    // Ply outer outline
    g.beginPath();
    g.ellipse(0, 0, 6.2, 14.5, 0, 0, Math.PI * 2);
    const grad = g.createLinearGradient(-6, 0, 6, 0);
    grad.addColorStop(0, pal.dark);
    grad.addColorStop(0.32, pal.base);
    grad.addColorStop(0.6, pal.light);
    grad.addColorStop(1, pal.dark);
    g.fillStyle = grad;
    g.fill();

    // Diagonal twisted wool fiber wraps inside ply
    g.save();
    g.clip();
    g.strokeStyle = pal.dark;
    g.globalAlpha = 0.42;
    g.lineWidth = 1.6;
    for (let y = -16; y <= 16; y += 5) {
      g.beginPath();
      g.moveTo(-8, y - 3 * dir);
      g.lineTo(8, y + 3 * dir);
      g.stroke();
    }
    g.strokeStyle = pal.light;
    g.globalAlpha = 0.55;
    g.lineWidth = 1.1;
    for (let y = -14; y <= 16; y += 5) {
      g.beginPath();
      g.moveTo(-6, y - 2.2 * dir);
      g.lineTo(6, y + 2.2 * dir);
      g.stroke();
    }
    g.restore();

    // Crisp rim shadow for stack separation
    g.strokeStyle = 'rgba(20, 16, 12, 0.22)';
    g.lineWidth = 0.9;
    g.stroke();
    g.restore();
  };

  drawPly(-1);
  drawPly(1);

  // Subtle stray halo wool fibers
  g.strokeStyle = pal.fuzz;
  g.globalAlpha = 0.35;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(8, 12);
  g.quadraticCurveTo(4, 15, 6, 19);
  g.moveTo(sw - 8, 14);
  g.quadraticCurveTo(sw - 3, 18, sw - 6, 22);
  g.stroke();

  sprites[key] = off;
}

function getLayout() {
  const compact = width < 760;
  const stitchW = compact ? Math.max(17, Math.floor((width - 48) / COLS)) : 28;
  const rowH = compact ? 18 : 26;
  const scarfW = COLS * stitchW;
  const centerX = compact ? width * 0.5 : Math.max(380 + scarfW * 0.5, Math.min(width - 280, width * 0.6));
  const scarfX = centerX - scarfW / 2;
  const needleY = compact ? 235 : 148;
  return { compact, stitchW, rowH, scarfW, centerX, scarfX, needleY };
}

function drawCableCross(g, x, y, stitchW, rowH, flip) {
  const pal = PALETTE.cream;
  const totalW = stitchW * 4;
  const drawStrand = (x0, x1, isFront) => {
    g.save();
    g.beginPath();
    g.moveTo(x0, y);
    g.bezierCurveTo(x0, y + rowH * 0.72, x1, y + rowH * 0.28, x1, y + rowH);
    g.lineCap = 'round';

    if (isFront) {
      g.strokeStyle = 'rgba(72, 58, 40, 0.32)';
      g.lineWidth = stitchW * 0.92;
      g.stroke();
    }

    g.strokeStyle = isFront ? pal.dark : '#8e7f66';
    g.lineWidth = stitchW * 0.76;
    g.stroke();

    g.strokeStyle = isFront ? pal.base : '#c9bca3';
    g.lineWidth = stitchW * 0.62;
    g.stroke();

    g.setLineDash([4, 4.5]);
    g.strokeStyle = isFront ? pal.light : pal.base;
    g.lineWidth = stitchW * 0.24;
    g.stroke();
    g.setLineDash([]);
    g.restore();
  };

  const a = x + stitchW * 0.9;
  const b = x + totalW - stitchW * 0.9;
  if (flip) {
    drawStrand(b, a, false);
    drawStrand(a, b, true);
  } else {
    drawStrand(a, b, false);
    drawStrand(b, a, true);
  }
}

function drawScarf(g, layout) {
  const { stitchW, rowH, scarfX, scarfW, needleY, compact } = layout;
  const rows = state.rows;
  const scarfH = rows * rowH;

  // Soft cast shadow onto flax linen
  g.save();
  g.fillStyle = 'rgba(56, 42, 24, 0.16)';
  g.beginPath();
  g.roundRect(scarfX + 12, needleY + 14, scarfW, scarfH + 14, 6);
  g.fill();
  g.restore();

  // Rolled bottom cast-on hem edge + wool fringe tassels
  const bottomY = needleY + scarfH;
  for (let c = 0; c < COLS; c++) {
    const pal = colColor(c);
    const tx = scarfX + c * stitchW + stitchW / 2;
    // Hem knot
    g.fillStyle = pal.dark;
    g.beginPath();
    g.ellipse(tx, bottomY + 3, stitchW * 0.44, 6.5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.base;
    g.beginPath();
    g.ellipse(tx, bottomY + 1, stitchW * 0.36, 4.5, 0, 0, Math.PI * 2);
    g.fill();

    // Alternate tassels on even columns
    if (c % 2 === 0 || c === COLS - 1) {
      const sway = Math.sin(state.ambient * 1.4 + c * 0.7) * 2.2;
      const tLen = compact ? 22 : 38 + (c % 3) * 5;
      g.strokeStyle = pal.dark;
      g.lineWidth = 4.5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(tx, bottomY + 6);
      g.quadraticCurveTo(tx + sway * 0.6, bottomY + tLen * 0.55, tx + sway, bottomY + tLen);
      g.stroke();

      g.strokeStyle = pal.base;
      g.lineWidth = 3;
      g.stroke();

      g.setLineDash([3, 3]);
      g.strokeStyle = pal.light;
      g.lineWidth = 1.1;
      g.stroke();
      g.setLineDash([]);
    }
  }

  // Draw knitted fabric rows bottom-to-top so V-loops nest naturally upward
  for (let r = 0; r < rows; r++) {
    const rowY = needleY + (rows - 1 - r) * rowH;

    // Backing cloth fill to prevent linen peeking between regular stitches
    for (let c = 0; c < COLS; c++) {
      if (state.droppedCol === c && r >= rows - state.droppedDepth) {
        // Leave open gap for dropped stitch ladder!
        continue;
      }
      const pal = colColor(c);
      g.fillStyle = pal.dark;
      g.globalAlpha = 0.85;
      g.fillRect(scarfX + c * stitchW, rowY, stitchW + 0.6, rowH + 0.8);
      g.globalAlpha = 1;
    }

    // Center cable braid crossings every 4 rows (rows 3, 7, 11, 15)
    const isCableCross = r > 0 && r % 4 === 3;
    for (let c = 0; c < COLS; c++) {
      const sx = scarfX + c * stitchW;
      const isDropped = state.droppedCol === c && r >= rows - state.droppedDepth;
      if (isDropped) {
        // Draw exposed linen behind ladder
        g.fillStyle = '#d8ceba';
        g.fillRect(sx + 1, rowY, stitchW - 2, rowH + 0.6);
        continue;
      }

      if (c >= 5 && c <= 8 && isCableCross) {
        continue; // drawn cleanly as a single braided cross below
      }

      const palKey = c <= 1 || c >= COLS - 2 ? 'slate' : c >= 5 && c <= 8 ? 'cream' : 'rust';
      g.drawImage(sprites[palKey], sx - 3, rowY - 4, stitchW + 6, rowH + 9);
    }

    if (isCableCross) {
      drawCableCross(g, scarfX + 5 * stitchW, rowY - 2, stitchW, rowH + 4, Math.floor(r / 4) % 2 === 0);
    }
  }

  // Partially worked active row tucked cleanly along the live needle line
  if (state.partialCol > 0 && state.rows < MAX_ROWS) {
    const partialInt = Math.min(COLS, Math.floor(state.partialCol));
    for (let c = 0; c < partialInt; c++) {
      if (state.droppedCol === c) continue;
      const sx = scarfX + c * stitchW;
      const palKey = c <= 1 || c >= COLS - 2 ? 'slate' : c >= 5 && c <= 8 ? 'cream' : 'rust';
      g.drawImage(sprites[palKey], sx - 3, needleY - 4, stitchW + 6, rowH + 6);
    }
  }

  // Dropped stitch LADDER overlay (horizontal tensioned rung threads + hanging escaped loop)
  if (state.droppedCol >= 0 && state.droppedDepth > 0) {
    const dc = state.droppedCol;
    const lx = scarfX + dc * stitchW;
    const pal = colColor(dc);
    const ladderRows = Math.min(rows, Math.round(state.droppedDepth));
    const ladderBottomY = needleY + ladderRows * rowH;

    // Inner recessed gap shadow walls
    const gapGrad = g.createLinearGradient(lx, 0, lx + stitchW, 0);
    gapGrad.addColorStop(0, 'rgba(34, 24, 18, 0.42)');
    gapGrad.addColorStop(0.25, 'rgba(216, 206, 186, 0)');
    gapGrad.addColorStop(0.75, 'rgba(216, 206, 186, 0)');
    gapGrad.addColorStop(1, 'rgba(34, 24, 18, 0.42)');
    g.fillStyle = gapGrad;
    g.fillRect(lx, needleY, stitchW, ladderRows * rowH);

    // Taut horizontal ladder rungs
    for (let i = 0; i < ladderRows; i++) {
      const ry = needleY + i * rowH + rowH * 0.52;
      g.strokeStyle = 'rgba(26, 16, 10, 0.35)';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(lx - 2, ry + 1.5);
      g.quadraticCurveTo(lx + stitchW * 0.5, ry + 3.5, lx + stitchW + 2, ry + 1.5);
      g.stroke();

      g.strokeStyle = pal.base;
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(lx - 2, ry);
      g.quadraticCurveTo(lx + stitchW * 0.5, ry + 2.2, lx + stitchW + 2, ry);
      g.stroke();

      g.strokeStyle = pal.light;
      g.lineWidth = 1;
      g.stroke();
    }

    // Hanging live dropped U-loop caught at bottom of ladder
    const lcx = lx + stitchW / 2;
    g.strokeStyle = pal.dark;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(lcx, ladderBottomY + 2, 7.5, Math.PI, 0, true);
    g.stroke();
    g.strokeStyle = pal.light;
    g.lineWidth = 3.5;
    g.stroke();

    // Crisp editorial callout pointing right at the ladder run
    if (!compact) {
      const tagX = scarfX + scarfW + 26;
      const tagY = needleY + ladderRows * rowH * 0.48;
      g.strokeStyle = '#b44a2f';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(lx + stitchW + 4, tagY);
      g.lineTo(tagX - 6, tagY);
      g.stroke();
      g.fillStyle = '#b44a2f';
      g.beginPath();
      g.arc(lx + stitchW + 4, tagY, 3.2, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = 'rgba(250, 244, 236, 0.96)';
      g.strokeStyle = '#b44a2f';
      g.lineWidth = 1.4;
      g.fillRect(tagX, tagY - 22, 168, 44);
      g.strokeRect(tagX, tagY - 22, 168, 44);

      g.fillStyle = '#b44a2f';
      g.font = '700 9.5px "Inter Var", sans-serif';
      g.textAlign = 'left';
      g.fillText('DROPPED STITCH', tagX + 12, tagY - 6);
      g.fillStyle = '#3b3329';
      g.font = '600 10.5px "Inter Var", sans-serif';
      g.fillText(`${ladderRows}-row ladder run`, tagX + 12, tagY + 11);
    }
  }

  // Live top loops threaded onto the birch needle
  for (let c = 0; c < COLS; c++) {
    if (state.droppedCol === c) continue;
    const pal = colColor(c);
    const lx = scarfX + c * stitchW + stitchW / 2;
    g.strokeStyle = pal.dark;
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(lx, needleY + 2, 5.5, 9, 0, Math.PI * 0.85, Math.PI * 2.15);
    g.stroke();
    g.strokeStyle = pal.light;
    g.lineWidth = 2.6;
    g.stroke();
  }
}

function drawBirchNeedle(g, x0, y0, x1, y1, radius, shadowOff) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);

  g.save();
  g.translate(x0, y0);
  g.rotate(angle);

  // Soft cast shadow
  g.fillStyle = 'rgba(42, 30, 14, 0.2)';
  g.beginPath();
  g.moveTo(0, -radius + shadowOff);
  g.lineTo(len - 22, -radius * 0.8 + shadowOff);
  g.quadraticCurveTo(len + 2, shadowOff, len - 22, radius * 0.8 + shadowOff);
  g.lineTo(0, radius + shadowOff);
  g.closePath();
  g.fill();

  // Warm turned birch shaft
  const wood = g.createLinearGradient(0, -radius, 0, radius);
  wood.addColorStop(0, '#a67b4d');
  wood.addColorStop(0.28, '#e8cfa4');
  wood.addColorStop(0.55, '#d4ae79');
  wood.addColorStop(1, '#7c552e');

  g.beginPath();
  g.moveTo(0, -radius);
  g.lineTo(len - 26, -radius * 0.85);
  g.quadraticCurveTo(len + 4, 0, len - 26, radius * 0.85);
  g.lineTo(0, radius);
  g.closePath();
  g.fillStyle = wood;
  g.fill();
  g.strokeStyle = '#5e4020';
  g.lineWidth = 0.8;
  g.stroke();

  // Turned brass end knob
  const cap = g.createRadialGradient(-4, -2, 1, -3, 0, radius + 5);
  cap.addColorStop(0, '#edd082');
  cap.addColorStop(0.65, '#a87d34');
  cap.addColorStop(1, '#583e14');
  g.fillStyle = cap;
  g.beginPath();
  g.arc(-2, 0, radius + 3.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3b290e';
  g.lineWidth = 1;
  g.stroke();

  g.restore();
}

function drawYarnBall(g, cx, cy, r, tipX, tipY) {
  // Cast shadow
  g.save();
  g.fillStyle = 'rgba(42, 30, 14, 0.2)';
  g.beginPath();
  g.ellipse(cx + 10, cy + 12, r * 1.04, r * 0.94, 0, 0, Math.PI * 2);
  g.fill();

  // Working wool strand from ball to active needle tip
  const ctrlX = (cx + tipX) * 0.5 + 32;
  const ctrlY = Math.max(cy, tipY) + 46 - state.tensionLevel * 38;
  g.strokeStyle = 'rgba(84, 30, 14, 0.28)';
  g.lineWidth = 4.6;
  g.beginPath();
  g.moveTo(cx - r * 0.5, cy - r * 0.4);
  g.quadraticCurveTo(ctrlX, ctrlY + 6, tipX, tipY);
  g.stroke();

  g.strokeStyle = '#b44a2f';
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(cx - r * 0.5, cy - r * 0.4);
  g.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  g.stroke();

  g.setLineDash([4, 4]);
  g.strokeStyle = '#e08969';
  g.lineWidth = 1.2;
  g.stroke();
  g.setLineDash([]);

  // Clip spherical yarn ball
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();

  const base = g.createRadialGradient(cx - r * 0.28, cy - r * 0.3, r * 0.1, cx, cy, r * 1.05);
  base.addColorStop(0, '#dd7a5a');
  base.addColorStop(0.55, '#b44a2f');
  base.addColorStop(1, '#682412');
  g.fillStyle = base;
  g.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Wound wool wraps
  const bands = [-0.6, -0.2, 0.25, 0.7, 1.15];
  bands.forEach((ang, i) => {
    g.save();
    g.translate(cx, cy);
    g.rotate(ang);
    for (let o = -r * 0.75; o <= r * 0.75; o += 9) {
      g.strokeStyle = i % 2 === 0 ? 'rgba(244, 184, 158, 0.42)' : 'rgba(92, 26, 12, 0.36)';
      g.lineWidth = 2.6;
      g.beginPath();
      g.ellipse(0, o, r * 1.1, r * 0.28, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  });
  g.restore();

  g.strokeStyle = 'rgba(72, 24, 12, 0.4)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

function updateUI() {
  ui.rows.textContent = String(state.rows);
  ui.sts.textContent = `${state.droppedCol >= 0 ? COLS - 1 : COLS} sts`;
  ui.len.textContent = `${Math.round(state.rows * 2.6)} cm`;

  const pct = Math.min(100, Math.round(20 + state.tensionLevel * 80));
  ui.gauge.style.width = `${pct}%`;

  if (state.droppedCol >= 0) {
    ui.pill.textContent = 'Ladder Run';
    ui.pill.className = 'pill rushed';
    ui.tension.textContent = 'Hurried';
    ui.gauge.style.background = '#b44a2f';
    ui.drop.textContent = `1 run (${Math.round(state.droppedDepth)} r)`;
    ui.drop.className = 'stat-v alert';
  } else if (state.hovering) {
    ui.pill.textContent = 'Knitting';
    ui.pill.className = 'pill knitting';
    ui.tension.textContent = state.tensionLevel > 0.6 ? 'Brisk' : 'Even';
    ui.gauge.style.background = '#2d3f54';
    ui.drop.textContent = '0 runs';
    ui.drop.className = 'stat-v';
  } else {
    ui.pill.textContent = 'Ready';
    ui.pill.className = 'pill';
    ui.tension.textContent = 'Even';
    ui.gauge.style.background = '#2d3f54';
    ui.drop.textContent = '0 runs';
    ui.drop.className = 'stat-v';
  }
}

function addRows(amount) {
  if (state.rows >= MAX_ROWS) return;
  state.partialCol += amount * COLS;
  while (state.partialCol >= COLS && state.rows < MAX_ROWS) {
    state.partialCol -= COLS;
    state.rows += 1;
    if (state.droppedCol >= 0 && state.droppedDepth < 7) {
      state.droppedDepth += 1;
    }
  }
}

function triggerDroppedStitch() {
  if (state.droppedCol < 0) {
    state.droppedCol = 9; // Right-center rust stockinette column — crisp contrast!
    state.droppedDepth = 2;
    state.droppedFromRow = state.rows;
    if (!reducedMotion) {
      gsap.to(state, {
        droppedDepth: 6,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: updateUI,
      });
    } else {
      state.droppedDepth = 6;
    }
  } else if (state.droppedDepth < 7) {
    state.droppedDepth = Math.min(7, state.droppedDepth + 1);
  }
  state.tensionLevel = 0.96;
}

function render(dt) {
  state.ambient += dt;
  const layout = getLayout();

  // Gentle auto-knitting while hovered so hovering steadily produces crisp new rows
  if (state.hovering && !reducedMotion) {
    const rate = state.tensionLevel > 0.65 ? 4.2 : 2.9; // rows per second
    addRows(rate * dt);
    state.tensionLevel = Math.max(0.28, state.tensionLevel - dt * 0.25);
    updateUI();
  } else if (!state.hovering) {
    state.tensionLevel = Math.max(0.18, state.tensionLevel - dt * 0.5);
  }

  // Smooth working needle follow
  const targetTipX = state.hovering
    ? Math.max(layout.scarfX + 20, Math.min(layout.scarfX + layout.scarfW + 40, state.pointerX))
    : layout.scarfX + layout.scarfW - 36;
  const targetTipY = state.hovering
    ? layout.needleY + Math.sin(state.ambient * 14) * 5
    : layout.needleY - 12 + Math.sin(state.ambient * 1.8) * 3;
  state.needleX += (targetTipX - state.needleX) * Math.min(1, dt * 14);
  state.needleY += (targetTipY - state.needleY) * Math.min(1, dt * 14);

  // Flax drafting background
  ctx.fillStyle = linenTile || '#f0e9dc';
  ctx.fillRect(0, 0, width, height);

  // Soft diagonal daylight gradient across table
  const light = ctx.createLinearGradient(0, 0, width, height);
  light.addColorStop(0, 'rgba(255, 252, 244, 0.35)');
  light.addColorStop(0.55, 'rgba(240, 233, 220, 0)');
  light.addColorStop(1, 'rgba(130, 108, 78, 0.16)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural drafting border
  ctx.strokeStyle = 'rgba(34, 38, 43, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  // Draw cable scarf + hanging hem + dropped stitch ladder
  drawScarf(ctx, layout);

  // Left holding birch needle resting horizontally through live loops
  drawBirchNeedle(ctx, layout.scarfX - 96, layout.needleY - 14, layout.scarfX + layout.scarfW - 12, layout.needleY + 2, 6.2, 8);

  // Right cursor-controlled active working needle
  const tipX = state.needleX;
  const tipY = state.needleY;
  const buttX = tipX + 210;
  const buttY = tipY - 58;
  drawBirchNeedle(ctx, buttX, buttY, tipX, tipY, 6.2, 11);

  // Small yarn ball resting lower-right feeding the working needle
  if (!layout.compact) {
    drawYarnBall(ctx, width - 142, height - 154, 58, tipX + 4, tipY + 1);
  }
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildLinen();
}

stage.addEventListener('pointerenter', (event) => {
  state.hovering = true;
  state.lastPX = event.clientX;
  state.lastPY = event.clientY;
  const now = performance.now();
  state.lastPTime = now;
  state.hoverEnteredAt = now;
  state.pointerX = event.clientX;
  state.pointerY = event.clientY;
  updateUI();
});

stage.addEventListener('pointermove', (event) => {
  const now = performance.now();
  if (!state.hoverEnteredAt) state.hoverEnteredAt = now;
  const dt = Math.max(0.008, (now - state.lastPTime) / 1000);
  const dx = event.clientX - state.lastPX;
  const dy = event.clientY - state.lastPY;
  const dist = Math.hypot(dx, dy);
  const instSpeed = dist / dt;

  state.hovering = true;
  state.pointerX = event.clientX;
  state.pointerY = event.clientY;
  state.speed = instSpeed;
  state.peakSpeed = Math.max(state.peakSpeed, instSpeed);
  state.moveCount += 1;

  // Knit briskly in response to pointer motion
  addRows(Math.min(0.25, dist / 340));

  // If rushing swiftly while already actively knitting, slip a stitch & run a ladder
  if (now - state.hoverEnteredAt > 420 && state.rows >= 8 && (instSpeed > 320 || dist > 18)) {
    triggerDroppedStitch();
  }

  state.lastPX = event.clientX;
  state.lastPY = event.clientY;
  state.lastPTime = now;
  updateUI();
});

stage.addEventListener('pointerleave', () => {
  state.hovering = false;
  updateUI();
});

stage.addEventListener('click', () => {
  if (state.droppedCol >= 0) {
    state.droppedCol = -1;
    state.droppedDepth = 0;
    state.tensionLevel = 0.25;
  } else {
    addRows(1);
  }
  updateUI();
});

window.addEventListener('resize', resize);

buildStitchSprite('slate', PALETTE.slate);
buildStitchSprite('rust', PALETTE.rust);
buildStitchSprite('cream', PALETTE.cream);
resize();
updateUI();

let prevTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  render(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
