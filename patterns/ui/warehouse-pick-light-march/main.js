/**
 * Warehouse pick wall. One press on RELEASE ORDER runs the pick: bin fronts light in route
 * order, their flaps pop, and one item per bin drops onto the chute, rides it down and lands
 * in the carton on the bench while the pick list ticks off. When the last item lands, the
 * wall goes dark again and the carton seals, takes a tape stripe and a shipping label.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIGHT_AT = [0.15, 0.55, 0.95]; // seconds after release when each bin lights, in route order
const DROP_S = 0.18;  // seconds an item falls from its flap onto the chute
const RIDE_S = 0.45;  // seconds an item rides the chute
const ARC_S = 0.24;   // seconds from the chute foot into the carton
const SEAL_AT = 2.15; // seconds after release when the carton seals, tapes and labels
// ----------------------------------------------------------------------------------------------

const PICKS = [
  { code: 'A2', name: 'KV-12 BRACKET' },
  { code: 'B1', name: 'PATH LIGHT' },
  { code: 'B4', name: 'HARNESS CLIP' },
];
// Chute line and carton mouth in floor-local u units (1u = min(1vw, 1.7778vh)).
const CHUTE = { x0: 4, y0: 34.4, x1: 56, y1: 35.8 };
const MOUTH = { x: 66, y: 35.9 };
const SINK_U = 2.3; // how far an item sinks behind the carton face

const floorEl = document.querySelector('[data-floor]');
const wallEl = document.querySelector('[data-wall]');
const rows = [...document.querySelectorAll('[data-row]')];
const countEl = document.querySelector('[data-count]');
const releaseBtn = document.querySelector('[data-release]');

const unit = () => Math.min(window.innerWidth, window.innerHeight * 1.7778) / 100;
const upx = (v) => v * unit();
const chuteY = (xu) => CHUTE.y0 + ((xu - CHUTE.x0) * (CHUTE.y1 - CHUTE.y0)) / (CHUTE.x1 - CHUTE.x0);
const CHUTE_ANG = (Math.atan2(CHUTE.y1 - CHUTE.y0, CHUTE.x1 - CHUTE.x0) * 180) / Math.PI;

const COLS = [4, 16.9, 29.8, 42.7];
const ROW_Y = [4, 19.5];
const binMap = {};
['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'].forEach((code, i) => {
  const bin = document.createElement('div');
  bin.className = 'bin';
  bin.dataset.bin = code;
  bin.style.left = `calc(${COLS[i % 4]} * var(--u))`;
  bin.style.top = `calc(${ROW_Y[Math.floor(i / 4)]} * var(--u))`;
  bin.style.width = 'calc(11.5 * var(--u))';
  bin.style.height = 'calc(14 * var(--u))';
  bin.innerHTML = '<span class="halo"></span><div class="binface"></div>' +
    `<span class="tag">${code}</span>` +
    '<div class="mouth"><span class="ledstrip"></span></div><div class="flap"></div>';
  wallEl.appendChild(bin);
  binMap[code] = bin;
});

const items = PICKS.map(() => {
  const item = document.createElement('div');
  item.className = 'item';
  floorEl.appendChild(item);
  return item;
});

const tick = (i) => {
  rows[i].classList.add('done');
  countEl.textContent = `${i + 1} OF 3`;
};

let released = false;
releaseBtn.addEventListener('click', () => {
  if (released) return;
  released = true;
  runPick();
});

function runPick() {
  const s = floorEl.getBoundingClientRect();
  const tl = gsap.timeline();

  PICKS.forEach((pick, i) => {
    const bin = binMap[pick.code];
    const flapR = bin.querySelector('.flap').getBoundingClientRect();
    const fx = flapR.left + flapR.width / 2 - s.left;
    const fy = flapR.top + flapR.height / 2 - s.top;
    const hw = upx(1.3);
    const hh = upx(1.1);
    const landY = upx(chuteY(fx / upx(1)) - 1.0);
    const footX = upx(CHUTE.x1);
    const footY = upx(chuteY(CHUTE.x1) - 1.0);
    const mouthY = upx(MOUTH.y);
    const item = items[i];

    const tL = LIGHT_AT[i];
    const t0 = tL + 0.2;
    const t1 = t0 + DROP_S;
    const t2 = t1 + RIDE_S;
    const t3 = t2 + ARC_S;

    tl.call(() => bin.classList.add('lit'), null, tL);
    tl.to(bin.querySelector('.flap'), { rotationX: 74, transformPerspective: 320, duration: 0.22, ease: 'power2.out' }, tL + 0.05);

    tl.set(item, { x: fx - hw, y: fy - hh, rotation: 0, scale: 0.7 }, t0 - 0.02);
    tl.to(item, { opacity: 1, scale: 1, duration: 0.1, ease: 'power1.out' }, t0);
    tl.to(item, { y: landY - hh, duration: DROP_S, ease: 'power2.in' }, t0);
    tl.to(item, { x: footX - hw, y: footY - hh, rotation: CHUTE_ANG, duration: RIDE_S, ease: 'none' }, t1);
    tl.to(item, { x: upx(MOUTH.x) - hw, y: mouthY - hh, rotation: CHUTE_ANG + 10, duration: ARC_S, ease: 'power1.in' }, t2);
    tl.to(item, { y: mouthY + upx(SINK_U) - hh, duration: 0.16, ease: 'power2.in' }, t3);
    tl.call(() => tick(i), null, t3 + 0.02);
  });

  // The wall goes dark and the carton seals, takes tape and a label.
  tl.call(() => { PICKS.forEach((p) => binMap[p.code].classList.remove('lit')); }, null, SEAL_AT);
  tl.fromTo('.lid', { scaleY: 0 }, { scaleY: 1, duration: 0.18, ease: 'power2.out' }, SEAL_AT);
  tl.to('.cin', { opacity: 0, duration: 0.14 }, SEAL_AT + 0.06);
  tl.fromTo('.tape', { scaleY: 0 }, { scaleY: 1, duration: 0.16, ease: 'power2.inOut' }, SEAL_AT + 0.18);
  tl.to('.gun', { rotation: -16, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.inOut' }, SEAL_AT + 0.18);
  tl.fromTo('.label', { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.16, ease: 'back.out(2.2)' }, SEAL_AT + 0.42);
  tl.call(() => {
    countEl.textContent = 'PACKED · 3 OF 3';
    releaseBtn.textContent = 'PACKED ✓';
    releaseBtn.classList.add('done');
  }, null, SEAL_AT + 0.62);
}
