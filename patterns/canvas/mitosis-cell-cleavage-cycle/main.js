/**
 * Mitosis, end to end. A cell swells through interphase, condenses its chromosomes in
 * prophase, aligns them on the metaphase plate, pulls the sisters apart in anaphase, and
 * pinches into two daughters in telophase; the daughters mature and divide again until the
 * four-cell colony is faded out and passed to a fresh slide. Every frame is derived from
 * each cell's age on one clock, so the page opens mid-division and loops without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHASES = [
  ['interphase', 3.2],
  ['prophase', 1.8],
  ['metaphase', 1.9],
  ['anaphase', 1.7],
  ['telophase', 2.2],
];
const CHROMOSOMES = 8;       // chromosomes per cell
const DAUGHTER_SCALE = 0.62; // daughter start radius as a share of the parent's (via interphase growth)
const DRIFT = 26;            // px two daughters keep drifting apart, per second of age
const COLONY_HOLD = 5.4;     // seconds the four-cell colony plays before the passage fade
const FADE_LEN = 1.4;        // seconds of fade before the slide resets
const WARMUP = 5.4;          // seconds of cycle already played when the page opens
const MAX_CELLS = 4;         // cells allowed on the slide before the passage
// ---------------------------------------------------------------------------------------------

const CYCLE = PHASES.reduce((sum, phase) => sum + phase[1], 0);
const STARTS = [];
for (let acc = 0, i = 0; i < PHASES.length; i++) {
  STARTS.push(acc);
  acc += PHASES[i][1];
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseReadout = document.querySelector('[data-phase]');
const genReadout = document.querySelector('[data-gen]');
const fill = document.querySelector('[data-fill]');
const chips = [...document.querySelectorAll('[data-chip]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;

const cells = [];
let fadeStart = -1;
let resetAt = -1;
let lastPhase = '';

const specks = [];
for (let i = 0; i < 22; i++) {
  specks.push({ x: Math.random(), y: Math.random(), s: 0.008 + Math.random() * 0.02 });
}

const ss = (x) => {
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;

function makeCell(t0, fx, fy, gen, dir) {
  const chrom = [];
  for (let i = 0; i < CHROMOSOMES; i++) {
    chrom.push({
      ax: (Math.random() - 0.5) * 0.5,
      ay: (Math.random() - 0.5) * 0.8,
      l: 0.75 + Math.random() * 0.5,
      ph: Math.random() * Math.PI * 2,
    });
  }
  const org = [];
  for (let i = 0; i < 5; i++) {
    org.push({
      a: Math.random() * Math.PI * 2,
      r: 0.22 + Math.random() * 0.34,
      s: 0.14 + Math.random() * 0.22,
      spin: Math.random() * Math.PI * 2,
    });
  }
  const gran = [];
  for (let i = 0; i < 10; i++) {
    gran.push({ gx: (Math.random() - 0.5) * 1.4, gy: (Math.random() - 0.5) * 1.4, ph: Math.random() * 6.28 });
  }
  return { t0, fx, fy, gen, dir, chrom, org, gran };
}

function stageAt(phaseT) {
  const tt = ((phaseT % CYCLE) + CYCLE) % CYCLE;
  let i = PHASES.length - 1;
  for (let k = 0; k < PHASES.length; k++) {
    if (tt < STARTS[k] + PHASES[k][1]) {
      i = k;
      break;
    }
  }
  return { i, name: PHASES[i][0], local: (tt - STARTS[i]) / PHASES[i][1], tt };
}

function update(sceneT) {
  for (let c = cells.length - 1; c >= 0; c--) {
    const cell = cells[c];
    if (sceneT - cell.t0 >= CYCLE) {
      if (cells.length + 2 <= MAX_CELLS) {
        cells.splice(c, 1);
        const jx = (Math.random() - 0.5) * 0.02;
        const jy = (Math.random() - 0.5) * 0.05;
        cells.push(makeCell(cell.t0 + CYCLE, cell.fx - 0.042 + jx, cell.fy + jy, cell.gen + 1, -1));
        cells.push(makeCell(cell.t0 + CYCLE, cell.fx + 0.042 + jx, cell.fy + jy * 0.6, cell.gen + 1, 1));
      } else if (fadeStart < 0) {
        fadeStart = sceneT + COLONY_HOLD;
      }
    }
  }
  if (fadeStart >= 0 && sceneT >= fadeStart + FADE_LEN) {
    cells.length = 0;
    cells.push(makeCell(sceneT, 0.56, 0.52, 1, 1));
    resetAt = sceneT;
    fadeStart = -1;
    lastPhase = '';
  }
}

function sceneAlpha(sceneT) {
  let a = 1;
  if (fadeStart >= 0) a = Math.min(a, Math.max(0, 1 - (sceneT - fadeStart) / FADE_LEN));
  if (resetAt >= 0) a = Math.min(a, Math.min(1, (sceneT - resetAt) / 0.7));
  return a;
}

function wobblePath(cx0, cy0, rl, ph, t) {
  ctx.beginPath();
  for (let k = 0; k <= 36; k++) {
    const th = (k / 36) * Math.PI * 2;
    const rr = rl * (1 + 0.03 * Math.sin(3 * th + t * 1.1 + ph) + 0.018 * Math.sin(5 * th - t * 0.8 + ph * 2));
    const px = cx0 + Math.cos(th) * rr;
    const py = cy0 + Math.sin(th) * rr;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function rod(cx0, cy0, angle, halfLen, widthPx, alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffb49b';
  ctx.lineWidth = widthPx;
  ctx.lineCap = 'round';
  const dx = Math.sin(angle);
  const dy = Math.cos(angle);
  ctx.beginPath();
  ctx.moveTo(cx0 - dx * halfLen, cy0 - dy * halfLen);
  ctx.lineTo(cx0 + dx * halfLen, cy0 + dy * halfLen);
  ctx.stroke();
}

function drawCell(cell, sceneT, alpha) {
  const age = sceneT - cell.t0;
  const stage = stageAt(age);
  const baseR = 0.205 * Math.min(W, H);
  const grow = stage.i === 0 ? lerp(0.8 + DAUGHTER_SCALE * 0.3, 1, ss(stage.local)) : 1;
  const R = baseR * grow * (1 + 0.012 * Math.sin(sceneT * 1.4 + cell.chrom[0].ph));
  const x = cell.fx * W + cell.dir * DRIFT * Math.min(1, age / 12) * unit;
  const y = cell.fy * H + Math.sin(sceneT * 0.5 + cell.chrom[0].ph) * 4 * unit;
  const waist = stage.i === 4 ? ss(stage.local) : 0;
  const rl = R * (1 - 0.1 * waist);
  const sep = waist * R * 0.3;
  const lobes = waist > 0.02 ? [-sep, sep] : [0];

  // Cytoplasm: one translucent wobbled membrane per lobe.
  for (const off of lobes) {
    const lx = x + off;
    wobblePath(lx, y, rl, cell.chrom[0].ph + off, sceneT);
    const grad = ctx.createRadialGradient(lx, y, rl * 0.1, lx, y, rl);
    grad.addColorStop(0, 'rgba(126, 232, 210, 0.03)');
    grad.addColorStop(0.8, 'rgba(126, 232, 210, 0.09)');
    grad.addColorStop(1, 'rgba(126, 232, 210, 0.16)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(158, 240, 222, 0.55)';
    ctx.lineWidth = 1.6 * unit;
    ctx.stroke();
    ctx.globalAlpha = alpha * 0.1;
    ctx.lineWidth = 6 * unit;
    ctx.stroke();
  }

  // Cleavage furrow dents at the equator while the waist closes.
  if (waist > 0.05) {
    ctx.globalAlpha = alpha * waist * 0.6;
    ctx.strokeStyle = 'rgba(6, 17, 23, 0.9)';
    ctx.lineWidth = 2.2 * unit;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - rl * 1.02);
    ctx.lineTo(x, y - rl * 0.78);
    ctx.moveTo(x, y + rl * 1.02);
    ctx.lineTo(x, y + rl * 0.78);
    ctx.stroke();
  }

  // Organelles and granules drifting in the cytoplasm.
  ctx.lineCap = 'round';
  for (const o of cell.org) {
    const ox = x + Math.sin(sceneT * o.s + o.a) * o.r * R * 0.85;
    const oy = y + Math.cos(sceneT * o.s * 0.9 + o.a * 1.7) * o.r * R * 0.7;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(o.spin + sceneT * 0.25);
    ctx.globalAlpha = alpha * 0.42;
    ctx.strokeStyle = '#96c8b4';
    ctx.lineWidth = Math.max(2.5, R * 0.035);
    ctx.beginPath();
    ctx.moveTo(-R * 0.05, 0);
    ctx.lineTo(R * 0.05, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(190, 230, 220, 0.24)';
  for (const g of cell.gran) {
    const gx = x + (g.gx + 0.06 * Math.sin(sceneT * 0.6 + g.ph)) * R;
    const gy = y + (g.gy + 0.06 * Math.cos(sceneT * 0.5 + g.ph)) * R;
    ctx.globalAlpha = alpha * 0.22;
    ctx.fillRect(gx, gy, 1.6 * unit, 1.6 * unit);
  }

  // Nucleus: whole in interphase, dissolving in prophase, twin envelopes in telophase.
  const nucA = stage.i === 0 ? 1 : stage.i === 1 ? 1 - ss(stage.local * 1.3) : 0;
  if (nucA > 0.01) {
    ctx.globalAlpha = alpha * nucA;
    ctx.beginPath();
    ctx.arc(x, y, R * 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(126, 232, 210, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(158, 240, 222, 0.35)';
    ctx.lineWidth = 1.2 * unit;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + R * 0.08, y - R * 0.05, R * 0.07, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 180, 155, 0.55)';
    ctx.fill();
  }
  if (stage.i === 4) {
    const twA = ss(stage.local * 1.2);
    for (const sgn of [-1, 1]) {
      const nx = x + sgn * (0.3 * R + sep * 0.6);
      ctx.globalAlpha = alpha * twA;
      ctx.beginPath();
      ctx.arc(nx, y, R * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(126, 232, 210, 0.09)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(158, 240, 222, 0.4)';
      ctx.lineWidth = 1.2 * unit;
      ctx.stroke();
    }
  }

  // Spindle poles and fibres.
  let spA = 0;
  if (stage.i === 2) spA = ss(stage.local * 1.6);
  else if (stage.i === 3) spA = 1;
  else if (stage.i === 4) spA = 1 - ss(stage.local);
  if (spA > 0.01) {
    ctx.globalAlpha = alpha * spA;
    ctx.fillStyle = 'rgba(158, 240, 222, 0.7)';
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + sgn * 0.62 * R, y, 2.6 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Chromosomes.
  const rodW = Math.max(2.2, R * 0.045);
  for (let i = 0; i < CHROMOSOMES; i++) {
    const ch = cell.chrom[i];
    const py = -0.36 + (0.72 * i) / (CHROMOSOMES - 1);
    const jx = Math.sin(sceneT * 1.7 + ch.ph) * 0.02;
    const jy = Math.cos(sceneT * 1.3 + ch.ph * 1.7) * 0.02;
    let ux, uy, cross, len, ca;
    if (stage.i === 0) {
      ux = ch.ax + jx;
      uy = ch.ay + jy;
      cross = 0.6;
      len = 0.045;
      ca = 0.16;
    } else if (stage.i === 1) {
      const c = ss(stage.local);
      ux = ch.ax + jx * (1 - c);
      uy = ch.ay + jy * (1 - c);
      cross = 0.55;
      len = lerp(0.045, 0.15 * ch.l, c);
      ca = 0.25 + 0.75 * c;
    } else if (stage.i === 2) {
      const m = ss(stage.local);
      ux = lerp(ch.ax, 0, m) + jx * (1 - m) * 0.5;
      uy = lerp(ch.ay, py, m) + jy * (1 - m) * 0.5;
      cross = 0.5;
      len = 0.15 * ch.l;
      ca = 1;
    } else if (stage.i === 3) {
      const s = ss(stage.local);
      ux = lerp(0, 0.52, s);
      uy = lerp(py, py * 0.4, s) + jy * (1 - s);
      cross = lerp(0.5, 0.14, s);
      len = 0.15 * ch.l;
      ca = 1;
    } else {
      const t = ss(stage.local);
      ux = lerp(0.52, 0.3, t);
      uy = lerp(py * 0.4, py * 0.25, t);
      cross = 0.14;
      len = 0.15 * ch.l * (1 - 0.4 * t);
      ca = 1 - 0.75 * t;
    }
    const a = ca * alpha;
    if (a < 0.02) continue;
    if (stage.i >= 3) {
      rod(x + ux * R, y + uy * R, cross, len * R, rodW, a);
      rod(x - ux * R, y + uy * R, -cross, len * R, rodW, a);
      if (spA > 0.01) {
        ctx.globalAlpha = a * spA * 0.28;
        ctx.strokeStyle = '#9ef0de';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 0.62 * R, y);
        ctx.lineTo(x + ux * R, y + uy * R);
        ctx.moveTo(x - 0.62 * R, y);
        ctx.lineTo(x - ux * R, y + uy * R);
        ctx.stroke();
      }
    } else {
      rod(x + ux * R, y + uy * R, cross, len * R, rodW, a);
      rod(x + ux * R, y + uy * R, -cross, len * R, rodW, a);
    }
  }
  ctx.globalAlpha = 1;
}

function drawSpecks(sceneT, alpha) {
  ctx.fillStyle = '#bfe8dc';
  for (const sp of specks) {
    const sy = ((sp.y - sceneT * sp.s) % 1 + 1) % 1;
    ctx.globalAlpha = alpha * 0.1;
    ctx.fillRect(sp.x * W, sy * H, 1.6 * unit, 1.6 * unit);
  }
  ctx.globalAlpha = 1;
}

function draw(sceneT) {
  const alpha = sceneAlpha(sceneT);
  ctx.clearRect(0, 0, W, H);
  drawSpecks(sceneT, alpha);
  for (const cell of cells) drawCell(cell, sceneT, alpha);
  updateReadout(sceneT);
}

function updateReadout(sceneT) {
  const cell = cells[0];
  if (!cell) return;
  const stage = stageAt(sceneT - cell.t0);
  if (stage.name !== lastPhase) {
    lastPhase = stage.name;
    phaseReadout.textContent = stage.name;
    chips.forEach((chip, index) => chip.classList.toggle('on', index === stage.i));
  }
  genReadout.textContent = `gen ${cell.gen} · ${cells.length} ${cells.length === 1 ? 'cell' : 'cells'}`;
  fill.style.transform = `scaleX(${(stage.tt / CYCLE).toFixed(4)})`;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
}

new ResizeObserver(layout).observe(hero);
layout();
cells.push(makeCell(0, 0.56, 0.52, 1, 1));
update(WARMUP);
draw(WARMUP);

function frame(now) {
  const t = now / 1000 + WARMUP;
  update(t);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
