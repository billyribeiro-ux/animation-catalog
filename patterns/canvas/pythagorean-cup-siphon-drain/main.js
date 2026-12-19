/**
 * The Pythagorean cup. A red-figure goblet is cut away to show the hidden channel: fill it
 * past the bend and the siphon primes itself, then drains the whole cup through the stem
 * into the tray below. The demo plays as a pure function of the clock — pour, prime, run,
 * drain, rest — then the tray wipes clean and it replays.
 */

// --- Tunables ------------------------------------------------------------------------
const LOOP = 9.2;
const POUR_END = 2.4;  // the ewer stops pouring
const PASS_AT = 2.17;  // the level crosses the hidden mouth
const PRIME_END = 2.8; // channel wet through; the siphon runs
const DRAIN_END = 5.3; // the cup floor is reached
const FADE_AT = 8.6;   // the tray wipes clean, then the demo replays
const FADE = 0.6;
// --------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const cupEl = document.querySelector('[data-cup]');
const trayEl = document.querySelector('[data-tray]');
const DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));

let W = 8, H = 8, U = 1, t0 = -1;
let G = null;
const DRIPS = [5.35, 5.57, 5.79];

const c01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (p) => p * p * (3 - 2 * p);
const setText = (el, s) => { if (el && el.textContent !== s) el.textContent = s; };

function layout() {
  W = Math.max(8, hero.clientWidth);
  H = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.62, Math.min(1.35, Math.min(W / 1280, H / 720)));

  const cx = W * 0.66;
  G = {
    cx, U,
    rimY: H * 0.132,
    yStemTop: H * 0.54,
    yStemBot: H * 0.628,
    yFootBot: H * 0.665,
    mouthY: H * 0.272,
    yFloor: H * 0.517,
    yFull: H * 0.247,
    yEmpty: H * 0.511,
    trayY: H * 0.858,
    plinthY: H * 0.86,
    rimHalf: 188 * U,
    stemHalf: 34 * U,
    footHalf: 96 * U,
    jx: cx + 252 * U,
    jy: H * 0.132 + 34 * U,
  };
  G.bowlOut = (y) => 64 * U + 124 * U * Math.pow(Math.max(0, (G.yStemTop - y) / (G.yStemTop - G.rimY)), 0.78);
  G.halfIn = (y) => Math.max(10 * U, G.bowlOut(y) - 15 * U);

  const o = new Path2D();
  o.moveTo(G.cx - G.rimHalf, G.rimY);
  for (let i = 1; i <= 14; i++) {
    const y = G.rimY + ((G.yStemTop - G.rimY) * i) / 14;
    o.lineTo(G.cx - G.bowlOut(y), y);
  }
  o.lineTo(G.cx - G.stemHalf, G.yStemBot);
  o.quadraticCurveTo(G.cx - G.stemHalf, G.yStemBot + 8 * U, G.cx - G.footHalf * 0.8, G.yStemBot + 12 * U);
  o.quadraticCurveTo(G.cx - G.footHalf, G.yFootBot - 10 * U, G.cx - G.footHalf * 0.9, G.yFootBot);
  o.quadraticCurveTo(G.cx, G.yFootBot + 7 * U, G.cx + G.footHalf * 0.9, G.yFootBot);
  o.quadraticCurveTo(G.cx + G.footHalf, G.yFootBot - 10 * U, G.cx + G.footHalf * 0.8, G.yStemBot + 12 * U);
  o.quadraticCurveTo(G.cx + G.stemHalf, G.yStemBot + 8 * U, G.cx + G.stemHalf, G.yStemBot);
  o.lineTo(G.cx + G.bowlOut(G.yStemTop), G.yStemTop);
  for (let i = 14; i >= 1; i--) {
    const y = G.rimY + ((G.yStemTop - G.rimY) * i) / 14;
    o.lineTo(G.cx + G.bowlOut(y), y);
  }
  o.closePath();
  G.outerPath = o;

  const c = new Path2D();
  const yTopC = G.rimY + 6 * U;
  const yBotC = G.yFloor - 14 * U;
  c.moveTo(G.cx - G.halfIn(yTopC), yTopC);
  for (let i = 1; i <= 12; i++) {
    const y = yTopC + ((yBotC - yTopC) * i) / 12;
    c.lineTo(G.cx - G.halfIn(y), y);
  }
  c.quadraticCurveTo(G.cx - G.halfIn(yBotC) * 0.5, G.yFloor + 4 * U, G.cx, G.yFloor + 6 * U);
  c.quadraticCurveTo(G.cx + G.halfIn(yBotC) * 0.5, G.yFloor + 4 * U, G.cx + G.halfIn(yBotC), yBotC);
  for (let i = 12; i >= 1; i--) {
    const y = yTopC + ((yBotC - yTopC) * i) / 12;
    c.lineTo(G.cx + G.halfIn(y), y);
  }
  c.closePath();
  G.cavPath = c;

  // cut-section tick points along the right profiles
  G.outerRight = [];
  for (let i = 0; i <= 10; i++) {
    const y = G.rimY + ((G.yStemTop - G.rimY) * i) / 10;
    G.outerRight.push([G.cx + G.bowlOut(y), y]);
  }
  for (let i = 1; i <= 3; i++) G.outerRight.push([G.cx + G.stemHalf, G.yStemTop + ((G.yStemBot - G.yStemTop) * i) / 3]);
  for (let i = 1; i <= 4; i++) G.outerRight.push([G.cx + G.footHalf * 0.9, G.yStemBot + ((G.yFootBot - G.yStemBot) * i) / 4]);
  G.innerRight = [];
  for (let i = 0; i <= 12; i++) {
    const y = G.rimY + 10 * U + ((G.yFloor - 18 * U - G.rimY - 10 * U) * i) / 12;
    G.innerRight.push([G.cx + G.halfIn(y), y]);
  }

  G.bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  G.bgGrad.addColorStop(0, '#f3ebdc');
  G.bgGrad.addColorStop(1, '#e2d4bf');
  G.plinthGrad = ctx.createLinearGradient(0, G.plinthY, 0, H);
  G.plinthGrad.addColorStop(0, '#2e2216');
  G.plinthGrad.addColorStop(1, '#191108');
  G.bodyGrad = ctx.createLinearGradient(0, G.rimY, 0, G.yFootBot);
  G.bodyGrad.addColorStop(0, '#c16b2e');
  G.bodyGrad.addColorStop(1, '#a04a18');
  G.wineGrad = ctx.createLinearGradient(0, G.rimY, 0, G.yFloor + 10 * U);
  G.wineGrad.addColorStop(0, '#6d1424');
  G.wineGrad.addColorStop(1, '#3f0a14');
}

function levelAt(t) {
  if (t <= POUR_END) return G.yEmpty + (G.yFull - G.yEmpty) * c01(t / POUR_END);
  if (t <= PRIME_END) return G.yFull;
  if (t <= DRAIN_END) return G.yFull + (G.yEmpty - G.yFull) * smooth(c01((t - PRIME_END) / (DRAIN_END - PRIME_END)));
  return G.yEmpty;
}

function drawJug(t) {
  const th = t < POUR_END ? -0.5 : -0.5 + 0.44 * smooth(c01((t - POUR_END) / 0.5));
  ctx.save();
  ctx.translate(G.jx, G.jy);
  ctx.rotate(th);
  ctx.strokeStyle = '#180d06';
  ctx.lineWidth = 5 * U;
  ctx.beginPath();
  ctx.moveTo(28 * U, -44 * U);
  ctx.quadraticCurveTo(50 * U, -30 * U, 34 * U, -4 * U);
  ctx.stroke();
  ctx.fillStyle = '#180d06';
  ctx.fillRect(-9 * U, -92 * U, 18 * U, 46 * U);
  ctx.beginPath();
  ctx.moveTo(-9 * U, -92 * U);
  ctx.lineTo(-25 * U, -100 * U);
  ctx.lineTo(-9 * U, -72 * U);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 50 * U, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#a34a20';
  ctx.fillRect(-50 * U, -10 * U, 100 * U, 16 * U);
  ctx.fillStyle = '#180d06';
  ctx.fillRect(-50 * U, 6 * U, 100 * U, 2 * U);
  ctx.fillRect(-50 * U, -12 * U, 100 * U, 2 * U);
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, 48 * U, 14 * U, 5 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  return [G.jx + (-20 * cs - -84 * sn) * U, G.jy + (-20 * sn + -84 * cs) * U];
}

function ticks(pts, step) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += step) {
    ctx.moveTo(pts[i][0] - 3.5 * U, pts[i][1] + 3.5 * U);
    ctx.lineTo(pts[i][0] + 3.5 * U, pts[i][1] - 3.5 * U);
  }
  ctx.stroke();
}

function render(t) {
  const { cx, U: u } = G;
  const ySurf = levelAt(t);
  const poolA = 1 - c01((t - FADE_AT) / FADE);
  let phase = 'filling';
  if (t > PASS_AT && t < PRIME_END) phase = 'priming the siphon';
  else if (t >= PRIME_END && t < DRAIN_END) phase = 'siphon running';
  else if (t >= DRAIN_END) phase = 'drained · the tray keeps it';

  ctx.fillStyle = G.bgGrad;
  ctx.fillRect(0, 0, W, H);

  // plinth
  ctx.fillStyle = G.plinthGrad;
  ctx.fillRect(0, G.plinthY, W, H - G.plinthY);
  ctx.fillStyle = 'rgba(255,238,214,0.28)';
  ctx.fillRect(0, G.plinthY, W, 2 * u);
  // a Greek-key frieze runs along the plinth front
  ctx.strokeStyle = 'rgba(196,116,56,0.85)';
  ctx.lineWidth = 3 * u;
  for (let x = 46; x < W - 34 * u; x += 34 * u) {
    ctx.beginPath();
    ctx.moveTo(x, G.plinthY + 44 * u);
    ctx.lineTo(x, G.plinthY + 16 * u);
    ctx.lineTo(x + 24 * u, G.plinthY + 16 * u);
    ctx.lineTo(x + 24 * u, G.plinthY + 34 * u);
    ctx.lineTo(x + 10 * u, G.plinthY + 34 * u);
    ctx.lineTo(x + 10 * u, G.plinthY + 25 * u);
    ctx.stroke();
  }

  // tray dish
  ctx.beginPath();
  ctx.ellipse(cx, G.trayY, 252 * u, 20 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#7d3a16';
  ctx.fill();
  ctx.strokeStyle = '#3a1806';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, G.trayY + 2 * u, 224 * u, 15 * u, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3f1a06';
  ctx.fill();

  // museum mount rods
  ctx.strokeStyle = '#4a351d';
  ctx.lineWidth = 3 * u;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 76 * u, G.yFootBot - 2 * u);
    ctx.lineTo(cx + s * 195 * u, G.plinthY + 2 * u);
    ctx.stroke();
  }

  // the ewer and its stream
  const [sx, sy] = drawJug(t);
  const fw = t < POUR_END ? c01((POUR_END - t) / 0.3) : 0;
  if (fw > 0) {
    const ex = cx + 4 * u;
    const ey = ySurf + 2 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    for (let i = 1; i <= 8; i++) {
      const q = i / 8;
      ctx.lineTo(sx + (ex - sx) * q, sy + (ey - sy) * Math.pow(q, 1.12));
    }
    ctx.strokeStyle = `rgba(113,19,31,${0.95 * fw})`;
    ctx.lineWidth = 5 * u;
    ctx.stroke();
    ctx.strokeStyle = `rgba(196,66,88,${0.8 * fw})`;
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    const rr = (t * 2.6) % 1;
    ctx.strokeStyle = `rgba(176,48,64,${(1 - rr) * 0.6 * fw})`;
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    ctx.ellipse(ex, ey, rr * 20 * u, rr * 5 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // the cup body
  ctx.fillStyle = G.bodyGrad;
  ctx.fill(G.outerPath);
  ctx.save();
  ctx.clip(G.outerPath);
  // black-glaze decor
  ctx.fillStyle = '#180d06';
  ctx.fillRect(cx - G.rimHalf, G.rimY, G.rimHalf * 2, 9 * u);
  ctx.fillRect(cx - G.stemHalf, G.yStemTop + 8 * u, G.stemHalf * 2, 16 * u);
  ctx.fillRect(cx - G.footHalf - 4, G.yStemBot + 16 * u, (G.footHalf + 4) * 2, G.yFootBot - G.yStemBot - 12 * u);
  // the black-glaze interior, then the wine
  ctx.fillStyle = '#170d08';
  ctx.fill(G.cavPath);
  if (ySurf < G.yFloor + 4) {
    ctx.save();
    ctx.clip(G.cavPath);
    ctx.fillStyle = G.wineGrad;
    ctx.fillRect(cx - 200 * u, ySurf, 400 * u, G.yFloor + 16 * u - ySurf);
    ctx.beginPath();
    ctx.ellipse(cx, ySurf, G.halfIn(ySurf) * 0.96, 6 * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#7a1a2c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(214,90,110,0.9)';
    ctx.lineWidth = 1.5 * u;
    ctx.stroke();
    if (t > DRAIN_END) {
      ctx.strokeStyle = `rgba(255,150,170,${0.14 * c01((t - DRAIN_END) / 0.6)})`;
      ctx.lineWidth = 4 * u;
      for (const dx of [-70, 25, 88]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * u, G.rimY + 40 * u);
        ctx.lineTo(cx + dx * u + 4 * u, G.yFloor - 30 * u);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.restore();

  // cutaway: darken the sectioned half, mark the cut
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 1, G.rimY - 8 * u, G.rimHalf + 60 * u, G.yFootBot + 30 * u - G.rimY);
  ctx.clip();
  ctx.clip(G.outerPath);
  ctx.fillStyle = 'rgba(46,16,6,0.26)';
  ctx.fillRect(cx - 1, G.rimY - 8 * u, G.rimHalf + 60 * u, G.yFootBot + 30 * u - G.rimY);
  ctx.restore();
  ctx.strokeStyle = 'rgba(48,18,7,0.8)';
  ctx.lineWidth = 1.4 * u;
  ticks(G.outerRight, 2);
  ticks(G.innerRight, 2);

  // the hidden channel, opened by the cut
  const sw = 4.5 * u;
  ctx.fillStyle = '#2a0f05';
  ctx.beginPath();
  ctx.moveTo(cx - 8 * u, G.mouthY - 8 * u);
  ctx.lineTo(cx + 8 * u, G.mouthY - 8 * u);
  ctx.lineTo(cx + sw, G.mouthY + 4 * u);
  ctx.lineTo(cx - sw, G.mouthY + 4 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241016';
  ctx.fillRect(cx - sw + 1, G.mouthY + 2 * u, sw * 2 - 2, G.yFootBot + 2 * u - G.mouthY - 2 * u);
  ctx.strokeStyle = '#2a0f05';
  ctx.lineWidth = 1.6 * u;
  ctx.strokeRect(cx - sw, G.mouthY + 2 * u, sw * 2, G.yFootBot + 2 * u - G.mouthY - 2 * u);
  let wetTop = null;
  let wetBot = null;
  let flowing = false;
  if (t > PASS_AT && t < DRAIN_END + 0.45) {
    if (t < PRIME_END) {
      wetTop = G.mouthY;
      wetBot = G.mouthY + (G.yFootBot - G.mouthY) * c01((t - PASS_AT) / (PRIME_END - PASS_AT));
    } else if (t < DRAIN_END) {
      wetTop = G.mouthY;
      wetBot = G.yFootBot + 2 * u;
      flowing = true;
    } else {
      wetBot = G.yFootBot + 2 * u;
      wetTop = G.mouthY + (G.yFootBot - G.mouthY) * c01((t - DRAIN_END) / 0.45);
    }
  }
  if (wetTop !== null) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - sw + 1, wetTop, sw * 2 - 2, wetBot - wetTop);
    ctx.clip();
    ctx.fillStyle = '#5e1220';
    ctx.fillRect(cx - sw, wetTop, sw * 2, wetBot - wetTop);
    ctx.fillStyle = 'rgba(214,74,100,0.9)';
    ctx.fillRect(cx - 0.8 * u, wetTop, 1.6 * u, wetBot - wetTop);
    if (flowing) {
      ctx.fillStyle = 'rgba(255,130,150,0.85)';
      const off = (t * 120) % 26;
      for (let y = wetTop - 26 + off; y < wetBot; y += 26) {
        ctx.fillRect(cx - 2.6 * u, Math.max(wetTop, y), 5.2 * u, 9 * u);
      }
    }
    ctx.restore();
  }

  // the fall from the stem mouth into the tray, then the last drips
  const poolTop = G.trayY - 2 * u;
  const df = t < PRIME_END ? 0 : c01((G.yFull - ySurf) / (G.yFull - G.yEmpty));
  ctx.globalAlpha = poolA;
  if (t > PRIME_END - 0.05 && t < DRAIN_END + 0.12) {
    ctx.strokeStyle = '#71131f';
    ctx.lineWidth = 3.5 * u;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const y = G.yFootBot + ((poolTop - G.yFootBot) * i) / 8;
      const x = cx + Math.sin(y * 0.05 + t * 10) * 1.2 * u;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224,90,110,0.8)';
    ctx.lineWidth = 1.4 * u;
    ctx.stroke();
    const rr = (t * 3) % 1;
    ctx.strokeStyle = `rgba(176,48,64,${(1 - rr) * 0.6})`;
    ctx.beginPath();
    ctx.ellipse(cx, poolTop, 8 * u + rr * 30 * u, 2 * u + rr * 6 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const d of DRIPS) {
    const q = (t - d) / 0.3;
    if (q > 0 && q < 1) {
      ctx.fillStyle = '#71131f';
      ctx.beginPath();
      ctx.ellipse(cx, G.yFootBot + (poolTop - G.yFootBot) * q * q, 3 * u, 4.5 * u, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (df > 0) {
    ctx.beginPath();
    ctx.ellipse(cx, G.trayY + 2 * u, (26 + 180 * df) * u, (3 + 11 * df) * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#5a101c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,140,0.5)';
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.ellipse(cx, G.trayY + 2 * u, (26 + 180 * df) * u * 0.9, (3 + 11 * df) * u * 0.6, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // cup outline
  ctx.strokeStyle = 'rgba(40,18,6,0.55)';
  ctx.lineWidth = 2 * u;
  ctx.stroke(G.outerPath);

  const cupPct = Math.round(100 * c01((G.yEmpty - ySurf) / (G.yEmpty - G.yFull)));
  setText(phaseEl, phase);
  setText(cupEl, `${cupPct}%`);
  setText(trayEl, `${Math.round(100 * df)}%`);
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
