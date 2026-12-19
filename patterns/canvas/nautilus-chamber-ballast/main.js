/**
 * Chambered nautilus ballast.
 *
 * A cutaway nautilus on a deep-water stage. One ballast value drives everything: the
 * siphuncle floods the shell chambers with seawater (the animal sinks, nose down) and
 * pumps them empty (it rises on a jet of water). Depth, tilt, jet, marine snow and the
 * background shade all derive from that value, and the gauge and ballast readouts are
 * computed from the same numbers the picture is drawn from, so they can never disagree.
 * Every frame is a pure function of the loop clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHAMBERS = 9;          // chambers shown in the cutaway
const BALLAST_CRUISE = 0.44; // steady ballast fraction while cruising
const FLOOD_AT = 1.75;       // seconds into the cycle when flooding starts
const ASCENT_AT = 2.6;      // seconds when the pump starts emptying the chambers
const SETTLE_AT = 4.0;      // seconds when the animal is back at cruising depth
const LOOP = 5.8;            // seconds of one full cycle
const TRAVEL = 0.36;         // sinking travel as a fraction of frame height
const SHELL_SIZE = 0.46;     // shell diameter as a fraction of frame height
const TURNS = 2.05;          // spiral turns drawn in the cutaway
const TUBE = 0.46;           // chamber band width as a fraction of the local radius
const SNOW_COUNT = 140;      // marine snow flakes
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, u = 1, cx = 0, baseCy = 0, R = 0, K = 0, THETA_MAX = 0, SEP = 0, BASE_S = 0;
let chamberPath = [], siphPath = [], septaPath = null, rimSegs = [], beams = [];
let base = null, puffSprite = null, bgGrad = null, sheenGrad = null, vignGrad = null;
let snow = [], puffs = [], bubbles = [];
let t0 = null, prevNow = 0, prevOffset = 0, jetClock = 0, seedR = 5;
const prevFill = new Float32Array(CHAMBERS + 1);
const fills = new Float32Array(CHAMBERS + 1);

const rnd = () => {
  seedR = (seedR * 16807) % 2147483647;
  return seedR / 2147483647;
};
const rof = (th) => R * Math.exp(-K * th);
const ptX = (th, r) => r * Math.cos(Math.PI - th);
const ptY = (th, r) => -r * Math.sin(Math.PI - th);

function layout() {
  W = Math.max(360, hero.clientWidth);
  H = Math.max(280, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.6, Math.min(1.2, Math.min(W / 1280, H / 720)));
  R = (SHELL_SIZE * H) / 2;
  cx = Math.round(W * 0.635);
  baseCy = Math.round(H * 0.44);
  THETA_MAX = TURNS * TAU;
  K = Math.log(1 / 0.055) / THETA_MAX;
  SEP = THETA_MAX / CHAMBERS;
  buildChambers();
  buildBase();
  buildSprites();
  buildGradients();
  buildParticles();
}

function buildChambers() {
  chamberPath = [];
  siphPath = [];
  for (let j = 1; j <= CHAMBERS; j++) {
    const a = (j - 1) * SEP;
    const b = j * SEP;
    const N = 12;
    const p = new Path2D();
    for (let i = 0; i <= N; i++) {
      const th = a + ((b - a) * i) / N;
      const x = ptX(th, rof(th));
      const y = ptY(th, rof(th));
      if (i === 0) p.moveTo(x, y);
      else p.lineTo(x, y);
    }
    for (let i = N; i >= 0; i--) {
      const th = a + ((b - a) * i) / N;
      p.lineTo(ptX(th, rof(th) * (1 - TUBE)), ptY(th, rof(th) * (1 - TUBE)));
    }
    p.closePath();
    chamberPath[j] = p;
    const s = new Path2D();
    for (let i = 0; i <= 6; i++) {
      const th = a + ((b - a) * i) / 6;
      const x = ptX(th, rof(th) * 0.86);
      const y = ptY(th, rof(th) * 0.86);
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    siphPath[j] = s;
  }
  septaPath = new Path2D();
  for (let j = 1; j <= CHAMBERS; j++) {
    const th = j * SEP;
    const ro = rof(th);
    const ri = rof(th) * (1 - TUBE);
    septaPath.moveTo(ptX(th, ro), ptY(th, ro));
    septaPath.quadraticCurveTo(
      ptX(th - 0.25, ((ro + ri) / 2) * 1.04), ptY(th - 0.25, ((ro + ri) / 2) * 1.04),
      ptX(th, ri), ptY(th, ri)
    );
  }
  rimSegs = [];
  const NS = 96;
  for (let i = 0; i < NS; i++) rimSegs.push([(i / NS) * THETA_MAX, ((i + 1.06) / NS) * THETA_MAX]);
  beams = [];
  for (let i = 0; i < 4; i++) {
    const x = W * (0.3 + i * 0.17);
    const w = W * (0.045 + 0.02 * ((i * 7919) % 5) / 5);
    beams.push([x - w, x + w, x + w * 2.6, x - w * 2.6]);
  }
}

function buildBase() {
  BASE_S = Math.ceil(2 * R + 52 * u);
  base = document.createElement('canvas');
  base.width = Math.round(BASE_S * DPR);
  base.height = Math.round(BASE_S * DPR);
  const g = base.getContext('2d');
  g.scale(DPR, DPR);
  g.translate(BASE_S / 2, BASE_S / 2);
  const pearl = g.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.08, 0, 0, R);
  pearl.addColorStop(0, '#f7f0e2');
  pearl.addColorStop(0.62, '#ecdfc2');
  pearl.addColorStop(1, '#d3b183');
  g.beginPath();
  g.arc(0, 0, R, 0, TAU);
  g.fillStyle = pearl;
  g.fill();
  g.strokeStyle = 'rgba(146, 108, 60, 0.14)';
  g.lineWidth = 1.4 * u;
  for (let i = 1; i <= 9; i++) {
    g.beginPath();
    g.arc(0, 0, (R * i) / 10, 0, TAU);
    g.stroke();
  }
  // rim band rides just outside the outer wall, with zebra dashes along it
  g.lineCap = 'round';
  for (let i = 0; i < rimSegs.length; i++) {
    const a = rimSegs[i][0];
    const b = rimSegs[i][1];
    const th = (a + b) / 2;
    const w = (3 + 11 * Math.exp(-th / 5.2)) * u;
    const ra = rof(a) + w * 0.48;
    const rb = rof(b) + w * 0.48;
    g.beginPath();
    g.moveTo(ptX(a, ra), ptY(a, ra));
    g.lineTo(ptX(b, rb), ptY(b, rb));
    g.strokeStyle = '#b98a54';
    g.lineWidth = w;
    g.stroke();
    if (i % 3 === 1) {
      g.strokeStyle = 'rgba(104, 72, 38, 0.85)';
      g.lineWidth = w * 0.5;
      g.stroke();
    }
  }
  g.beginPath();
  g.arc(ptX(0, R + 7 * u), ptY(0, R + 7 * u), 7 * u, 0, TAU);
  g.fillStyle = '#b98a54';
  g.fill();
}

function buildSprites() {
  puffSprite = document.createElement('canvas');
  puffSprite.width = 96;
  puffSprite.height = 96;
  const g = puffSprite.getContext('2d');
  const rg = g.createRadialGradient(48, 48, 4, 48, 48, 46);
  rg.addColorStop(0, 'rgba(214, 236, 244, 0.85)');
  rg.addColorStop(0.55, 'rgba(190, 220, 232, 0.38)');
  rg.addColorStop(1, 'rgba(190, 220, 232, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 96, 96);
}

function buildGradients() {
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#0e3949');
  bgGrad.addColorStop(0.55, '#0a2a3a');
  bgGrad.addColorStop(1, '#071824');
  sheenGrad = ctx.createLinearGradient(-R, -R, R * 0.7, R * 0.9);
  sheenGrad.addColorStop(0, 'rgba(176, 236, 226, 0.34)');
  sheenGrad.addColorStop(0.5, 'rgba(255, 196, 176, 0.2)');
  sheenGrad.addColorStop(1, 'rgba(255, 220, 200, 0.05)');
  vignGrad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.75);
  vignGrad.addColorStop(0, 'rgba(3, 12, 18, 0)');
  vignGrad.addColorStop(1, 'rgba(3, 12, 18, 0.55)');
}

function buildParticles() {
  snow = [];
  for (let i = 0; i < SNOW_COUNT; i++) {
    snow.push({ x: rnd() * W, y: rnd() * H, r: 0.7 + rnd() * 1.5, ph: rnd() * TAU, sp: 0.6 + rnd() * 0.8 });
  }
  puffs = [];
  for (let i = 0; i < 40; i++) puffs.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, size: 0 });
  bubbles = [];
  for (let i = 0; i < 26; i++) bubbles.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, r: 0, ph: 0 });
}

function stageOf(t) {
  if (t < FLOOD_AT) return { mode: 0, level: 0, ballast: BALLAST_CRUISE, tilt: 0 };
  if (t < ASCENT_AT) {
    const p = (t - FLOOD_AT) / (ASCENT_AT - FLOOD_AT);
    const e = p * p * (3 - 2 * p);
    return { mode: 1, level: e, ballast: BALLAST_CRUISE + (1 - BALLAST_CRUISE) * e, tilt: -0.12 * Math.min(1, p / 0.3) };
  }
  if (t < SETTLE_AT) {
    const p = (t - ASCENT_AT) / (SETTLE_AT - ASCENT_AT);
    const e = p * p * (3 - 2 * p);
    return { mode: 2, level: 1 - e, ballast: 1 - (1 - BALLAST_CRUISE) * e, tilt: 0.1 * Math.min(1, p / 0.3) };
  }
  const p = Math.min(1, (t - SETTLE_AT) / 0.5);
  return { mode: 3, level: 0, ballast: BALLAST_CRUISE, tilt: 0.1 * (1 - p) };
}

function spawnPuff(x, y, vx, vy, size) {
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (p.life <= 0) {
      p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.size = size; p.life = 1;
      return;
    }
  }
}

function spawnBubble(x, y) {
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    if (b.life <= 0) {
      b.x = x; b.y = y;
      b.vx = (rnd() - 0.5) * 22;
      b.vy = -(55 + rnd() * 45);
      b.r = (1.6 + rnd() * 3) * u;
      b.ph = rnd() * TAU;
      b.life = 1;
      return;
    }
  }
}

function drawSnow(front, update, dt, vel, t) {
  ctx.fillStyle = 'rgba(202, 226, 235, 0.45)';
  for (let i = 0; i < snow.length; i++) {
    if (front !== (i % 2 === 0)) continue;
    const s = snow[i];
    if (update) {
      s.y -= (8 * s.sp + vel * 0.45) * dt;
      s.x += Math.sin(t * 0.5 + s.ph) * 9 * dt;
      if (s.y < -6) s.y += H + 12;
      else if (s.y > H + 6) s.y -= H + 12;
      if (s.x < -6) s.x += W + 12;
      else if (s.x > W + 6) s.x -= W + 12;
    }
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
}

function drawAnimal() {
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const s = i / 8;
    const bx = -R + 6 * u;
    const by = 6 * u + s * 26 * u;
    const ex = -R - (46 + 26 * Math.sin(Math.PI * s)) * u;
    const ey = 22 * u + s * 34 * u;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx - 30 * u, by + 6 * u, ex, ey);
    ctx.strokeStyle = '#cfae7e';
    ctx.lineWidth = 4.5 * u;
    ctx.stroke();
    ctx.strokeStyle = '#9a7448';
    ctx.lineWidth = 1.8 * u;
    ctx.stroke();
  }
  // hood with zebra stripes, wrapping over the shell lip
  ctx.save();
  ctx.translate(-R - 6 * u, -16 * u);
  ctx.rotate(-0.16);
  ctx.beginPath();
  ctx.ellipse(0, 0, 40 * u, 28 * u, 0, 0, TAU);
  ctx.fillStyle = '#d9c69c';
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(104, 72, 38, 0.8)';
  ctx.lineWidth = 5 * u;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo((-46 + i * 22) * u, -34 * u);
    ctx.lineTo((-30 + i * 22) * u, 34 * u);
    ctx.stroke();
  }
  ctx.restore();
  // funnel (the jet nozzle)
  ctx.strokeStyle = '#b98a54';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(-R - 2 * u, 36 * u);
  ctx.lineTo(-R - 16 * u, 48 * u);
  ctx.stroke();
  // eye just outside the shell lip
  ctx.beginPath();
  ctx.arc(-R - 14 * u, 18 * u, 5.5 * u, 0, TAU);
  ctx.fillStyle = '#f2e6cc';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-R - 14 * u, 18 * u, 3.2 * u, 0, TAU);
  ctx.fillStyle = '#221609';
  ctx.fill();
}

function drawNautilus(cy, tilt) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  drawAnimal();
  ctx.drawImage(base, -BASE_S / 2, -BASE_S / 2, BASE_S, BASE_S);
  for (let j = 1; j <= CHAMBERS; j++) {
    const f = fills[j];
    if (f < 1) {
      ctx.fillStyle = '#f3e9d6';
      ctx.fill(chamberPath[j]);
      ctx.fillStyle = sheenGrad;
      ctx.fill(chamberPath[j]);
    }
    if (f > 0) {
      const a = (j - 1) * SEP;
      const b = j * SEP;
      const N = 10;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const th = a + ((b - a) * i) / N;
        const x = ptX(th, rof(th));
        const y = ptY(th, rof(th));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = N; i >= 0; i--) {
        const th = a + ((b - a) * i) / N;
        ctx.lineTo(ptX(th, rof(th) * (1 - TUBE * f)), ptY(th, rof(th) * (1 - TUBE * f)));
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(78, 127, 162, 0.9)';
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#d3b384';
  ctx.lineWidth = 3 * u;
  ctx.stroke(septaPath);
  for (let j = 1; j <= CHAMBERS; j++) {
    ctx.strokeStyle = 'rgba(232, 146, 124, 0.9)';
    ctx.lineWidth = 2.6 * u;
    ctx.stroke(siphPath[j]);
    const act = Math.min(1, Math.abs(fills[j] - prevFill[j]) * 26);
    const th = j * SEP;
    const nx = ptX(th, rof(th) * 0.86);
    const ny = ptY(th, rof(th) * 0.86);
    ctx.beginPath();
    ctx.arc(nx, ny, (3.2 + act * 2.6) * u, 0, TAU);
    ctx.fillStyle = act > 0.05 ? '#ffb096' : '#e8927c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(nx, ny, 1.4 * u, 0, TAU);
    ctx.fillStyle = '#8a3f2c';
    ctx.fill();
  }
  ctx.restore();
}

function drawJet(cy, tilt, mode, t, dt) {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const lx = -R - 20 * u;
  const ly = 52 * u;
  const fx = cx + lx * c - ly * s;
  const fy = cy + lx * s + ly * c;
  jetClock -= dt;
  if (jetClock <= 0) {
    if (mode === 0) {
      spawnPuff(fx, fy, -34, 20, 26 * u);
      jetClock = 0.95;
    } else if (mode === 1) {
      spawnPuff(fx, fy, -6, -26, 16 * u);
      jetClock = 1.5;
    } else if (mode === 2) {
      spawnPuff(fx, fy, -14 + Math.sin(t * 9) * 8, 120, 30 * u);
      spawnBubble(fx, fy);
      jetClock = 0.07;
    } else {
      jetClock = 0.3;
    }
  }
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    if (p.life <= 0) continue;
    p.life -= dt / 1.1;
    if (p.life <= 0) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - dt * 0.6;
    p.vy *= 1 - dt * 0.6;
    const a = Math.max(0, Math.min(1, p.life));
    const size = p.size * (1.9 - a * 0.9);
    ctx.globalAlpha = a * 0.75;
    ctx.drawImage(puffSprite, p.x - size / 2, p.y - size / 2, size, size);
  }
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(224, 242, 248, 0.9)';
  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    if (b.life <= 0) continue;
    b.life -= dt / 1.6;
    if (b.life <= 0) continue;
    b.y += b.vy * dt;
    b.x += (b.vx + Math.sin(t * 7 + b.ph) * 14) * dt;
    ctx.globalAlpha = Math.min(1, b.life) * 0.8;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const MODE_LABEL = ['CRUISING', 'FLOODING BALLAST', 'PUMPING EMPTY', 'GLIDING'];

function drawGauge(depth, flooded, cy, mode) {
  const gx = W - Math.max(128, 148 * u);
  const y0 = H * 0.16;
  const y1 = H * 0.86;
  const yd = (d) => y0 + (d / 320) * (y1 - y0);
  ctx.strokeStyle = 'rgba(233, 240, 240, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx, y0);
  ctx.lineTo(gx, y1);
  ctx.stroke();
  ctx.font = '500 12px "Inter Var", sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb6bd';
  for (let d = 0; d <= 320; d += 40) {
    const y = yd(d);
    const major = d % 80 === 0;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx - (major ? 13 : 7), y);
    ctx.stroke();
    if (major) ctx.fillText(d === 320 ? '320 m' : String(d), gx - 18, y);
  }
  const y = Math.max(y0 + 26, Math.min(y1 - 26, yd(depth)));
  ctx.fillStyle = '#ff9d80';
  ctx.beginPath();
  ctx.moveTo(gx - 4, y);
  ctx.lineTo(gx + 7, y - 5);
  ctx.lineTo(gx + 7, y + 5);
  ctx.closePath();
  ctx.fill();
  const cw = 112;
  const ch = 46;
  const bx = Math.min(W - cw - 10, gx + 16);
  const by = Math.max(10, Math.min(H - ch - 10, y - ch / 2));
  ctx.beginPath();
  ctx.roundRect(bx, by, cw, ch, 8);
  ctx.fillStyle = 'rgba(6, 18, 26, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa9b0';
  ctx.font = '500 10px "Inter Var", sans-serif';
  ctx.fillText('DEPTH', bx + 12, by + 15);
  ctx.fillStyle = '#f2f6f4';
  ctx.font = '600 17px "Inter Var", sans-serif';
  ctx.fillText(Math.round(depth) + ' m', bx + 12, by + 33);
  // stage chip above the shell
  const label = MODE_LABEL[mode] + ' · ' + flooded + '/' + CHAMBERS + ' FLOODED';
  ctx.font = '600 13px "Inter Var", sans-serif';
  const tw = ctx.measureText(label).width;
  const pw = tw + 34;
  const ph = 32;
  const px = Math.max(12, Math.min(W - pw - 12, cx - pw / 2));
  const py = Math.max(12, cy - R - ph - 26);
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 8);
  ctx.fillStyle = 'rgba(6, 18, 26, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 157, 128, 0.4)';
  ctx.stroke();
  ctx.fillStyle = '#f4ede0';
  ctx.textAlign = 'center';
  ctx.fillText(label, px + pw / 2, py + ph / 2 + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function render(now) {
  const dt = Math.max(0.001, Math.min(0.1, (now - prevNow) / 1000 || 0.016));
  prevNow = now;
  const t = t0 === null ? 0 : ((now - t0) / 1000) % LOOP;
  const st = stageOf(t);
  const bob = (st.mode === 0 || st.mode === 3 ? 1 : 0.25) * 0.012 * Math.sin((TAU * t) / 2.4);
  const level = Math.max(0, Math.min(1, st.level + bob));
  const offset = level * TRAVEL * H;
  const cy = baseCy + offset;
  const depth = 60 + level * 200;
  const vel = (offset - prevOffset) / dt;
  prevOffset = offset;

  for (let j = 1; j <= CHAMBERS; j++) {
    const th = ((j - 1) / (CHAMBERS - 1)) * 0.94;
    fills[j] = Math.max(0, Math.min(1, (st.ballast - th) / 0.08));
  }
  let flooded = 0;
  for (let j = 1; j <= CHAMBERS; j++) if (fills[j] >= 0.5) flooded++;

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = level * 0.38;
  ctx.fillStyle = '#04101a';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  for (let i = 0; i < beams.length; i++) {
    ctx.globalAlpha = 0.055 + 0.025 * Math.sin(t * 0.7 + i * 1.7);
    ctx.fillStyle = '#bfe3e8';
    const b = beams[i];
    ctx.beginPath();
    ctx.moveTo(b[0], 0);
    ctx.lineTo(b[1], 0);
    ctx.lineTo(b[3], H);
    ctx.lineTo(b[2], H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawSnow(true, true, dt, vel, t);
  drawNautilus(cy, st.tilt);
  drawJet(cy, st.tilt, st.mode, t, dt);
  drawSnow(false, false, dt, vel, t);
  drawGauge(depth, flooded, cy, st.mode);
  ctx.fillStyle = vignGrad;
  ctx.fillRect(0, 0, W, H);

  for (let j = 1; j <= CHAMBERS; j++) prevFill[j] = fills[j];
}

layout();
render(performance.now());

const fontsReady = Promise.all([
  document.fonts.load('500 12px "Inter Var"'),
  document.fonts.load('600 17px "Inter Var"'),
]).catch(() => {});

fontsReady.then(() => {
  layout();
  t0 = performance.now();
  prevNow = t0;
  requestAnimationFrame(frame);
});

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

new ResizeObserver(() => layout()).observe(hero);
