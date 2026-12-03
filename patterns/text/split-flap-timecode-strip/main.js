/**
 * Split-Flap Timecode Strip.
 *
 * A cinema HH:MM:SS:FF mechanical split-flap strip built from eight hinged digit drums.
 * Every cell renders static top/bottom halves plus a 3D falling upper leaf and landing lower
 * leaf whose cast shadow darkens proportionally to the fold angle, creating authentic top-half
 * depth as frames, seconds and minutes roll over.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FILM_FPS = 24; // cinema frames per second before seconds increment (00–23)
const STEP_RATE = 4.6; // mechanical frame flips per second for crisp readable motion
const FLIP_FRACTION = 0.78; // share of each tick spent actively folding the mechanical flap
const START_TIMECODE = [1, 42, 58, 17]; // initial [HH, MM, SS, FF] near a second/minute roll
// ---------------------------------------------------------------------------------------------

const housing = document.querySelector('[data-housing]');
const bar = document.querySelector('[data-bar]');
const counter = document.querySelector('[data-frame-counter]');

const GROUPS = [
  { label: 'HRS', frames: false },
  { label: 'MIN', frames: false },
  { label: 'SEC', frames: false },
  { label: 'FRM', frames: true },
];

const cells = [];

function createFlapCell() {
  const el = document.createElement('div');
  el.className = 'flap';
  el.innerHTML = `
    <div class="half half--top"><span class="glyph" data-static-top>0</span></div>
    <div class="half half--bottom"><span class="glyph" data-static-bottom>0</span></div>
    <div class="half half--top half--upper-leaf"><span class="glyph" data-leaf-top>0</span><div class="shade" data-shade-top></div></div>
    <div class="half half--bottom half--lower-leaf"><span class="glyph" data-leaf-bottom>0</span><div class="shade" data-shade-bottom></div></div>
    <div class="hinge" aria-hidden="true"></div>
  `;
  return {
    el,
    staticTop: el.querySelector('[data-static-top]'),
    staticBottom: el.querySelector('[data-static-bottom]'),
    leafTop: el.querySelector('[data-leaf-top]'),
    leafBottom: el.querySelector('[data-leaf-bottom]'),
    upperLeaf: el.querySelector('.half--upper-leaf'),
    lowerLeaf: el.querySelector('.half--lower-leaf'),
    shadeTop: el.querySelector('[data-shade-top]'),
    shadeBottom: el.querySelector('[data-shade-bottom]'),
  };
}

GROUPS.forEach((group, groupIndex) => {
  if (groupIndex > 0) {
    const colon = document.createElement('div');
    colon.className = `colon${group.frames ? ' colon--frames' : ''}`;
    colon.setAttribute('aria-hidden', 'true');
    colon.innerHTML = '<i></i><i></i>';
    housing.appendChild(colon);
  }
  const pair = document.createElement('div');
  pair.className = `pair${group.frames ? ' pair--frames' : ''}`;
  const digitsWrap = document.createElement('div');
  digitsWrap.className = 'pair-digits';
  for (let d = 0; d < 2; d++) {
    const cell = createFlapCell();
    cells.push(cell);
    digitsWrap.appendChild(cell.el);
  }
  const label = document.createElement('span');
  label.className = 'pair-label';
  label.textContent = group.label;
  pair.append(digitsWrap, label);
  housing.appendChild(pair);
});

const baseFrames =
  ((START_TIMECODE[0] * 3600 + START_TIMECODE[1] * 60 + START_TIMECODE[2]) * FILM_FPS) +
  START_TIMECODE[3];

function digitsForFrame(totalFrames) {
  const f = ((totalFrames % FILM_FPS) + FILM_FPS) % FILM_FPS;
  const totalSec = Math.floor(totalFrames / FILM_FPS);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60) % 60;
  const h = Math.floor(totalSec / 3600) % 24;
  return [
    Math.floor(h / 10), h % 10,
    Math.floor(m / 10), m % 10,
    Math.floor(s / 10), s % 10,
    Math.floor(f / 10), f % 10,
  ];
}

function applyCell(cell, prevDigit, nextDigit, progress) {
  const changing = prevDigit !== nextDigit && progress > 0 && progress < 1;
  if (!changing) {
    const shown = progress >= 1 ? nextDigit : prevDigit;
    cell.staticTop.textContent = shown;
    cell.staticBottom.textContent = shown;
    cell.leafTop.textContent = shown;
    cell.leafBottom.textContent = shown;
    cell.upperLeaf.style.transform = 'rotateX(0deg)';
    cell.lowerLeaf.style.transform = 'rotateX(90deg)';
    cell.shadeTop.style.opacity = '0';
    cell.shadeBottom.style.opacity = '0';
    return;
  }

  // Static top already reveals the incoming digit; static bottom holds the outgoing digit.
  cell.staticTop.textContent = nextDigit;
  cell.staticBottom.textContent = prevDigit;
  cell.leafTop.textContent = prevDigit;
  cell.leafBottom.textContent = nextDigit;

  if (progress < 0.5) {
    const u = progress * 2;
    const ease = u * u;
    cell.upperLeaf.style.transform = `rotateX(${(-90 * ease).toFixed(2)}deg)`;
    cell.lowerLeaf.style.transform = 'rotateX(90deg)';
    cell.shadeTop.style.opacity = (0.72 * ease).toFixed(3);
    cell.shadeBottom.style.opacity = '0';
  } else {
    const u = (progress - 0.5) * 2;
    const ease = 1 - ((1 - u) * (1 - u));
    cell.upperLeaf.style.transform = 'rotateX(-90deg)';
    cell.lowerLeaf.style.transform = `rotateX(${(90 * (1 - ease)).toFixed(2)}deg)`;
    cell.shadeTop.style.opacity = '0';
    cell.shadeBottom.style.opacity = (0.62 * (1 - ease)).toFixed(3);
  }
}

const t0 = performance.now() - 80;

function render(nowMs) {
  const elapsedSec = (nowMs - t0) / 1000;
  const tickFloat = elapsedSec * STEP_RATE;
  const tickIndex = Math.floor(tickFloat);
  const tickFrac = tickFloat - tickIndex;
  const flipProgress = Math.min(1, tickFrac / FLIP_FRACTION);

  const prevDigits = digitsForFrame(baseFrames + tickIndex);
  const nextDigits = digitsForFrame(baseFrames + tickIndex + 1);

  for (let i = 0; i < cells.length; i++) {
    applyCell(cells[i], prevDigits[i], nextDigits[i], flipProgress);
  }

  const currentFrameInSec = (baseFrames + tickIndex + (flipProgress >= 0.5 ? 1 : 0)) % FILM_FPS;
  bar.style.transform = `scaleX(${((currentFrameInSec + flipProgress) / FILM_FPS).toFixed(4)})`;
  counter.textContent = `FRAME ${String(currentFrameInSec).padStart(2, '0')} / ${FILM_FPS} · +${tickIndex}F`;
}

document.fonts.ready.then(() => {
  render(performance.now());
  const loop = (ms) => {
    render(ms);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
