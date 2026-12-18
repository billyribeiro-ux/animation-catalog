/**
 * Acrylic face-mount bubble chase. A pure function of one clock: a silicone roller pass bonds
 * the print to the acrylic while the unbonded side stays milky; a squeegee chase then drives
 * the trapped bubble cluster to the far edge where bubbles pop one by one; the sheet ends
 * crystal with a deep edge glow, then fades back into the milky state and loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 2.0; // seconds the roller pass takes to cross the sheet
const CHASE_IN = 2.0; // seconds in, when the squeegee chase starts
const CHASE_END = 3.35; // seconds in, when the chase leaves the sheet
const POP_AT = 2.9; // seconds in, when the first bubble pops at the edge
const POP_GAP = 0.035; // seconds between bubble pops
const POP_SET = 0.28; // seconds a pop ring lives
const GLOW_AT = 3.35; // seconds in, when the edge glow fades in
const GLOW_END = 3.75; // seconds in, when the edge glow is fully on
const HOLD_END = 6.5; // seconds in, when the clear sheet fades back to milky
const FADE = 0.7; // seconds of that fade
const LOOP = 8.0; // seconds of the whole loop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));
const out = {
  bond: document.querySelector('[data-bond]'),
  bub: document.querySelector('[data-bub]'),
  finish: document.querySelector('[data-finish]'),
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));

let W = 2;
let H = 2;
let sheet = { x: 0, y: 0, w: 10, h: 10, r: 18 };
let art = null;
let milk = null;
let shadowC = null;
let glowC = null;
let bgGrad = null;
let t0 = -1;
const shown = { bond: '', bub: '', finish: '' };

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * DPR));
  c.height = Math.max(2, Math.round(h * DPR));
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  return [c, g];
}

// The print itself: a dusk photograph painted once — sun over a cold sea with a dark headland.
function buildArt(sw, sh) {
  const [c, g] = makeCanvas(sw, sh);
  const hy = sh * 0.66;
  const sky = g.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, '#2a3a62');
  sky.addColorStop(0.45, '#8a5a68');
  sky.addColorStop(0.75, '#d78153');
  sky.addColorStop(1, '#eeb264');
  g.fillStyle = sky;
  g.fillRect(0, 0, sw, hy);
  const sunX = sw * 0.6;
  const sunY = hy - sh * 0.11;
  const sunR = sw * 0.085;
  const halo = g.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 3.4);
  halo.addColorStop(0, 'rgba(255,214,150,0.5)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = halo;
  g.fillRect(sunX - sunR * 3.4, sunY - sunR * 3.4, sunR * 6.8, sunR * 6.8);
  g.beginPath();
  g.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  g.fillStyle = '#ffe6bd';
  g.fill();
  const sea = g.createLinearGradient(0, hy, 0, sh);
  sea.addColorStop(0, '#31486b');
  sea.addColorStop(1, '#152540');
  g.fillStyle = sea;
  g.fillRect(0, hy, sw, sh - hy);
  const rndG = mulberry(5);
  for (let i = 0; i < 42; i++) {
    const gy = hy + 4 + rndG() * (sh - hy - 8);
    const fall = 1 - (gy - hy) / (sh - hy);
    const gw = 10 + rndG() * 60 * fall + 6;
    const gx = sunX - gw / 2 + (rndG() * 2 - 1) * sw * 0.05;
    g.fillStyle = `rgba(255,205,140,${0.14 + rndG() * 0.3})`;
    g.fillRect(gx, gy, gw, 2);
  }
  g.beginPath();
  g.moveTo(0, sh * 0.8);
  g.bezierCurveTo(sw * 0.14, sh * 0.74, sw * 0.22, sh * 0.8, sw * 0.34, sh);
  g.lineTo(0, sh);
  g.closePath();
  g.fillStyle = '#131e2c';
  g.fill();
  g.beginPath();
  g.moveTo(sw, sh * 0.88);
  g.quadraticCurveTo(sw * 0.86, sh * 0.9, sw * 0.8, sh);
  g.lineTo(sw, sh);
  g.closePath();
  g.fillStyle = '#182636';
  g.fill();
  return c;
}

// The unbonded look: blurred art washed under a milky veil with roller sheen.
function buildMilk(artC, sw, sh) {
  const [c, g] = makeCanvas(sw, sh);
  g.filter = 'blur(3px)';
  g.drawImage(artC, 0, 0, sw, sh);
  g.filter = 'none';
  g.fillStyle = 'rgba(247,243,236,0.78)';
  g.fillRect(0, 0, sw, sh);
  const rndM = mulberry(3);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = `rgba(255,255,255,${0.1 + rndM() * 0.12})`;
    g.fillRect(0, sh * (0.12 + rndM() * 0.7), sw, 10 + rndM() * 26);
  }
  return c;
}

function buildShadow(sw, sh) {
  const pad = 45;
  const c = document.createElement('canvas');
  c.width = Math.round((sw + pad * 2) * DPR);
  c.height = Math.round((sh + pad * 2) * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  g.filter = 'blur(16px)';
  g.beginPath();
  g.roundRect(pad, pad, sw, sh, 12);
  g.fillStyle = 'rgba(58,47,34,0.5)';
  g.fill();
  return [c, pad];
}

function buildGlow(sw, sh) {
  const pad = 70;
  const [c, g] = makeCanvas(sw + pad * 2, sh + pad * 2);
  const grd = g.createRadialGradient(
    (sw + pad * 2) / 2,
    (sh + pad * 2) / 2,
    Math.min(sw, sh) * 0.2,
    (sw + pad * 2) / 2,
    (sh + pad * 2) / 2,
    Math.max(sw, sh) * 0.75,
  );
  grd.addColorStop(0, 'rgba(255,236,206,0.5)');
  grd.addColorStop(1, 'rgba(255,236,206,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, sw + pad * 2, sh + pad * 2);
  return [c, pad];
}

// Bubbles are seeded once; their position each frame is a pure function of t.
const rndB = mulberry(11);
const BUBBLES = Array.from({ length: 14 }, (_, i) => ({
  u: 0.5 + rndB() * 0.44,
  v: 0.12 + rndB() * 0.76,
  r: 5.5 + rndB() * 7.5,
  spd: 150 + rndB() * 150,
  popAt: POP_AT + i * POP_GAP,
}));

function bubblePos(b, i, t, fx) {
  const baseX = b.u * sheet.w;
  const pushed = Math.max(baseX, fx + 30 + (i % 5) * 7);
  const chase = t > CHASE_IN && t < CHASE_END + 0.4 ? (t - CHASE_IN) * b.spd : 0;
  const x = Math.min(sheet.w - 13 - b.r, pushed + chase);
  const y = b.v * sheet.h + Math.sin(t * 1.9 + i * 1.3) * 5;
  return { x, y };
}

function drawRoller(fx) {
  const S = sheet;
  ctx.fillStyle = 'rgba(40,32,22,0.16)';
  ctx.fillRect(fx + 12, S.y + 4, 16, S.h);
  const rg = ctx.createLinearGradient(fx - 16, 0, fx + 16, 0);
  rg.addColorStop(0, '#6f6759');
  rg.addColorStop(0.22, '#f3ede1');
  rg.addColorStop(0.5, '#d8d0c1');
  rg.addColorStop(0.78, '#efe8da');
  rg.addColorStop(1, '#544e43');
  ctx.beginPath();
  ctx.roundRect(fx - 16, S.y - 24, 32, S.h + 22, 14);
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(fx, S.y - 24, 16, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c9c2b2';
  ctx.fill();
  ctx.strokeStyle = '#38332b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(fx, S.y - 26);
  ctx.lineTo(fx + 34, S.y - 64);
  ctx.lineTo(fx + 130, S.y - 64);
  ctx.stroke();
}

function layout() {
  const r = stage.getBoundingClientRect();
  W = Math.max(2, Math.round(r.width));
  H = Math.max(2, Math.round(r.height));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sw = Math.min(W * 0.62, 560);
  const sh = Math.min(H * 0.72, 560);
  sheet = {
    x: Math.round((W - sw) / 2),
    y: Math.round((H - sh) / 2) - 6,
    w: Math.round(sw),
    h: Math.round(sh),
    r: 18,
  };
  art = buildArt(sheet.w, sheet.h);
  milk = buildMilk(art, sheet.w, sheet.h);
  [shadowC] = buildShadow(sheet.w, sheet.h);
  [glowC] = buildGlow(sheet.w, sheet.h);
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#f1ebdf');
  bgGrad.addColorStop(1, '#e8e0d0');
}

function setText(key, el, value) {
  if (shown[key] !== value) {
    shown[key] = value;
    el.textContent = value;
  }
}

function render(t) {
  const S = sheet;
  let tDraw = t;
  let milkFade = 0;
  if (t >= HOLD_END) tDraw = 0.25;
  else if (t > HOLD_END - FADE) milkFade = (t - (HOLD_END - FADE)) / FADE;

  // Studio backdrop.
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ded3c0';
  ctx.fillRect(0, H - 84, W, 84);
  ctx.fillStyle = 'rgba(64,52,36,0.14)';
  ctx.fillRect(0, H - 84, W, 1);

  const p = Math.min(1, Math.max(0, tDraw / SWEEP));
  const fx = S.x - 46 + (S.w + 130) * p;
  const glow = clamp01((tDraw - GLOW_AT) / (GLOW_END - GLOW_AT));

  if (glow > 0) {
    ctx.globalAlpha = glow * 0.6;
    ctx.drawImage(glowC, S.x - 70, S.y - 70, glowC.width / DPR, glowC.height / DPR);
    ctx.globalAlpha = 1;
  }
  const shW = shadowC.width / DPR;
  const shH = shadowC.height / DPR;
  ctx.drawImage(shadowC, S.x - 45 + 12, S.y - 45 + 18, shW, shH);
  ctx.drawImage(shadowC, S.x - 45 + 4, S.y - 45 + 8, shW, shH);

  // Sheet content, clipped to the acrylic.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(S.x, S.y, S.w, S.h, S.r);
  ctx.clip();
  ctx.drawImage(art, S.x, S.y, S.w, S.h);
  const mx = Math.max(S.x, Math.min(S.x + S.w, fx));
  if (mx < S.x + S.w) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx, S.y, S.x + S.w - mx, S.h);
    ctx.clip();
    ctx.drawImage(milk, S.x, S.y, S.w, S.h);
    ctx.restore();
  }
  if (fx > S.x && fx < S.x + S.w) {
    const lg = ctx.createLinearGradient(fx - 60, 0, fx + 60, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(fx - 60, S.y, 120, S.h);
  }
  BUBBLES.forEach((b, i) => {
    const { x, y } = bubblePos(b, i, tDraw, fx);
    const px = S.x + x;
    const py = S.y + y;
    if (tDraw >= b.popAt) {
      const q = (tDraw - b.popAt) / POP_SET;
      if (q < 1) {
        ctx.beginPath();
        ctx.arc(px, py, b.r * (1 + q * 1.6), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,255,255,${(1 - q) * 0.9})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      return;
    }
    ctx.beginPath();
    ctx.arc(px, py, b.r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(252,250,246,0.3)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px - b.r * 0.32, py - b.r * 0.32, b.r * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();
  });
  ctx.save();
  ctx.translate(S.x + S.w * 0.5, S.y + S.h * 0.5);
  ctx.rotate(-0.32);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(-S.w, -S.h * 0.62, S.w * 2, 74);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(-S.w, -S.h * 0.3, S.w * 2, 26);
  ctx.restore();
  ctx.restore();

  // Roller leads the bond front.
  if (fx > S.x - 60 && fx < S.x + S.w + 80) drawRoller(fx);

  // Squeegee chase.
  if (tDraw > CHASE_IN && tDraw < CHASE_END) {
    const q = (tDraw - CHASE_IN) / (CHASE_END - CHASE_IN);
    const e = q * q * (3 - 2 * q);
    const bx0 = S.x + S.w * 0.4 + (S.w * 0.62 + 90) * e;
    const by0 = S.y - 50 + (S.h * 0.62 + 60) * e;
    const ang = Math.atan2(S.h * 0.62 + 110, S.w * 0.62 + 90);
    const len = S.h * 0.85;
    ctx.save();
    ctx.translate(bx0, by0);
    ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = 'rgba(40,32,22,0.12)';
    ctx.fillRect(-3, -len / 2 + 7, 9, len);
    const bg = ctx.createLinearGradient(-5, 0, 5, 0);
    bg.addColorStop(0, '#8b8f96');
    bg.addColorStop(0.5, '#e8ebee');
    bg.addColorStop(1, '#6d7178');
    ctx.fillStyle = bg;
    ctx.fillRect(-4.5, -len / 2, 9, len);
    ctx.restore();
    ctx.strokeStyle = '#38332b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(bx0 - 40, by0 - 46);
    ctx.stroke();
  }

  // Acrylic border and the deep edge glow of the finished mount.
  ctx.beginPath();
  ctx.roundRect(S.x + 0.5, S.y + 0.5, S.w - 1, S.h - 1, S.r);
  ctx.strokeStyle = `rgba(255,255,255,${0.45 + glow * 0.25})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (glow > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(S.x, S.y, S.w, S.h, S.r);
    ctx.clip();
    const bands = [
      [0, S.y, 0, S.y + 30, 'rgba(255,255,255,', 30, S.x, S.w],
      [0, S.y + S.h, 0, S.y + S.h - 26, 'rgba(255,244,224,', 26, S.x, S.w],
    ];
    bands.forEach(([, y0, , y1, tone, hgt, rx0, rw]) => {
      const eg = ctx.createLinearGradient(0, y0, 0, y1);
      eg.addColorStop(0, `${tone}${0.85 * glow})`);
      eg.addColorStop(1, `${tone}0)`);
      ctx.fillStyle = eg;
      ctx.fillRect(rx0, Math.min(y0, y1), rw, hgt);
    });
    const el = ctx.createLinearGradient(S.x, 0, S.x + 26, 0);
    el.addColorStop(0, `rgba(255,255,255,${0.7 * glow})`);
    el.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = el;
    ctx.fillRect(S.x, S.y, 26, S.h);
    const er = ctx.createLinearGradient(S.x + S.w, 0, S.x + S.w - 26, 0);
    er.addColorStop(0, `rgba(255,244,224,${0.7 * glow})`);
    er.addColorStop(1, 'rgba(255,244,224,0)');
    ctx.fillStyle = er;
    ctx.fillRect(S.x + S.w - 26, S.y, 26, S.h);
    ctx.restore();
    ctx.fillStyle = `rgba(255,255,255,${0.16 * glow})`;
    ctx.beginPath();
    ctx.roundRect(S.x + S.w + 2, S.y + 6, 9, S.h - 8, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(S.x + 6, S.y + S.h + 2, S.w - 8, 9, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(S.x - 1.5, S.y - 1.5, S.w + 3, S.h + 3, S.r + 1.5);
    ctx.strokeStyle = `rgba(255,164,84,${0.75 * glow})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Fade back to milky at the end of the hold.
  if (milkFade > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(S.x, S.y, S.w, S.h, S.r);
    ctx.clip();
    ctx.globalAlpha = Math.min(1, milkFade);
    ctx.drawImage(milk, S.x, S.y, S.w, S.h);
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // Readouts agree with the drawing in every frame.
  const bondPct = Math.round(clamp01((fx - S.x) / S.w) * 100);
  const alive = BUBBLES.filter((b) => tDraw < b.popAt).length;
  const chip = tDraw < 1.95 ? 'LAYING SILICONE' : tDraw < 3.55 ? 'CHASING BUBBLES' : 'CRYSTAL CLEAR';
  setText('bond', out.bond, `${bondPct}%`);
  setText('bub', out.bub, String(alive).padStart(2, '0'));
  setText('finish', out.finish, chip);
}

function frame(now) {
  const t = ((now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
render(0);

document.fonts.ready.then(() => {
  t0 = performance.now();
  requestAnimationFrame(frame);
});
