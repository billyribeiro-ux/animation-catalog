/**
 * Teleprompter glass scroll.
 *
 * One wall-clock loop drives everything. The script is wrapped once to the glass pane's
 * width, then drawn twice every frame: right-reading on the angled beamsplitter glass (the
 * feed the lens sees) and mirrored on the program monitor behind it (the raw feed). The
 * scroll runs at a fixed reading pace, rests on the closing paragraph, fades and restarts.
 * Every frame is a pure function of the clock, so it warms up and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCROLL_SECONDS = 9.0; // seconds for the whole script to pass the reading line
const HOLD = 4.0;           // seconds the closing paragraph rests before the fade
const FADE = 0.5;           // seconds the script fades before the loop restarts
const PANE_ROT = -12 * Math.PI / 180;
const SCRIPT = [
  'My fellow Americans — tonight I want to talk with you plainly.',
  'The state of our nation is strong, because we walked it together.',
  'We rebuilt our bridges and brought good work home.',
  'I ask Congress to finish the work: fair taxes, safe borders, an economy that rewards work.',
  'The promise of America is that every morning is a new chance.',
  'That promise belongs to all of us. God bless the United States.',
];
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lineOut = document.querySelector('[data-line]');
const totalOut = document.querySelector('[data-total]');
const takeOut = document.querySelector('[data-take]');
const timeOut = document.querySelector('[data-time]');

const LOOP = SCROLL_SECONDS + HOLD + FADE;
let W = 2, H = 2, u = 1;
let started = false;
let t0 = 0;
let lines = [];       // { text, afterPara }
let paraOff = [];     // extra leading after paragraph ends
let lh = 42, padU = 34, scrollRange = 0, contentH = 0, readingLocal = 0;
let bgGrad = null, paneGrad = null;
let currentLine = 1;
let lastLineTxt = '', lastTimeTxt = '', lastTakeTxt = '';
const pane = { x: 0, y: 0, w: 0, h: 0 };
const mon = { x: 0, y: 0, w: 0, h: 0 };

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = W;
  canvas.height = H;
  u = Math.max(0.7, Math.min(1.35, Math.min(W / 1280, H / 720)));

  pane.w = 450 * u;
  pane.h = 430 * u;
  pane.x = W * 0.36 - pane.w / 2;
  pane.y = H * 0.47 - pane.h / 2;
  mon.w = Math.min(0.34 * W, 470 * u);
  mon.h = 0.36 * H;
  mon.x = W * 0.615;
  mon.y = H * 0.5;

  padU = 34 * u;
  lh = 42 * u;
  ctx.font = `400 ${Math.round(29 * u)}px "Lora Var"`;
  lines = [];
  for (const para of SCRIPT) {
    const words = para.split(' ');
    let cur = '';
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && ctx.measureText(next).width > pane.w - padU * 2) {
        lines.push({ text: cur, afterPara: false });
        cur = word;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push({ text: cur, afterPara: true });
  }
  paraOff = [0];
  for (let i = 1; i < lines.length; i++) {
    paraOff[i] = paraOff[i - 1] + (lines[i - 1].afterPara ? 11 * u : 0);
  }
  contentH = lines.length * lh + paraOff[lines.length - 1];
  readingLocal = 56 * u;
  const firstY = -pane.h / 2 + padU;
  const startY = firstY + (lines.length - 1) * lh + paraOff[lines.length - 1];
  scrollRange = Math.max(0, startY - (readingLocal - lh * 0.55));

  bgGrad = ctx.createRadialGradient(W * 0.36, H * 0.4, 40, W * 0.36, H * 0.4, Math.max(W, H) * 0.9);
  bgGrad.addColorStop(0, '#15253e');
  bgGrad.addColorStop(0.55, '#0a1220');
  bgGrad.addColorStop(1, '#05080f');
  paneGrad = ctx.createLinearGradient(pane.x, pane.y, pane.x + pane.w, pane.y + pane.h);
  paneGrad.addColorStop(0.08, 'rgba(255, 255, 255, 0.09)');
  paneGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0)');
  paneGrad.addColorStop(0.62, 'rgba(180, 210, 240, 0.05)');
  paneGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0)');

  totalOut.textContent = String(lines.length).padStart(2, '0');
}

function drawLine(text, x, y, a, ink, glow) {
  ctx.globalAlpha = a * 0.15;
  ctx.fillStyle = glow;
  ctx.fillText(text, x + 1.6, y + 1.6);
  ctx.globalAlpha = a;
  ctx.fillStyle = ink;
  ctx.fillText(text, x, y);
}

function drawGlass(time, scroll, fade) {
  const pad = padU;
  ctx.save();
  ctx.translate(pane.x + pane.w / 2, pane.y + pane.h / 2);
  ctx.rotate(PANE_ROT);

  // prompter housing
  ctx.beginPath();
  ctx.roundRect(-pane.w / 2 - 16 * u, -pane.h / 2 - 16 * u, pane.w + 32 * u, pane.h + 32 * u, 14 * u);
  ctx.fillStyle = '#0a1220';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 190, 230, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // glass surface
  ctx.beginPath();
  ctx.roundRect(-pane.w / 2, -pane.h / 2, pane.w, pane.h, 8 * u);
  ctx.fillStyle = 'rgba(168, 202, 238, 0.1)';
  ctx.fill();
  ctx.save();
  ctx.clip();

  // the script, right-reading, climbing at reading pace
  ctx.font = `400 ${Math.round(29 * u)}px "Lora Var"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const startX = -pane.w / 2 + pad;
  const firstY = -pane.h / 2 + pad;
  const edge = pane.h / 2 - pad * 0.7;
  let bestDist = 1e9;
  let currentY = readingLocal;
  for (let i = 0; i < lines.length; i++) {
    const y = firstY + i * lh + paraOff[i] - scroll;
    if (y < -edge - lh || y > edge + lh) continue;
    const aIn = Math.max(0, Math.min(1, (y + edge) / (lh * 1.15)));
    const aOut = Math.max(0, Math.min(1, (edge - y) / (lh * 1.15)));
    const read = y < readingLocal - lh * 0.4 ? 0.62 : 1;
    const a = aIn * aOut * read * fade;
    const dist = Math.abs(y - readingLocal);
    if (dist < bestDist) {
      bestDist = dist;
      currentLine = i + 1;
      currentY = y;
    }
    if (a > 0.01) drawLine(lines[i].text, startX, y, a, '#f3ead9', '#ffdca6');
  }

  // reading line + caret, seated just under the line being read so the letters never cross it
  ctx.globalAlpha = 0.9 * fade;
  ctx.fillStyle = '#d4a94e';
  const ry = currentY + 10 * u;
  ctx.fillRect(-pane.w / 2 + pad * 0.5, ry, pane.w - pad, 1.6 * u);
  ctx.beginPath();
  ctx.moveTo(-pane.w / 2 + pad * 0.5, ry - 5 * u);
  ctx.lineTo(-pane.w / 2 + pad * 0.5, ry + 8 * u);
  ctx.lineTo(-pane.w / 2 + pad * 0.5 + 7 * u, ry + 0.8 * u);
  ctx.closePath();
  ctx.fill();

  // sheen on the glass
  ctx.globalAlpha = 1;
  ctx.fillStyle = paneGrad;
  ctx.fillRect(-pane.w / 2, -pane.h / 2, pane.w, pane.h);
  ctx.restore();

  // glass edge and top glint
  ctx.strokeStyle = 'rgba(205, 230, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-pane.w / 2, -pane.h / 2, pane.w, pane.h, 8 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-pane.w / 2 + 12 * u, -pane.h / 2 + 1);
  ctx.lineTo(pane.w / 2 - 44 * u, -pane.h / 2 + 1);
  ctx.stroke();
  ctx.restore();
}

function drawMonitor(scroll, fade) {
  const { x: mx, y: my, w: mw, h: mh } = mon;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 12 * u);
  ctx.fillStyle = '#0a101b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const inset = 13 * u;
  const sx = mx + inset, sy = my + inset, sw = mw - inset * 2, sh = mh - inset * 2;
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 7 * u);
  ctx.fillStyle = '#0d1626';
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 7 * u);
  ctx.clip();

  // the raw feed, mirrored, climbing in step with the reflection
  ctx.save();
  ctx.translate(sx + sw / 2, sy + sh / 2);
  ctx.scale(-1, 1);
  ctx.font = `400 ${Math.round(29 * u)}px "Lora Var"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const pad2 = 26 * u;
  const edge2 = sh / 2 - pad2 * 0.5;
  const firstY = -sh / 2 + pad2;
  for (let i = 0; i < lines.length; i++) {
    const y = firstY + i * lh + paraOff[i] - scroll;
    if (y < -edge2 - lh || y > edge2 + lh) continue;
    const aIn = Math.max(0, Math.min(1, (y + edge2) / (lh * 1.2)));
    const aOut = Math.max(0, Math.min(1, (edge2 - y) / (lh * 1.2)));
    const a = aIn * aOut * (y < -lh * 0.2 ? 0.6 : 1) * fade;
    if (a > 0.01) drawLine(lines[i].text, -sw / 2 + pad2, y, a, '#9db1cd', '#8fb4de');
  }
  ctx.restore();

  // screen shading and hood shadow
  const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
  g.addColorStop(0, 'rgba(6, 10, 18, 0.5)');
  g.addColorStop(0.2, 'rgba(6, 10, 18, 0)');
  g.addColorStop(0.75, 'rgba(6, 10, 18, 0)');
  g.addColorStop(1, 'rgba(6, 10, 18, 0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(sx, sy, sw, sh);
  ctx.fillStyle = 'rgba(4, 8, 15, 0.55)';
  ctx.fillRect(sx, sy, sw, 16 * u);
  ctx.restore();

  ctx.fillStyle = '#0a101b';
  ctx.fillRect(mx + mw * 0.42, my + mh, mw * 0.16, 9 * u);
}

function drawScene(now) {
  const elapsed = (now - t0) / 1000;
  const time = elapsed % LOOP;
  const fade = Math.min(1, (LOOP - time) / FADE);
  const scroll = Math.min(1, time / SCROLL_SECONDS) * scrollRange;

  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  drawMonitor(scroll, fade);
  drawGlass(time, scroll, fade);
  ctx.globalAlpha = 1;

  const lineTxt = String(Math.min(currentLine, lines.length)).padStart(2, '0');
  if (lineTxt !== lastLineTxt) {
    lineOut.textContent = lineTxt;
    lastLineTxt = lineTxt;
  }
  const takeTxt = String(Math.floor(elapsed / LOOP) + 1);
  if (takeTxt !== lastTakeTxt) {
    takeOut.textContent = takeTxt;
    lastTakeTxt = takeTxt;
  }
  const s = Math.max(0, Math.floor(elapsed));
  const timeTxt = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  if (timeTxt !== lastTimeTxt) {
    timeOut.textContent = timeTxt;
    lastTimeTxt = timeTxt;
  }
}

function drawIdle() {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
}

function frame(now) {
  if (started) drawScene(now);
  else drawIdle();
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
document.fonts.load(`400 30px "Lora Var"`).then(() => {
  layout();
  t0 = performance.now();
  started = true;
});
new ResizeObserver(() => layout()).observe(hero);
