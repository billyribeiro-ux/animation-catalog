/**
 * Golden rain. Two colourless solutions pour from burettes into a backlit Erlenmeyer flask;
 * where they meet, lead iodide precipitates as glittering yellow plates that swirl down
 * through the amber on a vortex and settle into a shimmering golden bed. The whole storm is
 * a pure function of the clock, so it warms, loops and seeks without state.
 */

// --- Tunables ------------------------------------------------------------------------
const LOOP = 10.0;
const POUR_END = 2.2;   // the streams stop
const RAIN_AT = 2.8;    // the veil becomes a falling storm
const RAIN_END = 4.2;   // the storm ends and the plates settle
const SETTLE_END = 6.4; // the bed is built, the liquid clears
const FADE_AT = 9.4;    // the flask empties itself, then the demo replays
const FADE = 0.6;
const PLATES = 2800;
// --------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const settledEl = document.querySelector('[data-settled]');
const DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));

let W = 8, H = 8, U = 1, t0 = -1;
let G = null, glowCv = null, vinG = null;
const GOLD = ['#ffd24a', '#f4b93a', '#df9c26', '#c07f16'];

let seed = 23;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const c01 = (x) => Math.min(1, Math.max(0, x));
const setText = (el, s) => { if (el && el.textContent !== s) el.textContent = s; };

const plates = Array.from({ length: PLATES }, () => ({
  a: 2.3 + rnd() * 1.6,
  f: 1.05 + rnd() * 1.35,
  rf: 0.06 + rnd() * 0.9,
  a0: rnd() * Math.PI * 2,
  spin: (rnd() * 2 - 1) * 1.4,
  s: 2.4 + rnd() * 3.4,
  tw: rnd() * Math.PI * 2,
  tone: Math.floor(rnd() * GOLD.length),
}));
const specks = Array.from({ length: 130 }, () => ({ an: rnd() * Math.PI * 2, rf: rnd() }));
const sparks = Array.from({ length: 24 }, () => ({ u: rnd(), tw: rnd() * Math.PI * 2 }));

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  const cx = W * 0.655;
  G = {
    cx, U,
    mouthY: H * 0.252,
    neckBot: H * 0.352,
    baseY: H * 0.858,
    neckHalf: 42 * U,
    lipHalf: 54 * U,
    baseHalf: 205 * U,
    yL0: H * 0.775,
    yL1: H * 0.702,
    bed0: H * 0.85,
    bed1: H * 0.756,
  };
  const lipY = G.mouthY - 8 * U;
  const coneHalf = (y) => {
    const v = c01((y - G.neckBot) / (G.baseY - G.neckBot));
    return G.neckHalf + (G.baseHalf - G.neckHalf) * Math.pow(v, 0.96);
  };
  G.halfIn = (y) => (y < G.neckBot ? G.neckHalf - 7 * U : Math.max(10 * U, coneHalf(y) - 7 * U));
  G.tipY = H * 0.135;

  const o = new Path2D();
  o.moveTo(cx - G.lipHalf, lipY);
  o.quadraticCurveTo(cx - G.neckHalf - 2 * U, G.mouthY, cx - G.neckHalf, G.mouthY + 8 * U);
  o.lineTo(cx - G.neckHalf, G.neckBot);
  o.lineTo(cx - G.baseHalf + 8 * U, G.baseY - 10 * U);
  o.quadraticCurveTo(cx, G.baseY + 14 * U, cx + G.baseHalf - 8 * U, G.baseY - 10 * U);
  o.lineTo(cx + G.neckHalf, G.neckBot);
  o.lineTo(cx + G.neckHalf, G.mouthY + 8 * U);
  o.quadraticCurveTo(cx + G.neckHalf + 2 * U, G.mouthY, cx + G.lipHalf, lipY);
  o.closePath();
  G.outerPath = o;

  const c = new Path2D();
  c.moveTo(cx - G.lipHalf + 7 * U, lipY + 3 * U);
  c.quadraticCurveTo(cx - G.neckHalf + 4 * U, G.mouthY + 2 * U, cx - G.neckHalf + 7 * U, G.mouthY + 8 * U);
  c.lineTo(cx - G.neckHalf + 7 * U, G.neckBot);
  c.lineTo(cx - G.baseHalf + 16 * U, G.baseY - 12 * U);
  c.quadraticCurveTo(cx, G.baseY + 6 * U, cx + G.baseHalf - 16 * U, G.baseY - 12 * U);
  c.lineTo(cx + G.neckHalf - 7 * U, G.neckBot);
  c.lineTo(cx + G.neckHalf - 7 * U, G.mouthY + 8 * U);
  c.quadraticCurveTo(cx + G.neckHalf - 4 * U, G.mouthY + 2 * U, cx + G.lipHalf - 7 * U, lipY + 3 * U);
  c.closePath();
  G.cavPath = c;

  // burette angles: each tip aims at its entry point on the mouth
  G.tips = [];
  for (const s of [-1, 1]) {
    const tx = cx + s * 300 * U;
    const ty = G.tipY;
    const ex = cx + s * 9 * U;
    const ey = G.mouthY - 6 * U;
    const ang = Math.atan2(ey - ty, ex - tx);
    G.tips.push({ tx, ty, ex, ey, ang, sx: tx + Math.cos(ang) * 60 * U, sy: ty + Math.sin(ang) * 60 * U, s });
  }

  G.liqGrad = ctx.createLinearGradient(0, G.yL0, 0, G.baseY);
  G.liqGrad.addColorStop(0, 'rgba(148,180,210,0.15)');
  G.liqGrad.addColorStop(1, 'rgba(96,124,158,0.26)');
  G.hotGrad = ctx.createRadialGradient(cx, H * 0.78, 0, cx, H * 0.78, G.baseHalf * 0.95);
  G.hotGrad.addColorStop(0, 'rgba(255,190,90,0.15)');
  G.hotGrad.addColorStop(1, 'rgba(255,190,90,0)');
  G.bedGrad = ctx.createLinearGradient(0, G.bed1, 0, G.baseY);
  G.bedGrad.addColorStop(0, '#d99a2c');
  G.bedGrad.addColorStop(1, '#7a500e');

  glowCv = document.createElement('canvas');
  glowCv.width = canvas.width;
  glowCv.height = canvas.height;
  const g2 = glowCv.getContext('2d');
  g2.setTransform(DPR, 0, 0, DPR, 0, 0);
  let gr = g2.createRadialGradient(cx, H * 0.62, 0, cx, H * 0.62, G.baseHalf * 2.6);
  gr.addColorStop(0, 'rgba(255,170,70,0.20)');
  gr.addColorStop(1, 'rgba(255,170,70,0)');
  g2.fillStyle = gr;
  g2.fillRect(0, 0, W, H);
  gr = g2.createRadialGradient(cx, H * 0.18, 0, cx, H * 0.18, G.baseHalf * 1.6);
  gr.addColorStop(0, 'rgba(110,150,210,0.14)');
  gr.addColorStop(1, 'rgba(110,150,210,0)');
  g2.fillStyle = gr;
  g2.fillRect(0, 0, W, H);

  vinG = ctx.createRadialGradient(cx, H * 0.45, Math.min(W, H) * 0.25, cx, H * 0.45, Math.max(W, H) * 0.8);
  vinG.addColorStop(0, 'rgba(6,9,16,0)');
  vinG.addColorStop(1, 'rgba(6,9,16,0.6)');
}

function drawBurette(tip) {
  ctx.save();
  ctx.translate(tip.tx, tip.ty);
  ctx.rotate(tip.ang - Math.PI / 2);
  ctx.fillStyle = 'rgba(185,210,235,0.30)';
  ctx.fillRect(-3 * U, 0, 6 * U, 58 * U);
  ctx.strokeStyle = 'rgba(215,232,248,0.65)';
  ctx.lineWidth = 1.2 * U;
  ctx.beginPath();
  ctx.moveTo(-3 * U, 0);
  ctx.lineTo(-3 * U, 58 * U);
  ctx.moveTo(3 * U, 0);
  ctx.lineTo(3 * U, 58 * U);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-3 * U, 58 * U);
  ctx.lineTo(0, 64 * U);
  ctx.lineTo(3 * U, 58 * U);
  ctx.closePath();
  ctx.fillStyle = 'rgba(215,232,248,0.65)';
  ctx.fill();
  ctx.restore();
}

function render(t) {
  const { cx, U: u } = G;
  ctx.fillStyle = '#101623';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(glowCv, 0, 0, W, H);

  const yLiq = t <= 2.2 ? G.yL0 + (G.yL1 - G.yL0) * c01(t / 2.2) : G.yL1;
  const ca = 1 - c01((t - FADE_AT) / FADE); // flask content fades before the replay
  const bedBuild = 1 - Math.pow(1 - c01((t - 2.4) / 4.0), 3);
  const clear = c01((t - 4.2) / 1.6);

  // burettes and the two streams
  for (const tip of G.tips) drawBurette(tip);
  const fw = t < 2.2 ? c01((2.2 - t) / 0.3) : 0;
  if (fw > 0) {
    ctx.lineCap = 'round';
    for (const tip of G.tips) {
      ctx.beginPath();
      ctx.moveTo(tip.sx, tip.sy);
      for (let i = 1; i <= 8; i++) {
        const q = i / 8;
        ctx.lineTo(tip.sx + (tip.ex - tip.sx) * q, tip.sy + (tip.ey - tip.sy) * Math.pow(q, 1.1));
      }
      ctx.strokeStyle = `rgba(208,228,246,${0.8 * fw})`;
      ctx.lineWidth = 3.6 * u;
      ctx.stroke();
      ctx.strokeStyle = `rgba(245,250,255,${0.85 * fw})`;
      ctx.lineWidth = 1.3 * u;
      ctx.stroke();
    }
  }

  // flask content
  ctx.save();
  ctx.clip(G.cavPath);
  ctx.globalAlpha = ca;
  // the two solutions as side-by-side columns inside the neck
  if (fw > 0) {
    const cols = [['rgba(190,215,240,0.75)', -9], ['rgba(242,228,204,0.75)', 9]];
    for (const [col, dx] of cols) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 4.5 * u;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const y = G.mouthY - 4 * u + ((yLiq - G.mouthY + 4 * u) * i) / 8;
        const x = cx + dx * u + Math.sin(y * 0.06 + t * 9) * 1.2 * u;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (const dx of [-9, 9]) {
      const rr = (t * 2.8 + (dx + 9) * 0.4) % 1;
      ctx.strokeStyle = `rgba(214,232,248,${(1 - rr) * 0.5})`;
      ctx.lineWidth = 1.4 * u;
      ctx.beginPath();
      ctx.ellipse(cx + dx * u, yLiq, 4 * u + rr * 16 * u, 1.5 * u + rr * 3.4 * u, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // the clear liquid, rising with the pour
  ctx.fillStyle = G.liqGrad;
  ctx.fillRect(cx - G.baseHalf, yLiq, G.baseHalf * 2, G.baseY + 20 * u - yLiq);
  ctx.fillStyle = G.hotGrad;
  ctx.fillRect(cx - G.baseHalf, yLiq, G.baseHalf * 2, G.baseY + 20 * u - yLiq);
  // nucleation bloom where the streams meet
  if (t > 2.2 && t < 3.4) {
    const grow = c01((t - 2.2) / 0.7);
    const a = grow * (1 - c01((t - 3.0) / 0.4));
    ctx.fillStyle = '#ffd24a';
    for (const sp of specks) {
      ctx.globalAlpha = ca * a * (0.4 + 0.6 * sp.rf);
      ctx.fillRect(cx + Math.cos(sp.an) * grow * 90 * u * sp.rf, yLiq - 12 * u + Math.sin(sp.an) * grow * 60 * u * sp.rf, 2 * u, 2 * u);
    }
    ctx.globalAlpha = ca;
  }
  // vortex streaks while the storm falls
  if (t > 2.6 && t < 4.6) {
    const a = Math.min(1, Math.min(c01((t - 2.6) / 0.4), c01((4.6 - t) / 0.4)));
    ctx.strokeStyle = `rgba(255,202,95,${0.12 * a})`;
    ctx.lineWidth = 2.5 * u;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(cx, (yLiq + G.bed0) / 2, (60 + 45 * k) * u, (14 + 10 * k) * u, t * 1.8 + k, 0.2, Math.PI * 1.6);
      ctx.stroke();
    }
  }
  // the settling bed and its shimmer
  if (bedBuild > 0) {
    const bedTop = G.bed0 + (G.bed1 - G.bed0) * bedBuild;
    ctx.fillStyle = G.bedGrad;
    ctx.fillRect(cx - G.baseHalf, bedTop, G.baseHalf * 2, G.baseY + 16 * u - bedTop);
    ctx.strokeStyle = '#ffe08a';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(cx - G.baseHalf, bedTop);
    ctx.lineTo(cx + G.baseHalf, bedTop);
    ctx.stroke();
    for (const sp of sparks) {
      const tw = 0.5 + 0.5 * Math.sin(sp.tw + t * (2 + sp.u * 2));
      ctx.globalAlpha = ca * (0.35 + 0.65 * tw) * bedBuild;
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(cx + (sp.u * 2 - 1) * G.halfIn(bedTop) * 0.8, bedTop + 2 * u + tw * 3 * u, 2.4 * u, 2.4 * u);
    }
    ctx.globalAlpha = ca;
  }
  // the golden veil, sweeping down, then clearing from the top
  const veilA = 0.40 * c01((t - 2.4) / 0.8) * (1 - clear);
  if (veilA > 0.01) {
    const front = G.yL1 + (G.bed0 - G.yL1) * c01((t - 2.4) / 2.2);
    const vg = ctx.createLinearGradient(0, yLiq, 0, front);
    vg.addColorStop(0, `rgba(250,190,60,${veilA * 0.9})`);
    vg.addColorStop(1, `rgba(250,190,60,${veilA})`);
    ctx.fillStyle = vg;
    ctx.fillRect(cx - G.baseHalf, yLiq, G.baseHalf * 2, front - yLiq);
  }
  // surface line
  ctx.strokeStyle = 'rgba(205,228,245,0.75)';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.ellipse(cx, yLiq, G.halfIn(yLiq) * 0.97, 6 * u, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // the plates themselves, falling and settled
  let settled = 0;
  ctx.save();
  ctx.clip(G.cavPath);
  for (const pl of plates) {
    if (t <= pl.a) continue;
    const ar = pl.a + pl.f;
    const bedF = 1 - Math.pow(1 - c01((ar - 2.4) / 4.0), 3);
    const yLand = G.bed0 + (G.bed1 - G.bed0) * bedF - pl.rf * 10 * u;
    const p = c01((t - pl.a) / pl.f);
    let x, y;
    if (p < 1) {
      const yTop = yLiq + 8 * u + 26 * u * pl.rf;
      y = yTop + (yLand - yTop) * Math.pow(p, 1.35);
      const ang = pl.a0 + pl.spin * (t - pl.a) * 0.9 + t * 0.35;
      const rad = G.halfIn(y) * (0.12 + 0.82 * pl.rf) * (1 - 0.22 * p);
      x = cx + Math.cos(ang) * rad;
    } else {
      settled++;
      const angF = pl.a0 + pl.spin * (ar - pl.a) * 0.9 + ar * 0.35;
      const rad = G.halfIn(yLand) * (0.12 + 0.82 * pl.rf) * 0.78;
      x = cx + Math.cos(angF) * rad;
      y = yLand + Math.sin(pl.a0 * 3) * 3 * u;
    }
    const tw = 0.6 + 0.4 * Math.sin(pl.tw + t * (2.4 + pl.rf * 2));
    ctx.globalAlpha = ca * (0.45 + 0.55 * tw);
    ctx.fillStyle = GOLD[pl.tone];
    const s = pl.s * u;
    ctx.setTransform(DPR, 0, 0, DPR, x * DPR, y * DPR);
    ctx.rotate(pl.a0 + t * (0.6 + pl.spin * 0.3));
    ctx.fillRect(-s / 2, -s * 0.3, s, s * 0.6);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.restore();

  // the liquid surface ellipse above, then the glass
  ctx.save();
  ctx.clip(G.cavPath);
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,220,240,0.6)';
  ctx.lineWidth = 2 * u;
  ctx.stroke(G.outerPath);
  ctx.strokeStyle = 'rgba(223,233,244,0.75)';
  ctx.lineWidth = 2.5 * u;
  for (const s of [-1, 1]) {
    const y1 = G.neckBot + (G.baseY - G.neckBot) * 0.3;
    const y2 = G.neckBot + (G.baseY - G.neckBot) * 0.55;
    ctx.beginPath();
    ctx.moveTo(cx + s * (G.halfIn(y1) + 4 * u), y1);
    ctx.lineTo(cx + s * (G.halfIn(y2) + 4 * u), y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + s * (G.neckHalf - 4 * u), G.mouthY + 12 * u);
    ctx.lineTo(cx + s * (G.neckHalf - 4 * u), G.neckBot - 6 * u);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(210,230,245,0.6)';
  ctx.lineWidth = 1.6 * u;
  ctx.beginPath();
  ctx.ellipse(cx, G.mouthY - 4 * u, G.lipHalf, 5 * u, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, G.baseY + 18 * u, G.baseHalf * 0.9, 8 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = vinG;
  ctx.fillRect(0, 0, W, H);

  let phase = 'pouring';
  if (t > 2.2 && t < RAIN_AT) phase = 'precipitating';
  else if (t >= RAIN_AT && t < RAIN_END) phase = 'golden rain';
  else if (t >= RAIN_END && t < SETTLE_END) phase = 'settling';
  else if (t >= SETTLE_END) phase = 'settled · golden bed';
  setText(phaseEl, phase);
  setText(settledEl, `${Math.round((100 * settled) / PLATES)}%`);
}

function frame(now) {
  if (t0 < 0) t0 = now;
  render(((now - t0) / 1000) % LOOP);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
document.fonts.ready.then(() => {
  t0 = -1;
  requestAnimationFrame(frame);
});
