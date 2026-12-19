/**
 * Pin the tail, blindfolded. The poster plays a round by itself: the held tail chases the
 * blindfolded hand with heavy lag and sways as if the player cannot see, groping far off
 * course across the poster before the pin falls wherever it hangs. A dashed measure counts
 * how far the hand sits from the rump ring, ghost tails hold the sway's other angles, and the
 * SPOT readout names the miss. A visitor can take over — moving drives the hand, clicking
 * pins it early. The landing zone is named and scored against the rump ring, and a pin on the
 * nose brings confetti, laughter and a verdict.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SWAY_AMP_X = 26; // px of sideways sway on the blindfolded hand
const SWAY_AMP_Y = 12; // px of vertical sway
const SWAY_X_HZ = 0.45; // sway frequency, sideways
const SWAY_Y_HZ = 0.31; // sway frequency, vertical
const LAG_RATE = 3.2; // per second: how fast the held tail chases the pointer
const SAG = 74; // px the held or pinned tail hangs below the hand
const SWING_AMP = 0.45; // radians of the pinned tail's first swing
const SWING_DECAY = 0.9; // seconds constant of the swing's decay
const TAIL_LEAN = 0.75; // radians the held tail leans with the hand's sway
const GHOST_OFFS = [-0.34, 0.34]; // radians either side of the held tail: its ghost angles
const CONFETTI_N = 70; // pieces per pin
const NOSE_R = 0.088; // nose zone radius, as a fraction of poster height
const PIN_AT_MS = 5000; // ms into the round when the blindfolded player pins
const TRAIL_LIFE = 3.2; // seconds a dot of the hand's trail lingers
// -----------------------------------------------------------------------------------------------

const poster = document.querySelector('.poster');
const canvas = poster.querySelector('canvas');
const ctx = canvas.getContext('2d');
const elHold = document.querySelector('[data-hold]');
const elSpot = document.querySelector('[data-spot]');
const elScore = document.querySelector('[data-score]');
const elVerdict = document.querySelector('[data-verdict]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let U = 1;
let speck = null;

const COLS = ['#e2543e', '#2f9e8f', '#e8b23a', '#29456c', '#d97aa6'];
const HAS = [
  { dx: -64, dy: -96, delay: 0.05, text: 'HA!', col: '#c05a3a' },
  { dx: 66, dy: -128, delay: 0.22, text: 'HA HA!', col: '#29456c' },
  { dx: -8, dy: -160, delay: 0.4, text: 'HA!', col: '#c05a3a' },
  { dx: 114, dy: -66, delay: 0.55, text: 'HA HA HA!', col: '#2f9e8f' },
];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pointer = { x: 0, y: 0 };
const hand = { x: 0, y: 0 };
let pin = null;
let pinSeq = 0;
let scripted = true; // the blindfolded player drives the hand until a visitor does
const trail = []; // recent dots of the hand's path, oldest first
let lastTrailAt = -1;

function layout() {
  W = Math.max(1, poster.clientWidth);
  H = Math.max(1, poster.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = H / 660;
  if (!hand.set) {
    // The blindfolded player starts low left, well away from the rump ring.
    hand.x = W * 0.155;
    hand.y = H * 0.795;
    hand.set = true;
  }
  pointer.x = hand.x;
  pointer.y = hand.y;
  // Paper speck tile.
  speck = document.createElement('canvas');
  speck.width = 64;
  speck.height = 64;
  const sctx = speck.getContext('2d');
  sctx.fillStyle = 'rgba(90,74,50,0.08)';
  [[12, 18], [44, 9], [30, 41], [55, 52], [6, 57]].forEach(([x, y]) => {
    sctx.beginPath();
    sctx.arc(x, y, 1.6, 0, Math.PI * 2);
    sctx.fill();
  });
}
new ResizeObserver(layout).observe(poster);
layout();

window.addEventListener('pointermove', (e) => {
  scripted = false; // a visitor takes the blindfold
  const r = poster.getBoundingClientRect();
  pointer.x = Math.max(-40, Math.min(W + 40, e.clientX - r.left));
  pointer.y = Math.max(-40, Math.min(H + 40, e.clientY - r.top));
});

function zoneAt(x, y) {
  const nose = { x: W * 0.498, y: H * 0.482 };
  const xc = { x: W * 0.855, y: H * 0.51 };
  const d = (p) => Math.hypot(x - p.x, y - p.y);
  if (d(nose) < NOSE_R * H) return { spot: 'the nose', score: 0, verdict: 'Right on the nose — the room roars.' };
  if (d(xc) < H * 0.075) return { spot: 'the rump ring', score: 10, verdict: 'Bullseye — the tail is home.' };
  if (x > W * 0.5 && x < W * 0.63 && y > H * 0.27 && y < H * 0.41) return { spot: 'an ear', score: 4, verdict: 'An ear. The donkey objects.' };
  if (x > W * 0.59 && x < W * 0.91 && y > H * 0.44 && y < H * 0.68) return { spot: 'the back', score: 5, verdict: 'On the back — halfway home.' };
  if (y > H * 0.68 && y < H * 0.83) return { spot: 'a leg', score: 2, verdict: 'A leg — the donkey flinches.' };
  return { spot: 'the wallpaper', score: 1, verdict: 'Straight onto the wallpaper.' };
}

// The scripted round: where the blindfolded hand gropes and when, as poster fractions. The
// held tail chases each waypoint with the usual lag, swaying on the way. The stops are kept
// far off the rump ring: low left, then high right, then home to the nose for the pin.
const WANDER = [
  [0.0, 0.155, 0.795], // low left, far off course
  [1.9, 0.155, 0.795],
  [2.5, 0.72, 0.16], // up right, another far-off spot
  [3.6, 0.72, 0.16],
  [4.0, 0.498, 0.482], // home to the nose
  [1e9, 0.498, 0.482],
];

function wanderAt(t) {
  for (let i = 1; i < WANDER.length; i++) {
    if (t < WANDER[i][0]) {
      const [ta, xa, ya] = WANDER[i - 1];
      const [tb, xb, yb] = WANDER[i];
      const u = (t - ta) / (tb - ta);
      return { x: xa + (xb - xa) * u, y: ya + (yb - ya) * u };
    }
  }
  const last = WANDER[WANDER.length - 1];
  return { x: last[1], y: last[2] };
}

function doPin() {
  if (pin) return;
  const px = hand.x;
  const py = hand.y;
  const z = zoneAt(px, py);
  pinSeq += 1;
  const rnd = mulberry32(20260 + pinSeq * 97);
  const pieces = [];
  for (let i = 0; i < CONFETTI_N; i++) {
    pieces.push({
      ang: -Math.PI / 2 + (rnd() - 0.5) * 2.4,
      sp: 170 + rnd() * 260,
      w: 4 + rnd() * 5,
      h: 2.5 + rnd() * 2.5,
      r0: rnd() * 6.28,
      vr: (rnd() - 0.5) * 14,
      col: COLS[i % COLS.length],
    });
  }
  pin = { fx: px / W, fy: py / H, t0: tNow, pieces };
  elHold.textContent = 'pinned';
  elSpot.textContent = z.spot;
  elScore.textContent = z.score + '/10';
  elVerdict.textContent = z.verdict;
}

poster.addEventListener('pointerdown', () => {
  scripted = false;
  doPin();
});

function drawDonkey() {
  const ink = '#4d535c';
  const coat = '#90959e';
  ctx.fillStyle = 'rgba(52,42,26,0.16)';
  ctx.beginPath();
  ctx.ellipse(W * 0.745, H * 0.822, W * 0.185, H * 0.015, 0, 0, Math.PI * 2);
  ctx.fill();

  const leg = (x, fill) => {
    const w = W * 0.024;
    const top = H * 0.64;
    const bot = H * 0.812;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, top, w, bot - top, w * 0.4);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.fillStyle = '#3e434b';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, bot - H * 0.028, w, H * 0.028, 3);
    ctx.fill();
  };
  leg(W * 0.64, '#7e848d');
  leg(W * 0.862, '#7e848d');

  ctx.beginPath();
  ctx.roundRect(W * 0.6, H * 0.445, W * 0.3, H * 0.215, W * 0.035);
  ctx.fillStyle = coat;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ink;
  ctx.stroke();
  leg(W * 0.616, coat);
  leg(W * 0.838, coat);

  ctx.beginPath();
  ctx.ellipse(W * 0.752, H * 0.615, W * 0.095, H * 0.04, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#b6bcc4';
  ctx.fill();

  // Neck and mane.
  ctx.strokeStyle = coat;
  ctx.lineWidth = W * 0.054;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W * 0.575, H * 0.435);
  ctx.lineTo(W * 0.632, H * 0.492);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#5f5147';
  for (let i = 0; i <= 4; i++) {
    const fx = W * (0.566 + (0.645 - 0.566) * (i / 4));
    const fy = H * (0.4 + (0.485 - 0.4) * (i / 4));
    ctx.beginPath();
    ctx.arc(fx, fy, W * (0.016 - i * 0.001), 0, Math.PI * 2);
    ctx.fill();
  }

  // Ears behind the head.
  const ear = (x, y, rot) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.012, H * 0.046, 0, 0, Math.PI * 2);
    ctx.fillStyle = coat;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, H * 0.006, W * 0.006, H * 0.026, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#d8a49e';
    ctx.fill();
    ctx.restore();
  };
  ear(W * 0.552, H * 0.346, -0.55);
  ear(W * 0.582, H * 0.362, -0.12);

  // Head, forelock, muzzle, eye.
  ctx.save();
  ctx.translate(W * 0.545, H * 0.42);
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, W * 0.052, H * 0.062, 0, 0, Math.PI * 2);
  ctx.fillStyle = coat;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(W * 0.524, H * 0.372, W * 0.012, 0, Math.PI * 2);
  ctx.fillStyle = '#5f5147';
  ctx.fill();
  ctx.save();
  ctx.translate(W * 0.5, H * 0.478);
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, W * 0.028, H * 0.032, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#c6ccd2';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(W * 0.49, H * 0.486, Math.max(2.2, W * 0.004), 0, Math.PI * 2);
  ctx.fillStyle = '#6a7078';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W * 0.552, H * 0.408, W * 0.0068, 0, Math.PI * 2);
  ctx.fillStyle = '#f2f3f4';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W * 0.549, H * 0.411, W * 0.0034, 0, Math.PI * 2);
  ctx.fillStyle = '#262a30';
  ctx.fill();

  // The rump ring: the only spot that scores.
  const xc = W * 0.855;
  const yc = H * 0.51;
  const rr = H * 0.06;
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = '#e2543e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(xc, yc, rr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(xc - rr * 0.5, yc - rr * 0.5);
  ctx.lineTo(xc + rr * 0.5, yc + rr * 0.5);
  ctx.moveTo(xc + rr * 0.5, yc - rr * 0.5);
  ctx.lineTo(xc - rr * 0.5, yc + rr * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawRope(x0, y0, x1, y1) {
  ctx.strokeStyle = '#666b74';
  ctx.lineWidth = 6 * U;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + 6 * U, (y0 + y1) / 2, x1, y1);
  ctx.stroke();
  ctx.lineCap = 'butt';
  const ang = Math.atan2(y1 - (y0 + y1) / 2, x1 - ((x0 + x1) / 2 + 6 * U));
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.ellipse(0, 8 * U, 6.5 * U, 13 * U, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#4d525b';
  ctx.fill();
  ctx.strokeStyle = '#5d636d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(i * 3.5 * U, 4 * U);
    ctx.lineTo(i * 5 * U, 18 * U);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPin(px, py) {
  ctx.fillStyle = 'rgba(63,49,29,0.28)';
  ctx.beginPath();
  ctx.ellipse(px + 2, py + 11 * U, 8 * U, 3 * U, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(px - 2.5 * U, py - 2.5 * U, 1, px, py, 9 * U);
  g.addColorStop(0, '#f6d98a');
  g.addColorStop(0.55, '#c9963b');
  g.addColorStop(1, '#8a6420');
  ctx.beginPath();
  ctx.arc(px, py, 9 * U, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(90,64,18,0.8)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px - 3 * U, py - 3 * U, 2 * U, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();
}

// Where the donkey, its legs and their shadow sit, as poster fractions: the measure's label
// must stay off them, off the poster's type and inside the double border.
const DONKEY_PARTS = [
  [0.46, 0.3, 0.62, 0.52], // head, ears and muzzle
  [0.58, 0.42, 0.92, 0.67], // body
  [0.585, 0.62, 0.87, 0.83], // legs, hooves and shadow
];

// Open wallpaper beside the hand-to-ring measure for the label: walk along the measure, nudge
// off it perpendicular, and take the first box clear of the donkey, the border and the type.
function labelSpot(hx, hy, dx, dy, tw, th) {
  const cx = W * 0.72;
  const cy = H * 0.52;
  const px = -dy / Math.hypot(dx, dy);
  const py = dx / Math.hypot(dx, dy);
  for (const f of [0.36, 0.3, 0.42, 0.26, 0.48, 0.2]) {
    const bx = hx + dx * f;
    const by = hy + dy * f;
    const sides = [1, -1]
      .map((s) => ({ s, d: (bx + px * s * 18 * U - cx) ** 2 + (by + py * s * 18 * U - cy) ** 2 }))
      .sort((a, b) => b.d - a.d); // prefer the side away from the donkey's mass
    for (const { s } of sides) {
      const ax = bx + px * s * 18 * U;
      const ay = by + py * s * 18 * U;
      const x0 = px * s > 0 ? ax : ax - tw;
      const box = [x0, ay - th / 2, x0 + tw, ay + th / 2];
      if (box[0] < 26 || box[2] > W - 26 || box[1] < H * 0.15 || box[3] > H * 0.9) continue;
      if (
        DONKEY_PARTS.some(
          ([a, b, c, d]) => box[0] < W * c && box[2] > W * a && box[1] < H * d && box[3] > H * b,
        )
      )
        continue;
      return { ax, ay, s };
    }
  }
  return null;
}

// The dashed measure from the held hand to the centre of the rump ring, laid behind the
// donkey, with its length written beside it. The same length feeds the SPOT readout, so the
// chip and the drawing can never disagree.
function drawMissMeasure(hx, hy, text) {
  const xc = W * 0.855;
  const yc = H * 0.51;
  const dx = xc - hx;
  const dy = yc - hy;
  const len = Math.hypot(dx, dy);
  if (len < 28) return;
  ctx.save();
  ctx.setLineDash([6, 7]);
  ctx.strokeStyle = 'rgba(226,84,62,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(xc, yc);
  ctx.stroke();
  ctx.restore();

  ctx.font = '700 ' + Math.round(12 * U) + 'px "Mona Sans Var", sans-serif';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const th = 14 * U;
  let spot = labelSpot(hx, hy, dx, dy, tw, th);
  if (!spot) {
    // Nowhere clean beside it: fall back to the open side, clamped inside the border.
    const bx = hx + dx * 0.36;
    const by = hy + dy * 0.36;
    const px = -dy / len;
    const py = dx / len;
    const s =
      (bx + px * 18 * U - W * 0.72) ** 2 + (by + py * 18 * U - H * 0.52) ** 2 >
      (bx - px * 18 * U - W * 0.72) ** 2 + (by - py * 18 * U - H * 0.52) ** 2
        ? 1
        : -1;
    spot = {
      ax: Math.min(W - 30 - tw, Math.max(30, bx + px * s * 18 * U)),
      ay: Math.min(H * 0.88, Math.max(H * 0.17, by + py * s * 18 * U)),
      s,
    };
  }
  ctx.textAlign = (-dy / len) * spot.s > 0 ? 'left' : 'right';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#fbf3e2';
  ctx.strokeText(text, spot.ax, spot.ay);
  ctx.fillStyle = '#b0512f';
  ctx.fillText(text, spot.ax, spot.ay);
}

function render(t, sx, sy, missText) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fbf3e2';
  ctx.fillRect(0, 0, W, H);
  if (speck) {
    const pat = ctx.createPattern(speck, 'repeat');
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.strokeStyle = 'rgba(41,69,108,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.lineWidth = 1;
  ctx.strokeRect(21, 21, W - 42, H - 42);

  const ribbons = ['#e2543e', '#2f9e8f', '#e8b23a', '#29456c'];
  ribbons.forEach((col, i) => {
    const x = i % 2 === 0 ? 30 : W - 30;
    const y = i < 2 ? 30 : H - 30;
    const dir = i % 2 === 0 ? 1 : -1;
    const dy = i < 2 ? 1 : -1;
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * 26 * U, y);
    ctx.lineTo(x, y + dy * 26 * U);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(41,69,108,0.9)';
  ctx.font = '800 ' + Math.round(24 * U) + 'px "Mona Sans Var", sans-serif';
  ctx.letterSpacing = (6 * U).toFixed(1) + 'px';
  ctx.fillText('PIN THE TAIL', W / 2, H * 0.088);
  ctx.font = 'italic 400 ' + Math.round(15 * U) + 'px "Lora Var", serif';
  ctx.letterSpacing = (2 * U).toFixed(1) + 'px';
  ctx.fillStyle = 'rgba(41,69,108,0.7)';
  ctx.fillText('· on the donkey ·', W / 2, H * 0.126);
  ctx.font = '500 ' + Math.round(10.5 * U) + 'px "Mona Sans Var", sans-serif';
  ctx.letterSpacing = (3 * U).toFixed(1) + 'px';
  ctx.fillStyle = 'rgba(41,69,108,0.55)';
  ctx.fillText('NO PEEKING · STEADY HANDS WINS', W / 2, H * 0.932);
  ctx.letterSpacing = '0px';

  const hx = hand.x + sx;
  const hy = hand.y + sy;
  if (missText) drawMissMeasure(hx, hy, missText); // laid behind the donkey

  drawDonkey();

  // The trail of the blindfolded hand: dots that let a still show the path it has groped
  // along, the sway's wiggle included.
  for (const d of trail) {
    const u = 1 - (t - d.t) / TRAIL_LIFE;
    if (u <= 0) continue;
    ctx.globalAlpha = 0.36 * (0.25 + 0.75 * u);
    ctx.fillStyle = '#29456c';
    ctx.beginPath();
    ctx.arc(d.x, d.y, 2.6 * U, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (!pin) {
    // Held: the hand ring and the tail hanging from it, mid-sway; translucent ghosts hold the
    // sway's other angles so a still shows the swing, not just where it hangs now.
    const lean = (sx / (SWAY_AMP_X * U)) * TAIL_LEAN;
    for (const off of GHOST_OFFS) {
      ctx.globalAlpha = 0.16;
      drawRope(hx, hy, hx + Math.sin(lean + off) * SAG * U, hy + Math.cos(lean + off) * SAG * U);
    }
    ctx.globalAlpha = 1;
    drawRope(hx, hy, hx + Math.sin(lean) * SAG * U, hy + Math.cos(lean) * SAG * U);
    ctx.strokeStyle = '#a87f2f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(hx, hy, 10 * U, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#a87f2f';
    ctx.beginPath();
    ctx.arc(hx, hy, 3 * U, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const px = pin.fx * W;
    const py = pin.fy * H;
    const age = t - pin.t0;
    const th = SWING_AMP * Math.exp(-age / SWING_DECAY) * Math.sin(age * 4.6);
    drawRope(px, py, px + Math.sin(th) * SAG * U, py + Math.cos(th) * SAG * U);
    drawPin(px, py);

    // Confetti, a pure function of the age of the pin.
    for (const c of pin.pieces) {
      if (age <= 0 || age > 2.3) continue;
      const x = px + Math.cos(c.ang) * c.sp * U * age * (1 - 0.3 * age);
      const y = py + Math.sin(c.ang) * c.sp * U * age * (1 - 0.3 * age) + 340 * U * age * age;
      const a = age > 1.9 ? clamp01((2.3 - age) / 0.4) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(x, y);
      ctx.rotate(c.r0 + c.vr * age);
      ctx.fillStyle = c.col;
      ctx.fillRect((-c.w * U) / 2, (-c.h * U) / 2, c.w * U, c.h * U);
      ctx.restore();
    }

    // Laughter.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const h of HAS) {
      const a = age - h.delay;
      if (a <= 0 || a > 2.2) continue;
      const u = a / 2.2;
      const scale = 0.5 + 0.5 * Math.min(1, a * 7);
      ctx.save();
      ctx.globalAlpha = 1 - smooth(0.72, 1, u);
      ctx.translate(px + h.dx * U, py + h.dy * U - 44 * U * easeOutCubic(u));
      ctx.font = 'italic 800 ' + Math.round(27 * scale * U) + 'px "Mona Sans Var", sans-serif';
      ctx.lineWidth = 6 * U;
      ctx.strokeStyle = 'rgba(251,243,226,0.9)';
      ctx.strokeText(h.text, 0, 0);
      ctx.fillStyle = h.col;
      ctx.fillText(h.text, 0, 0);
      ctx.restore();
    }
  }
}

let tNow = 0;
let t0 = -1;
let lastMs = -1;
function frame(nowMs) {
  if (t0 < 0) t0 = nowMs;
  const dt = lastMs < 0 ? 0.016 : Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  tNow = (nowMs - t0) / 1000;

  // The blindfolded player's scripted round, until a visitor takes over.
  if (scripted) {
    const w = wanderAt(tNow);
    pointer.x = w.x * W;
    pointer.y = w.y * H;
    if (!pin && tNow >= PIN_AT_MS / 1000) doPin();
  }

  const k = 1 - Math.exp(-dt * LAG_RATE);
  hand.x += (pointer.x - hand.x) * k;
  hand.y += (pointer.y - hand.y) * k;

  const sx = Math.sin(tNow * Math.PI * 2 * SWAY_X_HZ) * SWAY_AMP_X * U;
  const sy = Math.cos(tNow * Math.PI * 2 * SWAY_Y_HZ) * SWAY_AMP_Y * U;

  // Dots of the swayed hand's path, so a still shows the sway's trail.
  if (tNow - lastTrailAt >= 0.07) {
    trail.push({ x: hand.x + sx, y: hand.y + sy, t: tNow });
    lastTrailAt = tNow;
  }
  while (trail.length && tNow - trail[0].t > TRAIL_LIFE) trail.shift();

  // While the tail is held, SPOT names the miss with the very length the dashed measure draws.
  let missText = '';
  if (!pin) {
    missText =
      'OFF BY ' +
      Math.round(Math.hypot(W * 0.855 - (hand.x + sx), H * 0.51 - (hand.y + sy))) +
      ' PX';
    if (elSpot.textContent !== missText) elSpot.textContent = missText;
  }

  render(tNow, sx, sy, missText);
  requestAnimationFrame(frame);
}

// Start the round on the same clock the captures use: fonts ready, then one painted frame.
let begun = false;
function begin() {
  if (begun) return;
  begun = true;
  requestAnimationFrame(frame);
}
document.fonts.ready.then(begin);
setTimeout(begin, 3000); // the same cap the gate puts on a stalled font

document.fonts.load('800 24px "Mona Sans Var"');
document.fonts.load('italic 800 24px "Mona Sans Var"');
document.fonts.load('italic 400 16px "Lora Var"');
