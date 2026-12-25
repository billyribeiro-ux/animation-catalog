/**
 * Photocalligram. A drawn profile is rasterised to a density map; its dark masses (hat,
 * hair, neck, coat) are typeset row by row with words about the region they cross, while
 * the features of the face are each set as one large word turned by its region (brow, the
 * blue eye, nose, cheek, ear, lip, chin, jaw, collar, coat). No two words ever share
 * space: every placement clears the ink box of every neighbour by at least 4 px. Scrolling
 * settles the scattered draft a word at a time — a word lands before the next on its row
 * leaves — so the face resolves out of handwriting without words ever crossing. Everything
 * drawn is a pure function of scroll progress, so the captured stops are exact.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 340; // scroll track height, in viewport heights
const PORTRAIT_H = 0.75; // portrait height, share of the viewport height
const PORTRAIT_W = 0.72; // portrait width / height
const ROW_PX = 14; // first typesetting row, from the top of the portrait
const FLIGHT_WINDOW = 0.2; // longest scroll window in which a single word flies home
const SCATTER_SCALE = 0.72; // word size while it waits on the plate
const GAP_PX = 4; // least space between neighbouring words
const ROW_TARGET = 120; // row words to set; with the ten feature words this is the 130 cap
const INK = '67, 48, 30'; // sepia ink
const BLUE = '#33569b'; // the one blue word
const PAGE = '#f7f1e3';
const PLATE = '#d8c19a';
// ---------------------------------------------------------------------------------------------

const WORDS = {
  hat: ['hat', 'brim', 'felt', 'crown', 'band'],
  hair: ['hair', 'curl', 'strand', 'part', 'nap'],
  neck: ['neck', 'throat', 'shaft'],
  coat: ['jacket', 'lapel', 'wool', 'seam', 'stitch', 'shoulder', 'button', 'thread', 'cloth', 'placket'],
};
// Rows are typeset only over the dark masses; the face itself carries the feature words.
const ROW_REGIONS = { hat: 1, hair: 1, neck: 1, coat: 1 };

function regionOf(u, v) {
  if (v < 0.245) return 'hat';
  if (v >= 0.73) return u >= 0.26 && u <= 0.47 ? 'collar' : 'coat';
  if (v >= 0.62) return 'neck';
  if (u >= 0.44 && u < 0.6 && v >= 0.32 && v < 0.47) return 'ear';
  if (u >= 0.54) return 'hair';
  if (v >= 0.3 && v < 0.365 && u < 0.3) return 'eye';
  if (v >= 0.26 && v < 0.3 && u < 0.4) return 'brow';
  if (v >= 0.365 && v < 0.45 && u < 0.17) return 'nose';
  if (v >= 0.44 && v < 0.53 && u < 0.21) return 'lips';
  if (v >= 0.52 && v < 0.62 && u < 0.3) return 'chin';
  if (v >= 0.245 && v < 0.27 && u < 0.55) return 'brow';
  return 'cheek';
}

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const copy = document.querySelector('.copy');
const countEl = document.querySelector('[data-count]');
const barEl = document.querySelector('[data-bar]');
const ctx = canvas.getContext('2d');

let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const pad3 = (n) => String(n).padStart(3, '0');

let W = 1;
let H = 1;
let DPR = 1;
let plate = { x: 0, y: 0, w: 1, h: 1 };
let box = { x: 0, y: 0, w: 1, h: 1 };
let mapData = null;
let mapW = 1;
let mapH = 1;
let words = [];
let ghostCanvas = null;
let ghostMask = null;
let progress = 0;
let lastRead = '';

// The profile is painted once to an offscreen density map in normalized coordinates.
function paintPortrait(g, w, h) {
  const X = (u) => u * w;
  const Y = (v) => v * h;
  const S = (k) => k * w;
  const fill = (c) => {
    g.fillStyle = c;
    g.fill();
  };
  const ellipse = (u, v, ru, rv, c) => {
    g.beginPath();
    g.ellipse(X(u), Y(v), S(ru), S(rv) * (h / w), 0, 0, Math.PI * 2);
    fill(c);
  };
  const stroke = (c, k) => {
    g.strokeStyle = c;
    g.lineWidth = S(k);
    g.lineCap = 'round';
    g.stroke();
  };
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  // neck
  g.beginPath();
  g.moveTo(X(0.33), Y(0.6)); g.lineTo(X(0.67), Y(0.6)); g.lineTo(X(0.66), Y(0.77)); g.lineTo(X(0.34), Y(0.77));
  g.closePath(); fill('#cbb99e');
  // jacket
  g.beginPath();
  g.moveTo(X(0), Y(1)); g.lineTo(X(0), Y(0.905));
  g.quadraticCurveTo(X(0.12), Y(0.858), X(0.26), Y(0.842));
  g.quadraticCurveTo(X(0.31), Y(0.79), X(0.345), Y(0.752));
  g.lineTo(X(0.655), Y(0.742));
  g.quadraticCurveTo(X(0.7), Y(0.79), X(0.76), Y(0.828));
  g.quadraticCurveTo(X(0.88), Y(0.858), X(1), Y(0.888));
  g.lineTo(X(1), Y(1));
  g.closePath(); fill('#6e6050');
  // shirt placket and buttons
  g.beginPath(); g.rect(X(0.472), Y(0.8), X(0.056), Y(0.2)); fill('#d9c8a8');
  for (let i = 0; i < 3; i++) ellipse(0.5, 0.855 + i * 0.055, 0.008, 0.008, '#7a6a52');
  // collar points
  g.beginPath();
  g.moveTo(X(0.345), Y(0.748)); g.lineTo(X(0.44), Y(0.728)); g.lineTo(X(0.475), Y(0.8)); g.lineTo(X(0.36), Y(0.835));
  g.closePath(); fill('#d9c8a8');
  g.beginPath();
  g.moveTo(X(0.655), Y(0.742)); g.lineTo(X(0.555), Y(0.722)); g.lineTo(X(0.52), Y(0.795)); g.lineTo(X(0.625), Y(0.828));
  g.closePath(); fill('#d9c8a8');
  // lapels
  g.beginPath();
  g.moveTo(X(0.345), Y(0.752)); g.lineTo(X(0.43), Y(0.805)); g.lineTo(X(0.33), Y(0.9));
  g.closePath(); fill('#5d5040');
  g.beginPath();
  g.moveTo(X(0.655), Y(0.742)); g.lineTo(X(0.578), Y(0.795)); g.lineTo(X(0.672), Y(0.895));
  g.closePath(); fill('#5d5040');
  // head
  g.beginPath();
  g.moveTo(X(0.155), Y(0.235));
  g.bezierCurveTo(X(0.128), Y(0.27), X(0.122), Y(0.3), X(0.126), Y(0.335));
  g.bezierCurveTo(X(0.124), Y(0.365), X(0.09), Y(0.395), X(0.048), Y(0.412));
  g.bezierCurveTo(X(0.042), Y(0.418), X(0.046), Y(0.428), X(0.062), Y(0.43));
  g.bezierCurveTo(X(0.092), Y(0.436), X(0.118), Y(0.438), X(0.128), Y(0.448));
  g.bezierCurveTo(X(0.104), Y(0.458), X(0.098), Y(0.468), X(0.104), Y(0.478));
  g.bezierCurveTo(X(0.112), Y(0.486), X(0.128), Y(0.483), X(0.136), Y(0.478));
  g.bezierCurveTo(X(0.106), Y(0.492), X(0.102), Y(0.502), X(0.112), Y(0.514));
  g.bezierCurveTo(X(0.124), Y(0.538), X(0.14), Y(0.556), X(0.165), Y(0.572));
  g.bezierCurveTo(X(0.2), Y(0.6), X(0.26), Y(0.625), X(0.33), Y(0.645));
  g.lineTo(X(0.46), Y(0.662));
  g.bezierCurveTo(X(0.54), Y(0.668), X(0.62), Y(0.655), X(0.665), Y(0.615));
  g.bezierCurveTo(X(0.72), Y(0.55), X(0.765), Y(0.48), X(0.775), Y(0.4));
  g.bezierCurveTo(X(0.785), Y(0.3), X(0.775), Y(0.235), X(0.745), Y(0.205));
  g.lineTo(X(0.6), Y(0.2));
  g.bezierCurveTo(X(0.5), Y(0.228), X(0.3), Y(0.228), X(0.155), Y(0.235));
  g.closePath(); fill('#d3c2a6');
  // hair behind the ear and the sideburn
  g.beginPath();
  g.moveTo(X(0.55), Y(0.212));
  g.bezierCurveTo(X(0.66), Y(0.222), X(0.73), Y(0.27), X(0.752), Y(0.36));
  g.bezierCurveTo(X(0.765), Y(0.45), X(0.73), Y(0.545), X(0.67), Y(0.6));
  g.bezierCurveTo(X(0.63), Y(0.635), X(0.585), Y(0.652), X(0.55), Y(0.655));
  g.lineTo(X(0.53), Y(0.6));
  g.bezierCurveTo(X(0.565), Y(0.5), X(0.565), Y(0.36), X(0.515), Y(0.245));
  g.closePath(); fill('#584634');
  g.beginPath();
  g.moveTo(X(0.4), Y(0.3)); g.lineTo(X(0.472), Y(0.295)); g.lineTo(X(0.462), Y(0.43)); g.lineTo(X(0.412), Y(0.428));
  g.closePath(); fill('#584634');
  // ear
  ellipse(0.505, 0.415, 0.042, 0.062, '#b9a284');
  ellipse(0.512, 0.425, 0.022, 0.032, '#8f7a5e');
  // shading: under the brim, cheek, jaw
  g.beginPath(); g.rect(X(0.155), Y(0.235), X(0.545), Y(0.03)); fill('rgba(146, 118, 84, 0.55)');
  ellipse(0.28, 0.47, 0.085, 0.075, 'rgba(150, 120, 86, 0.45)');
  ellipse(0.45, 0.652, 0.11, 0.02, 'rgba(120, 98, 68, 0.5)');
  // features
  g.beginPath(); g.moveTo(X(0.135), Y(0.292)); g.quadraticCurveTo(X(0.2), Y(0.276), X(0.272), Y(0.288)); stroke('#4a3624', 0.013);
  g.beginPath();
  g.moveTo(X(0.152), Y(0.322));
  g.quadraticCurveTo(X(0.185), Y(0.308), X(0.218), Y(0.322));
  g.quadraticCurveTo(X(0.185), Y(0.336), X(0.152), Y(0.322));
  g.closePath(); fill('#2e2118');
  ellipse(0.186, 0.321, 0.009, 0.009, '#2e2118');
  g.beginPath(); g.moveTo(X(0.128), Y(0.352)); g.quadraticCurveTo(X(0.112), Y(0.398), X(0.084), Y(0.416)); stroke('#b39c7c', 0.01);
  ellipse(0.086, 0.429, 0.007, 0.007, '#4a3624');
  g.beginPath();
  g.moveTo(X(0.106), Y(0.458));
  g.quadraticCurveTo(X(0.136), Y(0.448), X(0.168), Y(0.457));
  g.quadraticCurveTo(X(0.136), Y(0.469), X(0.106), Y(0.458));
  g.closePath(); fill('#b98d6e');
  g.beginPath();
  g.moveTo(X(0.112), Y(0.514));
  g.quadraticCurveTo(X(0.138), Y(0.524), X(0.164), Y(0.508));
  g.quadraticCurveTo(X(0.14), Y(0.496), X(0.112), Y(0.514));
  g.closePath(); fill('#c39a78');
  g.beginPath(); g.moveTo(X(0.104), Y(0.48)); g.quadraticCurveTo(X(0.136), Y(0.486), X(0.17), Y(0.474)); stroke('#5a4030', 0.009);
  g.beginPath(); g.moveTo(X(0.155), Y(0.545)); g.quadraticCurveTo(X(0.175), Y(0.553), X(0.192), Y(0.548)); stroke('#b39c7c', 0.008);
  // hat: dome, band, brim
  g.beginPath();
  g.moveTo(X(0.2), Y(0.228));
  g.bezierCurveTo(X(0.215), Y(0.095), X(0.32), Y(0.026), X(0.445), Y(0.026));
  g.bezierCurveTo(X(0.568), Y(0.026), X(0.662), Y(0.1), X(0.678), Y(0.228));
  g.closePath(); fill('#463a2c');
  g.beginPath(); g.rect(X(0.198), Y(0.178), X(0.482), Y(0.054)); fill('#2c241c');
  g.beginPath();
  g.moveTo(X(0.018), Y(0.214));
  g.bezierCurveTo(X(0.25), Y(0.192), X(0.5), Y(0.188), X(0.722), Y(0.212));
  g.lineTo(X(0.722), Y(0.24));
  g.bezierCurveTo(X(0.5), Y(0.224), X(0.25), Y(0.226), X(0.03), Y(0.242));
  g.closePath(); fill('#463a2c');
  g.beginPath(); g.moveTo(X(0.02), Y(0.212)); g.bezierCurveTo(X(0.25), Y(0.19), X(0.5), Y(0.186), X(0.72), Y(0.21)); stroke('#2c241c', 0.006);
}

function darkness(x, y) {
  const ix = Math.max(0, Math.min(mapW - 1, Math.round(x / 2)));
  const iy = Math.max(0, Math.min(mapH - 1, Math.round(y / 2)));
  const i = (iy * mapW + ix) * 4;
  const lum = (mapData[i] * 0.299 + mapData[i + 1] * 0.587 + mapData[i + 2] * 0.114) / 255;
  return 1 - lum;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  const wide = W >= 780;
  plate.x = wide ? Math.round(W * 0.455) : Math.round(W * 0.03);
  plate.w = Math.round(W * (wide ? 0.965 : 0.97)) - plate.x;
  plate.y = Math.round(H * 0.045);
  plate.h = Math.round(H * 0.91);
  const cb = copy.getBoundingClientRect();
  let by;
  let bh;
  if (wide) {
    bh = Math.min(H * PORTRAIT_H, plate.h * 0.845);
    by = plate.y + (plate.h - bh) / 2;
  } else {
    by = cb.bottom + 16;
    bh = Math.max(120, Math.min(plate.y + plate.h - by - 30, H * PORTRAIT_H));
  }
  const bw = Math.max(120, bh * PORTRAIT_W);
  box = { x: plate.x + (plate.w - bw) / 2, y: by, w: bw, h: bh };
}

function build() {
  layout();
  mapW = Math.max(2, Math.round(box.w / 2));
  mapH = Math.max(2, Math.round(box.h / 2));
  const off = document.createElement('canvas');
  off.width = mapW;
  off.height = mapH;
  const g = off.getContext('2d');
  paintPortrait(g, mapW, mapH);
  mapData = g.getImageData(0, 0, mapW, mapH).data;
  ghostCanvas = off;
  ghostMask = document.createElement('canvas');
  ghostMask.width = mapW;
  ghostMask.height = mapH;

  words = [];
  const measure = (text, size) => {
    ctx.font = `italic 500 ${size}px "Lora Var"`;
    return ctx.measureText(text).width;
  };
  // The clearance box of a word is its ink box: width from the measured advance, height
  // from the tallest ascender or deepest descender it carries, offset from the middle
  // baseline along the word's own axes.
  const ASC = { b: 0.72, d: 0.72, f: 0.55, h: 0.72, i: 0.64, j: 0.64, k: 0.72, l: 0.72, t: 0.55 };
  const DESC = { g: 0.22, j: 0.22, p: 0.22, q: 0.22, y: 0.22 };
  const bound = (w) => {
    w.ihw = w.wpx / 2 + 1;
    let top = 0.23;
    let bot = 0.25;
    for (const ch of w.text) {
      top = Math.max(top, (ASC[ch] ?? 0.48) - 0.25);
      bot = Math.max(bot, (DESC[ch] ?? 0) + 0.25);
    }
    w.ihTop = top * w.size + 1;
    w.ihBot = bot * w.size + 1;
    w.ihh = (w.ihTop + w.ihBot) / 2;
    const c = Math.cos(w.ang);
    const s = Math.sin(w.ang);
    const shift = (w.ihBot - w.ihTop) / 2;
    w.bx = w.hx - s * shift;
    w.by = w.hy + c * shift;
  };
  // Greatest separation of two rotated ink boxes over their four separating axes; at or
  // above GAP_PX on any one axis the boxes are clear by that much true space.
  const satGap = (a, b) => {
    const dx = b.bx - a.bx;
    const dy = b.by - a.by;
    let best = -Infinity;
    for (const o of [a, b]) {
      const c = Math.cos(o.ang);
      const s = Math.sin(o.ang);
      for (const [ux, uy] of [[c, s], [-s, c]]) {
        const proj = (w) =>
          w.ihw * Math.abs(Math.cos(w.ang) * ux + Math.sin(w.ang) * uy) +
          w.ihh * Math.abs(-Math.sin(w.ang) * ux + Math.cos(w.ang) * uy);
        best = Math.max(best, Math.abs(dx * ux + dy * uy) - proj(a) - proj(b));
      }
    }
    return best;
  };
  const hit = (w) => {
    for (const o of words) {
      if (Math.abs(o.hx - w.hx) > 200 || Math.abs(o.hy - w.hy) > 90) continue;
      if (satGap(o, w) < GAP_PX - 0.01) return o;
    }
    return null;
  };

  // The features are single large words, each turned by its own region; the eye is the one
  // blue word on the plate.
  const features = [
    { text: 'brow', u: 0.2, v: 0.277, size: 23, rot: -0.04 },
    { text: 'eye', u: 0.185, v: 0.321, size: 24, rot: -0.03, blue: true },
    { text: 'nose', u: 0.101, v: 0.393, size: 24, rot: -0.95 },
    { text: 'cheek', u: 0.3, v: 0.402, size: 21, rot: 0.1 },
    { text: 'ear', u: 0.505, v: 0.415, size: 22, rot: -0.16 },
    { text: 'lip', u: 0.13, v: 0.462, size: 21, rot: -0.05 },
    { text: 'chin', u: 0.195, v: 0.578, size: 23, rot: 0.14 },
    { text: 'jaw', u: 0.325, v: 0.645, size: 25, rot: 0.42 },
    { text: 'collar', u: 0.375, v: 0.775, size: 25, rot: -0.05 },
    { text: 'coat', u: 0.7, v: 0.875, size: 27, rot: 0.06 },
  ];
  for (const f of features) {
    f.wpx = measure(f.text, f.size);
    f.hx = box.x + f.u * box.w;
    f.hy = box.y + f.v * box.h;
    f.ang = f.rot;
    f.d = darkness(f.u * box.w, f.v * box.h);
    bound(f);
    words.push(f);
  }

  // The dark masses are typeset row by row: a word about the region it crosses, 15 px tall
  // over the hat and the coat and 13 px over the narrower hair and neck, advanced so at
  // least 4 px of plate separates neighbours, and skipped whole where the row crosses a
  // feature word, the bare face, or a patch too light to carry ink.
  let rowCount = 0;
  let pick = 0;
  let y = ROW_PX + 2;
  while (y < box.h - 4 && rowCount < ROW_TARGET) {
    const v = y / box.h;
    const size = v < 0.245 || v >= 0.73 ? 15 : 13;
    let rsum = 0;
    let rcnt = 0;
    for (let sx = 0; sx < box.w; sx += 3) {
      const d = darkness(sx, y);
      if (d >= 0.08) {
        rsum += d;
        rcnt++;
      }
    }
    const rowD = rcnt ? rsum / rcnt : 0;
    const runs = [];
    let start = -1;
    for (let x = 0; x <= box.w + 3; x += 3) {
      const d = x < box.w ? darkness(x, y) : 0;
      if (d >= 0.08 && start < 0) start = x;
      if (start >= 0 && d < 0.08) {
        runs.push([start, x]);
        start = -1;
      }
    }
    for (const [a, b] of runs) {
      if (b - a < 30) continue;
      let x = a + 2;
      let guard = 0;
      while (b - x > 26 && guard++ < 64 && rowCount < ROW_TARGET) {
        const reg = regionOf((x + 14) / box.w, v);
        if (!ROW_REGIONS[reg]) {
          x += 12;
          continue;
        }
        const list = WORDS[reg];
        let text = '';
        for (let t = 0; t < list.length; t++) {
          const cand = list[(pick + t) % list.length];
          if (measure(cand, size) <= b - x - 4) {
            text = cand;
            pick += t + 1;
            break;
          }
        }
        if (!text) break;
        const wpx = measure(text, size);
        const word = {
          text,
          wpx,
          size,
          hx: box.x + x + wpx / 2,
          hy: box.y + y,
          d: darkness(x + wpx / 2, y),
        };
        word.ang = Math.max(-0.5, Math.min(0.5, word.d - 0.55)) * 0.3 + (rnd() - 0.5) * 0.1;
        if (word.d < 0.24) {
          x += 10;
          continue;
        }
        bound(word);
        const o = hit(word);
        if (o) {
          x = Math.max(x + 12, o.hx - box.x + o.ihw + GAP_PX + 2.5);
          continue;
        }
        words.push(word);
        rowCount++;
        x += wpx + GAP_PX + 2;
      }
    }
    y += size * 1.16 + 1;
  }

  // Draft slots: a jittered cloud on the plate, one per word, clear of the copy block.
  const wide = W >= 780;
  const inner = {
    x: plate.x + 34,
    y: (wide ? plate.y : copy.getBoundingClientRect().bottom + 10) + (wide ? 34 : 0),
    w: plate.w - 68,
    h: plate.y + plate.h - 34 - (wide ? plate.y + 34 : copy.getBoundingClientRect().bottom + 10),
  };
  let minDist = Math.sqrt((inner.w * inner.h) / Math.max(1, words.length)) * 0.92;
  const slots = [];
  const order = words.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const wi of order) {
    let sx = 0;
    let sy = 0;
    let ok = false;
    for (let attempt = 0; attempt < 120 && !ok; attempt++) {
      if (attempt > 0 && attempt % 40 === 0) minDist *= 0.9;
      sx = inner.x + 20 + rnd() * Math.max(1, inner.w - 40);
      sy = inner.y + 14 + rnd() * Math.max(1, inner.h - 28);
      ok = true;
      for (const s of slots) {
        const dx = s.x - sx;
        const dy = s.y - sy;
        if (dx * dx + dy * dy < minDist * minDist) {
          ok = false;
          break;
        }
      }
    }
    slots.push({ x: sx, y: sy });
    const w = words[wi];
    w.sx = sx;
    w.sy = sy;
    w.sang = (rnd() - 0.5) * 1.0;
    w.lift = 20 + rnd() * 36;
  }

  // The settle sweeps down the sheet one word at a time: a word's turn comes by the height
  // of its own place, so the cut at mid scroll runs across the middle of the face (hat,
  // brow, eye, nose, cheek set; chin, collar and coat still scattered). Words that share a
  // row start a beat apart, so one settles before the next lands.
  let minY = Infinity;
  let maxY = -Infinity;
  for (const w of words) {
    minY = Math.min(minY, w.hy);
    maxY = Math.max(maxY, w.hy);
  }
  const flight = words.slice().sort((p, q) => p.hy - q.hy || p.hx - q.hx);
  const C0 = 0.14;
  const SPAN = 0.74;
  const BEAT = 0.004;
  let lastY = NaN;
  let beat = 0;
  for (const w of flight) {
    if (w.hy !== lastY) {
      lastY = w.hy;
      beat = 0;
    }
    const vr = (w.hy - minY) / Math.max(1, maxY - minY);
    w.c = C0 + SPAN * vr + beat * BEAT;
    beat++;
  }
  flight.sort((p, q) => p.c - q.c);
  for (let i = 0; i < flight.length; i++) {
    const gap = Math.min(
      i > 0 ? flight[i].c - flight[i - 1].c : Infinity,
      i < flight.length - 1 ? flight[i + 1].c - flight[i].c : Infinity,
    );
    flight[i].hw = Math.max(0.0009, Math.min(FLIGHT_WINDOW * 0.3, gap * 0.6));
  }
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = PAGE;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = PLATE;
  ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
  ctx.strokeStyle = 'rgba(96, 72, 44, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = plate.y + 30; y < plate.y + plate.h - 20; y += 42) {
    ctx.moveTo(plate.x + 18, Math.round(y) + 0.5);
    ctx.lineTo(plate.x + plate.w - 18, Math.round(y) + 0.5);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(96, 72, 44, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(plate.x + 10.5, plate.y + 10.5, plate.w - 21, plate.h - 21);
  ctx.strokeStyle = 'rgba(96, 72, 44, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(plate.x + 18.5, plate.y + 18.5, plate.w - 37, plate.h - 37);
  // The plate carries a tonal ghost of the drawing that reveals vertically in lockstep with
  // the sweeping settle line: absent at the top of the scroll, halfway down the sitter at
  // mid scroll, and complete once the last row lands.
  const sweep = clamp01((progress - 0.08) / 0.8);
  if (sweep > 0.01 && ghostCanvas && ghostMask) {
    const mg = ghostMask.getContext('2d');
    mg.globalCompositeOperation = 'source-over';
    mg.clearRect(0, 0, mapW, mapH);
    mg.drawImage(ghostCanvas, 0, 0);
    if (sweep < 0.99) {
      mg.globalCompositeOperation = 'destination-in';
      const cut = sweep * mapH;
      const feather = Math.max(12, mapH * 0.14);
      const grad = mg.createLinearGradient(0, Math.max(0, cut - feather * 0.65), 0, Math.min(mapH, cut + feather * 0.35));
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      mg.fillStyle = grad;
      mg.fillRect(0, 0, mapW, mapH);
      mg.globalCompositeOperation = 'source-over';
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.28 * Math.min(1, sweep * 3);
    ctx.drawImage(ghostMask, box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // Subtle typesetting datum hairline tracking the active sweep front.
    if (sweep > 0.04 && sweep < 0.96) {
      const sy = Math.round(box.y + sweep * box.h) + 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(122, 58, 32, 0.42)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(plate.x + 24, sy);
      ctx.lineTo(plate.x + plate.w - 24, sy);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.font = '500 11px "Inter Var"';
  ctx.letterSpacing = '3px';
  ctx.fillStyle = 'rgba(70, 50, 30, 0.65)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PLATE IV — THE SITTER', plate.x + 28, plate.y + plate.h - 24);
  ctx.letterSpacing = '0px';

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let done = 0;
  for (const w of words) {
    const t = clamp01((progress - (w.c - w.hw)) / (2 * w.hw));
    if (t >= 1) done++;
    const e = t * t * (3 - 2 * t);
    const x = w.sx + (w.hx - w.sx) * e;
    const y = w.sy + (w.hy - w.sy) * e - Math.sin(Math.PI * e) * w.lift;
    const size = w.size * (SCATTER_SCALE + (1 - SCATTER_SCALE) * e);
    const ang = w.sang + (w.ang - w.sang) * e;
    ctx.globalAlpha = 0.62 + (0.78 + 0.2 * w.d - 0.62) * e;
    ctx.fillStyle = w.blue ? BLUE : `rgb(${INK})`;
    ctx.font = `italic 500 ${Math.max(8, Math.round(size))}px "Lora Var"`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillText(w.text, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  const label = `SETTLED ${pad3(done)}/${pad3(words.length)} WORDS`;
  if (label !== lastRead) {
    countEl.textContent = label;
    lastRead = label;
  }
  barEl.style.transform = `scaleX(${words.length ? done / words.length : 0})`;
}

function readProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp01(window.scrollY / max) : 0;
}

let fontsReady = false;
function start() {
  if (fontsReady) return;
  fontsReady = true;
  build();
  readProgress();
  requestAnimationFrame(frame);
}
Promise.race([
  Promise.all([
    document.fonts.load('italic 500 20px "Lora Var"'),
    document.fonts.load('500 11px "Inter Var"'),
  ]),
  new Promise((r) => setTimeout(r, 2500)),
]).then(start);

function frame() {
  readProgress();
  draw();
  requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  if (fontsReady) build();
}).observe(stage);
