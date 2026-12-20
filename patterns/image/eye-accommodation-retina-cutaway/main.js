/**
 * Eye-accommodation cutaway, driven by scroll.
 *
 * A sectioned eye in ivory and rose sits beside a framed flower card. As scroll brings the
 * card near, the zonular fibres slacken, the lens fattens, the iris ring tightens and the
 * three amber rays pinch through the pupil and bend at the lens, always converging on the
 * retina where the flower's ghost stands inverted. Near the end a loupe ring magnifies the
 * retinal frame: vessels, optic disc, fovea, and the inverted image standing on it. Every
 * frame is a pure function of scroll progress; nothing animates on its own.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520;        // scroll track height in vh
const ACC_START = 0.04;      // progress where the card starts to approach
const ACC_END = 0.42;        // progress where the eye is fully accommodated
const ZOOM_START = 0.7;      // progress where the retinal loupe starts to grow
const ZOOM_END = 0.96;       // progress where the loupe is complete
const CARD_W = 112;          // card width at scale 1, in local units
const CARD_H = 148;          // card height at scale 1
const CARD_FAR_X = 0.085;    // far card centre, as a fraction of viewport width
const CARD_NEAR_X = 0.235;   // near card centre, as a fraction of viewport width
const CARD_FAR_SCALE = 0.62;
const CARD_NEAR_SCALE = 1.05;
const PUPIL_FAR = 58;        // pupil radius, local units
const PUPIL_NEAR = 30;
const LENS_THIN = 15;        // lens half-thickness, local units
const LENS_FAT = 38;
const LENS_RY = 88;          // lens half-height, local units
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const focusEl = document.querySelector('[data-focus]');
const pupilEl = document.querySelector('[data-pupil]');
const lensEl = document.querySelector('[data-lens]');
const stateEl = document.querySelector('[data-state]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// The flower drawn in card-local units; reused for the card face and the inverted ghost.
function drawFlower() {
  ctx.strokeStyle = '#a8764e';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(12, 46);
  ctx.quadraticCurveTo(-6, 18, 0, -14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 22);
  ctx.quadraticCurveTo(-16, 18, -20, 28);
  ctx.quadraticCurveTo(-8, 30, -1, 22);
  ctx.fillStyle = '#c4655c';
  ctx.fill();
  for (let k = 0; k < 6; k++) {
    ctx.save();
    ctx.translate(0, -28);
    ctx.rotate((k * Math.PI) / 3);
    ctx.fillStyle = '#d97f6e';
    ctx.strokeStyle = '#b25a50';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -10, 6.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#f0b464';
  ctx.beginPath();
  ctx.arc(0, -28, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawCard(cardX, cy, u, s) {
  const w = CARD_W * u * s;
  const h = CARD_H * u * s;
  ctx.save();
  ctx.translate(cardX, cy);
  ctx.fillStyle = '#3a252b';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(242, 233, 218, 1)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  // ridges and ground
  ctx.strokeStyle = 'rgba(217, 127, 110, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 6, h * 0.24);
  ctx.quadraticCurveTo(-w * 0.18, h * 0.16, 0, h * 0.24);
  ctx.quadraticCurveTo(w * 0.2, h * 0.32, w / 2 - 6, h * 0.22);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242, 233, 218, 0.4)';
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 6, h * 0.31);
  ctx.lineTo(w / 2 - 6, h * 0.31);
  ctx.stroke();
  ctx.fillStyle = 'rgba(240, 180, 100, 0.8)';
  ctx.beginPath();
  ctx.arc(w * 0.3, -h * 0.32, 3.4 * u * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(u * s, u * s);
  drawFlower();
  ctx.restore();
}

function arrow(x, y, dx, dy, u) {
  const len = 9 * u;
  const n = Math.hypot(dx, dy) || 1;
  const ux = dx / n;
  const uy = dy / n;
  ctx.beginPath();
  ctx.moveTo(x + ux * len, y + uy * len);
  ctx.lineTo(x - uy * len * 0.42, y + ux * len * 0.42);
  ctx.lineTo(x + uy * len * 0.42, y - ux * len * 0.42);
  ctx.closePath();
  ctx.fillStyle = '#e2a35c';
  ctx.fill();
}

function label(text, x, y, tx, ty, u, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(242, 233, 218, 0.88)';
  ctx.font = `500 ${Math.round(11 * u)}px Inter, sans-serif`;
  try {
    ctx.letterSpacing = `${Math.round(2 * u)}px`;
  } catch (err) {
    /* letterSpacing unsupported: plain text still reads */
  }
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(226, 200, 180, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 8 * u);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = 'rgba(217, 127, 110, 0.95)';
  ctx.beginPath();
  ctx.arc(tx, ty, 2.6 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw(now) {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const p = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  const u = Math.max(0.42, Math.min(1.15, Math.min(W / 1280, H / 720)));
  const cx = W * 0.6;
  const cy = H * 0.58;
  const R = H * 0.32;
  const acc = smooth(ACC_START, ACC_END, p);
  const z = smooth(ZOOM_START, ZOOM_END, p);
  const compact = u < 0.5 ? 0 : 1 - smooth(0.62, 0.8, p);

  const wallX = cx + R * 0.8;
  const lensX = cx - R * 0.62;
  const irisX = lensX - 24 * u;
  const pupilR = mix(PUPIL_FAR, PUPIL_NEAR, acc) * u;
  const lensRx = mix(LENS_THIN, LENS_FAT, acc) * u;
  const lensRy = mix(LENS_RY, LENS_RY - 6, acc) * u;
  const cardX = mix(W * CARD_FAR_X, W * CARD_NEAR_X, acc);
  const cardScale = mix(CARD_FAR_SCALE, CARD_NEAR_SCALE, acc);
  const cardHalfW = (CARD_W / 2) * u * cardScale;
  const sx = cardX + cardHalfW;
  const doLen = Math.max(60, lensX - sx);
  const diLen = wallX - lensX;
  const m = diLen / doLen;
  const gs = m * cardScale * u; // ghost scale: the same flower at the optical magnification

  // ground
  ctx.fillStyle = '#1d1216';
  ctx.fillRect(0, 0, W, H);

  // dashed optical axis
  ctx.strokeStyle = 'rgba(242, 233, 218, 0.22)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6 * u, 9 * u]);
  ctx.beginPath();
  ctx.moveTo(cx - R * 1.3, cy);
  ctx.lineTo(wallX + 46 * u, cy);
  ctx.stroke();
  ctx.setLineDash([]);

  // sclera / choroid / retina / vitreous
  ctx.fillStyle = '#f1e8d7';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9e4f47';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2e9d8';
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.855, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d98a7e';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.855, 0, Math.PI * 2);
  ctx.stroke();
  const vit = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R * 0.9);
  vit.addColorStop(0, 'rgba(255, 246, 226, 0.5)');
  vit.addColorStop(1, 'rgba(196, 101, 92, 0.12)');
  ctx.fillStyle = vit;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.855, 0, Math.PI * 2);
  ctx.fill();

  // fovea dimple on the axis
  ctx.fillStyle = 'rgba(176, 84, 76, 0.5)';
  ctx.beginPath();
  ctx.ellipse(wallX - 4 * u, cy, 7 * u, 16 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  // optic disc and nerve stub, angled up-right off the axis
  const discX = cx + R * 0.62;
  const discY = cy - R * 0.42;
  ctx.strokeStyle = '#b25a50';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(discX, discY);
  ctx.lineTo(cx + R * 1.12, cy - R * 0.72);
  ctx.stroke();
  ctx.fillStyle = '#e9dcc2';
  ctx.beginPath();
  ctx.arc(discX, discY, 15 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(158, 79, 71, 0.7)';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.arc(discX, discY, 15 * u, 0, Math.PI * 2);
  ctx.stroke();

  // choroid vessel tracings across the back
  ctx.strokeStyle = 'rgba(178, 90, 80, 0.32)';
  ctx.lineWidth = 1.6 * u;
  for (let k = 0; k < 4; k++) {
    const a = 0.55 + k * 0.55;
    ctx.beginPath();
    ctx.moveTo(discX, discY);
    ctx.quadraticCurveTo(
      cx + Math.cos(a + 0.3) * R * 0.6,
      cy + Math.sin(a) * R * 0.55,
      cx + Math.cos(a + 0.15) * R * 0.82,
      cy + Math.sin(a + 0.1) * R * 0.8
    );
    ctx.stroke();
  }

  // ciliary body wedges and zonular fibres (slack as the lens rounds)
  const sag = mix(3, 16, acc) * u;
  ctx.fillStyle = '#b25a50';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.64, cy + side * R * 0.6);
    ctx.lineTo(cx - R * 0.5, cy + side * R * 0.78);
    ctx.lineTo(lensX + lensRx * 0.85, cy + side * lensRy * 0.92);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(163, 74, 68, 0.75)';
  ctx.lineWidth = 1.2 * u;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const fromY = cy + side * (R * 0.6 + k * 9 * u);
      const toY = cy + side * lensRy * (0.86 - k * 0.22);
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.63, fromY);
      ctx.quadraticCurveTo((cx - R * 0.63 + lensX + lensRx) / 2, (fromY + toY) / 2 + side * sag, lensX + lensRx, toY);
      ctx.stroke();
    }
  }

  // inverted ghost of the flower standing on the retina
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.9, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(wallX - 6 * u, cy);
  ctx.scale(gs, -gs);
  ctx.globalAlpha = 1;
  drawFlower();
  ctx.restore();

  // lens, biconvex
  ctx.beginPath();
  ctx.moveTo(lensX, cy - lensRy);
  ctx.quadraticCurveTo(lensX - lensRx * 1.9, cy - lensRy * 0.4, lensX - lensRx, cy);
  ctx.quadraticCurveTo(lensX - lensRx * 1.9, cy + lensRy * 0.4, lensX, cy + lensRy);
  ctx.quadraticCurveTo(lensX + lensRx * 1.9, cy + lensRy * 0.4, lensX + lensRx, cy);
  ctx.quadraticCurveTo(lensX + lensRx * 1.9, cy - lensRy * 0.4, lensX, cy - lensRy);
  ctx.fillStyle = '#ecd9ae';
  ctx.fill();
  ctx.strokeStyle = '#a8824a';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
  ctx.fillStyle = 'rgba(178, 138, 80, 0.35)';
  ctx.beginPath();
  ctx.ellipse(lensX, cy, lensRx * 0.5, lensRy * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  // iris wedges leaving the pupil open between their tips
  ctx.fillStyle = '#c4655c';
  const rootX = cx - R * 0.66;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(rootX, cy + side * R * 0.72);
    ctx.lineTo(irisX, cy + side * pupilR);
    ctx.lineTo(irisX, cy + side * (pupilR + 13 * u));
    ctx.lineTo(rootX, cy + side * (R * 0.72 + 15 * u));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 58, 52, 0.8)';
    ctx.lineWidth = 1;
    for (let k = 1; k <= 3; k++) {
      const f = k / 4;
      const bx = mix(rootX, irisX, f);
      const by1 = mix(cy + side * R * 0.72, cy + side * pupilR, f);
      ctx.beginPath();
      ctx.moveTo(bx, by1);
      ctx.lineTo(bx, by1 + side * 11 * u);
      ctx.stroke();
    }
  }

  // cornea dome over the front, translucent
  ctx.beginPath();
  ctx.ellipse(cx - R * 0.94, cy, R * 0.21, R * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(214, 233, 238, 0.42)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 248, 250, 0.8)';
  ctx.lineWidth = 1.6 * u;
  ctx.stroke();

  // the framed flower card, approaching
  drawCard(cardX, cy, u, cardScale);

  // three rays: card feature, pinch through the pupil, bend at the lens, land inverted
  const featOffs = [-41, 0, 46]; // petal top, flower centre, stem base, in card-local units
  for (let k = 0; k < featOffs.length; k++) {
    const featY = cy + featOffs[k] * u * cardScale;
    const entryY = cy + (featY - cy) * 0.2;
    const gy = cy + (cy - featY) * m;
    const slope = (entryY - featY) / Math.max(1, irisX - sx);
    const lensY = entryY + slope * (lensX - irisX);
    ctx.strokeStyle = 'rgba(226, 163, 92, 0.85)';
    ctx.lineWidth = 1.7 * u;
    ctx.beginPath();
    ctx.moveTo(sx, featY);
    ctx.lineTo(irisX, entryY);
    ctx.lineTo(lensX, lensY);
    ctx.stroke();
    const endX = wallX;
    const endY = gy;
    ctx.beginPath();
    ctx.moveTo(lensX, lensY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    const mx = mix(lensX, endX, 0.52);
    const my = mix(lensY, endY, 0.52);
    arrow(mx, my, endX - lensX, endY - lensY, u);
    ctx.fillStyle = '#e2a35c';
    ctx.beginPath();
    ctx.arc(endX, endY, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // anatomy labels, on clear ground outside the globe
  const LN = 1;
  label('CORNEA', cx - R * 1.34, cy + R * 0.55, cx - R * 1.1, cy + R * 0.38, u, compact * LN);
  label('IRIS', cx - R * 0.26, cy - R * 1.12, irisX + 9 * u, cy - pupilR - 15 * u, u, compact * LN);
  label('LENS', lensX + 14 * u, cy + R * 1.14, lensX + 2 * u, cy + lensRy + 6 * u, u, compact * LN);
  label('RETINA', cx + R * 0.3, cy + R * 1.16, cx + R * 0.56, cy + R * 0.68, u, compact * LN);
  label('OPTIC NERVE', cx + R * 1.1, cy - R * 0.86, cx + R * 0.98, cy - R * 0.6, u, compact * LN);

  // retinal loupe: the frame magnified
  if (z > 0.01) {
    const LX = cx + R * 0.6;
    const LY = cy - R * 0.06;
    const lr = R * 0.72 * z;
    ctx.save();
    ctx.beginPath();
    ctx.arc(LX, LY, lr, 0, Math.PI * 2);
    ctx.clip();
    const bg = ctx.createRadialGradient(LX - lr * 0.3, LY - lr * 0.3, lr * 0.2, LX, LY, lr * 1.2);
    bg.addColorStop(0, '#4a2226');
    bg.addColorStop(1, '#2a1215');
    ctx.fillStyle = bg;
    ctx.fillRect(LX - lr, LY - lr, lr * 2, lr * 2);
    // optic disc inside the loupe
    const dX = LX - lr * 0.42;
    const dY = LY - lr * 0.1;
    ctx.fillStyle = '#e9dcc2';
    ctx.beginPath();
    ctx.arc(dX, dY, lr * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(158, 79, 71, 0.8)';
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.arc(dX, dY, lr * 0.17, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(dX - lr * 0.14, dY - lr * 0.05 + k * 4 * u);
      ctx.lineTo(dX - lr * 0.3, dY - lr * 0.12 + k * 6 * u);
      ctx.stroke();
    }
    // vessels radiating
    ctx.strokeStyle = 'rgba(178, 90, 80, 0.85)';
    ctx.lineWidth = 2 * u;
    for (let k = 0; k < 5; k++) {
      const a = -0.5 + k * 0.42;
      ctx.beginPath();
      ctx.moveTo(dX + Math.cos(a) * lr * 0.18, dY + Math.sin(a) * lr * 0.18);
      ctx.quadraticCurveTo(
        dX + Math.cos(a + 0.12) * lr * 0.5,
        dY + Math.sin(a + 0.1) * lr * 0.5,
        dX + Math.cos(a + 0.05) * lr * 0.85,
        dY + Math.sin(a + 0.08) * lr * 0.85
      );
      ctx.stroke();
    }
    // macula shadow and the inverted image
    ctx.fillStyle = 'rgba(58, 22, 26, 0.4)';
    ctx.beginPath();
    ctx.ellipse(LX + lr * 0.18, LY + lr * 0.06, lr * 0.34, lr * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(LX + lr * 0.18, LY + lr * 0.06);
    const gscale = (lr * 0.6) / 50;
    ctx.scale(gscale, -gscale);
    ctx.globalAlpha = 0.92;
    drawFlower();
    ctx.restore();
    // fovea ring
    ctx.strokeStyle = 'rgba(242, 233, 218, 0.55)';
    ctx.lineWidth = 1.4 * u;
    ctx.beginPath();
    ctx.arc(LX + lr * 0.18, LY + lr * 0.06, lr * 0.13, 0, Math.PI * 2);
    ctx.stroke();
    // caption chip on clear ground inside the loupe
    if (u >= 0.5) {
      const cw = lr * 1.3;
      const ch = 24 * u;
      const chx = LX - cw / 2;
      const chy = LY + lr * 0.52;
      ctx.fillStyle = 'rgba(12, 10, 12, 0.85)';
      ctx.fillRect(chx, chy, cw, ch);
      ctx.fillStyle = 'rgba(242, 233, 218, 0.9)';
      ctx.font = `500 ${Math.round(10 * u)}px Inter, sans-serif`;
      try {
        ctx.letterSpacing = `${Math.round(1.5 * u)}px`;
      } catch (err) {
        /* ignore */
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RETINAL FRAME — IMAGE INVERTED', LX, chy + ch / 2 + 1);
      ctx.letterSpacing = '0px';
      ctx.textAlign = 'left';
    }
    ctx.restore();
    // rim and ticks
    ctx.strokeStyle = `rgba(242, 233, 218, ${0.9 * z})`;
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.arc(LX, LY, lr, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(LX + Math.cos(a) * (lr + 5 * u), LY + Math.sin(a) * (lr + 5 * u));
      ctx.lineTo(LX + Math.cos(a) * (lr + 12 * u), LY + Math.sin(a) * (lr + 12 * u));
      ctx.stroke();
    }
  }

  // vignette
  const vig = ctx.createRadialGradient(W * 0.55, H * 0.55, Math.min(W, H) * 0.35, W * 0.55, H * 0.55, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(14, 8, 10, 0)');
  vig.addColorStop(1, 'rgba(14, 8, 10, 0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // readouts derived from the same progress
  const dist = Math.exp(mix(Math.log(6), Math.log(0.25), acc));
  const focusWord = dist >= 1 ? `${dist.toFixed(1)} M` : `${Math.round(dist * 100)} CM`;
  if (focusEl.textContent !== focusWord) focusEl.textContent = focusWord;
  const pupilWord = `${mix(5.2, 2.7, acc).toFixed(1)} MM`;
  if (pupilEl.textContent !== pupilWord) pupilEl.textContent = pupilWord;
  const lensWord = acc < 0.4 ? 'FLAT' : acc < 0.85 ? 'ROUNDING' : 'ROUND';
  if (lensEl.textContent !== lensWord) lensEl.textContent = lensWord;
  const stateWord = z > 0.5 ? 'RETINAL FRAME' : acc > 0.85 ? 'ACCOMMODATED' : acc > 0.05 ? 'ACCOMMODATING' : 'PLACED FAR';
  if (stateEl.textContent !== stateWord) stateEl.textContent = stateWord;
}

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
