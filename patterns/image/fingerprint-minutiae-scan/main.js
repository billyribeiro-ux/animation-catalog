/**
 * Fingerprint minutiae scan. The whole scene is a pure function of one clock: a raking-light
 * bar sweeps the platen and the sharp ridge field is revealed behind it while a smudged twin
 * stays ahead of it; minutiae then ping at ridge endings and bifurcations that are baked into
 * the drawing itself; finally three comparison circles lock at full size, a reference card
 * slides in beside the platen with leader lines to the locked points, and the verdict stamps
 * down on the platen. The loop fades the sharp field back into the smudge and restarts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 2.0; // seconds the raking light takes to cross the platen
const PING = 0.11; // seconds between successive minutiae pings
const LOCK_START = 2.8; // seconds in, when comparison circles begin to lock
const LOCK_GAP = 0.2; // seconds between circle locks
const LOCK_SET = 0.3; // seconds one circle takes to seat
const RING_R = 55; // px, settled radius of a locked comparison ring (~110 px across)
const CARD_AT = LOCK_START + 2 * LOCK_GAP; // seconds in, when the reference card slides in
const CARD_SLIDE = 0.4; // seconds the card takes to seat
const LEAD_GAP = 0.09; // seconds between leader lines drawing on
const LEAD_DRAW = 0.18; // seconds one leader line takes to run
const STAMP_SET = 0.16; // seconds the verdict stamp takes to land
const HOLD_END = 6.3; // seconds in, when the finished read starts to fade
const FADE = 0.6; // seconds of the fade back into the smudge
const LOOP = 8.0; // seconds of the whole loop
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));
const out = {
  scan: document.querySelector('[data-scan]'),
  min: document.querySelector('[data-min]'),
  cmp: document.querySelector('[data-cmp]'),
  verdict: document.querySelector('[data-verdict]'),
};
const VERDICT_AT = LOCK_START + 2 * LOCK_GAP + LOCK_SET + 0.05;

let W = 2;
let H = 2;
let platen = null;
let sharp = null;
let smudge = null;
let minutiae = [];
let comparisons = [];
let bgGrad = null;
let t0 = -1;
const shown = { scan: '', min: '', cmp: '', verdict: '' };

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

function easeOutBack(q) {
  const c1 = 1.70158;
  const p = q - 1;
  return 1 + (c1 + 1) * p * p * p + c1 * p * p;
}

function easeOutCubic(q) {
  return 1 - (1 - q) * (1 - q) * (1 - q);
}

// Draw the print once: a whorl of distorted ridges inside a finger-shaped oval, with real
// ridge endings (loops that stop short) and bifurcations (short branches off a ridge).
function buildPrint(pw, ph) {
  // A card-sized frame can leave the platen narrower than its padding: keep a small print rather than
  // hand the canvas a negative radius.
  pw = Math.max(8, pw);
  ph = Math.max(8, ph);
  const [c, g] = makeCanvas(pw, ph);
  const cx = pw * 0.5;
  const cy = ph * 0.52;
  const rx = pw * 0.335;
  const ry = ph * 0.435;
  const field = (a) => 0.6 * Math.sin(2 * a + 0.8) + 0.4 * Math.sin(3 * a - 1.7) + 0.25 * Math.sin(5 * a + 2.2);
  const pt = (i, t, a) => {
    const r = 0.12 + 0.86 * t;
    const k = 0.05 + 0.075 * t + 0.02 * Math.sin(i * 2.7);
    const m = r * (1 + k * field(a));
    let x = Math.cos(a) * rx * m;
    let y = Math.sin(a) * ry * m;
    x += 0.17 * t * y; // shear so outer ridges lean like flow around the whorl
    return { x: cx + x, y: cy + y };
  };
  const N = 16;
  const gaps = { 5: [2.1, 5.75], 9: [3.7, 9.35], 12: [0.7, 6.35], 15: [1.3, 6.95] };
  const bifs = [
    { i: 7, a: 1.05 },
    { i: 11, a: 3.9 },
    { i: 4, a: 5.2 },
  ];
  const found = [];
  const ridges = [];
  const branches = [];

  g.save();
  g.beginPath();
  g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = '#04060a';
  g.fill();
  g.clip();

  for (let i = 1; i <= N; i++) {
    const t = i / (N + 1);
    const gap = gaps[i];
    const a0 = gap ? gap[0] : 0;
    const a1 = gap ? gap[1] : Math.PI * 2;
    const pts = [];
    for (let k = 0; k <= 150; k++) pts.push(pt(i, t, a0 + ((a1 - a0) * k) / 150));
    ridges.push(pts);
    if (gap) {
      const end = pt(i, t, a1);
      found.push({ x: end.x, y: end.y, kind: 'E' });
    }
  }
  bifs.forEach(({ i, a }) => {
    const t = i / (N + 1);
    const p0 = pt(i, t, a);
    const p1 = pt(i, t, a + 0.07);
    let dx = p1.x - p0.x;
    let dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const nx = -dy;
    const ny = dx;
    const L = ry * 0.09;
    const ctrl = { x: p0.x + nx * L * 0.45, y: p0.y + ny * L * 0.45 };
    const end = { x: p0.x + nx * L + dx * L * 0.4, y: p0.y + ny * L + dy * L * 0.4 };
    branches.push([p0, ctrl, end]);
    found.push({ x: p0.x, y: p0.y, kind: 'B' });
  });

  const stroke = (draw) => {
    g.beginPath();
    draw();
    g.lineWidth = 4.5;
    g.strokeStyle = 'rgba(240,229,209,0.14)';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke();
    g.beginPath();
    draw();
    g.lineWidth = 2.1;
    g.strokeStyle = 'rgba(245,236,219,0.92)';
    g.stroke();
  };
  ridges.forEach((pts) =>
    stroke(() => pts.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)))),
  );
  branches.forEach(([a, b, e]) =>
    stroke(() => {
      g.moveTo(a.x, a.y);
      g.quadraticCurveTo(b.x, b.y, e.x, e.y);
    }),
  );
  g.restore();

  minutiae = found.map((f) => ({ u: f.x / pw, v: f.y / ph, kind: f.kind }));
  const byU = [...minutiae.keys()].sort((a, b) => minutiae[a].u - minutiae[b].u);
  comparisons = [byU[0], byU[Math.floor(byU.length / 2)], byU[byU.length - 1]];

  // The smudged twin: blurred, blotched and washed out.
  const [s, sg] = makeCanvas(pw, ph);
  sg.filter = 'blur(5px)';
  sg.drawImage(c, 0, 0, pw, ph);
  sg.filter = 'none';
  sg.save();
  sg.beginPath();
  sg.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  sg.clip();
  const rnd = mulberry(9);
  for (let i = 0; i < 14; i++) {
    const bx = cx + (rnd() * 2 - 1) * rx * 0.8;
    const by = cy + (rnd() * 2 - 1) * ry * 0.8;
    const br = 22 + rnd() * 60;
    const dark = rnd() > 0.28;
    const grd = sg.createRadialGradient(bx, by, 0, bx, by, br);
    grd.addColorStop(0, dark ? 'rgba(4,6,10,0.42)' : 'rgba(236,226,206,0.14)');
    grd.addColorStop(1, 'rgba(4,6,10,0)');
    sg.fillStyle = grd;
    sg.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  sg.fillStyle = 'rgba(16,21,27,0.42)';
  sg.fillRect(0, 0, pw, ph);
  sg.restore();
  sharp = c;
  smudge = s;
}

function layout() {
  const r = stage.getBoundingClientRect();
  W = Math.max(2, Math.round(r.width));
  H = Math.max(2, Math.round(r.height));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const pw = Math.min(W * 0.7, 620);
  const ph = Math.min(H * 0.88, 645);
  const px = Math.round((W - pw) / 2);
  const py = Math.round((H - ph) / 2);
  platen = { x: px, y: py, w: pw, h: ph, ix: px + 26, iy: py + 26, iw: pw - 52, ih: ph - 52 };
  buildPrint(platen.iw, platen.ih);
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#0d1016');
  bgGrad.addColorStop(1, '#090b0f');
}

function setText(key, el, value) {
  if (shown[key] !== value) {
    shown[key] = value;
    el.textContent = value;
  }
}

function render(t) {
  const P = platen;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Platen card, alignment grid, corner brackets.
  ctx.beginPath();
  ctx.roundRect(P.x, P.y, P.w, P.h, 16);
  ctx.fillStyle = '#10151b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(P.x, P.y, P.w, P.h, 16);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  for (let gx = P.x + 44; gx < P.x + P.w; gx += 44) {
    ctx.beginPath();
    ctx.moveTo(gx, P.y);
    ctx.lineTo(gx, P.y + P.h);
    ctx.stroke();
  }
  for (let gy = P.y + 44; gy < P.y + P.h; gy += 44) {
    ctx.beginPath();
    ctx.moveTo(P.x, gy);
    ctx.lineTo(P.x + P.w, gy);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,180,84,0.85)';
  ctx.lineWidth = 2;
  const cLen = 16;
  const m = 12;
  [
    [P.x + m, P.y + m, 1, 1],
    [P.x + P.w - m, P.y + m, -1, 1],
    [P.x + m, P.y + P.h - m, 1, -1],
    [P.x + P.w - m, P.y + P.h - m, -1, -1],
  ].forEach(([x, y, sx, sy]) => {
    ctx.beginPath();
    ctx.moveTo(x + sx * cLen, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * cLen);
    ctx.stroke();
  });

  const scanning = t < HOLD_END;
  const fadeQ = scanning ? Math.max(0, (t - (HOLD_END - FADE)) / FADE) : 1;
  const p = Math.min(1, Math.max(0, t / SWEEP));
  const fx = P.ix - 46 + (P.iw + 110) * p;

  // Smudge base, then the resolved field left of the light front.
  ctx.drawImage(smudge, P.ix, P.iy, P.iw, P.ih);
  if (scanning) {
    if (fx > P.ix) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(P.ix, P.iy, Math.min(fx, P.ix + P.iw) - P.ix, P.ih);
      ctx.clip();
      ctx.drawImage(sharp, P.ix, P.iy, P.iw, P.ih);
      ctx.restore();
    }
    if (fx < P.ix + P.iw) {
      const bx = Math.max(P.ix, fx - 26);
      const bw = Math.min(P.ix + P.iw, fx + 130) - bx;
      if (bw > 0) {
        const lg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        lg.addColorStop(0, 'rgba(16,21,27,0)');
        lg.addColorStop(Math.max(0, Math.min(1, (fx + 30 - bx) / bw)), 'rgba(16,21,27,0.82)');
        lg.addColorStop(1, 'rgba(16,21,27,0.88)');
        ctx.fillStyle = lg;
        ctx.fillRect(bx, P.iy, bw, P.ih);
      }
    }
    if (fx > P.ix - 10 && fx < P.ix + P.iw + 10) {
      const lg = ctx.createLinearGradient(fx - 95, 0, fx + 95, 0);
      lg.addColorStop(0, 'rgba(255,196,120,0)');
      lg.addColorStop(0.5, 'rgba(255,196,120,0.22)');
      lg.addColorStop(1, 'rgba(255,196,120,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(fx - 95, P.iy, 190, P.ih);
      ctx.fillStyle = 'rgba(255,224,170,0.85)';
      ctx.fillRect(fx - 1, P.iy, 2, P.ih);
    }

    // Minutiae pings.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    minutiae.forEach((mn, i) => {
      const at = SWEEP + i * PING;
      if (t < at) return;
      const x = P.ix + mn.u * P.iw;
      const y = P.iy + mn.v * P.ih;
      const a = t - at;
      if (a < 0.35) {
        const q = a / 0.35;
        ctx.beginPath();
        ctx.arc(x, y, 5 + q * 17, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,180,84,${(1 - q) * 0.85})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb454';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 7.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,180,84,0.95)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '600 11px "Inter Var"';
      ctx.fillStyle = 'rgba(242,231,214,0.96)';
      ctx.fillText(mn.kind, x + 12, y - 8);
    });

    // Comparison circles lock, full size, with crosshair ticks and the label outside the ring.
    comparisons.forEach((idx, k) => {
      const at = LOCK_START + k * LOCK_GAP;
      if (t < at) return;
      const mn = minutiae[idx];
      const x = P.ix + mn.u * P.iw;
      const y = P.iy + mn.v * P.ih;
      const q = Math.min(1, (t - at) / LOCK_SET);
      const r = RING_R * (q < 1 ? Math.max(0.1, easeOutBack(q)) : 1);
      ctx.strokeStyle = 'rgba(122,215,255,0.95)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      for (let d = 0; d < 4; d++) {
        const ang = Math.PI / 4 + (d * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * (r - 7), y + Math.sin(ang) * (r - 7));
        ctx.lineTo(x + Math.cos(ang) * (r + 7), y + Math.sin(ang) * (r + 7));
        ctx.stroke();
      }
      ctx.font = '600 12px "Inter Var"';
      ctx.fillStyle = 'rgba(122,215,255,0.95)';
      ctx.fillText(`C${k + 1}`, x + r + 8, y - 8);
    });

    // Fade back into the smudge at the end of the hold.
    if (fadeQ > 0) {
      ctx.globalAlpha = Math.min(1, fadeQ);
      ctx.drawImage(smudge, P.ix, P.iy, P.iw, P.ih);
      ctx.globalAlpha = 1;
    }

    // The match is found: a reference card slides in beside the platen, leader lines run from
    // its points to the locked rings, and the verdict stamps down on the platen's lower corner.
    // Everything here exits with the hold's fade so the loop restarts clean.
    const alive = 1 - fadeQ;
    if (alive > 0) {
      // As the match lands, the resolved field cools toward the comparison ink: a faint wash
      // that reads as "identified", gone again with the hold's fade.
      const washQ = easeOutCubic(Math.min(1, Math.max(0, (t - CARD_AT) / 0.45)));
      if (washQ > 0) {
        ctx.fillStyle = `rgba(122,215,255,${(0.09 * washQ * alive).toFixed(3)})`;
        ctx.fillRect(P.ix, P.iy, P.iw, P.ih);
      }
      const cw = Math.max(72, Math.min(130, W - (P.x + P.w) - 22));
      const cx0 = Math.min(P.x + P.w + 11, W - cw - 8);
      const pad = 9;
      const headH = 16;
      const wellW = cw - pad * 2;
      const wellH = wellW * (P.ih / P.iw);
      const ch = headH + wellH + pad;
      const cy0 = P.y + (P.h - ch) * 0.42;
      const cardQ = Math.min(1, (t - CARD_AT) / CARD_SLIDE);

      if (cardQ > 0) {
        // The card: the matched print, small, in a pale evidence-card frame.
        const slide = (1 - easeOutCubic(cardQ)) * 34;
        ctx.save();
        ctx.globalAlpha = alive * Math.min(1, cardQ * 1.6);
        ctx.translate(cx0 + slide, cy0);
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 5;
        ctx.beginPath();
        ctx.roundRect(0, 0, cw, ch, 7);
        ctx.fillStyle = '#eae1cd';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = 'rgba(58,48,28,0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (cw >= 100) {
          ctx.fillStyle = '#e08a2e';
          ctx.fillRect(pad, 7, 4.5, 4.5);
          ctx.fillStyle = '#4d4130';
          ctx.font = '600 8px "Inter Var"';
          ctx.fillText('REFERENCE PRINT', pad + 9, 13.5);
        }
        ctx.beginPath();
        ctx.roundRect(pad, headH, wellW, wellH, 4);
        ctx.fillStyle = '#07090d';
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.drawImage(sharp, pad, headH, wellW, wellH);
        ctx.restore();
        ctx.strokeStyle = 'rgba(58,48,28,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(pad, headH, wellW, wellH, 4);
        ctx.stroke();
        ctx.restore();

        // Leader lines from the card's points to the locked points on the print.
        const wellX = cx0 + pad;
        const wellY = cy0 + headH;
        comparisons.forEach((idx, k) => {
          const at = CARD_AT + 0.16 + k * LEAD_GAP;
          const q = Math.min(1, (t - at) / LEAD_DRAW);
          if (q <= 0) return;
          const mn = minutiae[idx];
          const mx = P.ix + mn.u * P.iw;
          const my = P.iy + mn.v * P.ih;
          const px = wellX + mn.u * wellW;
          const py = wellY + mn.v * wellH;
          let dx = mx - px;
          let dy = my - py;
          const len = Math.hypot(dx, dy) || 1;
          dx /= len;
          dy /= len;
          const e = easeOutCubic(q);
          ctx.save();
          ctx.globalAlpha = alive * e;
          ctx.strokeStyle = 'rgba(122,215,255,0.85)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + (mx - dx * (RING_R + 3) - px) * e, py + (my - dy * (RING_R + 3) - py) * e);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px, py, 4.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(px, py, 2, 0, Math.PI * 2);
          ctx.fillStyle = '#7ad7ff';
          ctx.fill();
          ctx.restore();
        });
      }

      // The verdict, stamped on the platen's lower corner in the same ink as the readout.
      const sq = Math.min(1, (t - VERDICT_AT) / STAMP_SET);
      if (sq > 0) {
        const e = easeOutCubic(sq);
        const sc = 1.5 - 0.5 * e;
        const sw = 148;
        const sh = 40;
        ctx.save();
        ctx.globalAlpha = alive * Math.min(1, sq * 1.25);
        ctx.translate(P.x + P.w - 28 - sw / 2, P.y + P.h - 52 - sh / 2);
        ctx.rotate(-0.075);
        ctx.scale(sc, sc);
        ctx.strokeStyle = 'rgba(255,180,84,0.95)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-sw / 2, -sh / 2, sw, sh, 6);
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-sw / 2 + 4, -sh / 2 + 4, sw - 8, sh - 8, 4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,180,84,0.95)';
        ctx.font = '700 15px "Inter Var"';
        ctx.letterSpacing = '2px';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('IDENT · 99.2%', 0, 1);
        ctx.letterSpacing = '0px';
        ctx.restore();
      }
    }
  }

  // Readouts agree with the drawing in every frame.
  const scanPct = !scanning ? 0 : t < SWEEP ? Math.round(Math.max(0, Math.min(1, (fx - P.ix) / P.iw)) * 100) : 100;
  const minCount = scanning ? minutiae.filter((_, i) => t >= SWEEP + i * PING).length : 0;
  const cmpCount = scanning ? comparisons.filter((_, k) => t >= LOCK_START + k * LOCK_GAP).length : 0;
  const verdict = !scanning
    ? 'WAITING'
    : t < SWEEP
      ? 'RAKING LIGHT'
      : t < LOCK_START
        ? 'MARKING MINUTIAE'
        : t < VERDICT_AT
          ? 'COMPARING'
          : 'IDENT · 99.2%';
  setText('scan', out.scan, `${scanPct}%`);
  setText('min', out.min, String(minCount).padStart(2, '0'));
  setText('cmp', out.cmp, `${cmpCount} / 3`);
  setText('verdict', out.verdict, verdict);
}

function frame(now) {
  const t = ((now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
render(0);

Promise.all([document.fonts.ready, document.fonts.load('600 16px "Inter Var"')]).then(() => {
  t0 = performance.now();
  requestAnimationFrame(frame);
});
