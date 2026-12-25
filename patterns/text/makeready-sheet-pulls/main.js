import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const sheet1 = document.getElementById('sheet-1');
const sheet2 = document.getElementById('sheet-2');
const sheet3 = document.getElementById('sheet-3');
const sheet4 = document.getElementById('sheet-4');
const slipLead = document.getElementById('slip-lead');
const slipMeta = document.getElementById('slip-meta');
const seal = document.getElementById('approval-seal');
const tick = document.getElementById('approval-tick');
const progressFill = document.getElementById('progress-fill');

const roSheet = document.getElementById('ro-sheet');
const roOffset = document.getElementById('ro-offset');
const roStatus = document.getElementById('ro-status');
const logItems = Array.from(document.querySelectorAll('#pull-log li'));

const pencilStrokes = Array.from(document.querySelectorAll('.pencil-stroke'));
const pencilNotes = Array.from(document.querySelectorAll('.pencil-note'));

const strokeLengths = pencilStrokes.map((el) => {
  const len = el.getTotalLength();
  el.style.strokeDasharray = `${len}`;
  el.style.strokeDashoffset = `${len}`;
  return len;
});

const tickLen = tick.getTotalLength();
tick.style.strokeDasharray = `${tickLen}`;
tick.style.strokeDashoffset = `${tickLen}`;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const range = (p, a, b) => clamp01((p - a) / (b - a));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const proxy = { p: 0 };

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function updateRail(p) {
  let active = 0;
  if (p >= 0.78) active = 3;
  else if (p >= 0.34) active = 2;
  else if (p >= 0.16) active = 1;

  logItems.forEach((li, i) => {
    li.classList.remove('is-active', 'is-done', 'is-approved');
    if (active === 3) {
      li.classList.add('is-approved');
    } else if (i < active) {
      li.classList.add('is-done');
    } else if (i === active) {
      li.classList.add('is-active');
    }
  });

  if (p < 0.18) {
    roSheet.textContent = '01 / 04';
    roOffset.textContent = '+2.4 / −1.8 mm';
    roOffset.className = 'is-warn';
    roStatus.textContent = 'Unregistered';
    roStatus.className = 'is-warn';
  } else if (p < 0.36) {
    roSheet.textContent = '02 / 04';
    roOffset.textContent = '+0.9 / −0.6 mm';
    roOffset.className = 'is-warn';
    roStatus.textContent = 'Underlay set';
    roStatus.className = '';
  } else if (p < 0.76) {
    roSheet.textContent = '03 / 04';
    roOffset.textContent = '+0.4 / −0.3 mm';
    roOffset.className = 'is-warn';
    roStatus.textContent = 'Marked proof';
    roStatus.className = 'is-warn';
  } else {
    roSheet.textContent = '04 / 04';
    roOffset.textContent = '0.0 / 0.0 mm';
    roOffset.className = 'is-ok';
    roStatus.textContent = 'OK to print';
    roStatus.className = 'is-ok';
  }
}

function render(p) {
  progressFill.style.width = `${(p * 100).toFixed(2)}%`;

  // Phase timings:
  // 0.00       : Pull 01 squarely in press bed (bare rough first pull)
  // 0.14..0.30 : Pull 02 slides in from top, Pull 01 drifts slightly back-left
  // 0.28..0.46 : Pull 03 slides in on top
  // 0.36..0.52 : Grease-pencil circles & pasted correction slips land (fully legible by 0.50!)
  // 0.64..0.84 : Pull 04 slides cleanly onto top of deck, previous proofs fan back nicely
  // 0.80..0.98 : Approval seal stamps and green tick draws crisply

  const s2In = easeOutCubic(range(p, 0.12, 0.28));
  const s3In = easeOutCubic(range(p, 0.24, 0.40));
  const markProg = range(p, 0.35, 0.50);
  const slipProg = easeOutCubic(range(p, 0.36, 0.49));
  const s4In = easeInOut(range(p, 0.64, 0.84));
  const stampIn = easeOutCubic(range(p, 0.80, 0.90));
  const tickIn = easeOutCubic(range(p, 0.85, 0.98));

  // Sheet 01 motion
  const s1x = lerp(0, -48, s2In) + lerp(0, -34, s4In);
  const s1y = lerp(0, 14, s2In) + lerp(0, 18, s4In);
  const s1r = lerp(-1.1, -5.2, s2In) + lerp(0, -1.6, s4In);
  const s1s = lerp(1, 0.955, s2In) - s4In * 0.04;
  const s1o = lerp(1, 0.72, s3In) * lerp(1, 0.55, s4In);
  sheet1.style.transform = `translate3d(${s1x.toFixed(2)}px, ${s1y.toFixed(2)}px, 0) rotate(${s1r.toFixed(2)}deg) scale(${s1s.toFixed(3)})`;
  sheet1.style.opacity = `${s1o.toFixed(3)}`;

  // Sheet 02 motion
  const s2y = lerp(-560, 0, s2In) + lerp(0, 12, s3In) + lerp(0, 8, s4In);
  const s2x = lerp(22, 0, s2In) + lerp(0, 32, s3In) + lerp(0, 18, s4In);
  const s2r = lerp(3.4, 0.6, s2In) + lerp(0, 3.8, s3In) + lerp(0, 1.2, s4In);
  const s2s = lerp(0.98, 1, s2In) - s3In * 0.035 - s4In * 0.035;
  const s2o = clamp01(s2In * 1.4) * lerp(1, 0.78, s3In) * lerp(1, 0.6, s4In);
  sheet2.style.transform = `translate3d(${s2x.toFixed(2)}px, ${s2y.toFixed(2)}px, 0) rotate(${s2r.toFixed(2)}deg) scale(${s2s.toFixed(3)})`;
  sheet2.style.opacity = `${s2o.toFixed(3)}`;

  // Sheet 03 motion
  const s3y = lerp(-620, 0, s3In) + lerp(0, -14, s4In);
  const s3x = lerp(-16, 0, s3In) + lerp(0, -28, s4In);
  const s3r = lerp(-2.2, 0.5, s3In) + lerp(0, -3.4, s4In);
  const s3s = lerp(1.02, 1, s3In) - s4In * 0.045;
  const s3o = clamp01(s3In * 1.4) * lerp(1, 0.68, s4In);
  sheet3.style.transform = `translate3d(${s3x.toFixed(2)}px, ${s3y.toFixed(2)}px, 0) rotate(${s3r.toFixed(2)}deg) scale(${s3s.toFixed(3)})`;
  sheet3.style.opacity = `${s3o.toFixed(3)}`;

  // Grease-pencil progressive stroke reveal
  pencilStrokes.forEach((el, i) => {
    const start = (i / pencilStrokes.length) * 0.45;
    const local = easeOutCubic(clamp01((markProg - start) / 0.55));
    const len = strokeLengths[i];
    el.style.strokeDashoffset = `${(len * (1 - local)).toFixed(2)}`;
  });

  const noteOpacity = easeOutCubic(range(p, 0.40, 0.50));
  pencilNotes.forEach((el) => {
    el.style.opacity = `${noteOpacity.toFixed(3)}`;
  });

  // Pasted correction slips drop softly onto sheet 03
  slipLead.style.opacity = `${slipProg.toFixed(3)}`;
  slipLead.style.transform = `translate3d(0, ${((1 - slipProg) * -18).toFixed(2)}px, 0) rotate(${lerp(-4.2, -1.6, slipProg).toFixed(2)}deg)`;
  slipMeta.style.opacity = `${slipProg.toFixed(3)}`;
  slipMeta.style.transform = `translate3d(0, ${((1 - slipProg) * -18).toFixed(2)}px, 0) rotate(${lerp(5.0, 1.9, slipProg).toFixed(2)}deg)`;

  // Sheet 04 clean final registered sheet glides dead-square onto top
  const s4y = lerp(-660, 0, s4In);
  const s4r = lerp(2.8, 0, s4In);
  const s4s = lerp(1.035, 1, s4In);
  const s4o = clamp01(s4In * 1.5);
  sheet4.style.transform = `translate3d(0, ${s4y.toFixed(2)}px, 0) rotate(${s4r.toFixed(2)}deg) scale(${s4s.toFixed(3)})`;
  sheet4.style.opacity = `${s4o.toFixed(3)}`;

  // Approval seal stamp + green tick draw
  const sealScale = lerp(1.42, 1, stampIn);
  seal.style.opacity = `${stampIn.toFixed(3)}`;
  seal.setAttribute(
    'transform',
    `translate(626, 178) rotate(${lerp(-14, -8, stampIn).toFixed(2)}) scale(${sealScale.toFixed(3)})`
  );
  tick.style.strokeDashoffset = `${(tickLen * (1 - tickIn)).toFixed(2)}`;

  updateRail(p);
}

render(REDUCED ? 1 : 0);

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate: () => render(proxy.p),
  scrollTrigger: {
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: REDUCED ? 0 : SCRUB,
  },
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
