/**
 * Receipt spike skewer: a counter spike collects the day's dockets. Each cream slip flies in
 * from off-stage, threads down the steel needle, seats on the growing pile and wobbles on its
 * fresh hole until it settles. One repeating GSAP timeline drives the whole day, so the
 * stages always run in order: bare spike, first impale wobbling, the messy pile, then the
 * day clears and the loop restarts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FIRST_LANDING = 1.1; // seconds until the first slip seats on the spike
const ARRIVAL_STEP = 0.34; // seconds between two landings
const FLIGHT_TIME = 0.42; // seconds a slip spends in the air
const SEAT_TIME = 0.15; // seconds a slip takes to slide down the needle
const WOBBLE_KICK = 12; // degrees of the first wobble swing after landing
const HOLD_UNTIL = 6.4; // seconds the finished pile holds before the day clears
const SPIKE_X = 0.62; // spike position across the stage, as a share of width
const SLIP_TILTS = [-14, 11, -7, 17, -19, 8, -11, 14, -5]; // resting tilt of each slip, degrees
const HOLE_FRAC = [0.18, 0.55, 0.34, 0.68, 0.26, 0.5, 0.72, 0.42, 0.6]; // hole offset across a slip
const DOCKETS = [
  { no: '0147', items: [['Ground coffee 250g', '6.40'], ['Sourdough loaf', '4.20']], total: '10.60' },
  { no: '0152', items: [['Free-range eggs x12', '4.80'], ['Salted butter', '3.10']], total: '7.90' },
  { no: '0161', items: [['Stoneground flour 1.5kg', '3.95'], ['Raw honey 340g', '7.20']], total: '11.15' },
  { no: '0168', items: [['Leaf tea 100g', '5.60'], ['Oat milk 1L', '2.30']], total: '7.90' },
  { no: '0174', items: [['Seville marmalade', '5.90'], ['Walnut granola', '6.75']], total: '12.65' },
  { no: '0179', items: [['Dark chocolate 70%', '3.85'], ['Cedar candle', '9.50']], total: '13.35' },
  { no: '0183', items: [['Olive sourdough', '4.60'], ['Olive oil 500ml', '8.90']], total: '13.50' },
  { no: '0188', items: [['Bay soap bar', '3.20'], ['Beeswax wraps', '7.40']], total: '10.60' },
  { no: '0194', items: [['Roasted almonds 200g', '5.15'], ['Pears x6', '4.35']], total: '9.50' },
];
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('.scene');
const needle = document.querySelector('.needle');
const base = document.querySelector('.base');
const slipsHost = document.querySelector('.slips');
const countEl = document.querySelector('[data-count]');

const slips = DOCKETS.map((d) => {
  const el = document.createElement('div');
  el.className = 'slip';
  el.innerHTML = `
    <div class="s-head"><b>Hartley &amp; Co.</b><span>No. ${d.no}</span></div>
    ${d.items.map(([label, price]) => `<div class="s-line"><span>${label}</span><span>${price}</span></div>`).join('')}
    <div class="s-total"><span>Total</span><span>${d.total}</span></div>
    <i class="s-hole"></i>`;
  slipsHost.appendChild(el);
  return { el, geo: {} };
});
slips.forEach((s, i) => {
  s.el.querySelector('.s-hole').style.left = `calc(${HOLE_FRAC[i] * 20.8}em - .55em)`;
});

let W = 1;
let H = 1;
let u = 1;

function layout() {
  W = Math.max(1, scene.clientWidth);
  H = Math.max(1, scene.clientHeight);
  u = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  slipsHost.style.fontSize = `${10 * u}px`;
  const spikeX = W * SPIKE_X;
  const deskTop = H * 0.76;
  const baseW = 210 * u;
  const baseH = baseW * 0.32;
  const baseTop = deskTop + 16 * u - baseH;
  base.style.width = `${baseW}px`;
  base.style.height = `${baseH}px`;
  base.style.left = `${spikeX - baseW / 2}px`;
  base.style.top = `${baseTop}px`;
  const needleW = 12 * u;
  const needleBottom = baseTop + baseH * 0.26;
  const tipY = H * 0.115;
  needle.style.width = `${needleW}px`;
  needle.style.height = `${Math.max(40, needleBottom - tipY)}px`;
  needle.style.left = `${spikeX - needleW / 2}px`;
  needle.style.top = `${tipY}px`;
  const slipW = 20.8 * 10 * u;
  const holeDy = 1.4 * 10 * u;
  slips.forEach((s, i) => {
    const holeX = HOLE_FRAC[i] * slipW;
    const holeY = needleBottom - (26 + i * 12 + (i % 3) * 4) * u;
    const tilt = SLIP_TILTS[i];
    s.el.style.transformOrigin = `${HOLE_FRAC[i] * 20.8}em 1.4em`;
    s.geo = {
      tilt,
      seatX: spikeX - holeX,
      seatY: holeY - holeDy,
      dropX: spikeX - holeX + (i % 2 ? 3 : -3) * u,
      dropY: tipY + 6 * u,
      startX: W + 50,
      startY: -170 - (i % 3) * 34,
      startR: tilt + 38 + (i % 2) * 12,
    };
  });
}

let tl = null;

function build() {
  if (tl) tl.kill();
  gsap.set('.slip', { clearProps: 'all' });
  tl = gsap.timeline({ repeat: -1, repeatDelay: 0.5 });
  tl.call(() => {
    slips.forEach((s) => s.el.classList.remove('on'));
    countEl.textContent = '00';
  }, null, 0.02);
  slips.forEach((s, i) => {
    const g = s.geo;
    const at = FIRST_LANDING + i * ARRIVAL_STEP;
    tl.fromTo(
      s.el,
      { x: g.startX, y: g.startY, rotation: g.startR, autoAlpha: 1 },
      { x: g.dropX, y: g.dropY, rotation: g.tilt, duration: FLIGHT_TIME, ease: 'power2.in' },
      at - FLIGHT_TIME
    );
    tl.to(s.el, { x: g.seatX, y: g.seatY, duration: SEAT_TIME, ease: 'power2.in' }, at);
    tl.to(
      s.el,
      {
        keyframes: [
          { rotation: g.tilt + WOBBLE_KICK, duration: 0.1 },
          { rotation: g.tilt - WOBBLE_KICK * 0.72, duration: 0.19 },
          { rotation: g.tilt + WOBBLE_KICK * 0.38, duration: 0.17 },
          { rotation: g.tilt - WOBBLE_KICK * 0.16, duration: 0.15 },
          { rotation: g.tilt, duration: 0.13 },
        ],
        ease: 'sine.inOut',
      },
      at + SEAT_TIME
    );
    tl.call(() => {
      s.el.classList.add('on');
      countEl.textContent = String(i + 1).padStart(2, '0');
    }, null, at + SEAT_TIME);
    for (let j = 0; j < i; j++) {
      tl.to(
        slips[j].el,
        { y: slips[j].geo.seatY + 2.4 * u, duration: 0.07, ease: 'sine.inOut', yoyo: true, repeat: 1 },
        at + SEAT_TIME
      );
    }
  });
  tl.to('.slip', { autoAlpha: 0, yPercent: -26, duration: 0.5, ease: 'power2.in', stagger: 0.035 }, HOLD_UNTIL);
}

function start() {
  layout();
  build();
}

if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);
else start();

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(start, 150);
});
