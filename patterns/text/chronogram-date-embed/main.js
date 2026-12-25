import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const SWELL_START = 0.06;
const SWELL_SPAN = 0.44;
const GATHER_START = 0.56;
const GATHER_SPAN = 0.40;

// Exact chronogram: M(1000) + D(500) + C(100) + XL(40) + V(5) + III(3) = 1648
// No other M, D, C, L, X, V, I, U, or W letters appear anywhere in the inscription.
const LINES = [
  'A GREAT STONE, SET AT MORN OF DAY,',
  'CAST ON THE NEXT SHORE, TO LAST',
  'FOREVER, IN AN IRON RING.',
];

const ROMAN_SET = new Set(['M', 'D', 'C', 'X', 'L', 'V', 'I']);
const VALUE_LABEL = ['1000', '500', '100', '−10', '50', '5', '1', '1', '1'];
const VALUE_NUM = [1000, 500, 100, -10, 50, 5, 1, 1, 1];

const tablet = document.getElementById('tablet');
const arcLayer = document.getElementById('arcLayer');
const ghostLayer = document.getElementById('ghostLayer');
const romanSlots = document.getElementById('romanSlots');
const sumLine = document.getElementById('sumLine');
const foundCount = document.getElementById('foundCount');
const yearNumeral = document.getElementById('yearNumeral');
const statusPill = document.getElementById('statusPill');
const epiSub = document.getElementById('epiSub');

const lineEls = Array.from(document.querySelectorAll('.epi-line'));
const items = [];

LINES.forEach((text, lineIdx) => {
  const el = lineEls[lineIdx];
  for (const ch of text) {
    if (ROMAN_SET.has(ch)) {
      const idx = items.length;
      const wrap = document.createElement('span');
      wrap.className = 'num';
      wrap.innerHTML = `<span class="num-halo"></span><span class="num-val">${VALUE_LABEL[idx]}</span><span class="glyph">${ch}</span><span class="num-bar"></span>`;
      el.appendChild(wrap);

      const slot = document.createElement('div');
      slot.className = `foot-slot${idx === 3 || idx === 4 ? ' is-xl' : ''}`;
      slot.innerHTML = `<span class="foot-letter">${ch}</span>`;
      romanSlots.appendChild(slot);

      const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      arc.setAttribute('fill', 'none');
      arc.setAttribute('stroke', '#a31c1c');
      arc.setAttribute('stroke-width', '1.15');
      arc.setAttribute('stroke-dasharray', '3 4');
      arc.setAttribute('opacity', '0');
      arcLayer.appendChild(arc);

      const ghost = document.createElement('div');
      ghost.className = 'ghost-num';
      ghost.textContent = ch;
      ghostLayer.appendChild(ghost);

      items.push({
        ch,
        idx,
        wrap,
        glyph: wrap.querySelector('.glyph'),
        halo: wrap.querySelector('.num-halo'),
        val: wrap.querySelector('.num-val'),
        bar: wrap.querySelector('.num-bar'),
        slot,
        footLetter: slot.querySelector('.foot-letter'),
        arc,
        ghost,
        src: null,
        dst: null,
      });
    } else {
      const span = document.createElement('span');
      span.className = 'plain';
      span.textContent = ch;
      el.appendChild(span);
    }
  }
});

const plainEls = Array.from(document.querySelectorAll('.plain'));

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function lerpColor(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

const INK = [36, 31, 26];
const DIM_INK = [108, 99, 88];
const CARMINE = [163, 28, 28];

let geom = null;

function measure() {
  const tr = tablet.getBoundingClientRect();
  arcLayer.setAttribute('viewBox', `0 0 ${Math.round(tr.width)} ${Math.round(tr.height)}`);
  geom = { w: tr.width, h: tr.height };

  for (const it of items) {
    const sr = it.glyph.getBoundingClientRect();
    const dr = it.slot.getBoundingClientRect();
    it.src = { x: sr.left - tr.left + sr.width / 2, y: sr.top - tr.top + sr.height / 2 };
    it.dst = { x: dr.left - tr.left + dr.width / 2, y: dr.top - tr.top + dr.height / 2 };

    // Clean smooth downward cubic guide curve
    const cp1x = it.src.x;
    const cp1y = it.src.y + (it.dst.y - it.src.y) * 0.48;
    const cp2x = it.dst.x;
    const cp2y = it.dst.y - (it.dst.y - it.src.y) * 0.38;
    it.arc.setAttribute(
      'd',
      `M ${it.src.x.toFixed(1)} ${it.src.y.toFixed(1)} C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${it.dst.x.toFixed(1)} ${it.dst.y.toFixed(1)}`
    );
  }
}

function cubicBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function render(p) {
  if (!geom) measure();

  const swellGap = (SWELL_SPAN - 0.16) / (items.length - 1);
  const gatherGap = (GATHER_SPAN - 0.22) / (items.length - 1);

  let found = 0;
  let runningSum = 0;
  let landed = 0;

  // Gently recede non-numeral letters once the numerals dominate
  const recedeT = clamp01((p - 0.28) / 0.42);
  const plainCol = lerpColor(INK, DIM_INK, recedeT * 0.72);
  for (const pel of plainEls) {
    pel.style.color = plainCol;
  }

  for (const it of items) {
    const sStart = SWELL_START + it.idx * swellGap;
    const sU = clamp01((p - sStart) / 0.16);
    const sE = easeOutCubic(sU);

    // Phase 1: numeral swells and re-inks carmine in place
    const scalePeak = Math.sin(sU * Math.PI) * 0.18;
    const scale = 1 + sE * 0.38 + scalePeak;
    it.wrap.style.transform = `translateY(${(-sE * 3).toFixed(1)}px) scale(${scale.toFixed(3)})`;
    it.glyph.style.color = lerpColor(INK, CARMINE, sE);
    it.glyph.style.fontWeight = String(Math.round(500 + sE * 220));
    it.bar.style.opacity = sE.toFixed(3);
    it.bar.style.transform = `scaleX(${sE.toFixed(3)})`;

    const haloT = Math.sin(sU * Math.PI);
    it.halo.style.opacity = (haloT * 0.85).toFixed(3);
    it.halo.style.transform = `translate(-50%, -50%) scale(${(0.55 + sU * 0.95).toFixed(3)})`;

    // Value superscript visible while numerals stand highlighted, softly lingers at the end
    const valFade = p > 0.78 ? 1 - (p - 0.78) * 1.4 : 1;
    it.val.style.opacity = (sE * clamp01(valFade)).toFixed(3);

    if (sU > 0.35) found++;

    // Phase 2: arc traces and ghost numeral travels cleanly down into the foot plinth
    const gStart = GATHER_START + it.idx * gatherGap;
    const gU = clamp01((p - gStart) / 0.22);
    const gE = easeInOut(gU);

    if (gU > 0 && gU < 1 && it.src && it.dst) {
      const cp1y = it.src.y + (it.dst.y - it.src.y) * 0.48;
      const cp2y = it.dst.y - (it.dst.y - it.src.y) * 0.38;
      const gx = cubicBezier(it.src.x, it.src.x, it.dst.x, it.dst.x, gE);
      const gy = cubicBezier(it.src.y, cp1y, cp2y, it.dst.y, gE);
      it.ghost.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(1.15 - gE * 0.15).toFixed(3)})`;
      it.ghost.style.opacity = (Math.sin(gU * Math.PI) * 0.98).toFixed(3);
    } else {
      it.ghost.style.opacity = '0';
    }

    // Arc fades gently after landing so end-frame stays clean & legible
    const arcAlpha = gU <= 0 ? 0 : gU < 1 ? 0.38 * Math.sin(gU * Math.PI) + 0.18 : 0.14;
    it.arc.setAttribute('opacity', arcAlpha.toFixed(3));

    const landT = easeOutCubic(clamp01((gU - 0.65) / 0.35));
    it.footLetter.style.opacity = landT.toFixed(3);
    it.footLetter.style.transform = `translateY(${((1 - landT) * -14).toFixed(1)}px) scale(${(0.84 + landT * 0.16).toFixed(3)})`;

    if (landT > 0.45) {
      landed++;
      runningSum += VALUE_NUM[it.idx];
    }
  }

  foundCount.textContent = `${found} / 9`;
  foundCount.style.color = found > 0 ? '#a31c1c' : '#241f1a';

  if (landed === 0) {
    yearNumeral.textContent = '————';
    yearNumeral.style.color = '#6a6054';
    sumLine.textContent = found > 0 ? `${found} numerals enlarging in place` : 'Awaiting numeral extraction';
  } else if (landed < 9) {
    yearNumeral.textContent = String(runningSum);
    yearNumeral.style.color = '#a31c1c';
    sumLine.textContent = `Gathering sequence · running sum ${runningSum}`;
  } else {
    yearNumeral.textContent = '1648';
    yearNumeral.style.color = '#a31c1c';
    sumLine.textContent = 'M (1000) + D (500) + C (100) + XL (40) + V (5) + III (3) = 1648';
    sumLine.style.opacity = '1';
  }

  if (p < 0.08) {
    statusPill.textContent = 'INSCRIPTION · PLAIN';
    statusPill.style.color = '#6a6054';
    statusPill.style.borderColor = '#bfb39d';
    epiSub.textContent = 'Nine Roman numerals lie concealed within the carved sentence';
  } else if (p < 0.85) {
    statusPill.textContent = `DECODING · ${found} / 9 NUMERALS`;
    statusPill.style.color = '#a31c1c';
    statusPill.style.borderColor = 'rgba(163, 28, 28, 0.45)';
    epiSub.textContent = 'Highlighting M · D · C · X · L · V · I · I · I in reading order';
  } else {
    statusPill.textContent = 'ANNO MDCXLVIII · 1648';
    statusPill.style.color = '#a31c1c';
    statusPill.style.borderColor = '#a31c1c';
    epiSub.textContent = 'Chronogram resolved — year embedded directly in the inscription';
  }
}

document.fonts.ready.then(() => {
  measure();
  render(proxy.p);
});

window.addEventListener('resize', () => {
  measure();
  render(proxy.p);
});

const proxy = { p: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  proxy.p = 1;
  measure();
  render(1);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => render(proxy.p),
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
