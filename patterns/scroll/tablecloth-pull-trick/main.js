/**
 * Tablecloth pull, side view. Scroll progress yanks the linen out from a set
 * table. The cloth is one material coordinate s mapped through a contour: laid
 * flat on the table while there is table left, then hanging in weighted folds
 * over the edge, then piling on the floor. The pull accelerates, so the mid
 * stop catches the cloth buckled into folds with the ware tilting on friction
 * (a damped swing keyed to the moment the trailing edge passes beneath it),
 * and the last stop leaves the bare wood and a crumpled heap. Everything is a
 * pure function of progress, so the page settles instantly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TOP = 470; // table-top height in the 1280x720 reference frame
const TBL_L = 320;
const TBL_R = 960;
const FLOOR_Y = 648;
const TRAIL0 = TBL_L - 70; // where the cloth's trailing end starts
const PULL = 710; // total pull distance; cloth is fully off at TRAIL0 + PULL
const CLOTH_LEN = 900; // total material length of the linen
const DRAPE_RATE = 0.9; // how much hanging length becomes vertical drop
const PILE_SQUEEZE = 0.5; // how tightly cloth bunches once it reaches the floor
const THICK = 24; // cloth thickness in side view
const WRINKLE = 30; // peak fold amplitude at maximum pull speed
const OMEGA = 26; // wobble angular frequency per unit progress
const LAMBDA = 4.5; // wobble damping per unit progress
// ---------------------------------------------------------------------------------------------

const REF_W = 1280;
const REF_H = 720;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
// the yank: fast to leave the hand, easing as the arm ends
const pullEase = (p) => Math.pow(Math.max(0, Math.min(1, p)), 0.75);

const ITEMS = [
  { x: 505, kind: 'plates', amp: 0.14 },
  { x: 590, kind: 'glass', amp: 0.42 },
  { x: 665, kind: 'candle', amp: 0.26 },
  { x: 780, kind: 'teapot', amp: 0.12 },
  { x: 890, kind: 'tumbler', amp: 0.36 },
];

// the progress at which the trailing edge passes each item
for (const item of ITEMS) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (TRAIL0 + PULL * pullEase(mid) < item.x) lo = mid;
    else hi = mid;
  }
  item.t0 = lo;
}

function tiltOf(item, p) {
  if (p <= item.t0) return 0;
  const d = p - item.t0;
  return item.amp * Math.sin(d * OMEGA) * Math.exp(-d * LAMBDA);
}

function dropOf(item, p) {
  if (p <= item.t0) return 0;
  return 12 * (1 - Math.exp(-(p - item.t0) * 45));
}

const DROPPABLE = FLOOR_Y - TOP - 6;

function draw() {
  const p = Math.max(0, Math.min(1, progress));
  const trail = TRAIL0 + PULL * pullEase(p);
  const laidLen = Math.max(0, Math.min(CLOTH_LEN, TBL_R - trail));
  const dFloor = DROPPABLE / DRAPE_RATE; // hanging length that reaches the floor
  const pileLen = Math.max(0, CLOTH_LEN - laidLen - dFloor);
  const speed = 1 - (2 * p - 1) * (2 * p - 1); // peaks mid-pull
  const wrAmp = WRINKLE * speed;

  // room
  ctx.fillStyle = '#ddd3bd';
  ctx.fillRect(0, 0, REF_W, REF_H);
  const wallGrad = ctx.createLinearGradient(0, 0, 0, TOP);
  wallGrad.addColorStop(0, '#d5c9ae');
  wallGrad.addColorStop(1, '#e3dac4');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, REF_W, TOP);
  // picture rail, stopped clear of the copy column
  ctx.fillStyle = 'rgba(90, 74, 52, 0.4)';
  ctx.fillRect(460, 236, REF_W - 460, 5);

  // floor
  const floorGrad = ctx.createLinearGradient(0, FLOOR_Y - 18, 0, REF_H);
  floorGrad.addColorStop(0, '#b58a5e');
  floorGrad.addColorStop(1, '#9a6f47');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, FLOOR_Y - 18, REF_W, REF_H - FLOOR_Y + 18);
  ctx.strokeStyle = 'rgba(70, 45, 22, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = FLOOR_Y + 8 + i * 15;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(REF_W, y);
    ctx.stroke();
  }

  // cloth: material coordinate s -> contour point
  const pt = (s) => {
    if (s <= laidLen) {
      const x = trail + s;
      let y = TOP;
      if (x > TBL_L && x < TBL_R && wrAmp > 0.5) {
        const env = Math.min(1, (x - TBL_L) / 70, (TBL_R - x) / 70);
        y += wrAmp * (Math.sin((x - TBL_L) * 0.052 + 1.2) + 0.45 * Math.sin((x - TBL_L) * 0.13 + 0.4)) * env;
      }
      // the free tip flicks upward while the pull is fast
      if (s > laidLen - 80) y -= (s - (laidLen - 80)) * 0.2 * speed;
      return [x, y];
    }
    const d = s - laidLen; // hanging over the edge, then piling
    const x0 = TBL_R + 8;
    if (d < dFloor) {
      return [x0 + Math.sin(d * 0.2) * 6, TOP + d * DRAPE_RATE];
    }
    const extra = (d - dFloor) * PILE_SQUEEZE;
    return [x0 + 24 + extra, FLOOR_Y - 3];
  };
  const samples = 80;
  const pts = [];
  for (let i = 0; i <= samples; i++) pts.push(pt((i / samples) * CLOTH_LEN));
  const poly = (dy) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y + dy) : ctx.lineTo(x, y + dy)));
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(96, 76, 48, 0.2)';
  ctx.lineWidth = THICK + 10;
  poly(6);
  ctx.strokeStyle = '#f2e9d4';
  ctx.lineWidth = THICK;
  poly(0);
  ctx.strokeStyle = 'rgba(255, 252, 242, 0.85)';
  ctx.lineWidth = 4;
  poly(-(THICK / 2 - 3));
  ctx.strokeStyle = 'rgba(170, 146, 110, 0.55)';
  ctx.lineWidth = 3.5;
  poly(THICK / 2 - 2);
  ctx.strokeStyle = 'rgba(158, 134, 100, 0.32)';
  ctx.lineWidth = 2;
  for (const dy of [-5, 1, 7]) poly(dy);
  // weighted folds: creases down the hanging part
  ctx.strokeStyle = 'rgba(150, 126, 94, 0.5)';
  ctx.lineWidth = 2.5;
  for (const off of [-6, 0, 6]) {
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= samples; i++) {
      const s = (i / samples) * CLOTH_LEN;
      if (s <= laidLen + 10) continue;
      const [x, y] = pt(s);
      if (!started) {
        ctx.moveTo(x + off, y - 4);
        started = true;
      } else ctx.lineTo(x + off, y - 4);
    }
    ctx.stroke();
  }
  // hem on the trailing end
  const hemA = pt(4);
  const hemB = pt(30);
  ctx.strokeStyle = 'rgba(122, 102, 74, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hemA[0], hemA[1] + 2);
  ctx.lineTo(hemB[0], hemB[1] + 2);
  ctx.stroke();

  // the crumpled heap where the pulled linen lands
  if (pileLen > 8) {
    const px0 = TBL_R + 26;
    const moundW = 70 + pileLen * PILE_SQUEEZE;
    const moundH = Math.min(150, 30 + pileLen * PILE_SQUEEZE * 0.45);
    ctx.fillStyle = '#f0e6d0';
    ctx.beginPath();
    ctx.moveTo(px0, FLOOR_Y + 6);
    ctx.quadraticCurveTo(px0 + moundW * 0.2, FLOOR_Y - moundH, px0 + moundW * 0.5, FLOOR_Y - moundH * 0.86);
    ctx.quadraticCurveTo(px0 + moundW * 0.82, FLOOR_Y - moundH * 0.55, px0 + moundW, FLOOR_Y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 126, 94, 0.65)';
    ctx.lineWidth = 3.5;
    for (const [qx, drop, reach] of [[0.22, 0.62, 0.3], [0.45, 0.5, 0.28], [0.68, 0.36, 0.24]]) {
      ctx.beginPath();
      ctx.moveTo(px0 + moundW * qx, FLOOR_Y - moundH * drop);
      ctx.quadraticCurveTo(px0 + moundW * (qx + reach * 0.5), FLOOR_Y - moundH * (drop + 0.08), px0 + moundW * (qx + reach), FLOOR_Y - moundH * drop * 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120, 96, 66, 0.4)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(px0 - 10, FLOOR_Y + 5);
    ctx.lineTo(px0 + moundW + 10, FLOOR_Y + 5);
    ctx.stroke();
  }

  // table: top slab and legs
  ctx.fillStyle = '#5e3d22';
  ctx.fillRect(TBL_L, TOP, TBL_R - TBL_L, 26);
  const grain = ctx.createLinearGradient(0, TOP, 0, TOP + 26);
  grain.addColorStop(0, 'rgba(255, 226, 180, 0.28)');
  grain.addColorStop(0.35, 'rgba(0, 0, 0, 0)');
  grain.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
  ctx.fillStyle = grain;
  ctx.fillRect(TBL_L, TOP, TBL_R - TBL_L, 26);
  ctx.fillStyle = '#4d3019';
  ctx.fillRect(TBL_L + 22, TOP + 26, 24, FLOOR_Y - 26 - TOP);
  ctx.fillRect(TBL_R - 46, TOP + 26, 24, FLOOR_Y - 26 - TOP);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(TBL_L, FLOOR_Y - 6, TBL_R - TBL_L, 10);

  // ware: plates, glass, candlestick, teapot, tumbler — each wobbling on friction
  for (const item of ITEMS) {
    const tilt = tiltOf(item, p);
    const baseY = TOP - 10 + dropOf(item, p);
    ctx.save();
    ctx.translate(item.x, baseY);
    ctx.rotate(tilt);
    drawItem(item.kind, tilt, p);
    ctx.restore();
  }

  // soft shadow under the table zone
  ctx.fillStyle = 'rgba(60, 40, 20, 0.12)';
  ctx.beginPath();
  ctx.ellipse((TBL_L + TBL_R) / 2, FLOOR_Y + 2, (TBL_R - TBL_L) * 0.56, 12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawItem(kind, tilt, p) {
  if (kind === 'plates') {
    for (const [rx, y] of [[54, -13], [46, -25]]) {
      ctx.fillStyle = '#f8f3e7';
      ctx.strokeStyle = '#b9ac95';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, y, rx, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(163, 75, 34, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, y - 1, rx * 0.6, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'glass') {
    ctx.strokeStyle = 'rgba(90, 110, 120, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-13, -92);
    ctx.bezierCurveTo(-24, -60, -20, -40, -5, -32);
    ctx.lineTo(-4, -10);
    ctx.moveTo(13, -92);
    ctx.bezierCurveTo(24, -60, 20, -40, 5, -32);
    ctx.lineTo(4, -10);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -9, 22, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(122, 47, 58, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-19, -66);
    ctx.quadraticCurveTo(0, -56, 19, -66);
    ctx.lineTo(16, -42);
    ctx.quadraticCurveTo(0, -34, -16, -42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(226, 160, 170, 0.9)';
    ctx.beginPath();
    ctx.ellipse(0, -64, 19, 4.4, -tilt * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'candle') {
    ctx.fillStyle = '#b98a3e';
    ctx.beginPath();
    ctx.ellipse(0, -7, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-6, -58, 12, 52);
    ctx.beginPath();
    ctx.ellipse(0, -58, 15, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#efe6d2';
    ctx.fillRect(-8, -104, 16, 46);
    ctx.strokeStyle = '#4b4237';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -104);
    ctx.lineTo(0, -110);
    ctx.stroke();
    // flame leans against the wobble and gutters while the cloth is moving fast
    const flick = 1 + 0.15 * Math.sin(p * 90) + 0.08 * Math.sin(p * 47 + 2);
    const bend = -tilt * 2.6;
    const flameH = 26 * flick;
    ctx.save();
    ctx.translate(0, -110);
    ctx.rotate(bend);
    ctx.shadowColor = 'rgba(255, 170, 60, 0.9)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffb45e';
    ctx.beginPath();
    ctx.moveTo(0, -flameH);
    ctx.quadraticCurveTo(7, -flameH * 0.35, 0, 0);
    ctx.quadraticCurveTo(-7, -flameH * 0.35, 0, -flameH);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.ellipse(0, -flameH * 0.3, 3, flameH * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (kind === 'teapot') {
    ctx.fillStyle = '#c8d4d2';
    ctx.strokeStyle = '#7e938f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -38, 42, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-38, -48);
    ctx.quadraticCurveTo(-62, -52, -58, -74);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(40, -44, 20, -1.2, 1.4);
    ctx.stroke();
    ctx.fillStyle = '#b3c2bf';
    ctx.beginPath();
    ctx.ellipse(0, -72, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -80, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(90, 110, 120, 0.75)';
    ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(214, 232, 236, 0.5)';
    ctx.beginPath();
    ctx.roundRect(-17, -54, 34, 54, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 196, 178, 0.65)';
    ctx.fillRect(-15, -34, 30, 32);
  }
}

let progress = -1;
let lastShown = -1;

function frame() {
  if (progress >= 0) {
    draw();
    const shown = Math.round(progress * 100);
    if (shown !== lastShown) {
      lastShown = shown;
      readout.textContent = String(shown).padStart(3, '0');
      fill.style.transform = `scaleX(${progress})`;
    }
  }
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', () => {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  progress = range > 0 ? window.scrollY / range : 0;
}, { passive: true });

function resize() {
  const W = Math.max(1, window.innerWidth);
  const H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  const unit = Math.min(W / REF_W, H / REF_H);
  const ox = (W - REF_W * unit) / 2;
  const oy = (H - REF_H * unit) / 2;
  ctx.setTransform(DPR * unit, 0, 0, DPR * unit, DPR * ox, DPR * oy);
}

window.addEventListener('resize', resize);
resize();
window.dispatchEvent(new Event('scroll'));
frame();
