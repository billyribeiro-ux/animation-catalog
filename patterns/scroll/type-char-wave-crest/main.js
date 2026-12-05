/**
 * Char wave crest. The headline is split into per-character spans; one travelling sine, whose
 * phase advances with scroll progress, is sampled at every glyph's index. Characters near the
 * crest lift, rock and warm toward the accent colour, and an SVG hairline draws the same wave
 * behind the type so the crest stays legible between letters.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHASE_SPAN = Math.PI * 2 * 1.75; // total phase the crest travels over the full scroll
const CHARS_PER_CYCLE = 7.5; // characters per full sine cycle along the line
const AMPLITUDE_RATIO = 0.34; // wave height as a share of the headline font size
const TILT = 7; // degrees a glyph rocks at the steepest slope
const CREST_FOCUS = 2.4; // how tightly the warm tint hugs the crest
const INK = [27, 22, 19];
const ACCENT = [194, 67, 30];
// ---------------------------------------------------------------------------------------------

const headline = document.querySelector('[data-headline]');
const center = document.querySelector('.center');
const readout = document.querySelector('[data-readout]');
const waveSvg = document.querySelector('[data-wave]');
const wavePath = document.querySelector('[data-wavepath]');

let chars = [];
let amp = 30;
let box = { w: 1, h: 1, base: 0 };

function split() {
  const words = headline.textContent.trim().split(/\s+/);
  headline.textContent = '';
  chars = [];
  words.forEach((word, wi) => {
    const wrap = document.createElement('span');
    wrap.className = 'word';
    for (const glyph of word) {
      const span = document.createElement('span');
      span.className = 'char';
      span.textContent = glyph;
      wrap.appendChild(span);
      chars.push(span);
    }
    headline.appendChild(wrap);
    if (wi < words.length - 1) headline.appendChild(document.createTextNode(' '));
  });
}

const mix = (t) =>
  `rgb(${Math.round(INK[0] + (ACCENT[0] - INK[0]) * t)},${Math.round(
    INK[1] + (ACCENT[1] - INK[1]) * t
  )},${Math.round(INK[2] + (ACCENT[2] - INK[2]) * t)})`;

function layout() {
  const hRect = headline.getBoundingClientRect();
  const cRect = center.getBoundingClientRect();
  const fontSize = parseFloat(getComputedStyle(headline).fontSize);
  amp = fontSize * AMPLITUDE_RATIO;
  const padY = amp * 2.6;
  const x = hRect.left - cRect.left - hRect.width * 0.05;
  const w = hRect.width * 1.1;
  const y = hRect.top - cRect.top - padY;
  const h = hRect.height + padY * 2;
  box = { w, h, base: hRect.height / 2 + padY };
  waveSvg.style.left = `${x}px`;
  waveSvg.style.top = `${y}px`;
  waveSvg.style.width = `${w}px`;
  waveSvg.style.height = `${h}px`;
  waveSvg.setAttribute('viewBox', `0 0 ${Math.round(w)} ${Math.round(h)}`);
}

function render(p) {
  const n = chars.length;
  for (let i = 0; i < n; i++) {
    const phase = p * PHASE_SPAN + (i / CHARS_PER_CYCLE) * Math.PI * 2;
    const s = Math.sin(phase);
    const lift = ((s + 1) / 2) ** CREST_FOCUS;
    const y = s * amp;
    const rock = Math.cos(phase) * TILT;
    chars[i].style.transform = `translateY(${y.toFixed(1)}px) rotate(${rock.toFixed(2)}deg)`;
    chars[i].style.color = mix(lift);
  }
  const steps = 56;
  let d = '';
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const idx = t * (n - 1);
    const phase = p * PHASE_SPAN + (idx / CHARS_PER_CYCLE) * Math.PI * 2;
    const y = box.base + Math.sin(phase) * amp * 0.92;
    d += `${k === 0 ? 'M' : 'L'}${(t * box.w).toFixed(1)} ${y.toFixed(1)}`;
  }
  wavePath.setAttribute('d', d);
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

function frame() {
  render(progress());
  requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  split();
  layout();
  render(0);
  requestAnimationFrame(frame);
});

window.addEventListener('resize', () => {
  layout();
});
