/**
 * Measure lens reflow. A wall of set type at the reading measure; a clear
 * brass lens rests on it — glass, so the wall reads through — and drags
 * across it. While it travels, every word whose wide-setting box falls
 * under the glass is re-laid at the lens's narrow measure, live, so the
 * island's lines break and a new rag forms while the wall keeps its own
 * setting. The covered chip reads the words inside the glass at that
 * instant; the lens chip says AT REST until the glass takes hold.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280,
  DESIGN_H = 720;
const FONT_PX = 21; // wall type size; one em of the measure
const LEAD_W = 34; // leading on the wall
const LEAD_N = 27; // leading inside the lens
const WALL_X = 620,
  WALL_TOP = 88,
  WALL_EM = 26; // wall measure in em of FONT_PX
const WALL_W = WALL_EM * FONT_PX;
const LENS_R = 150,
  LENS_X0 = 760,
  LENS_Y = 360,
  LENS_EM = 13; // the narrow measure, in em
const LENS_INSET = LENS_R - (LENS_EM * FONT_PX) / 2;
const DRAG_RANGE = 320; // px of pointer travel, left to right
const CAP_OPEN_PX = 70; // drag that slides the brass cap off
const BONE = '#eae2cf';
const BRASS = '#d8b870',
  BRASS_DEEP = '#8a6a2e',
  BRASS_EDGE = '#54401a';
const PARAGRAPH =
  'Set the wall at the reading measure and leave it alone. Twenty-six ems to ' +
  'the line is the old classroom number: long enough that the eye sweeps, ' +
  'short enough that it finds the next line without a double take. The rag on ' +
  'the right is the wall\u2019s signature, and the class learns to read it the ' +
  'way it reads a face. Slide the lens beneath the wall, though, and every ' +
  'rule it covers re-answers: the same words break at thirteen ems, the rag ' +
  'reforms, a short line lands where a full one stood. Nothing is retyped. ' +
  'The lens only asks the same paragraph a narrower question, and the ' +
  'paragraph answers live. Park it and the island holds, a small proof that ' +
  'measure, not the words, decides the shape of a page.';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const hit = document.querySelector('[data-hit]');
const chipWall = document.querySelector('[data-chip-wall]');
const chipLens = document.querySelector('[data-chip-lens]');
const coveredChip = document.querySelector('[data-covered]');

let u = 1;
let words = [];
let wordWide = [];
let wideLines = [];
let dragX = 0;
let pressed = false;
let grabX = 0;
let grabDrag = 0;
let lastCount = -1;
let lastLensState = '';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function buildWords() {
  ctx.font = `500 ${FONT_PX}px "Inter Var"`;
  const space = ctx.measureText(' ').width;
  words = PARAGRAPH.split(/\s+/).map((text) => ({
    text,
    w: ctx.measureText(text).width,
    space,
  }));
  wideLines = [];
  wordWide = [];
  let current = [];
  let x = 0;
  const push = () => {
    wideLines.push(current);
    current = [];
    x = 0;
  };
  words.forEach((word, wi) => {
    const add = current.length ? word.space : 0;
    if (current.length && x + add + word.w > WALL_W) push();
    wordWide.push({ line: wideLines.length, x });
    current.push(wi);
    x += add + word.w;
  });
  if (current.length) wideLines.push(current);
}

// Which words the glass covers right now, and their re-set narrow layout.
function layoutIsland(lensX) {
  const inner = LENS_R - LENS_INSET;
  // The lens re-sets the whole lines it covers — one contiguous run of the
  // paragraph, so the island always reads as set prose.
  const covered = [];
  const first = Math.max(0, Math.ceil((LENS_Y - LENS_R + 10 - WALL_TOP) / LEAD_W));
  const last = Math.min(wideLines.length - 1, Math.floor((LENS_Y + LENS_R - 10 - WALL_TOP) / LEAD_W));
  for (let li = first; li <= last; li++) {
    wideLines[li].forEach((wi) => covered.push(wi));
  }
  // Break the run to the circle's chord at each line's own height, so no
  // glyph is sliced by the rim; rows centre inside the glass.
  const lines = [];
  const placed = [];
  let idx = 0;
  for (let dy = -inner + 16; dy <= inner - 14 && idx < covered.length; dy += LEAD_N) {
    const chord = 2 * Math.sqrt(Math.max(0, inner * inner - dy * dy)) - 12;
    if (chord < 30) continue;
    const row = [];
    let x = 0;
    while (idx < covered.length) {
      const word = words[covered[idx]];
      const add = row.length ? word.space : 0;
      if (x + add + word.w > chord) break;
      row.push({ wi: covered[idx], x: x + add });
      placed.push(covered[idx]);
      x += add + word.w;
      idx++;
    }
    if (!row.length) break;
    lines.push({ dy, row, width: x });
  }
  return { lines, placed };
}

// Words of the wide wall whose centres sit inside the clear glass.
function countUnder(lensX) {
  const r = LENS_R - LENS_INSET;
  let n = 0;
  for (let wi = 0; wi < words.length; wi++) {
    const cx = WALL_X + wordWide[wi].x + words[wi].w / 2;
    const cy = WALL_TOP + wordWide[wi].line * LEAD_W + 25 - 7;
    const dx = cx - lensX;
    const dy = cy - LENS_Y;
    if (dx * dx + dy * dy <= r * r) n++;
  }
  return n;
}

function ring(x, y, r, w, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function render() {
  const lensX = LENS_X0 + dragX;
  const open = clamp(dragX / CAP_OPEN_PX, 0, 1);
  const island = layoutIsland(lensX);
  // The chip counts the words actually inside the glass: the wall's own
  // words while the glass rests clear, the island's run once it yields.
  const shown = open > 0.02 ? island.placed.length : countUnder(lensX);
  if (shown !== lastCount) {
    coveredChip.textContent = `COVERED · ${shown} WORD${shown === 1 ? '' : 'S'}`;
    lastCount = shown;
  }
  // The lens chip tells the truth of the state: at rest it says so; while
  // the glass re-sets, it carries the narrow measure.
  const lensState = open > 0.02 ? 'reading' : 'rest';
  if (lensState !== lastLensState) {
    chipLens.innerHTML = lensState === 'rest' ? 'LENS AT REST' : 'LENS <b>13 EM</b>';
    lastLensState = lensState;
  }

  // Slate wall.
  const wall = ctx.createRadialGradient(640, 320, 140, 640, 380, 920);
  wall.addColorStop(0, '#57626d');
  wall.addColorStop(1, '#434d57');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1280, 720);

  // The em ruler above the wall.
  ctx.strokeStyle = 'rgba(234,226,207,0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(WALL_X, 64.5);
  ctx.lineTo(WALL_X + WALL_W, 64.5);
  for (let e = 0; e <= WALL_EM; e++) {
    const x = WALL_X + e * FONT_PX;
    const tick = e % 5 === 0 ? 9 : 4.5;
    ctx.moveTo(x, 64.5);
    ctx.lineTo(x, 64.5 + tick);
  }
  ctx.stroke();
  ctx.font = '600 12px "Inter Var"';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = 'rgba(234,226,207,0.62)';
  ctx.fillText(`MEASURE · ${WALL_EM} EM`, WALL_X, 46);
  ctx.letterSpacing = '0px';

  // The wall of type, wide measure.
  ctx.font = `500 ${FONT_PX}px "Inter Var"`;
  ctx.fillStyle = BONE;
  wideLines.forEach((lineWords, li) => {
    const base = WALL_TOP + li * LEAD_W + 25;
    lineWords.forEach((wi) => ctx.fillText(words[wi].text, WALL_X + wordWide[wi].x, base));
  });

  // The rim's shadow: a soft ring hugging the metal, never washing the glass.
  const shadow = ctx.createRadialGradient(
    lensX + 6,
    LENS_Y + 10,
    LENS_R - 12,
    lensX + 6,
    LENS_Y + 10,
    LENS_R + 22
  );
  shadow.addColorStop(0, 'rgba(15,19,23,0)');
  shadow.addColorStop(0.52, 'rgba(15,19,23,0.26)');
  shadow.addColorStop(1, 'rgba(15,19,23,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(lensX + 6, LENS_Y + 10, LENS_R + 22, 0, Math.PI * 2);
  ctx.fill();

  // As the drag opens the glass, the wall yields its lines to the island:
  // erase with the wall's own field, then lay the re-set run inside the clip.
  const yieldA = smooth(0.04, 0.6, open);
  if (yieldA > 0.01) {
    const inner = LENS_R - LENS_INSET;
    ctx.globalAlpha = yieldA;
    ctx.fillStyle = wall;
    ctx.beginPath();
    ctx.arc(lensX, LENS_Y, inner + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (yieldA > 0.01 && island.lines.length) {
    const inner = LENS_R - LENS_INSET;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lensX, LENS_Y, inner, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = yieldA;
    ctx.fillStyle = BONE;
    island.lines.forEach(({ dy, row, width }) => {
      const base = LENS_Y + dy + 8;
      const startX = lensX - width / 2;
      row.forEach(({ wi, x }) => ctx.fillText(words[wi].text, startX + x, base));
    });
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // The glass itself, at every position: clear at rest — a faint sheen, a
  // bevel that bends the light at the rim, a highlight where the lamp
  // catches it — so every line of the wall reads through.
  const glassR = LENS_R - 9;
  const glass = ctx.createRadialGradient(lensX, LENS_Y, 0, lensX, LENS_Y, glassR);
  glass.addColorStop(0, 'rgba(255,255,255,0.04)');
  glass.addColorStop(0.82, 'rgba(255,255,255,0.025)');
  glass.addColorStop(0.9, 'rgba(234,226,207,0.09)');
  glass.addColorStop(0.965, 'rgba(15,19,23,0.12)');
  glass.addColorStop(1, 'rgba(234,226,207,0.06)');
  ctx.beginPath();
  ctx.arc(lensX, LENS_Y, glassR, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(lensX, LENS_Y, glassR - 7, Math.PI * 1.08, Math.PI * 1.55);
  ctx.stroke();

  // Brass rim and thumb lug.
  ring(lensX, LENS_Y, LENS_R + 1, 2.5, BRASS_EDGE);
  ring(lensX, LENS_Y, LENS_R - 5, 11, BRASS_DEEP);
  ring(lensX, LENS_Y, LENS_R - 9.5, 3, BRASS);
  const lug = Math.PI * 0.31;
  const lugX = lensX + Math.cos(lug) * LENS_R;
  const lugY = LENS_Y + Math.sin(lug) * LENS_R;
  ctx.beginPath();
  ctx.arc(lugX, lugY, 9, 0, Math.PI * 2);
  ctx.fillStyle = BRASS;
  ctx.fill();
  ctx.strokeStyle = BRASS_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();

}

function sync() {
  const lensX = LENS_X0 + dragX;
  hit.style.left = `${lensX - 160}px`;
  hit.style.top = `${LENS_Y - 160}px`;
}

hit.addEventListener('pointerdown', (e) => {
  pressed = true;
  grabX = e.clientX;
  grabDrag = dragX;
  hit.setPointerCapture(e.pointerId);
});
hit.addEventListener('pointermove', (e) => {
  if (!pressed) return;
  dragX = clamp(grabDrag + (e.clientX - grabX) / u, 0, DRAG_RANGE);
  render();
  sync();
});
const release = (e) => {
  if (!pressed) return;
  pressed = false;
  try {
    hit.releasePointerCapture(e.pointerId);
  } catch {}
};
hit.addEventListener('pointerup', release);
hit.addEventListener('pointercancel', release);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  u = Math.min(w / DESIGN_W, h / DESIGN_H);
  frame.style.transform = `scale(${u})`;
  frame.style.left = `${(w - DESIGN_W * u) / 2}px`;
  frame.style.top = `${(h - DESIGN_H * u) / 2}px`;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(2, Math.round(DESIGN_W * u * dpr));
  canvas.height = Math.max(2, Math.round(DESIGN_H * u * dpr));
  ctx.setTransform(dpr * u, 0, 0, dpr * u, 0, 0);
  render();
  sync();
}
window.addEventListener('resize', resize);

chipWall.innerHTML = `WALL <b>${WALL_EM} EM</b>`;
chipLens.innerHTML = `LENS <b>${LENS_EM} EM</b>`;
buildWords();
resize();
let started = false;
const start = () => {
  if (started) return;
  started = true;
  buildWords();
  lastCount = -1;
  render();
};
document.fonts.ready.then(start);
