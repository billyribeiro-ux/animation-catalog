const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const statusText = document.getElementById('statusText');
const swatch = document.getElementById('swatch');
const resetBtn = document.getElementById('resetBtn');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR_CAP = 1.5;

const VEIN_DETECT_RADIUS = 135;
const GEYSER_DELAY = 1.38; // seconds of intense vein dip before geyser breaks through
const COPPER_LEN = 128;

let W = 1280;
let H = 720;
let dpr = 1;
let bpCanvas = document.createElement('canvas');

// Normalized polylines representing faint subterranean aquifer veins
const VEINS = [
  // Primary diagonal vein running straight through center (0.50, 0.50)
  [
    [0.08, 0.84],
    [0.24, 0.72],
    [0.37, 0.62],
    [0.50, 0.50],
    [0.64, 0.39],
    [0.78, 0.31],
    [0.94, 0.19],
  ],
  // Branch vein intersecting right at the center confluence (0.50, 0.50)
  [
    [0.31, 0.92],
    [0.41, 0.72],
    [0.50, 0.50],
    [0.65, 0.56],
    [0.80, 0.68],
    [0.95, 0.76],
  ],
  // Subtle northern feeder vein
  [
    [0.58, 0.08],
    [0.61, 0.24],
    [0.64, 0.39],
    [0.74, 0.45],
    [0.92, 0.47],
  ],
];

let time = 0;
let lastTs = 0;
let pointer = { x: 0.38, y: 0.36, active: false };
let rodPos = { x: 0.39, y: 0.40 };
let dipAngle = 0; // 0 = level, 1 = full downward bend
let twitchAmp = 0;

let wells = [];
let steamPuffs = [];
let sprayDrops = [];
let shockRings = [];

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function veinStrengthAt(nx, ny) {
  const px = nx * W;
  const py = ny * H;
  let best = Infinity;
  for (const chain of VEINS) {
    for (let i = 0; i < chain.length - 1; i++) {
      const d = distToSegment(px, py, chain[i][0] * W, chain[i][1] * H, chain[i + 1][0] * W, chain[i + 1][1] * H);
      if (d < best) best = d;
    }
  }
  const s = Math.max(0, 1 - best / VEIN_DETECT_RADIUS);
  return s * s;
}

function buildBlueprint() {
  bpCanvas.width = Math.max(1, Math.round(W * dpr));
  bpCanvas.height = Math.max(1, Math.round(H * dpr));
  const b = bpCanvas.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Classic Prussian blueprint gradient
  const bg = b.createRadialGradient(W * 0.5, H * 0.48, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
  bg.addColorStop(0, '#133763');
  bg.addColorStop(0.65, '#0e294c');
  bg.addColorStop(1, '#091b34');
  b.fillStyle = bg;
  b.fillRect(0, 0, W, H);

  // Subtle paper fold lines
  b.strokeStyle = 'rgba(200, 232, 255, 0.05)';
  b.lineWidth = 2;
  b.beginPath();
  b.moveTo(W * 0.5, 0);
  b.lineTo(W * 0.5, H);
  b.moveTo(0, H * 0.5);
  b.lineTo(W, H * 0.5);
  b.stroke();

  // Minor grid
  const minor = 32;
  b.strokeStyle = 'rgba(130, 198, 245, 0.08)';
  b.lineWidth = 1;
  b.beginPath();
  for (let x = 28; x < W - 28; x += minor) {
    b.moveTo(x, 22);
    b.lineTo(x, H - 22);
  }
  for (let y = 22; y < H - 22; y += minor) {
    b.moveTo(28, y);
    b.lineTo(W - 28, y);
  }
  b.stroke();

  // Major grid
  const major = minor * 4;
  b.strokeStyle = 'rgba(155, 214, 252, 0.17)';
  b.lineWidth = 1;
  b.beginPath();
  for (let x = 28; x < W - 28; x += major) {
    b.moveTo(x, 22);
    b.lineTo(x, H - 22);
  }
  for (let y = 22; y < H - 22; y += major) {
    b.moveTo(28, y);
    b.lineTo(W - 28, y);
  }
  b.stroke();

  // Outer blueprint border & coordinate ticks
  b.strokeStyle = 'rgba(176, 224, 255, 0.42)';
  b.lineWidth = 1.4;
  b.strokeRect(20, 18, W - 40, H - 36);
  b.strokeStyle = 'rgba(176, 224, 255, 0.2)';
  b.lineWidth = 1;
  b.strokeRect(26, 24, W - 52, H - 48);

  // Topographic elevation contour loops (faint drafting lines)
  b.strokeStyle = 'rgba(175, 224, 255, 0.14)';
  b.lineWidth = 1;
  const contours = [
    [W * 0.24, H * 0.26, 175, 86, -0.25],
    [W * 0.24, H * 0.26, 118, 56, -0.22],
    [W * 0.78, H * 0.74, 195, 92, 0.18],
    [W * 0.78, H * 0.74, 128, 60, 0.15],
  ];
  for (const [cx, cy, rx, ry, rot] of contours) {
    b.save();
    b.translate(cx, cy);
    b.rotate(rot);
    b.beginPath();
    b.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    b.stroke();
    b.restore();
  }

  // Scale coordinates along frame edge
  b.fillStyle = 'rgba(178, 222, 252, 0.5)';
  b.font = '600 9px "Inter Var", system-ui, sans-serif';
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  for (let i = 0; i < 8; i++) {
    const lx = 28 + ((W - 56) / 8) * (i + 0.5);
    b.fillText(letters[i], lx - 3, 14);
    b.fillText(String(i + 1).padStart(2, '0'), lx - 6, H - 6);
  }

  // Compass rose (top right, below readout)
  const crx = W - 86;
  const cry = 132;
  b.save();
  b.translate(crx, cry);
  b.strokeStyle = 'rgba(175, 224, 255, 0.36)';
  b.lineWidth = 1;
  b.beginPath();
  b.arc(0, 0, 26, 0, Math.PI * 2);
  b.stroke();
  b.beginPath();
  b.moveTo(0, -34);
  b.lineTo(0, 34);
  b.moveTo(-34, 0);
  b.lineTo(34, 0);
  b.stroke();
  b.fillStyle = 'rgba(175, 224, 255, 0.72)';
  b.beginPath();
  b.moveTo(0, -26);
  b.lineTo(5, 0);
  b.lineTo(-5, 0);
  b.closePath();
  b.fill();
  b.font = '600 9px "Inter Var", system-ui, sans-serif';
  b.fillText('N', -3.5, -38);
  b.restore();

  // Architectural survey stamp box (bottom right, cleanly above reset button)
  const sx = W - 266;
  const sy = H - 144;
  b.strokeStyle = 'rgba(155, 214, 252, 0.25)';
  b.strokeRect(sx, sy, 214, 42);
  b.fillStyle = 'rgba(175, 224, 255, 0.58)';
  b.font = '600 9px "Inter Var", system-ui, sans-serif';
  b.fillText('SITE: BASIN NORTH · 1 : 250', sx + 10, sy + 16);
  b.fillStyle = 'rgba(130, 206, 250, 0.45)';
  b.fillText('WATER TABLE: 18.4 FT  ·  COPPER Y-FORK', sx + 10, sy + 32);

  // Subtle registration reticle marking the calm level starting point & confluence
  b.strokeStyle = 'rgba(143, 210, 247, 0.28)';
  b.setLineDash([4, 5]);
  b.beginPath();
  b.arc(W * 0.5, H * 0.5, 42, 0, Math.PI * 2);
  b.stroke();
  b.setLineDash([]);
}

function drawVeins(activeBoost = 0, pulseOrigin = null) {
  for (let vi = 0; vi < VEINS.length; vi++) {
    const chain = VEINS[vi];
    // Outer soft subterranean seepage halo
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    chain.forEach(([nx, ny], i) => {
      if (i === 0) ctx.moveTo(nx * W, ny * H);
      else ctx.lineTo(nx * W, ny * H);
    });
    ctx.strokeStyle = `rgba(82, 205, 255, ${0.09 + activeBoost * 0.19})`;
    ctx.lineWidth = vi < 2 ? 22 + activeBoost * 16 : 12;
    ctx.stroke();

    // Dashed buried conduit line
    ctx.strokeStyle = `rgba(136, 228, 255, ${0.26 + activeBoost * 0.42})`;
    ctx.lineWidth = vi < 2 ? 2.6 : 1.6;
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -time * (18 + activeBoost * 46);
    ctx.stroke();
    ctx.setLineDash([]);

    // Core glimmering flow filament when stimulated
    if (activeBoost > 0.05 && vi < 2) {
      ctx.strokeStyle = `rgba(220, 248, 255, ${activeBoost * 0.65})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Confluence highlight when digging or hovering close
  if (pulseOrigin) {
    const r = 18 + Math.sin(time * 9) * 5;
    const rg = ctx.createRadialGradient(pulseOrigin.x, pulseOrigin.y, 4, pulseOrigin.x, pulseOrigin.y, 88);
    rg.addColorStop(0, `rgba(166, 238, 255, ${0.42 * activeBoost})`);
    rg.addColorStop(1, 'rgba(92, 198, 255, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(pulseOrigin.x, pulseOrigin.y, 88, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(182, 240, 255, ${0.75 * activeBoost})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pulseOrigin.x, pulseOrigin.y, r + 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawCopperRod(cx, cy, dip, twitch, kicked = false) {
  const jitterY = REDUCED ? 0 : Math.sin(time * 52) * twitch * 6.5;
  const jitterRot = REDUCED ? 0 : Math.cos(time * 43) * twitch * 0.055;
  const pitch = kicked ? -0.35 : dip * 0.85; // 0 = horizontal level, positive = tipped sharply downward
  const bend = dip * 66;
  const scale = Math.min(1.12, Math.max(0.78, W / 1200));

  // Shadow detached below the copper fork on the blueprint paper
  ctx.save();
  ctx.translate(cx + (kicked ? -135 : 0), cy + 52 + dip * 22);
  ctx.scale(1, 0.25);
  ctx.strokeStyle = 'rgba(2, 8, 18, 0.44)';
  ctx.lineWidth = 18 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-110 * scale, -18 * scale);
  ctx.quadraticCurveTo(0, 6 * scale, 102 * scale, (bend * 0.7) * scale);
  ctx.moveTo(-110 * scale, 18 * scale);
  ctx.quadraticCurveTo(0, 12 * scale, 102 * scale, (bend * 0.7) * scale);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(cx + (kicked ? -182 : 0), cy + (kicked ? 42 : 0) + jitterY);
  ctx.rotate(jitterRot + (kicked ? -0.45 : dip * 0.14));
  ctx.scale(scale, scale);

  // Subtle horizontal datum guide line behind the rod so level vs dip reads instantaneously
  if (!kicked) {
    ctx.strokeStyle = 'rgba(176, 224, 255, 0.32)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(-132, 0);
    ctx.lineTo(136, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // Protractor dip angle arc tightly hugging the bending copper collar & tip
    if (dip > 0.08) {
      const tipAngle = Math.atan2(bend + pitch * 14 - bend * 0.34, COPPER_LEN - 12);
      ctx.strokeStyle = 'rgba(244, 168, 96, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(12, bend * 0.34, 96, 0, Math.max(0.15, tipAngle));
      ctx.stroke();

      // Tremor arcs vibrating off the dipping copper tip
      const tx = COPPER_LEN - 8;
      const ty = bend + pitch * 14;
      for (let i = 1; i <= 3; i++) {
        ctx.strokeStyle = `rgba(148, 232, 255, ${(0.85 - i * 0.2) * (0.45 + dip * 0.55)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, ty + 16, 12 + i * 11, Math.PI * 0.16, Math.PI * 0.84);
        ctx.stroke();
      }
    }
  }

  // Handle positions (twin forked rear grips)
  const tipX = COPPER_LEN;
  const tipY = bend + pitch * 14;
  const joinX = 12;
  const joinY = bend * 0.34;
  const gripTop = { x: -112, y: -42 };
  const gripBot = { x: -112, y: 42 };

  // Rich brushed copper gradient
  const cg = ctx.createLinearGradient(-112, -45, tipX, tipY + 14);
  cg.addColorStop(0, '#6e2e14');
  cg.addColorStop(0.26, '#c86a34');
  cg.addColorStop(0.52, '#f5b278');
  cg.addColorStop(0.68, '#ffdfc0');
  cg.addColorStop(0.86, '#b85b28');
  cg.addColorStop(1, '#682b12');

  // Helper to stroke a metallic copper branch
  const strokeBranch = (sx, sy, cpx, cpy, ex, ey, width) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Dark outline for separation on blueprint blue
    ctx.strokeStyle = '#331307';
    ctx.lineWidth = width + 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);
    ctx.stroke();

    // Copper body
    ctx.strokeStyle = cg;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);
    ctx.stroke();

    // Specular filament highlight
    ctx.strokeStyle = 'rgba(255, 240, 222, 0.72)';
    ctx.lineWidth = Math.max(1.5, width * 0.24);
    ctx.beginPath();
    ctx.moveTo(sx, sy - 2);
    ctx.quadraticCurveTo(cpx, cpy - 2.5, ex, ey - 1.5);
    ctx.stroke();
  };

  // Back prong
  strokeBranch(gripTop.x, gripTop.y, -38, -28 + bend * 0.14, joinX, joinY, 10.5);
  // Front prong
  strokeBranch(gripBot.x, gripBot.y, -38, 28 + bend * 0.18, joinX, joinY, 10.5);
  // Main forward rod tip curving downward under aquifer pull
  strokeBranch(joinX - 2, joinY, 74, joinY + bend * 0.26, tipX, tipY, 11.5);

  // Soldered copper brass collar at the Y-junction
  ctx.fillStyle = '#d98446';
  ctx.strokeStyle = '#3b1909';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(joinX, joinY, 11, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe1c2';
  ctx.beginPath();
  ctx.ellipse(joinX - 2, joinY - 4, 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cord-wrapped handles at the fork ends
  for (const g of [gripTop, gripBot]) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.y < 0 ? 0.18 : -0.18);
    ctx.fillStyle = '#1d323c';
    ctx.strokeStyle = '#0e1820';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-22, -8, 42, 16, 6);
    ctx.fill();
    ctx.stroke();
    // Wrap ribs
    ctx.strokeStyle = 'rgba(130, 192, 184, 0.52)';
    ctx.lineWidth = 1.6;
    for (let x = -14; x <= 14; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, -7);
      ctx.lineTo(x + 2, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Polished copper bead tip
  const tg = ctx.createRadialGradient(tipX - 3, tipY - 3, 1, tipX, tipY, 9);
  tg.addColorStop(0, '#fff2e2');
  tg.addColorStop(0.55, '#e89352');
  tg.addColorStop(1, '#5e250e');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.arc(tipX, tipY, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#331206';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

function drawWellAndGeyser(well) {
  const px = well.nx * W;
  const py = well.ny * H;

  if (well.phase === 'dig') {
    // Excavating target reticle & cracking blueprint floor while rod dips
    const u = Math.min(1, well.elapsed / GEYSER_DELAY);
    ctx.save();
    ctx.translate(px, py);

    // Expanding tension rings
    const ringR = 26 + (1 - u * 0.45) * 34;
    ctx.strokeStyle = `rgba(128, 224, 255, ${0.4 + u * 0.55})`;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([8, 6]);
    ctx.rotate(time * 1.4);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.rotate(-time * 1.4);

    // Inner bore circle deepening
    ctx.fillStyle = `rgba(4, 16, 30, ${0.35 + u * 0.55})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18 + u * 18, 9 + u * 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Radial seam ticks
    ctx.strokeStyle = `rgba(255, 222, 184, ${0.65 * u})`;
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (20 + u * 10), Math.sin(a) * (10 + u * 5));
      ctx.lineTo(Math.cos(a) * (36 + u * 26), Math.sin(a) * (18 + u * 13));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Dry ground test bore
  if (well.phase === 'dry') {
    ctx.save();
    ctx.translate(px, py);
    ctx.strokeStyle = 'rgba(205, 168, 128, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(8, 18, 30, 0.68)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Erupting artesian wellhead & towering steam geyser
  const gT = Math.max(0, well.elapsed - GEYSER_DELAY);
  const power = Math.min(1, 0.48 + gT * 1.4);

  // Wet radial flood pool on the blueprint sheet around the well
  const poolR = 68 + Math.min(95, gT * 62);
  const pg = ctx.createRadialGradient(px, py + 4, 12, px, py + 4, poolR);
  pg.addColorStop(0, 'rgba(130, 224, 255, 0.55)');
  pg.addColorStop(0.5, 'rgba(66, 178, 240, 0.25)');
  pg.addColorStop(1, 'rgba(30, 112, 185, 0)');
  ctx.save();
  ctx.translate(px, py + 6);
  ctx.scale(1, 0.42);
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, poolR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Riveted stone/copper wellhead ring
  ctx.save();
  ctx.translate(px, py + 6);
  ctx.fillStyle = '#071424';
  ctx.beginPath();
  ctx.ellipse(0, 4, 52, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#21456b';
  ctx.strokeStyle = '#9fdcff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 50, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Copper collar rim
  ctx.strokeStyle = '#e59a5d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 38, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#53c8ff';
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Towering pressurized water & steam column erupting into a billowing crown inside the frame
  const colTop = Math.max(106, py - (205 + power * 48));
  const colGrad = ctx.createLinearGradient(px, py, px, colTop - 20);
  colGrad.addColorStop(0, 'rgba(116, 222, 255, 0.96)');
  colGrad.addColorStop(0.35, 'rgba(216, 246, 255, 0.94)');
  colGrad.addColorStop(0.8, 'rgba(248, 252, 255, 0.85)');
  colGrad.addColorStop(1, 'rgba(248, 252, 255, 0)');

  ctx.save();
  ctx.fillStyle = colGrad;
  ctx.beginPath();
  ctx.moveTo(px - 22, py + 4);
  ctx.quadraticCurveTo(px - 20, py - 100, px - (34 + power * 24), colTop + 42);
  ctx.quadraticCurveTo(px, colTop - 16, px + (34 + power * 24), colTop + 42);
  ctx.quadraticCurveTo(px + 20, py - 100, px + 22, py + 4);
  ctx.closePath();
  ctx.fill();

  // Crisp blueprint vertical pressure streaks inside the jet
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 2.6;
  for (const ox of [-9, -2, 5, 11]) {
    ctx.beginPath();
    ctx.moveTo(px + ox, py + 2);
    ctx.quadraticCurveTo(px + ox * 1.2, py - 95, px + ox * 2.1, colTop + 48 + Math.abs(ox) * 2);
    ctx.stroke();
  }

  // Lush billowing cumulus steam crown inside the viewport (y ~ 72..170)
  const crownY = colTop + 26;
  const wobble = REDUCED ? 0 : Math.sin(time * 4.2) * 5;
  const crownClusters = [
    [-68, 12, 42],
    [-42, -16, 52],
    [0, -28 + wobble * 0.5, 62],
    [44, -14, 54],
    [72, 14, 44],
    [-22, 14, 40],
    [24, 16, 42],
  ];
  for (const [ox, oy, rad] of crownClusters) {
    const cg = ctx.createRadialGradient(px + ox - rad * 0.2, crownY + oy - rad * 0.25, 4, px + ox, crownY + oy, rad);
    cg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    cg.addColorStop(0.6, 'rgba(210, 240, 255, 0.82)');
    cg.addColorStop(1, 'rgba(130, 210, 250, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(px + ox, crownY + oy, rad * (0.85 + power * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function step(dt) {
  time += dt;

  // Check if any well is actively digging/erupting
  const activeWell = wells[wells.length - 1];
  if (activeWell && (activeWell.phase === 'dig' || activeWell.phase === 'geyser')) {
    activeWell.elapsed += dt;
    if (activeWell.phase === 'dig' && activeWell.elapsed >= GEYSER_DELAY) {
      activeWell.phase = 'geyser';
      shockRings.push({ x: activeWell.nx * W, y: activeWell.ny * H + 6, r: 28, life: 0, maxLife: 1.1 });
      // Burst initial billowing steam clouds right away so the crown is huge immediately
      for (let i = 0; i < 16; i++) {
        const lift = 60 + Math.random() * 230;
        steamPuffs.push({
          x: activeWell.nx * W + (Math.random() - 0.5) * 44,
          y: activeWell.ny * H - lift,
          vx: (Math.random() - 0.5) * 65,
          vy: -135 - Math.random() * 145,
          r: 22 + Math.random() * 36,
          life: Math.random() * 0.2,
          maxLife: 1.1 + Math.random() * 0.8,
        });
      }
      for (let i = 0; i < 24; i++) {
        const a = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.1;
        const spd = 240 + Math.random() * 260;
        sprayDrops.push({
          x: activeWell.nx * W + (Math.random() - 0.5) * 28,
          y: activeWell.ny * H - 10 - Math.random() * 110,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 2.5 + Math.random() * 3.8,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.6,
        });
      }
      statusText.textContent = '4.2 Bar · Artesian Geyser';
      swatch.style.background = '#70dcff';
      swatch.style.boxShadow = '0 0 10px rgba(112, 220, 255, 0.9)';
    }
  }

  // Spawn continuous geyser steam puffs & droplets
  for (const w of wells) {
    if (w.phase !== 'geyser') continue;
    const px = w.nx * W;
    const py = w.ny * H;
    if (Math.random() < dt * 26) {
      steamPuffs.push({
        x: px + (Math.random() - 0.5) * 32,
        y: py - 24 - Math.random() * 90,
        vx: (Math.random() - 0.5) * 58,
        vy: -195 - Math.random() * 140,
        r: 18 + Math.random() * 28,
        life: 0,
        maxLife: 1.0 + Math.random() * 0.75,
      });
    }
    if (Math.random() < dt * 36) {
      const a = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.9;
      const spd = 250 + Math.random() * 240;
      sprayDrops.push({
        x: px + (Math.random() - 0.5) * 22,
        y: py - 20,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 3.4,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.55,
      });
    }
    if (Math.random() < dt * 1.4) {
      shockRings.push({ x: px, y: py + 6, r: 34, life: 0, maxLife: 1.25 });
    }
  }

  // Smooth rod positioning & vein response
  let targetX = pointer.x;
  let targetY = pointer.y;
  let targetDip = 0;
  let targetTwitch = 0;

  if (activeWell && activeWell.phase === 'dig') {
    targetX = activeWell.nx - 0.08;
    targetY = activeWell.ny - 0.03;
    targetDip = 0.95;
    targetTwitch = 1.0;
  } else if (activeWell && activeWell.phase === 'geyser') {
    targetX = activeWell.nx;
    targetY = activeWell.ny;
    targetDip = 0.15;
    targetTwitch = 0.18;
  } else if (pointer.active) {
    const s = veinStrengthAt(pointer.x, pointer.y);
    targetDip = s * 0.95;
    targetTwitch = s * 0.9;
    const deg = Math.round(targetDip * 72);
    if (s > 0.25) {
      statusText.textContent = `Dip −${deg}° · Vein Near`;
      swatch.style.background = '#70dcff';
    } else {
      statusText.textContent = `Dip 00° · Dry Strata`;
      swatch.style.background = '#df8e52';
    }
  }

  const ease = 1 - Math.exp(-dt * 9.5);
  rodPos.x += (targetX - rodPos.x) * ease;
  rodPos.y += (targetY - rodPos.y) * ease;
  dipAngle += (targetDip - dipAngle) * ease;
  twitchAmp += (targetTwitch - twitchAmp) * ease;

  // Particles
  for (let i = steamPuffs.length - 1; i >= 0; i--) {
    const p = steamPuffs[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy *= Math.exp(-dt * 0.9);
    p.r += 34 * dt;
    if (p.life >= p.maxLife) steamPuffs.splice(i, 1);
  }
  for (let i = sprayDrops.length - 1; i >= 0; i--) {
    const d = sprayDrops[i];
    d.life += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 420 * dt;
    if (d.life >= d.maxLife) sprayDrops.splice(i, 1);
  }
  for (let i = shockRings.length - 1; i >= 0; i--) {
    const r = shockRings[i];
    r.life += dt;
    r.r += 155 * dt;
    if (r.life >= r.maxLife) shockRings.splice(i, 1);
  }
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(bpCanvas, 0, 0, W, H);

  const activeWell = wells[wells.length - 1];
  const veinBoost = activeWell && activeWell.phase === 'dig' ? 1 : activeWell && activeWell.phase === 'geyser' ? 0.85 : dipAngle * 0.85;
  const pulseOrigin = activeWell ? { x: activeWell.nx * W, y: activeWell.ny * H } : null;

  drawVeins(veinBoost, pulseOrigin);

  // Expanding hydro shock rings on the blueprint
  for (const r of shockRings) {
    const a = 1 - r.life / r.maxLife;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.scale(1, 0.42);
    ctx.strokeStyle = `rgba(170, 236, 255, ${a * 0.72})`;
    ctx.lineWidth = 2.6 * a;
    ctx.beginPath();
    ctx.arc(0, 0, r.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const w of wells) {
    drawWellAndGeyser(w);
  }

  // Billowing steam clouds
  for (const p of steamPuffs) {
    const u = p.life / p.maxLife;
    const a = (1 - u) * 0.68;
    const g = ctx.createRadialGradient(p.x - p.r * 0.2, p.y - p.r * 0.2, 2, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(248, 253, 255, ${a})`);
    g.addColorStop(0.55, `rgba(196, 236, 255, ${a * 0.65})`);
    g.addColorStop(1, 'rgba(130, 210, 250, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glittering spray droplets arcing out
  for (const d of sprayDrops) {
    const a = 1 - d.life / d.maxLife;
    ctx.fillStyle = `rgba(215, 246, 255, ${a * 0.92})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const kicked = Boolean(activeWell && activeWell.phase === 'geyser');
  drawCopperRod(rodPos.x * W, rodPos.y * H, dipAngle, twitchAmp, kicked);
}

function resize() {
  dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
  W = Math.max(300, window.innerWidth);
  H = Math.max(200, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  buildBlueprint();
}

function resetSurvey() {
  wells = [];
  steamPuffs = [];
  sprayDrops = [];
  shockRings = [];
  pointer = { x: 0.39, y: 0.40, active: false };
  rodPos = { x: 0.39, y: 0.40 };
  dipAngle = 0;
  twitchAmp = 0;
  statusText.textContent = 'Dip 00° · Dry Strata';
  swatch.style.background = '#df8e52';
  swatch.style.boxShadow = '0 0 8px rgba(223, 142, 82, 0.8)';
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = (e.clientX - rect.left) / rect.width;
  pointer.y = (e.clientY - rect.top) / rect.height;
  pointer.active = true;
});

stage.addEventListener('click', (e) => {
  if (e.target === resetBtn) return;
  const rect = stage.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  const ny = (e.clientY - rect.top) / rect.height;
  const strength = veinStrengthAt(nx, ny);
  if (strength > 0.22) {
    wells = [{ nx, ny, phase: 'dig', elapsed: 0 }];
    steamPuffs = [];
    sprayDrops = [];
    shockRings.push({ x: nx * W, y: ny * H, r: 16, life: 0, maxLife: 0.9 });
    statusText.textContent = 'Dip −68° · Vein Strike';
    swatch.style.background = '#70dcff';
    swatch.style.boxShadow = '0 0 10px rgba(112, 220, 255, 0.9)';
  } else {
    wells.push({ nx, ny, phase: 'dry', elapsed: 0 });
    statusText.textContent = 'Dry Bore · Try Vein';
    swatch.style.background = '#d8a675';
  }
});

resetBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  resetSurvey();
});

window.addEventListener('resize', resize);
resize();
resetSurvey();

function frame(ts) {
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;
  step(REDUCED ? dt * 0.25 : dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
