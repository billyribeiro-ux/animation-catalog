/**
 * Servants' bell board strike transition.
 *
 * A click on the desk bell starts the board: six brass bells ring down their row, every
 * strike flips a numbered split-flap indicator and sweeps one horizontal band of the next
 * page across the viewport, and the last bell lands the new scene. The whole pass is a pure
 * function of the time since the click, so it can be replayed or reset without any state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BELLS = 6;          // bells (and page bands) on the board
const RING_DELAY = 0.2;   // seconds between the click and the first strike
const BELL_STRIDE = 0.25; // seconds between one strike and the next
const BAND_MS = 0.35;     // seconds one band takes to sweep across the page
const FLIP_MS = 0.16;     // seconds a numbered indicator takes to flip
const WOBBLE_T = 0.45;    // seconds a struck bell swings before it rests
const DING_T = 0.32;      // seconds the strike rings show around a bell
const ROOMS = [
  ['204', 'GARDEN'],
  ['226', 'CORNER'],
  ['311', 'COURT'],
  ['402', 'PARK'],
  ['517', 'WEST'],
  ['608', 'ATTIC'],
];
const BAND_TOPS = [0, 118, 213, 308, 443, 545]; // xU: band seams laid in the gaps between the copy lines
// ---------------------------------------------------------------------------------------------

const LAST_STRIKE = RING_DELAY + (BELLS - 1) * BELL_STRIDE;
const PASS_END = LAST_STRIKE + BAND_MS; // the last band lands the new scene

const PAGES = {
  a: {
    bg: '#efe7d9',
    kicker: 'THE PEMBERTON \u00b7 FRONT DESK',
    kickerCol: '#8a7f6c',
    h1: ['Rung in order,', 'answered at once'],
    h1Col: '#211a10',
    h1Accent: '#b8451a',
    lede: [
      'Six brass bells stand over the desk.',
      'Ring, and every strike turns one',
      'band of the page, until the last',
      'bell lands the evening room.',
    ],
    ledeCol: '#4d4536',
    plate: 'noon',
    plateFill: '#d9cfba',
    frame: 'rgba(33, 26, 16, 0.55)',
    caption: 'Plate I \u2014 the board at noon.',
    captionCol: '#6e6555',
  },
  b: {
    bg: '#16271f',
    kicker: 'THE PEMBERTON \u00b7 ELEVEN O\u2019CLOCK',
    kickerCol: '#8fa898',
    h1: ['The night porter', 'takes the desk'],
    h1Col: '#f2ead8',
    h1Accent: '#e0a83c',
    lede: [
      'Every indicator stands lit and the',
      'last band is turned. The desk is',
      'handed over until the morning.',
    ],
    ledeCol: '#b9c6ba',
    plate: 'eleven',
    plateFill: '#0d1410',
    frame: 'rgba(224, 168, 60, 0.7)',
    caption: 'Plate II \u2014 the lamp at eleven.',
    captionCol: '#8fa898',
  },
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 2;
let H = 2;
let U = 1;
let board = null;
let grain = [];

const plateImgs = { noon: null, eleven: null };
for (const [key, src] of [
  ['noon', '/assets/abstract-05.jpg'],
  ['eleven', '/assets/abstract-04.jpg'],
]) {
  const im = new Image();
  im.onload = () => {
    plateImgs[key] = im;
  };
  im.src = src;
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.55, Math.min(W / 1280, H / 720));
  const bw = Math.min(Math.max(280, 380 * U), W * 0.34);
  const bh = Math.min(Math.max(440, 620 * U), H - 40);
  board = {
    x: W - bw - 56 * U,
    y: (H - bh) / 2,
    w: bw,
    h: bh,
  };
  board.rowH = (bh - 118 * U - 26 * U) / BELLS;
  grain = Array.from({ length: 16 }, (_, i) => ({
    x: (i + 0.5) * bw / 16 + Math.sin(i * 7.3) * 6 * U,
    a: 0.05 + 0.05 * ((i * 13) % 7) / 7,
    w: 1 + ((i * 7) % 3),
  }));
}

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function bandP(t, s) {
  const x = (t - s) / BAND_MS;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return ease(x);
}

function countRung(t) {
  if (t < RING_DELAY) return 0;
  return Math.min(BELLS, Math.floor((t - RING_DELAY) / BELL_STRIDE) + 1);
}

function coverDraw(im, x, y, w, h) {
  const s = Math.max(w / im.width, h / im.height);
  ctx.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s);
}

function drawPage(P) {
  const u = U;
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.letterSpacing = `${3 * u}px`;
  ctx.font = `600 ${12.5 * u}px Inter, sans-serif`;
  ctx.fillStyle = P.kickerCol;
  ctx.fillText(P.kicker, 72 * u, 96 * u);
  ctx.letterSpacing = '0px';

  ctx.font = `600 ${76 * u}px Lora, Georgia, serif`;
  ctx.fillStyle = P.h1Col;
  ctx.fillText(P.h1[0], 68 * u, 190 * u);
  ctx.font = `italic 600 ${76 * u}px Lora, Georgia, serif`;
  ctx.fillStyle = P.h1Accent;
  ctx.fillText(P.h1[1], 68 * u, 272 * u);

  ctx.font = `400 ${21 * u}px Lora, Georgia, serif`;
  ctx.fillStyle = P.ledeCol;
  P.lede.forEach((line, i) => ctx.fillText(line, 430 * u, 336 * u + i * 31 * u));

  const px = 72 * u;
  const py = 320 * u;
  const pw = 320 * u;
  const ph = 210 * u;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 8 * u);
  ctx.clip();
  const im = plateImgs[P.plate];
  if (im) {
    coverDraw(im, px, py, pw, ph);
  } else {
    ctx.fillStyle = P.plateFill;
    ctx.fillRect(px, py, pw, ph);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 8 * u);
  ctx.strokeStyle = P.frame;
  ctx.lineWidth = 2 * u;
  ctx.stroke();

  ctx.font = `italic 400 ${15 * u}px Lora, Georgia, serif`;
  ctx.fillStyle = P.captionCol;
  ctx.fillText(P.caption, px + 2 * u, py + ph + 30 * u);
}

function drawEdge(x, top, bh) {
  const u = U;
  const x0 = Math.max(0, x - 4 * u);
  const x1 = Math.min(W, x + 4 * u);
  if (x1 <= x0) return;
  const shx = x + 4 * u;
  const shw = Math.min(54 * u, W - shx);
  if (shw > 0) {
    const sh = ctx.createLinearGradient(shx, 0, shx + shw, 0);
    sh.addColorStop(0, 'rgba(20, 10, 4, 0.3)');
    sh.addColorStop(1, 'rgba(20, 10, 4, 0)');
    ctx.fillStyle = sh;
    ctx.fillRect(shx, top, shw, bh);
  }
  ctx.fillStyle = '#e8b54a';
  ctx.fillRect(x0, top - 1, x1 - x0, bh + 2);
  if (x + 4 * u <= W) {
    ctx.fillStyle = '#ffe9ad';
    ctx.fillRect(x + 2 * u, top - 1, 2 * u, bh + 2);
  }
}

function drawTag(i, cy) {
  const u = U;
  const b = board;
  ctx.beginPath();
  ctx.roundRect(b.x + 106 * u, cy - 20 * u, 132 * u, 40 * u, 5 * u);
  ctx.fillStyle = '#2b1a0d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 155, 69, 0.45)';
  ctx.lineWidth = 1.2 * u;
  ctx.stroke();
  ctx.font = `700 ${16 * u}px Inter, sans-serif`;
  ctx.fillStyle = '#d9b46a';
  ctx.textAlign = 'center';
  ctx.fillText(ROOMS[i][0], b.x + 172 * u, cy - 2 * u);
  ctx.letterSpacing = `${1.5 * u}px`;
  ctx.font = `600 ${9.5 * u}px Inter, sans-serif`;
  ctx.fillStyle = 'rgba(240, 228, 200, 0.5)';
  ctx.fillText(ROOMS[i][1], b.x + 172 * u, cy + 13 * u);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function drawTile(i, t, s, cy) {
  const u = U;
  const b = board;
  const tx = b.x + 258 * u;
  const ty = cy - 19 * u;
  const tw = 96 * u;
  const th = 38 * u;
  const midY = ty + th / 2;
  const ft = t - s;
  const num = (lit) => {
    ctx.font = `700 ${17 * u}px Inter, sans-serif`;
    ctx.fillStyle = lit ? '#ffcf7d' : 'rgba(240, 228, 200, 0.3)';
    ctx.textAlign = 'center';
    ctx.fillText(lit ? String(i + 1).padStart(2, '0') : '\u2013', tx + tw / 2, midY + 6 * u);
    ctx.textAlign = 'left';
  };

  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 6 * u);
  ctx.fillStyle = '#1d1006';
  ctx.fill();
  ctx.strokeStyle = '#8a6a2e';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138, 106, 46, 0.6)';
  ctx.lineWidth = 1 * u;
  ctx.beginPath();
  ctx.moveTo(tx + 3 * u, midY);
  ctx.lineTo(tx + tw - 3 * u, midY);
  ctx.stroke();

  if (ft < 0) {
    num(false);
  } else if (ft < FLIP_MS / 2) {
    num(false);
    const k = ft / (FLIP_MS / 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx, ty, tw, th / 2);
    ctx.clip();
    ctx.translate(0, midY);
    ctx.scale(1, 1 - k);
    ctx.translate(0, -midY);
    num(false);
    ctx.restore();
  } else if (ft < FLIP_MS) {
    num(false);
    const k = (ft - FLIP_MS / 2) / (FLIP_MS / 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx, midY, tw, th / 2);
    ctx.clip();
    ctx.translate(0, midY);
    ctx.scale(1, Math.max(0.02, k));
    ctx.translate(0, -midY);
    num(true);
    ctx.restore();
  } else {
    num(true);
    ctx.fillStyle = '#e8b54a';
    ctx.fillRect(tx + tw / 2 - 14 * u, ty + th - 7 * u, 28 * u, 2 * u);
  }
}

function drawBell(i, t, s, cy) {
  const u = U;
  const b = board;
  const px = b.x + 60 * u;
  const py = cy - 18 * u;
  const tt = t - s;
  let ang = 0;
  if (tt > 0 && tt < WOBBLE_T) ang = 0.2 * Math.exp(-4.4 * tt) * Math.sin(26 * tt);

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  const lg = ctx.createLinearGradient(-26 * u, 0, 26 * u, 0);
  lg.addColorStop(0, '#7a5c2a');
  lg.addColorStop(0.42, '#f0d38a');
  lg.addColorStop(0.75, '#c99b45');
  lg.addColorStop(1, '#8a6a2e');
  ctx.beginPath();
  ctx.ellipse(0, 22 * u, 26 * u, 24 * u, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-30 * u, 40 * u, 60 * u, 9 * u, 4 * u);
  ctx.fillStyle = '#a87e34';
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 236, 180, 0.5)';
  ctx.fillRect(-24 * u, 42 * u, 48 * u, 1.5 * u);
  ctx.beginPath();
  ctx.arc(0, 54 * u, 4.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#6a4c1c';
  ctx.fill();
  ctx.restore();

  if (tt > 0 && tt < DING_T) {
    const k = tt / DING_T;
    ctx.strokeStyle = '#f2c063';
    ctx.lineWidth = 2.5 * u;
    ctx.globalAlpha = (1 - k) * 0.55;
    for (const [a0, a1, f] of [
      [-2.6, -1.6, 1],
      [-1.0, -0.2, 1],
      [-2.6, -1.6, 0.62],
      [-1.0, -0.2, 0.62],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, (20 + 85 * k) * u * f, a0, a1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawBoard(t) {
  const u = U;
  const b = board;
  const sg = ctx.createLinearGradient(b.x - 46 * u, 0, b.x, 0);
  sg.addColorStop(0, 'rgba(16, 10, 5, 0)');
  sg.addColorStop(1, 'rgba(16, 10, 5, 0.32)');
  ctx.fillStyle = sg;
  ctx.fillRect(b.x - 46 * u, b.y, 46 * u, b.h);

  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 14 * u);
  ctx.fillStyle = '#4b2c19';
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const g of grain) {
    ctx.strokeStyle = `rgba(28, 15, 7, ${g.a})`;
    ctx.lineWidth = g.w * u;
    ctx.beginPath();
    ctx.moveTo(b.x + g.x, b.y);
    ctx.quadraticCurveTo(b.x + g.x + 8 * u, b.y + b.h * 0.5, b.x + g.x, b.y + b.h);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 14 * u);
  ctx.strokeStyle = '#c99b45';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(b.x + 8 * u, b.y + 8 * u, b.w - 16 * u, b.h - 16 * u, 10 * u);
  ctx.strokeStyle = 'rgba(240, 211, 138, 0.25)';
  ctx.lineWidth = 1 * u;
  ctx.stroke();

  ctx.letterSpacing = `${2.5 * u}px`;
  ctx.font = `600 ${12.5 * u}px Inter, sans-serif`;
  ctx.fillStyle = 'rgba(240, 228, 200, 0.66)';
  ctx.fillText('SERVICE BOARD', b.x + 26 * u, b.y + 50 * u);
  ctx.letterSpacing = '0px';
  ctx.font = `700 ${15 * u}px Inter, sans-serif`;
  ctx.fillStyle = '#e8b54a';
  ctx.textAlign = 'right';
  ctx.fillText(`RUNG ${countRung(t)}/0${BELLS}`, b.x + b.w - 26 * u, b.y + 51 * u);
  ctx.textAlign = 'left';

  const st = t < 0 ? 0 : t < PASS_END - 0.02 ? 1 : 2;
  ctx.beginPath();
  ctx.roundRect(b.x + 26 * u, b.y + 64 * u, b.w - 52 * u, 30 * u, 8 * u);
  ctx.fillStyle = '#2b1a0d';
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 155, 69, 0.5)';
  ctx.lineWidth = 1 * u;
  ctx.stroke();
  if (st > 0) {
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(b.x + 48 * u, b.y + 79 * u, 9 * u, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb84d';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.beginPath();
  ctx.arc(b.x + 48 * u, b.y + 79 * u, 5 * u, 0, Math.PI * 2);
  ctx.fillStyle = st === 0 ? '#54432c' : '#ffb84d';
  ctx.fill();
  ctx.letterSpacing = `${2 * u}px`;
  ctx.font = `700 ${12 * u}px Inter, sans-serif`;
  ctx.fillStyle = st === 0 ? 'rgba(240, 228, 200, 0.55)' : '#ffcf7d';
  ctx.fillText(['STANDBY', 'RINGING', 'ANSWERED'][st], b.x + 64 * u, b.y + 83 * u);
  ctx.letterSpacing = '0px';

  for (let i = 0; i < BELLS; i++) {
    const s = RING_DELAY + i * BELL_STRIDE;
    const cy = b.y + 118 * u + board.rowH * (i + 0.5);
    drawTag(i, cy);
    drawTile(i, t, s, cy);
    drawBell(i, t, s, cy);
  }
}

function render(now) {
  const t = clickAt === null ? -1 : (now - clickAt) / 1000;
  if (t >= PASS_END) {
    drawPage(PAGES.b);
  } else {
    drawPage(PAGES.a);
    if (t >= 0) {
      for (let i = 0; i < BELLS; i++) {
        let p = bandP(t, RING_DELAY + i * BELL_STRIDE);
        // an edge still decelerating near the right side snaps shut instead of
        // leaving a sliver cut by the frame edge
        if (p > 0 && p < 1 && p * W > W - 16 * U) p = 1;
        if (p > 0) {
          const top = BAND_TOPS[i] * U;
          const bot = i < BELLS - 1 ? BAND_TOPS[i + 1] * U : H;
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, top, Math.max(1, p * W), bot - top + (i < BELLS - 1 ? 1 : 0));
          ctx.clip();
          drawPage(PAGES.b);
          ctx.restore();
          if (p < 1) drawEdge(p * W, top, bot - top);
        }
      }
    }
  }
  drawBoard(t);
}

let clickAt = null;
document.querySelector('[data-ring]').addEventListener('click', () => {
  clickAt = performance.now();
});
document.querySelector('[data-reset]').addEventListener('click', () => {
  clickAt = null;
});

window.addEventListener('resize', layout);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
