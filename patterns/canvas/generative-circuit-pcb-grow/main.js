/**
 * PCB autoroute. Copper traces grow out of a central package along Manhattan
 * channels with 45-degree chamfers, setting a glowing via at every corner and
 * seating into ringed edge pads; silkscreen labels and the board texture are
 * pre-rendered once. When the routing settles, signal pulses run the traces
 * forever. Pure canvas, a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACE_W = 5;          // copper trace width
const CHAMFER = 13;         // px 45-degree corner cut
const EDGE_PAD = 34;        // pad inset from the canvas edge
const STEP_START = 0.3;     // seconds before the first trace moves
const STEP_STAGGER = 0.14;  // seconds between trace starts
const TRACE_TIME = 1.15;    // seconds for one trace to grow
const PULSE_FROM = 3.1;     // seconds when signal pulses start appearing
const PULSE_SPEED = 190;    // px/s of a signal pulse
const BOARD = '#101613';
const COPPER = '#c98a3e';
const COPPER_HI = '#eec27e';
const TRACE_EDGE = '#0a100c';
const SILK = 'rgba(201, 210, 200, 0.72)';
const GOLD = '#dfae5e';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let traces = [];
let chip = { x: 0, y: 0, w: 0, h: 0 };
let texture = null;
let routedShown = '';
let viasShown = '';

const glowSprite = (() => {
  const sprite = document.createElement('canvas');
  sprite.width = 28;
  sprite.height = 28;
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(14, 14, 0, 14, 14, 14);
  grad.addColorStop(0, 'rgba(255, 217, 138, 0.95)');
  grad.addColorStop(0.4, 'rgba(255, 217, 138, 0.3)');
  grad.addColorStop(1, 'rgba(255, 217, 138, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 28, 28);
  return sprite;
})();

// Polyline from a pin to a pad with a chamfered channel, plus via distances.
function traceH(px, py, tx, ty, chanX) {
  const vs = ty > py ? 1 : -1;
  const dir = tx > px ? 1 : -1;
  return [
    [px, py],
    [chanX - dir * CHAMFER, py],
    [chanX, py + vs * CHAMFER],
    [chanX, ty - vs * CHAMFER],
    [chanX + dir * CHAMFER, ty],
    [tx, ty],
  ];
}

function finalize(pts) {
  const cum = [0];
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cum.push(d);
  }
  return { pts, cum, len: d };
}

function buildBoard() {
  const cw = Math.min(width * 0.26, 320);
  const chh = cw * 0.6;
  chip = { x: width / 2 - cw / 2, y: height / 2 - chh / 2, w: cw, h: chh };
  const left = chip.x;
  const right = chip.x + cw;
  const top = chip.y;
  const bottom = chip.y + chh;
  traces = [];

  const makeSide = (count, pinPos, padPos, horizontal) => {
    // pinPos(i) -> [x, y] on the chip; padPos(i) -> [x, y] at the edge
    const usable = Math.min(chip.x - EDGE_PAD - 110, 620);
    const gap = Math.max(18, Math.min(34, usable / Math.max(count - 1, 1)));
    const list = [];
    for (let i = 0; i < count; i++) {
      const pin = pinPos(i);
      const pad = padPos(i);
      let pts;
      if (horizontal) {
        const chanX = pad[0] + (pin[0] - pad[0]) * (0.22 + 0.5 * (i / Math.max(count - 1, 1)));
        pts = traceH(pin[0], pin[1], pad[0], pad[1], chanX);
      } else {
        const chanY = pad[1] + (pin[1] - pad[1]) * (0.22 + 0.5 * (i / Math.max(count - 1, 1)));
        pts = [
          [pin[0], pin[1]],
          [pin[0], chanY - (pad[1] > pin[1] ? 1 : -1) * CHAMFER],
          [pin[0] + (pad[0] > pin[0] ? 1 : -1) * CHAMFER, chanY],
          [pad[0] - (pad[0] > pin[0] ? 1 : -1) * CHAMFER, chanY],
          [pad[0], chanY + (pad[1] > pin[1] ? 1 : -1) * CHAMFER],
          [pad[0], pad[1]],
        ];
      }
      const t = finalize(pts);
      // vias sit on the channel run, at both ends of the chamfered corners
      t.vias = [
        { x: pts[2][0], y: pts[2][1], dist: t.cum[2] },
        { x: pts[3][0], y: pts[3][1], dist: t.cum[3] },
      ];
      t.pad = { x: pad[0], y: pad[1] };
      list.push(t);
    }
    return list;
  };

  const nSide = Math.max(4, Math.min(7, Math.floor(chh / 42)));
  const nTop = Math.max(4, Math.min(7, Math.floor(cw / 52)));
  const pinY = (i) => top + (chh * (i + 1)) / (nSide + 1);
  const padY = (i) => EDGE_PAD + 70 + (i * (height - 2 * (EDGE_PAD + 70) - 60)) / Math.max(nSide - 1, 1);
  const pinX = (i) => left + (cw * (i + 1)) / (nTop + 1);
  const padX = (i) => EDGE_PAD + 90 + (i * (width - 2 * (EDGE_PAD + 90) - 40)) / Math.max(nTop - 1, 1);

  const sides = [
    makeSide(nSide, (i) => [left, pinY(i)], (i) => [EDGE_PAD, padY(i)], true),
    makeSide(nTop, (i) => [pinX(i), top], (i) => [padX(i), EDGE_PAD], false),
    makeSide(nSide, (i) => [right, pinY(i)], (i) => [width - EDGE_PAD, padY(i)], true),
    makeSide(nTop, (i) => [pinX(i), bottom], (i) => [padX(i), height - EDGE_PAD], false),
  ];
  const maxLen = Math.max(sides[0].length, sides[1].length, sides[2].length, sides[3].length);
  for (let i = 0; i < maxLen; i++) {
    for (const side of sides) {
      if (i < side.length) {
        const t = side[i];
        t.startT = STEP_START + traces.length * STEP_STAGGER;
        t.label = 'N' + (traces.length + 1);
        traces.push(t);
      }
    }
  }
}

function buildTexture() {
  texture = document.createElement('canvas');
  texture.width = Math.max(2, Math.round(width));
  texture.height = Math.max(2, Math.round(height));
  const g = texture.getContext('2d');
  g.fillStyle = BOARD;
  g.fillRect(0, 0, texture.width, texture.height);
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  // ground-plane grid dots
  g.fillStyle = 'rgba(214, 164, 90, 0.055)';
  for (let y = 20; y < texture.height; y += 26) {
    for (let x = 20; x < texture.width; x += 26) {
      g.fillRect(x, y, 1.4, 1.4);
    }
  }
  // scattered stitching vias
  for (let k = 0; k < 70; k++) {
    const x = rand() * texture.width;
    const y = rand() * texture.height;
    g.strokeStyle = 'rgba(217, 156, 74, 0.14)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(x, y, 3, 0, Math.PI * 2);
    g.stroke();
  }
  // silkscreen frame + board print
  g.strokeStyle = 'rgba(201, 210, 200, 0.14)';
  g.lineWidth = 1.5;
  g.strokeRect(16.5, 16.5, texture.width - 33, texture.height - 33);
  g.fillStyle = SILK;
  g.font = "500 11px ui-monospace, SFMono-Regular, Menlo, monospace";
  g.textAlign = 'right';
  g.fillText('MERIDIAN VX-9000 · REV C · 2447', texture.width - 34, texture.height - 26);
  g.textAlign = 'left';
  g.fillText('4L FR408 · 1OZ', 34, texture.height - 26);
  // pad labels
  g.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
  g.fillStyle = 'rgba(201, 210, 200, 0.6)';
  for (const t of traces) {
    const p = t.pad;
    const isLeft = p.x < width / 2;
    const isTop = p.y < height / 2 && !isLeft;
    g.textAlign = isLeft ? 'left' : 'right';
    if (isLeft) g.fillText(t.label, p.x + 13, p.y + 3.5);
    else if (p.x > width / 2) g.fillText(t.label, p.x - 13, p.y + 3.5);
    else if (isTop) {
      g.textAlign = 'center';
      g.fillText(t.label, p.x, p.y + 24);
    } else {
      g.textAlign = 'center';
      g.fillText(t.label, p.x, p.y - 16);
    }
  }
  g.textAlign = 'left';
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildBoard();
  buildTexture();
}

function drawPath(t0, visLen) {
  ctx.beginPath();
  ctx.moveTo(t0.pts[0][0], t0.pts[0][1]);
  for (let i = 1; i < t0.pts.length; i++) {
    if (t0.cum[i] <= visLen) {
      ctx.lineTo(t0.pts[i][0], t0.pts[i][1]);
    } else {
      const f = visLen / (t0.cum[i] || 1);
      ctx.lineTo(t0.pts[i - 1][0] + (t0.pts[i][0] - t0.pts[i - 1][0]) * f, t0.pts[i - 1][1] + (t0.pts[i][1] - t0.pts[i - 1][1]) * f);
      break;
    }
  }
}

function positionAt(t0, s) {
  for (let i = 1; i < t0.pts.length; i++) {
    if (t0.cum[i] >= s) {
      const f = (s - t0.cum[i - 1]) / (t0.cum[i] - t0.cum[i - 1] || 1);
      return {
        x: t0.pts[i - 1][0] + (t0.pts[i][0] - t0.pts[i - 1][0]) * f,
        y: t0.pts[i - 1][1] + (t0.pts[i][1] - t0.pts[i - 1][1]) * f,
      };
    }
  }
  return { x: t0.pts[t0.pts.length - 1][0], y: t0.pts[t0.pts.length - 1][1] };
}

function render(t) {
  ctx.drawImage(texture, 0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let routed = 0;
  let viasSet = 0;

  for (const tr of traces) {
    const reveal = Math.max(0, Math.min(1, (t - tr.startT) / TRACE_TIME));
    if (reveal <= 0) continue;
    const visLen = reveal * tr.len;
    drawPath(tr, visLen);
    ctx.strokeStyle = TRACE_EDGE;
    ctx.lineWidth = TRACE_W + 3.5;
    ctx.stroke();
    ctx.strokeStyle = COPPER;
    ctx.lineWidth = TRACE_W;
    ctx.stroke();
    ctx.strokeStyle = COPPER_HI;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    for (const via of tr.vias) {
      if (visLen < via.dist) continue;
      viasSet++;
      const pop = Math.min(1, (visLen - via.dist) / 30);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.35 + 0.65 * pop;
      ctx.beginPath();
      ctx.arc(via.x, via.y, 5 + (1 - pop) * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = BOARD;
      ctx.beginPath();
      ctx.arc(via.x, via.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (reveal >= 1) {
      routed++;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(tr.pad.x, tr.pad.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = BOARD;
      ctx.beginPath();
      ctx.arc(tr.pad.x, tr.pad.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // signal pulses on completed traces
  if (t > PULSE_FROM) {
    const ramp = Math.min(1, (t - PULSE_FROM) / 1.4);
    ctx.globalAlpha = ramp;
    for (let k = 0; k < traces.length; k++) {
      const tr = traces[k];
      if (t < tr.startT + TRACE_TIME) continue;
      for (let p = 0; p < 2; p++) {
        const s = ((t - PULSE_FROM) * PULSE_SPEED * (p === 0 ? 1 : -1) + k * 97 + p * 53) % tr.len;
        const pos = positionAt(tr, (s + tr.len) % tr.len);
        ctx.drawImage(glowSprite, pos.x - 14, pos.y - 14, 28, 28);
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // the package: pins, body, print
  ctx.fillStyle = GOLD;
  for (let i = 0; i < 7; i++) {
    const fy = chip.y + (chip.h * (i + 1)) / 8;
    const fx = chip.x + (chip.w * (i + 1)) / 8;
    ctx.fillRect(chip.x - 8, fy - 2.6, 10, 5.2);
    ctx.fillRect(chip.x + chip.w - 2, fy - 2.6, 10, 5.2);
    ctx.fillRect(fx - 2.6, chip.y - 8, 5.2, 10);
    ctx.fillRect(fx - 2.6, chip.y + chip.h - 2, 5.2, 10);
  }
  ctx.fillStyle = '#151d18';
  ctx.strokeStyle = '#2c362e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(chip.x, chip.y, chip.w, chip.h, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(201, 210, 200, 0.5)';
  ctx.beginPath();
  ctx.arc(chip.x + 16, chip.y + 16, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = SILK;
  ctx.font = "600 15px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText('VX-9000', chip.x + chip.w / 2, chip.y + chip.h / 2 + 2);
  ctx.font = "500 9px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.globalAlpha = 0.7;
  ctx.fillText('MERIDIAN SEMICONDUCTOR', chip.x + chip.w / 2, chip.y + chip.h / 2 + 20);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  const routedText = routed + ' / ' + traces.length;
  if (routedText !== routedShown) {
    routedShown = routedText;
    const el = document.querySelector('[data-routed]');
    if (el) el.textContent = routedText;
    const ev = document.querySelector('[data-vias]');
    if (ev) ev.textContent = String(viasSet);
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
