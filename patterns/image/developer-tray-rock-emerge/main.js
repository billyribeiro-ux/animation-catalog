/**
 * Developer tray: a print develops while you rock it.
 *
 * The print lies face-down in amber developer. Dragging rocks the tray, the print rolls over,
 * and as it turns the image swims up through the developer — density arriving with the roll,
 * the amber clearing from its face. Emulsion swirls drift through the bath the whole time.
 * The rock and the development are solved live from the pointer, so they ride the drag.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NEED_PX = 320; // drag distance for the full roll and development
const TILT_MAX = 5; // degrees the tray rocks at mid-drag
const FLIP_START = 0.02; // roll progress where the print starts to turn over
const FLIP_END = 0.42; // roll progress where it is face-up
const DEV_START = 0.18; // roll progress where development begins
const DEV_END = 0.98; // roll progress where the print is fully out
const SWIRLS = 7; // emulsion swirls in the bath
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('.tray-scene');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const devOut = document.querySelector('[data-dev]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let cw = 1;
let ch = 1;
function size() {
  cw = Math.max(1, scene.clientWidth);
  ch = Math.max(1, scene.clientHeight);
  canvas.width = Math.round(cw * DPR);
  canvas.height = Math.round(ch * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(size).observe(scene);
size();

const smooth = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

const image = new Image();
let imageReady = false;
image.onload = () => {
  imageReady = true;
};
image.src = '/assets/depth-color.jpg';

let p = 0; // roll progress, 0 face-down blank to 1 face-up fully developed
let pressing = false;
let startX = 0;
scene.addEventListener('pointerdown', (e) => {
  pressing = true;
  startX = e.clientX - p * NEED_PX;
  try {
    scene.setPointerCapture(e.pointerId);
  } catch (err) {
    /* the drag still works without capture */
  }
});
scene.addEventListener('pointermove', (e) => {
  if (!pressing) return;
  p = Math.max(0, Math.min(1, (e.clientX - startX) / NEED_PX));
});
const lift = () => {
  pressing = false;
};
scene.addEventListener('pointerup', lift);
scene.addEventListener('pointercancel', lift);

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function draw(now) {
  const w = cw;
  const h = ch;
  const dev = smooth((p - DEV_START) / (DEV_END - DEV_START));
  const tilt = Math.sin(p * Math.PI) * (TILT_MAX * Math.PI) / 180;

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(tilt);
  ctx.translate(-w / 2, -h / 2);

  // tray body
  roundRect(2, 2, w - 4, h - 4, 26);
  ctx.fillStyle = '#1c0e0a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRect(7, 7, w - 14, h - 14, 20);
  ctx.strokeStyle = 'rgba(255, 190, 150, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // developer bath
  const m = Math.round(w * 0.032);
  const fx = m;
  const fy = m;
  const fw = w - m * 2;
  const fh = h - m * 2;
  const fluid = ctx.createLinearGradient(0, fy, 0, fy + fh);
  fluid.addColorStop(0, '#c97a24');
  fluid.addColorStop(0.5, '#a4541a');
  fluid.addColorStop(1, '#6d3009');
  ctx.fillStyle = fluid;
  ctx.fillRect(fx, fy, fw, fh);

  drawPrint(dev);

  // fluid in front of the print, so it reads submerged
  ctx.fillStyle = 'rgba(164, 84, 26, 0.2)';
  ctx.fillRect(fx, fy, fw, fh);
  ctx.fillStyle = 'rgba(255, 206, 150, 0.3)';
  ctx.fillRect(fx, fy, fw, Math.max(6, h * 0.018));
  ctx.fillStyle = 'rgba(60, 24, 8, 0.35)';
  ctx.fillRect(fx, fy + h * 0.018, fw, 3);

  drawSwirls(now, dev);
  drawSafelight();
  ctx.restore();

  devOut.textContent = `DEVELOPMENT ${String(Math.round(dev * 100)).padStart(3, '0')}%`;
}

function drawPrint(dev) {
  const w = cw;
  const h = ch;
  const sx = -1 + 2 * smooth((p - FLIP_START) / (FLIP_END - FLIP_START));
  const printW = w * 0.44;
  const printH = h * 0.66;
  const cxp = w * (0.46 + p * 0.1);
  const cyp = h * 0.54;
  ctx.save();
  ctx.translate(cxp, cyp);
  ctx.rotate(Math.sin(p * Math.PI) * 0.05);
  ctx.scale(sx, 1);
  ctx.shadowColor = 'rgba(20, 6, 2, 0.5)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#f1e9d9';
  ctx.fillRect(-printW / 2, -printH / 2, printW, printH);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const inset = printW * 0.055;
  const ix = -printW / 2 + inset;
  const iy = -printH / 2 + inset;
  const iw = printW - inset * 2;
  const ih = printH * 0.82 - inset;

  if (sx > 0) {
    // face up: the image swims up through the developer
    ctx.fillStyle = '#e3d3b4';
    ctx.fillRect(ix, iy, iw, ih);
    if (imageReady && dev > 0.01) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ix, iy, iw, ih);
      ctx.clip();
      const ar = image.width / image.height;
      let dw = iw;
      let dh = iw / ar;
      if (dh < ih) {
        dh = ih;
        dw = ih * ar;
      }
      ctx.globalAlpha = dev;
      ctx.drawImage(image, ix + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(150, 74, 20, ${(1 - dev) * 0.6})`;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.restore();
    }
  } else {
    // face down: blank paper back with a paper sheen
    ctx.fillStyle = '#e6dcc8';
    ctx.fillRect(ix, iy, iw, ih);
    const sheen = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    sheen.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(ix, iy, iw, ih);
  }

  // border strip with registration chips
  const stripY = -printH / 2 + printH * 0.9;
  const stripH = printH * 0.055;
  ctx.fillStyle = '#d9cdb6';
  ctx.fillRect(ix, stripY, iw, stripH);
  const chips = ['#b4562a', '#7c8a3c', '#37506e', '#2c2620'];
  chips.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(ix + 8 + i * (stripH + 5), stripY + stripH * 0.2, stripH * 0.6, stripH * 0.6);
  });
  ctx.restore();
}

function drawSwirls(now, dev) {
  const m = Math.round(cw * 0.032);
  const fh = ch - m * 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(m, m, cw - m * 2, fh);
  ctx.clip();
  for (let k = 0; k < SWIRLS; k++) {
    const speed = 0.00005 + 0.00004 * (k % 3);
    const raw = (k * 0.137 + 0.08) + now * speed * (k % 2 ? 1 : -1);
    const u = ((raw % 1) + 1) % 1;
    const x = m + (cw - m * 2) * (0.1 + 0.8 * u);
    const y = m + fh * (0.3 + 0.42 * Math.sin(now * 0.0005 + k * 1.7));
    const r = fh * (0.08 + 0.05 * (k % 4));
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.08 + 0.1 * (1 - dev);
    g.addColorStop(0, `rgba(244, 214, 170, ${a})`);
    g.addColorStop(1, 'rgba(244, 214, 170, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

function drawSafelight() {
  const w = cw;
  const h = ch;
  const g = ctx.createRadialGradient(w * 0.85, h * 0.05, 0, w * 0.85, h * 0.05, w * 0.5);
  g.addColorStop(0, 'rgba(255, 72, 40, 0.16)');
  g.addColorStop(1, 'rgba(255, 72, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w * 0.62, h * 0.3);
  ctx.rotate(-0.32);
  ctx.fillStyle = 'rgba(255, 130, 95, 0.06)';
  ctx.fillRect(-12, -h, 24, h * 2);
  ctx.restore();
}

function frame(now) {
  requestAnimationFrame(frame);
  draw(now);
}
requestAnimationFrame(frame);
