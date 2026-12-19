/**
 * Sun-bleach poster. A shop-window poster endures a summer: a warm light band drifts across
 * the glass while ultraviolet lifts the ink in blotchy patches — fastest in the fields
 * around the display type — until only ghost letters remain on the tanned stock. The poster
 * is composed from static ink layers plus a fixed blotch mask, so each frame is a pure
 * function of the clock, which latches when the page's fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRESH_UNTIL = 1.6; // seconds the poster stays fresh before bleaching begins
const FADE_TIME = 1.8;   // seconds the bleaching takes
const INK_GHOST = 0.18;  // share of display ink that survives as the ghost
const STOCK_TAN = 0.55;  // how far the stock yellows by the end of the summer
const BEAM_FROM = 0.16;  // beam start position across the glass, share of its width
const BEAM_TO = 0.72;    // beam end position
const BEAM_SPAN = 0.22;  // beam width, share of the glass width
const PW = 344;          // poster design width
const PH = 475;          // poster design height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const season = document.querySelector('[data-season]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const smooth = (p) => {
  const c = Math.max(0, Math.min(1, p));
  return c * c * (3 - 2 * c);
};
function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const A = hexRgb(a);
  const B = hexRgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)}, ${Math.round(A[1] + (B[1] - A[1]) * t)}, ${Math.round(A[2] + (B[2] - A[2]) * t)})`;
}

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Static ink layers and masks, in poster design space.
const inkMain = mk(PW, PH);
const inkDisplay = mk(PW, PH);
const blotch = mk(PW, PH);
const tint = mk(PW, PH);
{
  let c = inkMain.getContext('2d');
  c.strokeStyle = '#b5402c';
  c.lineWidth = 3;
  c.strokeRect(12, 12, 320, 451);
  c.lineWidth = 1.2;
  c.strokeRect(20, 20, 304, 435);
  c.fillStyle = '#2e2b26';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.letterSpacing = '3px';
  c.font = '600 15px Inter, sans-serif';
  c.fillText('STONE FRUIT CO.', 172, 58);
  c.letterSpacing = '2px';
  c.font = '500 11px Inter, sans-serif';
  c.fillText('ROADSIDE STAND · EST. 1962', 172, 82);
  c.letterSpacing = '0px';
  // peach
  c.fillStyle = '#e8a13c';
  c.beginPath();
  c.arc(172, 300, 62, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#c97f2c';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(150, 300, 62, -0.5, 0.5);
  c.stroke();
  c.beginPath();
  c.arc(172, 300, 46, 1.1, 2.0);
  c.stroke();
  c.fillStyle = 'rgba(255, 244, 214, 0.45)';
  c.beginPath();
  c.arc(150, 282, 16, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#5d7a3a';
  c.save();
  c.translate(186, 240);
  c.rotate(-0.5);
  c.beginPath();
  c.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.strokeStyle = '#7a5a30';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(172, 240);
  c.quadraticCurveTo(176, 226, 186, 234);
  c.stroke();
  // price line and foot
  c.fillStyle = '#2e2b26';
  c.font = '700 26px Inter, sans-serif';
  c.fillText('2 LB — $5', 172, 396);
  c.strokeStyle = '#b5402c';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(60, 412);
  c.lineTo(284, 412);
  c.stroke();
  c.letterSpacing = '2px';
  c.font = '500 11px Inter, sans-serif';
  c.fillText('PICK YOUR OWN · JULY THRU AUGUST', 172, 436);
  c.letterSpacing = '0px';

  c = inkDisplay.getContext('2d');
  c.textAlign = 'center';
  c.font = '800 62px "Mona Sans", sans-serif';
  c.fillStyle = 'rgba(126, 45, 28, 0.6)';
  c.fillText('PEACHES', 174, 200);
  c.fillStyle = '#c2472e';
  c.fillText('PEACHES', 171, 196);

  // blotch mask: an alpha mask (transparent canvas), white alpha where the ink lifts
  c = blotch.getContext('2d');
  const wblob = (x, y, r, inner) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  for (let i = 0; i < 9; i++) {
    const y = i % 2 ? 40 + rnd() * 90 : 240 + rnd() * 190;
    wblob(20 + rnd() * 304, y, 26 + rnd() * 60, 'rgba(255, 255, 255, 0.95)');
  }
  for (let i = 0; i < 7; i++) {
    wblob(rnd() * PW, rnd() * PH, 30 + rnd() * 70, 'rgba(255, 255, 255, 0.8)');
  }

  // tan tint: yellowing patches on the stock
  c = tint.getContext('2d');
  const tblob = (x, y, r) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(196, 156, 64, 0.5)');
    g.addColorStop(1, 'rgba(196, 156, 64, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  for (let i = 0; i < 12; i++) {
    tblob(rnd() * PW, rnd() * PH, 40 + rnd() * 80);
  }
}

const poster = mk(PW, PH);
const pctx = poster.getContext('2d');
// the ink is faded on its own transparent layer so the cuts never touch the stock
const inkC = mk(PW, PH);
const ictx = inkC.getContext('2d');

function composePoster(age) {
  const fd = smooth(age);
  const fdisp = Math.pow(smooth(age), 1.15);
  const ghost = 1 - (1 - INK_GHOST) * fdisp;
  // fade the ink: patchy lift of the supporting ink, slower ghosting of the display type
  ictx.globalCompositeOperation = 'source-over';
  ictx.globalAlpha = 1;
  ictx.clearRect(0, 0, PW, PH);
  ictx.drawImage(inkMain, 0, 0);
  ictx.globalCompositeOperation = 'destination-out';
  ictx.globalAlpha = 0.97 * fd;
  ictx.drawImage(blotch, 0, 0);
  ictx.globalCompositeOperation = 'source-over';
  ictx.globalAlpha = 1;
  ictx.drawImage(inkDisplay, 0, 0);
  ictx.globalCompositeOperation = 'destination-out';
  ictx.globalAlpha = 1 - ghost;
  ictx.fillRect(0, 0, PW, PH);
  ictx.globalAlpha = 0.35 * (1 - ghost);
  ictx.drawImage(blotch, 0, 0);
  // stock, tan patches, faded ink, toasted edges
  pctx.globalCompositeOperation = 'source-over';
  pctx.globalAlpha = 1;
  pctx.fillStyle = mix('#f8f1de', '#d9bd8a', STOCK_TAN * age);
  pctx.fillRect(0, 0, PW, PH);
  pctx.globalAlpha = 0.5 * age;
  pctx.drawImage(tint, 0, 0);
  pctx.globalAlpha = 1;
  pctx.drawImage(inkC, 0, 0);
  pctx.globalCompositeOperation = 'source-atop';
  const eg = pctx.createRadialGradient(172, 237, 150, 172, 237, 330);
  eg.addColorStop(0, 'rgba(122, 82, 26, 0)');
  eg.addColorStop(1, `rgba(122, 82, 26, ${(0.35 * age).toFixed(3)})`);
  pctx.fillStyle = eg;
  pctx.fillRect(0, 0, PW, PH);
  pctx.globalCompositeOperation = 'source-over';
}

let W = 1;
let H = 1;
let u = 1;
let win = { x: 0, y: 0, w: 1, h: 1 };
let px = 0;
let py = 0;
let pw = 1;
let ph = 1;

function layout() {
  W = Math.max(320, stage.clientWidth);
  H = Math.max(240, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.3, Math.min(W / 1280, H / 720));
  win = { x: W * 0.395, y: H * 0.083, w: W * 0.565, h: H * 0.833 };
  ph = Math.max(60, Math.min(win.h * 0.78, 470));
  pw = ph * (PW / PH);
  px = win.x + win.w / 2 - pw / 2;
  py = win.y + (win.h - ph) / 2;
}

function beamQuad(x, width, colour, alpha) {
  const slope = 0.32;
  const y0 = win.y;
  const y1 = win.y + win.h;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x + width, y0);
  ctx.lineTo(x + width + slope * win.h, y1);
  ctx.lineTo(x + slope * win.h, y1);
  ctx.closePath();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.globalAlpha = 1;
}

function render(now) {
  const t = t0 === null ? 0 : Math.max(0, (now - t0) / 1000);
  const age = Math.max(0, Math.min(1, (t - FRESH_UNTIL) / FADE_TIME));
  composePoster(age);

  // facade siding
  ctx.fillStyle = '#8a937b';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(35, 45, 30, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 40 * u; y < H; y += 44 * u) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  const lg = ctx.createLinearGradient(0, 0, W * 0.3, 0);
  lg.addColorStop(0, 'rgba(255, 252, 240, 0.10)');
  lg.addColorStop(1, 'rgba(255, 252, 240, 0)');
  ctx.fillStyle = lg;
  ctx.fillRect(0, 0, W * 0.3, H);

  // window casing and sill
  const cw = 26 * u;
  ctx.fillStyle = '#2a241c';
  ctx.fillRect(win.x - cw, win.y - cw, win.w + cw * 2, cw);
  ctx.fillRect(win.x - cw, win.y + win.h, win.w + cw * 2, cw);
  ctx.fillRect(win.x - cw, win.y - cw, cw, win.h + cw * 2);
  ctx.fillRect(win.x + win.w, win.y - cw, cw, win.h + cw * 2);
  ctx.strokeStyle = '#514435';
  ctx.lineWidth = 2;
  ctx.strokeRect(win.x, win.y, win.w, win.h);
  ctx.fillStyle = '#332b22';
  ctx.fillRect(win.x - 34 * u, win.y + win.h + cw, win.w + 68 * u, 20 * u);
  ctx.fillStyle = '#5a4c3a';
  ctx.fillRect(win.x - 34 * u, win.y + win.h + cw, win.w + 68 * u, 3);

  // interior behind the glass
  ctx.save();
  ctx.beginPath();
  ctx.rect(win.x, win.y, win.w, win.h);
  ctx.clip();
  const ig = ctx.createLinearGradient(0, win.y, 0, win.y + win.h);
  ig.addColorStop(0, '#251b12');
  ig.addColorStop(1, '#150e08');
  ctx.fillStyle = ig;
  ctx.fillRect(win.x, win.y, win.w, win.h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 1; i <= 3; i++) {
    ctx.fillRect(win.x + 14 * u, win.y + win.h * (0.16 + i * 0.2), win.w - 28 * u, 2 * u);
  }
  // poster shadow, then the poster
  ctx.fillStyle = 'rgba(8, 5, 2, 0.5)';
  ctx.fillRect(px + 12, py + 16, pw, ph);
  ctx.drawImage(poster, px, py, pw, ph);
  // tape corners
  for (const side of [0, 1]) {
    const tx = side ? px + pw - 22 : px + 22;
    ctx.save();
    ctx.translate(tx, py + 6);
    ctx.rotate(side ? 0.07 : -0.07);
    ctx.fillStyle = 'rgba(216, 198, 160, 0.85)';
    ctx.fillRect(-22, -8, 44, 16);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-22, -8, 44, 16);
    ctx.restore();
  }
  // the sun's band drifting across the glass for a summer
  const bp = Math.max(0, Math.min(1, (t - 0.5) / 3.0));
  const bx = win.x + win.w * (BEAM_FROM + (BEAM_TO - BEAM_FROM) * bp);
  const bw = win.w * BEAM_SPAN;
  ctx.globalCompositeOperation = 'screen';
  beamQuad(bx, bw, '#ffeec4', 0.16);
  beamQuad(bx + bw * 0.3, bw * 0.4, '#fff9e2', 0.12);
  ctx.globalCompositeOperation = 'overlay';
  beamQuad(bx, bw, '#ffdc96', 0.12);
  ctx.globalCompositeOperation = 'source-over';
  // static glass streaks
  beamQuad(win.x + win.w * 0.18, 30 * u, '#ffffff', 0.05);
  beamQuad(win.x + win.w * 0.62, 16 * u, '#ffffff', 0.05);
  ctx.restore();

  if (season) {
    const month = age <= 0 ? 'JUNE' : age < 0.8 ? 'JULY' : 'AUGUST';
    const hours = Math.round(210 + 650 * age);
    season.textContent = `${month} · ${hours} SUN HOURS SO FAR`;
  }
}

// The clock latches when the fonts are ready and a frame has painted, matching the gate.
let t0 = null;
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    requestAnimationFrame(() => {
      t0 = performance.now();
    });
  });
} else {
  t0 = performance.now();
}

window.addEventListener('resize', layout);
layout();
render(performance.now());
function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
