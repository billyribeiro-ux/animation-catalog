/**
 * Blueprint drafting annotations.
 *
 * A technical plate of a flanged fitting drafts itself as a pure function of the clock:
 * the frame strokes in, centrelines rule the axes, outlines strike in one by one, bolt
 * circles sweep, dimension lines run out to their arrows before their numbers type on,
 * callout bubbles pop and label themselves, hatching fills the section, the title block
 * types its rows and an APPROVED stamp slams down. The plate then fades and redraws.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WARMUP = 1.2; // seconds of drafting already on the sheet when the page opens
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const LINE = 'rgba(226, 238, 252, 0.92)';
const FAINT = 'rgba(226, 238, 252, 0.55)';
const DIM_COLOR = '#ffd98f';
const BG_PAGE = '#10365c';
const BG_SHEET = '#154271';
// Schedule, in seconds of drafting time.
const T = {
  frame: 0.0, frameDur: 0.5,
  centre: 0.4, centreDur: 0.65,
  outline: 1.0, outlineStep: 0.07, outlineDur: 0.13,
  bolts: 2.9, boltStep: 0.06, boltDur: 0.3,
  dims: 3.7, dimStep: 0.38, dimDur: 1.1,
  callout: 5.3, calloutStep: 0.42, calloutDur: 1.0,
  hatch: 6.7, hatchDur: 0.8,
  title: 7.4, titleStep: 0.3, titleDur: 0.42,
  stamp: 9.1,
  holdEnd: 11.0, fade: 0.7,
  LOOP: 11.7,
};
const STAGES = [
  ['frame', 0], ['centreline', 0.4], ['outlines', 1.0], ['bolt circles', 2.9],
  ['dimensions', 3.7], ['callouts', 5.3], ['hatching', 6.7], ['title block', 7.4],
  ['approved', 9.1],
];
// ----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let sheet = { x: 0, y: 0, w: 100, h: 100 };
let gridCanvas = null;
let lastStage = '';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const typed = (str, k) => str.slice(0, Math.max(0, Math.ceil(str.length * k)));

// --- The drawing schedule, in sheet units centred on the fitting ------------------------------
const ELS = [];
const line = (x1, y1, x2, y2, start, dur, dash = false) => ELS.push({ k: 'line', x1, y1, x2, y2, start, dur, dash });
const circle = (cx, cy, r, start, dur, ry = r) => ELS.push({ k: 'circle', cx, cy, r, ry, start, dur });
const dimH = (y, x1, x2, extFrom, start, dur, label) => ELS.push({ k: 'dimH', y, x1, x2, extFrom, start, dur, label });
const dimV = (x, y1, y2, extFrom, start, dur, label) => ELS.push({ k: 'dimV', x, y1, y2, extFrom, start, dur, label });
const callout = (letter, px, py, ex, ey, label, start, dur) => ELS.push({ k: 'callout', letter, px, py, ex, ey, label, start, dur });

let step = T.outline;
const nextOutline = (fn) => { fn(step, T.outlineDur); step += T.outlineStep; };

// Centrelines, dash-dot.
line(-190, 0, 190, 0, T.centre, T.centreDur, true);
line(0, 108, 0, -196, T.centre + 0.12, T.centreDur, true);

// Left flange, right flange, barrel, stem, bonnet, handwheel.
nextOutline((s, d) => line(-150, -92, -108, -92, s, d));
nextOutline((s, d) => line(-150, 92, -108, 92, s, d));
nextOutline((s, d) => line(-150, -92, -150, 92, s, d));
nextOutline((s, d) => line(-108, -92, -108, 92, s, d));
nextOutline((s, d) => line(108, -92, 150, -92, s, d));
nextOutline((s, d) => line(108, 92, 150, 92, s, d));
nextOutline((s, d) => line(150, -92, 150, 92, s, d));
nextOutline((s, d) => line(108, -92, 108, 92, s, d));
nextOutline((s, d) => line(-108, -58, 108, -58, s, d));
nextOutline((s, d) => line(-108, 58, 108, 58, s, d));
nextOutline((s, d) => line(-16, -58, -16, -128, s, d));
nextOutline((s, d) => line(16, -58, 16, -128, s, d));
nextOutline((s, d) => line(-16, -128, 16, -128, s, d));
nextOutline((s, d) => line(-34, -128, -34, -150, s, d));
nextOutline((s, d) => line(34, -128, 34, -150, s, d));
nextOutline((s, d) => line(-34, -150, 34, -150, s, d));
nextOutline((s, d) => circle(0, -164, 72, s, d + 0.12, 14));
nextOutline((s, d) => circle(0, -164, 12, s, d, 7));
nextOutline((s, d) => line(0, -164, -46, -171, s, d));
nextOutline((s, d) => line(0, -164, 46, -171, s, d));
nextOutline((s, d) => line(0, -164, 0, -150, s, d));

// Bolt holes: eight circles, alternating flanges.
let boltStep = T.bolts;
for (const yBolt of [-70, -30, 30, 70]) {
  circle(-129, yBolt, 8, boltStep, T.boltDur);
  circle(129, yBolt, 8, boltStep + T.boltStep, T.boltDur);
  boltStep += T.boltStep * 2;
}

// Dimensions: overall width, overall height, barrel diameter.
dimH(128, -150, 150, 96, T.dims, T.dimDur, '280');
dimV(-206, -178, 92, -154, T.dims + T.dimStep, T.dimDur, '270');
dimH(-80, -108, 108, -58, T.dims + T.dimStep * 2, T.dimDur, 'Ø116');

// Callouts.
callout('A', -129, 44, -252, -128, 'INLET FLANGE', T.callout, T.calloutDur);
callout('B', 18, -92, 256, -176, 'STEM SEAL', T.callout + T.calloutStep, T.calloutDur);
callout('C', 92, 62, 260, 104, 'BARREL — CS STEEL', T.callout + T.calloutStep * 2, T.calloutDur);

// Section hatching over both flanges.
ELS.push({ k: 'hatch', rects: [[-150, -92, 42, 184], [108, -92, 42, 184]], start: T.hatch, dur: T.hatchDur });

// Title block rows.
ELS.push({
  k: 'title',
  head: 'ORR & HALE — WORKS',
  rows: ['REDUCER FITTING B-45', 'FRONT ELEVATION · SCALE 1:2', 'DRAWN W. ORR · CHK M. HALE', 'PLATE 07 · REV C · SHEET 1/1'],
  start: T.title, step: T.titleStep, dur: T.titleDur,
});
// ----------------------------------------------------------------------------------------------

function layout() {
  width = Math.max(1, canvas.clientWidth);
  height = Math.max(1, canvas.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sheetW = Math.min(880, width * 0.56);
  const sheetH = Math.min(640, height * 0.8);
  sheet = { x: width * 0.66 - sheetW / 2, y: height / 2 - sheetH / 2, w: sheetW, h: sheetH };

  // Faint plotting grid, rendered once to an offscreen sheet-sized canvas.
  gridCanvas = document.createElement('canvas');
  gridCanvas.width = Math.max(1, Math.round(sheetW * DPR));
  gridCanvas.height = Math.max(1, Math.round(sheetH * DPR));
  const gctx = gridCanvas.getContext('2d');
  gctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gctx.fillStyle = BG_SHEET;
  gctx.fillRect(0, 0, sheetW, sheetH);
  const spacing = sheetW / 30;
  gctx.fillStyle = 'rgba(226, 238, 252, 0.08)';
  for (let gx = spacing; gx < sheetW; gx += spacing) {
    for (let gy = spacing; gy < sheetH; gy += spacing) {
      gctx.fillRect(gx, gy, 1.4, 1.4);
    }
  }
}

const seg = (x1, y1, x2, y2, k) => {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k);
  ctx.stroke();
};
const arrow = (x, y, dir) => {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dir * 9, y - 3.4);
  ctx.lineTo(x + dir * 9, y + 3.4);
  ctx.closePath();
  ctx.fill();
};
const arrowV = (x, y, dir) => {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 3.4, y + dir * 9);
  ctx.lineTo(x + 3.4, y + dir * 9);
  ctx.closePath();
  ctx.fill();
};
// A paper-coloured halo behind text so it reads where linework crosses underneath.
const textHalo = (str, x, y, align) => {
  const w = ctx.measureText(str).width;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.fillStyle = BG_SHEET;
  ctx.fillRect(x0 - 4, y - 12, w + 8, 16);
  ctx.fillText(str, x, y);
};

function drawElement(el, t) {
  const k = clamp01((t - el.start) / el.dur);
  if (k <= 0) return;

  if (el.k === 'line') {
    seg(el.x1, el.y1, el.x2, el.y2, k);
  } else if (el.k === 'circle') {
    ctx.beginPath();
    if (el.ry === el.r) {
      ctx.arc(el.cx, el.cy, el.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
    } else {
      ctx.save();
      ctx.translate(el.cx, el.cy);
      ctx.scale(1, el.ry / el.r);
      ctx.arc(0, 0, el.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      ctx.stroke();
      ctx.restore();
    }
  } else if (el.k === 'dimH') {
    const extK = clamp01(k / 0.3);
    const lineK = clamp01((k - 0.22) / 0.45);
    const headK = clamp01((k - 0.58) / 0.15);
    const textK = clamp01((k - 0.7) / 0.3);
    ctx.strokeStyle = FAINT;
    seg(el.x1, el.extFrom, el.x1, el.y + 8, extK);
    seg(el.x2, el.extFrom, el.x2, el.y + 8, extK);
    ctx.strokeStyle = DIM_COLOR;
    seg(el.x1, el.y, el.x2, el.y, lineK);
    if (headK > 0) {
      ctx.globalAlpha *= Math.min(1, headK * 2);
      ctx.fillStyle = DIM_COLOR;
      arrow(el.x1, el.y, -1);
      arrow(el.x2, el.y, 1);
      ctx.globalAlpha = drawState.alpha;
    }
    if (textK > 0) {
      const label = typed(el.label, textK);
      ctx.fillStyle = DIM_COLOR;
      ctx.font = `500 13px ${MONO}`;
      ctx.textAlign = 'center';
      textHalo(label, (el.x1 + el.x2) / 2, el.y - 7, 'center');
    }
  } else if (el.k === 'dimV') {
    const extK = clamp01(k / 0.3);
    const lineK = clamp01((k - 0.22) / 0.45);
    const headK = clamp01((k - 0.58) / 0.15);
    const textK = clamp01((k - 0.7) / 0.3);
    ctx.strokeStyle = FAINT;
    seg(el.extFrom, el.y1, el.x - 8, el.y1, extK);
    seg(el.extFrom, el.y2, el.x - 8, el.y2, extK);
    ctx.strokeStyle = DIM_COLOR;
    seg(el.x, el.y1, el.x, el.y2, lineK);
    if (headK > 0) {
      ctx.globalAlpha *= Math.min(1, headK * 2);
      ctx.fillStyle = DIM_COLOR;
      arrowV(el.x, el.y1, -1);
      arrowV(el.x, el.y2, 1);
      ctx.globalAlpha = drawState.alpha;
    }
    if (textK > 0) {
      const label = typed(el.label, textK);
      ctx.fillStyle = DIM_COLOR;
      ctx.font = `500 13px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.save();
      ctx.translate(el.x - 7, (el.y1 + el.y2) / 2);
      ctx.rotate(-Math.PI / 2);
      textHalo(label, 0, 0, 'center');
      ctx.restore();
    }
  } else if (el.k === 'callout') {
    const leadK = clamp01(k / 0.45);
    const bubbleK = clamp01((k - 0.38) / 0.32);
    const letterK = clamp01((k - 0.62) / 0.18);
    const textK = clamp01((k - 0.72) / 0.28);
    ctx.strokeStyle = FAINT;
    ctx.fillStyle = LINE;
    ctx.beginPath();
    ctx.arc(el.px, el.py, 2.4, 0, Math.PI * 2);
    ctx.fill();
    seg(el.px, el.py, el.px + (el.ex - el.px) * leadK, el.py + (el.ey - el.py) * leadK);
    if (bubbleK > 0) {
      ctx.beginPath();
      ctx.arc(el.ex, el.ey, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * bubbleK);
      ctx.stroke();
    }
    if (letterK > 0) {
      ctx.globalAlpha *= letterK;
      ctx.fillStyle = DIM_COLOR;
      ctx.font = `600 12.5px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(el.letter, el.ex, el.ey + 4.4);
      ctx.globalAlpha = drawState.alpha;
    }
    if (textK > 0) {
      const label = typed(el.label, textK);
      ctx.fillStyle = LINE;
      ctx.font = `500 11.5px ${MONO}`;
      const align = el.ex > 120 ? 'right' : 'left';
      ctx.textAlign = align;
      textHalo(label, el.ex + (align === 'right' ? -18 : 18), el.ey + 4, align);
    }
  } else if (el.k === 'hatch') {
    ctx.globalAlpha *= k;
    ctx.strokeStyle = FAINT;
    ctx.lineWidth = 1.2;
    for (const [rx, ry, rw, rh] of el.rects) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx, ry, rw, rh);
      ctx.clip();
      for (let hx = rx - rh; hx < rx + rw; hx += 8) {
        ctx.beginPath();
        ctx.moveTo(hx, ry + rh);
        ctx.lineTo(hx + rh, ry);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha = drawState.alpha;
  } else if (el.k === 'title') {
    // Anchored to the bottom-right of the sheet, in sheet units.
    const x = drawState.unitW - 292;
    const y = drawState.unitH - 134;
    const w = 272;
    const h = 122;
    const blockK = clamp01((t - el.start) / 0.25);
    ctx.strokeStyle = FAINT;
    ctx.lineWidth = 1;
    if (blockK > 0) {
      ctx.beginPath();
      ctx.rect(x, y, w, h * blockK);
      ctx.stroke();
    }
    if (blockK >= 1) seg(x, y + 26, x + w, y + 26, 1);
    ctx.font = `500 12px ${MONO}`;
    ctx.textAlign = 'left';
    const headK = clamp01((t - el.start) / el.dur);
    if (headK > 0) {
      ctx.fillStyle = DIM_COLOR;
      ctx.fillText(typed(el.head, headK), x + 12, y + 19);
    }
    el.rows.forEach((row, index) => {
      const rowK = clamp01((t - el.start - 0.26 - index * el.step) / el.dur);
      if (rowK <= 0) return;
      ctx.fillStyle = index === el.rows.length - 1 ? DIM_COLOR : LINE;
      ctx.fillText(typed(row, rowK), x + 12, y + 44 + index * 18);
    });
    if (t > el.start + 0.26 + (el.rows.length - 1) * el.step + el.dur) {
      drawState.cursor = { x: x + 12 + ctx.measureText(el.rows[el.rows.length - 1]).width + 6, y: y + 44 + (el.rows.length - 1) * 18 - 11 };
    }
  }
}

const drawState = { alpha: 1, unitW: 800, unitH: 560, cursor: null };

function draw(t, now) {
  drawState.alpha = t > T.holdEnd ? Math.max(0, 1 - (t - T.holdEnd) / T.fade) : 1;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = BG_PAGE;
  ctx.fillRect(0, 0, width, height);
  if (drawState.alpha <= 0) return;
  ctx.globalAlpha = drawState.alpha;

  // Sheet and plotting grid.
  ctx.drawImage(gridCanvas, sheet.x, sheet.y, sheet.w, sheet.h);

  const u = Math.min(sheet.w / 640, sheet.h / 470);
  ctx.save();
  ctx.translate(sheet.x, sheet.y);
  ctx.scale(u, u);
  drawState.unitW = sheet.w / u;
  drawState.unitH = sheet.h / u;
  drawState.cursor = null;
  ctx.strokeStyle = LINE;
  ctx.fillStyle = LINE;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';

  // Sheet frame: double border strokes in around the perimeter.
  const frameK = clamp01((t - T.frame) / T.frameDur);
  const border = (inset, width2) => {
    ctx.lineWidth = width2;
    const x0 = inset;
    const y0 = inset;
    const x1 = drawState.unitW - inset;
    const y1 = drawState.unitH - inset;
    const sides = [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]];
    let travelled = ((x1 - x0) * 2 + (y1 - y0) * 2) * frameK;
    for (const [ax, ay, bx, by] of sides) {
      if (travelled <= 0) break;
      const len = Math.abs(bx - ax) + Math.abs(by - ay);
      seg(ax, ay, bx, by, clamp01(travelled / len));
      travelled -= len;
    }
  };
  border(16, 1.8);
  border(26, 1);

  // The drafting itself, centred on the fitting.
  ctx.translate(drawState.unitW / 2, drawState.unitH / 2 + 26);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  for (const el of ELS) {
    if (el.dash) {
      ctx.setLineDash([26, 7, 4, 7]);
      ctx.strokeStyle = FAINT;
      ctx.lineWidth = 1.4;
      drawElement(el, t);
      ctx.setLineDash([]);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 2;
    }
  }
  for (const el of ELS) {
    if (!el.dash) drawElement(el, t);
  }

  // Drafting crosshair drifting over the sheet.
  const crossX = Math.sin(t * 0.55) * 210;
  const crossY = -60 + Math.cos(t * 0.41) * 120;
  ctx.strokeStyle = 'rgba(226, 238, 252, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(crossX - 12, crossY);
  ctx.lineTo(crossX + 12, crossY);
  ctx.moveTo(crossX, crossY - 12);
  ctx.lineTo(crossX, crossY + 12);
  ctx.stroke();

  // Blinking block cursor after the last typed row.
  if (drawState.cursor && t > T.title && t <= T.holdEnd && t % 0.9 < 0.5) {
    ctx.fillStyle = DIM_COLOR;
    ctx.fillRect(drawState.cursor.x, drawState.cursor.y, 7, 13);
  }

  // APPROVED stamp.
  const stampK = clamp01((t - T.stamp) / 0.28);
  if (stampK > 0) {
    ctx.save();
    const pop = 1 + (1 - stampK) * 0.5;
    ctx.translate(175, -168);
    ctx.rotate(-0.1);
    ctx.scale(pop, pop);
    ctx.globalAlpha = drawState.alpha * stampK * (0.85 + 0.15 * Math.sin(now * 0.002));
    ctx.strokeStyle = '#8fe3a1';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-80, -30, 160, 60);
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-74, -24, 148, 48);
    ctx.fillStyle = '#8fe3a1';
    ctx.font = `700 19px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('APPROVED', 0, -2);
    ctx.font = `500 10px ${MONO}`;
    ctx.fillText('ORR & HALE · REV C', 0, 14);
    ctx.restore();
  }

  ctx.restore();
  ctx.globalAlpha = 1;
}

function stageName(t) {
  let name = STAGES[0][0];
  for (const [label, at] of STAGES) if (t >= at) name = label;
  return name;
}

new ResizeObserver(layout).observe(canvas.parentElement);
layout();

const start = performance.now();
function frame(now) {
  const t = ((now - start) / 1000 + WARMUP) % T.LOOP;
  draw(t, now);
  const stage = stageName(t);
  if (stage !== lastStage) {
    lastStage = stage;
    stageEl.textContent = stage;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
