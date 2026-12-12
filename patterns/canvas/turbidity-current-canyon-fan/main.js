/**
 * Turbidity current, canyon and fan. A side section of a continental margin. A bank of
 * sediment sits poised on the shelf edge; at SPAWN0 it fails and grains pour down the
 * slope as a brown density current, cutting a canyon notch where the flux is heaviest,
 * then settle onto the abyssal plain and build a lobed fan layer by layer. Grains are a
 * small stateful particle system; every visual is drawn from their positions plus a
 * deposit heightfield, so the run can be watched from any moment.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEED = 21;
const GRAINS = 2100; // grains in the suspension
const SPAWN0 = 1.0; // second the bank fails and the surge starts
const SPAWN1 = 3.9; // second the release window closes
const GRAV = 520; // sinking acceleration, px per s²
const SHELF_X = 0.3; // shelf break, fraction of the stage width
const TOE_X = 0.68; // toe of the slope, fraction of the stage width
const SHELF_Y = 0.378; // shelf floor, fraction of the stage height
const PLAIN_Y = 0.8; // abyssal plain, fraction of the stage height
const CANYON_X = 0.455; // canyon thalweg, fraction of the stage width
const CANYON_W = 0.055; // canyon half width, fraction of the stage width
const CANYON_MAX = 0.15; // deepest the notch can cut, fraction of the stage height
const FLUX_NEED = 260; // grain flux through the notch that fully carves it
const BUCKETS = 96; // deposit buckets across the plain
const FAN_BOOST = 0.85; // height multiplier turning deposits into fan relief
const SKID_STOP = 140; // speed below which a grain skidding on the plain settles
const SKID_DRAG = 5.2; // per-second speed loss of a grain skidding across the plain
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let brownSprite = null;
let flecks = [];
let FLOW = [];
let flowLens = [];

let seedN = SEED;
const rnd = () => {
  seedN = (seedN * 16807) % 2147483647;
  return seedN / 2147483647;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (v) => 1 - (1 - clamp01(v)) * (1 - clamp01(v));

const G = new Float32Array(GRAINS * 4);
const alive = new Uint8Array(GRAINS);
const deposit = new Float32Array(BUCKETS);
const fanH = new Float32Array(BUCKETS);
const lobeW = new Float32Array(BUCKETS);
const TAN = new Float32Array(2);
const FLOWPOS = new Float32Array(2);

let carve = 0;
let flux = 0;
let spawnAcc = 0;
let nextSpawn = 0;
let lastT = 0;

function makeSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  seedN = SEED;
  flecks = [];
  for (let i = 0; i < 60; i++) flecks.push([0.6 + rnd() * 0.38, rnd()]);
  FLOW = [
    [SHELF_X * W, SHELF_Y * H],
    [CANYON_X * W, (SHELF_Y + 0.5 * (PLAIN_Y - SHELF_Y)) * H + CANYON_MAX * H * 0.4],
    [TOE_X * W, PLAIN_Y * H],
    [W * 0.85, PLAIN_Y * H - 22],
    [W * 0.97, PLAIN_Y * H - 8],
  ];
  flowLens = [];
  let total = 0;
  for (let i = 1; i < FLOW.length; i++) {
    const dx = FLOW[i][0] - FLOW[i - 1][0];
    const dy = FLOW[i][1] - FLOW[i - 1][1];
    total += Math.hypot(dx, dy);
    flowLens.push(total);
  }
}

function bankH(t) {
  return (1 - clamp01((t - SPAWN0) / (SPAWN1 - SPAWN0))) * 0.05 * H + 4;
}

function bedY(x) {
  const u = clamp01((x - SHELF_X * W) / ((TOE_X - SHELF_X) * W));
  const s = u * u * (3 - 2 * u);
  let y = (SHELF_Y + (PLAIN_Y - SHELF_Y) * s) * H;
  if (carve > 0.001) {
    const d = (x - CANYON_X * W) / (CANYON_W * W);
    y += CANYON_MAX * H * carve * Math.exp(-d * d);
  }
  return y;
}

function tangent(x) {
  const d = 6;
  const dx = 2 * d;
  const dy = bedY(x + d) - bedY(x - d);
  const m = Math.hypot(dx, dy);
  TAN[0] = dx / m;
  TAN[1] = dy / m;
}

function flowPos(s) {
  const target = clamp01(s) * flowLens[flowLens.length - 1];
  for (let i = 0; i < flowLens.length; i++) {
    if (target <= flowLens[i] || i === flowLens.length - 1) {
      const prev = i ? flowLens[i - 1] : 0;
      const f = (target - prev) / Math.max(1e-6, flowLens[i] - prev);
      FLOWPOS[0] = FLOW[i][0] + (FLOW[i + 1][0] - FLOW[i][0]) * f;
      FLOWPOS[1] = FLOW[i][1] + (FLOW[i + 1][1] - FLOW[i][1]) * f;
      return;
    }
  }
}

function blit(x, y, r, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(brownSprite, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

function physics(h, t) {
  const lipX = SHELF_X * W;
  const toeX = TOE_X * W;
  if (t >= SPAWN0 && t <= SPAWN1) {
    spawnAcc += (GRAINS / (SPAWN1 - SPAWN0)) * h;
    while (spawnAcc >= 1 && nextSpawn < GRAINS) {
      spawnAcc -= 1;
      const i = nextSpawn++;
      alive[i] = 1;
      G[i * 4] = lipX - 8 - rnd() * 26;
      G[i * 4 + 1] = SHELF_Y * H - bankH(t) * (0.4 + rnd() * 0.6) - rnd() * H * 0.05;
      G[i * 4 + 2] = 60 + rnd() * 40;
      G[i * 4 + 3] = 10 + rnd() * 30;
    }
  }
  for (let i = 0; i < GRAINS; i++) {
    if (!alive[i]) continue;
    const o = i * 4;
    let x = G[o];
    let y = G[o + 1];
    let vx = G[o + 2];
    let vy = G[o + 3];
    const bed = bedY(x);
    if (x < lipX - 4) {
      vx += 240 * h;
      vy += GRAV * 0.25 * h;
    } else if (y < bed - 4) {
      // airborne: gravity against a strong vertical drag gives a terminal sink speed,
      // so grains cross the face slowly and the current reads as a thick cloud. The
      // seaward drive stops at the toe: over the plain the surge only decelerates.
      vy += GRAV * h;
      vy *= 1 - 2.2 * h;
      if (x < toeX) {
        const steep = 0.3 + clamp01((x - lipX) / (toeX - lipX)) * 1.2;
        vx += (110 + 260 * steep) * h;
        vx += Math.sin(y * 0.045 + t * 6.3 + i * 0.71) * 260 * h;
        vy += Math.cos(x * 0.05 + t * 5.1 + i * 1.31) * 150 * h;
      } else {
        vx += Math.sin(y * 0.05 + t * 4.2 + i * 0.9) * 60 * h;
      }
      vx *= 1 - 0.8 * h;
    } else if (x > toeX) {
      // skidding across the abyssal plain, shedding speed until the grain settles
      vx *= 1 - SKID_DRAG * h;
      vy *= 1 - SKID_DRAG * h;
      if (y > bed) {
        y = bed;
        vy = -Math.abs(vy) * 0.2;
      }
      const sp = Math.abs(vx) + Math.abs(vy);
      // per-grain settle threshold: landing speeds cluster, so a shared threshold piles
      // the whole fan into one ring at a common runout distance
      const stop = SKID_STOP * (0.7 + ((i * 0.618033) % 1) * 0.6);
      if (sp < stop || x > W * 0.96) {
        // a grain is a blob, not a point: splat its deposit over neighbouring buckets
        const b = Math.min(BUCKETS - 2, Math.max(1, Math.floor((x / W) * BUCKETS)));
        deposit[b - 1] += 0.5;
        deposit[b] += 1;
        deposit[b + 1] += 0.5;
        alive[i] = 0;
        continue;
      }
    } else {
      tangent(x);
      // per-grain drive on the bed: toe-entry speeds cluster without it, and clustered
      // entry speed means every grain runs out at the same distance down the plain
      const drive = 560 * (0.7 + ((i * 0.5731) % 1) * 0.6);
      vx += TAN[0] * drive * h;
      vy += TAN[1] * drive * h;
      const fr = 1 - 1.2 * h;
      vx *= fr;
      vy *= fr;
      if (y > bed) {
        y = bed;
        if (vy > 0) vy = 0;
      }
      if (Math.abs(x - CANYON_X * W) < CANYON_W * W * 1.7) flux += 5.5 * h;
    }
    x += vx * h;
    y += vy * h;
    if (x > W + 20 || y > H + 20) {
      alive[i] = 0;
      continue;
    }
    G[o] = x;
    G[o + 1] = y;
    G[o + 2] = vx;
    G[o + 3] = vy;
  }
}

const GRAIN_COLS = ['#cfa76f', '#b98d55', '#98693a', '#74502c'];

function render(t) {
  carve = clamp01(flux / FLUX_NEED);
  const wg = ctx.createLinearGradient(0, 0, 0, H);
  wg.addColorStop(0, '#0d1726');
  wg.addColorStop(0.5, '#081020');
  wg.addColorStop(1, '#04070d');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(150,190,230,0.05)';
  ctx.beginPath();
  ctx.moveTo(W * 0.12, 0);
  ctx.lineTo(W * 0.2, 0);
  ctx.lineTo(W * 0.44, H * 0.5);
  ctx.lineTo(W * 0.3, H * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W * 0.02, 0);
  ctx.lineTo(W * 0.08, 0);
  ctx.lineTo(W * 0.3, H * 0.4);
  ctx.lineTo(W * 0.2, H * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(190,210,230,0.35)';
  for (let k = 0; k < 48; k++) {
    const mx = W * ((k * 0.173 + 0.05) % 1) + Math.sin(t * 0.4 + k) * 14;
    const my = H * ((k * 0.311 + 0.1) % 0.85) + Math.cos(t * 0.3 + k * 2) * 10;
    ctx.fillRect(mx, my, 1.6, 1.6);
  }
  // bed silhouette with the canyon notch
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, SHELF_Y * H);
  for (let x = 0; x <= W; x += 14) ctx.lineTo(x, bedY(x));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = '#181009';
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,104,64,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 14) {
    if (x) ctx.lineTo(x, bedY(x));
    else ctx.moveTo(0, bedY(0));
  }
  ctx.stroke();
  // the poised bank, slumping as the surge spends it
  const bank = bankH(t);
  if (bank > 5) {
    ctx.beginPath();
    ctx.moveTo(W * (SHELF_X - 0.09), SHELF_Y * H);
    ctx.lineTo(W * SHELF_X, SHELF_Y * H - bank);
    ctx.lineTo(W * SHELF_X + 8, SHELF_Y * H);
    ctx.closePath();
    ctx.fillStyle = '#a97e4e';
    ctx.fill();
  }
  // fan relief: four smoothing passes over the deposits, capped so no bucket spikes
  for (let pass = 0; pass < 4; pass++) {
    let prev = deposit[0];
    for (let b = 1; b < BUCKETS - 1; b++) {
      const cur = pass ? fanH[b] : deposit[b];
      fanH[b] = (prev + 2 * cur + (pass ? fanH[b + 1] : deposit[b + 1])) / 4;
      prev = cur;
    }
  }
  for (let b = 0; b < BUCKETS; b++) {
    // smooth saturation instead of a hard clamp: the crest lobe rounds off, no mesa
    fanH[b] = H * 0.2 * Math.tanh((fanH[b] * lobeW[b] * FAN_BOOST) / (H * 0.2));
  }
  // the fan is drawn at the x each bucket actually records, so grains land where the
  // relief rises — buckets are mapped across the full stage width on both sides
  const fanLayer = (scale, col) => {
    ctx.beginPath();
    ctx.moveTo((58 / BUCKETS) * W, PLAIN_Y * H);
    for (let b = 58; b < BUCKETS; b++) {
      ctx.lineTo(((b + 0.5) / BUCKETS) * W, PLAIN_Y * H - fanH[b] * scale);
    }
    ctx.lineTo(W, PLAIN_Y * H);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  };
  fanLayer(1, '#4c3826');
  fanLayer(0.66, '#604831');
  fanLayer(0.36, '#75593d');
  ctx.strokeStyle = 'rgba(170,136,94,0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let b = 58; b < BUCKETS; b++) {
    const x = ((b + 0.5) / BUCKETS) * W;
    const y = PLAIN_Y * H - fanH[b];
    if (b > 58) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  const flecksA = clamp01((t - 3.6) / 1.6);
  if (flecksA > 0.02) {
    ctx.fillStyle = `rgba(214,180,130,${0.5 * flecksA})`;
    for (const [fx, fy] of flecks) {
      const x = fx * W;
      const b = Math.min(BUCKETS - 1, Math.floor(fx * BUCKETS));
      ctx.fillRect(x, PLAIN_Y * H - fanH[b] * fy, 1.6, 1.6);
    }
  }
  // haze along the flow while the surge is live
  const act = clamp01((t - SPAWN0) / 0.4) * clamp01(1 - (t - 4.6) / 1.6);
  if (act > 0.02) {
    for (let k = 0; k < 18; k++) {
      flowPos((t * 0.2 + k * 0.31) % 1);
      blit(FLOWPOS[0], FLOWPOS[1], 70 + k * 8, act * 0.2);
    }
  }
  // grains, batched by speed into four tones
  let suspended = 0;
  for (let pass = 0; pass < 4; pass++) {
    ctx.fillStyle = GRAIN_COLS[pass];
    for (let i = 0; i < GRAINS; i++) {
      if (!alive[i]) continue;
      const o = i * 4;
      const sp = Math.abs(G[o + 2]) + Math.abs(G[o + 3]);
      const b = sp > 420 ? 0 : sp > 260 ? 1 : sp > 140 ? 2 : 3;
      if (b !== pass) continue;
      if (G[o + 1] < bedY(G[o]) - 4) suspended++;
      ctx.fillRect(G[o] - 1.5, G[o + 1] - 1.5, 3, 3);
    }
  }
  // depth ticks
  ctx.font = '500 11px "Inter Var"';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(150,170,190,0.6)';
  const ticks = [[SHELF_Y, '−180 m'], [0.58, '−2,300 m'], [PLAIN_Y - 0.023, '−3,900 m']];
  for (const [fy, text] of ticks) {
    const y = fy * H;
    ctx.fillRect(W - 66, y - 0.5, 14, 1);
    ctx.fillText(text, W - 72, y);
  }
  ctx.textAlign = 'left';
  let phase = 'poised · bank intact';
  if (t >= SPAWN0 && t < SPAWN1) phase = 'failure · surging';
  else if (t >= SPAWN1 && t < 5) phase = 'canyon carving';
  else if (t >= 5) phase = 'fan building';
  readout.innerHTML = `${phase} · <b>${suspended}</b> grains in suspension`;
}

function frame(now) {
  const t = now / 1000;
  const dt = lastT ? Math.min(0.1, t - lastT) : 0.016;
  lastT = t;
  const steps = Math.max(1, Math.min(5, Math.round(dt / 0.02)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) physics(h, t);
  render(t);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
{
  seedN = SEED + 1;
  for (let b = 0; b < BUCKETS; b++) lobeW[b] = 0.65 + rnd() * 0.7;
  for (let pass = 0; pass < 2; pass++) {
    let prev = lobeW[0];
    for (let b = 1; b < BUCKETS - 1; b++) {
      const cur = lobeW[b];
      lobeW[b] = (prev + 2 * cur + lobeW[b + 1]) / 4;
      prev = cur;
    }
  }
}
brownSprite = makeSprite(128, [[0, 'rgba(146,108,70,0.6)'], [0.5, 'rgba(146,108,70,0.18)'], [1, 'rgba(146,108,70,0)']]);
Promise.race([
  document.fonts.load('500 11px "Inter Var"'),
  new Promise((res) => setTimeout(res, 700)),
]).then(() => requestAnimationFrame(frame));
