/**
 * Wave distortion marquee: two opposing full-bleed typographic rows stream continuously across
 * the viewport while every measured glyph rides a vertical sinusoidal displacement wave and
 * tilts tangentially along the slope.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROW_TEXTS = [
  'HARMONIC DRIFT · FLUID SIGNAL · ',
  'RESONANT TYPE · KINETIC FIELD · ',
];
const SPEED_PX = 148; // horizontal marquee travel speed in px/s
const WAVE_AMP = 38; // peak vertical sinusoidal displacement in px
const WAVE_WAVELENGTH = 560; // horizontal distance in px for one full sine cycle
const WAVE_SPEED = 2.6; // angular phase velocity in rad/s
const TILT_DEG = 8.5; // tangential glyph rotation at wave zero-crossings
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rowEls = [...document.querySelectorAll('[data-row]')];
const phaseEl = document.querySelector('[data-phase]');
const wavePaths = [document.querySelector('[data-wave-a]'), document.querySelector('[data-wave-b]')];
const rows = [];

function buildRows() {
  const stageWidth = Math.max(640, stage.clientWidth);
  rows.length = 0;

  rowEls.forEach((rowEl, rowIndex) => {
    rowEl.classList.remove('positioned');
    rowEl.textContent = '';

    const phrase = ROW_TEXTS[rowIndex];
    const items = [];

    const appendPhrase = () => {
      for (const ch of phrase) {
        const span = document.createElement('span');
        span.className = ch === '·' ? 'glyph accent' : 'glyph';
        span.textContent = ch === ' ' ? '\u00A0' : ch;
        rowEl.appendChild(span);
        items.push({ el: span, baseX: 0, width: 0 });
      }
    };

    appendPhrase();
    let totalWidth = rowEl.scrollWidth || 1;
    while (totalWidth < stageWidth + 420) {
      appendPhrase();
      totalWidth = rowEl.scrollWidth;
    }

    let cursor = 0;
    for (const item of items) {
      const rect = item.el.getBoundingClientRect();
      item.baseX = cursor;
      item.width = rect.width;
      cursor += rect.width;
    }

    rowEl.classList.add('positioned');
    rows.push({
      dir: rowIndex === 0 ? -1 : 1,
      phaseOffset: rowIndex * Math.PI * 0.85,
      totalWidth: Math.max(cursor, stageWidth + 200),
      items,
    });
  });
}

function updateGuide(t) {
  const k = (Math.PI * 2) / WAVE_WAVELENGTH;
  const bases = [125, 295];
  wavePaths.forEach((path, idx) => {
    const phaseOffset = idx * Math.PI * 0.85;
    let d = '';
    for (let x = 0; x <= 1280; x += 24) {
      const y = bases[idx] + Math.sin(x * k + t * WAVE_SPEED + phaseOffset) * WAVE_AMP;
      d += `${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)} `;
    }
    path.setAttribute('d', d);
  });
}

function render(now) {
  const t = now / 1000;
  const k = (Math.PI * 2) / WAVE_WAVELENGTH;
  const deg = Math.round(((t * WAVE_SPEED * 180) / Math.PI) % 360);
  phaseEl.textContent = `PHASE ${String(deg).padStart(3, '0')}°`;

  for (const row of rows) {
    const pad = 160;
    const span = row.totalWidth;
    const shift = row.dir * SPEED_PX * t;
    for (const item of row.items) {
      let x = (item.baseX + shift) % span;
      if (x < -pad) x += span;
      if (x > span - pad) x -= span;
      const phase = x * k + t * WAVE_SPEED + row.phaseOffset;
      const y = Math.sin(phase) * WAVE_AMP;
      const rot = Math.cos(phase) * TILT_DEG;
      item.el.style.transform = `translate3d(${x.toFixed(1)}px, calc(-50% + ${y.toFixed(1)}px), 0) rotate(${rot.toFixed(2)}deg)`;
    }
  }

  updateGuide(t);
  requestAnimationFrame(render);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(buildRows, 120);
});

document.fonts.ready.then(() => {
  buildRows();
  requestAnimationFrame(render);
});
