// Headless probe of the turbidity-current grain physics, mirroring main.js exactly.
const W = 1280;
const H = 720;
const SEED = 21;
const GRAINS = 2100;
const SPAWN0 = 1.0;
const SPAWN1 = 3.9;
const GRAV = 520;
const SHELF_X = 0.3, TOE_X = 0.68, SHELF_Y = 0.36, PLAIN_Y = 0.8;
const CANYON_X = 0.455, CANYON_W = 0.055, CANYON_MAX = 0.15;
const FLUX_NEED = 260;
const BUCKETS = 96;
const FAN_BOOST = 0.85;
const SKID_STOP = 140;
const SKID_DRAG = 5.2;

let seedN = SEED;
const rnd = () => {
  seedN = (seedN * 16807) % 2147483647;
  return seedN / 2147483647;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

const G = new Float32Array(GRAINS * 4);
const alive = new Uint8Array(GRAINS);
const deposit = new Float32Array(BUCKETS);
const lobeW = new Float32Array(BUCKETS);

let carve = 0;
let flux = 0;
let spawnAcc = 0;
let nextSpawn = 0;

// mirror main.js init order: flecks consume SEED, lobeW consumes SEED+1
seedN = SEED;
for (let i = 0; i < 60; i++) rnd();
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

const bankH = (t) => (1 - clamp01((t - SPAWN0) / (SPAWN1 - SPAWN0))) * 0.05 * H + 4;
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
function tangent(x, out) {
  const d = 6;
  const dx = 2 * d;
  const dy = bedY(x + d) - bedY(x - d);
  const m = Math.hypot(dx, dy);
  out[0] = dx / m;
  out[1] = dy / m;
}
const TAN = [0, 0];

let exitDeaths = 0;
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
    let x = G[o], y = G[o + 1], vx = G[o + 2], vy = G[o + 3];
    const bed = bedY(x);
    if (x < lipX - 4) {
      vx += 240 * h;
      vy += GRAV * 0.25 * h;
    } else if (y < bed - 4) {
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
      vx *= 1 - SKID_DRAG * h;
      vy *= 1 - SKID_DRAG * h;
      if (y > bed) {
        y = bed;
        vy = -Math.abs(vy) * 0.2;
      }
      const sp = Math.abs(vx) + Math.abs(vy);
      const stop = SKID_STOP * (0.7 + ((i * 0.618033) % 1) * 0.6);
      if (sp < stop || x > W * 0.96) {
        const b = Math.min(BUCKETS - 2, Math.max(1, Math.floor((x / W) * BUCKETS)));
        deposit[b - 1] += 0.5;
        deposit[b] += 1;
        deposit[b + 1] += 0.5;
        alive[i] = 0;
        continue;
      }
    } else {
      tangent(x, TAN);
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
      exitDeaths++;
      alive[i] = 0;
      continue;
    }
    G[o] = x; G[o + 1] = y; G[o + 2] = vx; G[o + 3] = vy;
  }
}

let lastT = 0;
for (let frame = 0; frame <= 6.0 * 60; frame++) {
  const t = frame / 60;
  const dt = lastT ? Math.min(0.1, t - lastT) : 0.016;
  lastT = t;
  const steps = Math.max(1, Math.min(5, Math.round(dt / 0.02)));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) physics(h, t);
  carve = clamp01(flux / FLUX_NEED);
}

let aliveCount = 0;
let airborne = 0;
let stalledSlope = 0;
for (let i = 0; i < GRAINS; i++) {
  if (!alive[i]) continue;
  aliveCount++;
  const o = i * 4;
  const bed = bedY(G[o]);
  if (G[o + 1] < bed - 4) airborne++;
  else if (G[o] <= TOE_X * W) stalledSlope++;
}
let total = 0;
let maxBucket = 0;
let nonzero = 0;
let sumNZ = 0;
const regions = new Array(8).fill(0);
const hts = [];
for (let b = 0; b < BUCKETS; b++) {
  total += deposit[b];
  if (deposit[b] > 0) { nonzero++; sumNZ += deposit[b]; }
  maxBucket = Math.max(maxBucket, deposit[b]);
  regions[Math.min(7, Math.floor((b / BUCKETS) * 8))] += deposit[b];
}
for (let b = 0; b < BUCKETS; b++) {
  const px = Math.round(H * 0.2 * Math.tanh((deposit[b] * lobeW[b] * FAN_BOOST) / (H * 0.2)));
  hts.push(px);
}
console.log('alive', aliveCount, '| airborne', airborne, '| stalled on slope', stalledSlope, '| exitDeaths', exitDeaths);
console.log('deposits total', Math.round(total), '| max bucket', Math.round(maxBucket), '| avg nonzero', Math.round(sumNZ / nonzero), '| support buckets', nonzero);
console.log('deposit histogram by 8th:', regions.map((v) => Math.round(v)).join(' '));
console.log('drawn fan heights px (b58..95):', hts.slice(58).join(' '));
