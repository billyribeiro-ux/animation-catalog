/**
 * Emergency-alert interrupt over a frozen broadcast slate. One clock drives every stage:
 * the crimson banner slams down over the title, the warning types on character by
 * character in urgent caps, then the banner splits along its seam into two slabs that
 * retract up and down and release the title again. Every state is a pure function of the
 * loop time, so the interrupt repeats cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.0; // seconds before the interrupt repeats
const SLAM_AT = 1.1; // seconds: the banner slams down
const SLAM_TIME = 0.26; // seconds the slam takes
const TYPE_AT = 1.6; // seconds: the message starts typing
const CPS = 52; // characters per second while the warning types on
const HOLD = 0.3; // seconds the finished message holds before the split
const RETRACT_TIME = 1.4; // seconds the two slabs take to clear the screen
const BANNER_TOP_VH = 26; // banner top, % of the viewport height
const BANNER_H_VH = 46; // banner height, % of the viewport height
const MSG = 'SEVERE WEATHER WARNING — COASTAL FLOOD ALERT IN EFFECT FOR THE HARBOUR DISTRICT UNTIL 11 PM. MOVE INLAND NOW. KEEP CLEAR OF THE SEA FRONT AND LOW ROADS.';
const RETRACT_AT = TYPE_AT + MSG.length / CPS + HOLD; // seconds: the banner splits and retracts
// ---------------------------------------------------------------------------------------------

const banner = document.querySelector('[data-banner]');
const shakeEl = document.querySelector('[data-shake]');
const flashEl = document.querySelector('[data-flash]');
const halves = [
  document.querySelector('[data-half-a]'),
  document.querySelector('[data-half-b]'),
];
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// Type-on targets: per-character spans keep the wrapped lines stable while they appear.
const parts = document.querySelectorAll('[data-msg]').length
  ? [...document.querySelectorAll('[data-msg]')].map((msg) => {
    const chars = [...MSG].map((c) => {
      const s = document.createElement('span');
      s.textContent = c;
      s.style.opacity = '0';
      msg.appendChild(s);
      return s;
    });
    const cur = document.createElement('span');
    cur.className = 'cur';
    msg.appendChild(cur);
    return { msg, chars, cur };
  })
  : [];

let parkY = 1;
let travelA = 1;
let travelB = 1;
function layout() {
  const vh = window.innerHeight;
  const topPx = (BANNER_TOP_VH / 100) * vh;
  banner.style.top = `${BANNER_TOP_VH}%`;
  banner.style.height = `${BANNER_H_VH}%`;
  const bh = banner.offsetHeight;
  const halfH = bh / 2;
  parkY = topPx + bh + 24;
  travelA = topPx + halfH + 24;
  travelB = vh - topPx - bh + halfH + 24;
}

function render(nowSec) {
  const p = nowSec % LOOP;
  const slamP = clamp01((p - SLAM_AT) / SLAM_TIME);
  const drop = parkY * (1 - slamP * slamP); // falls with an accelerating slam
  const retrP = clamp01((p - RETRACT_AT) / RETRACT_TIME);
  const sep = 1 - (1 - retrP) * (1 - retrP); // eases out as the slabs part
  halves[0].style.transform = `translate3d(0, ${(drop - sep * travelA).toFixed(1)}px, 0)`;
  halves[1].style.transform = `translate3d(0, ${(drop + sep * travelB).toFixed(1)}px, 0)`;

  // Impact flash and the shake the slam gives the slate beneath.
  const fl = p >= SLAM_AT && p < SLAM_AT + 0.16 ? 0.8 * (1 - (p - SLAM_AT) / 0.16) : 0;
  flashEl.style.opacity = fl.toFixed(3);
  const shP = p >= SLAM_AT && p < SLAM_AT + 0.45 ? 1 - (p - SLAM_AT) / 0.45 : 0;
  shakeEl.style.transform = shP > 0
    ? `translate(${(Math.sin(p * 95) * 8 * shP).toFixed(2)}px, ${(Math.cos(p * 77) * 5 * shP).toFixed(2)}px)`
    : 'none';

  // The urgent caps type on, block cursor at the writing edge.
  const k = Math.min(MSG.length, Math.max(0, Math.floor((p - TYPE_AT) * CPS)));
  parts.forEach(({ msg, chars, cur }) => {
    for (let i = 0; i < chars.length; i++) chars[i].style.opacity = i < k ? '1' : '0';
    msg.insertBefore(cur, k >= chars.length ? null : chars[k].nextSibling);
    const typing = k < chars.length;
    cur.style.opacity = p >= RETRACT_AT
      ? '0'
      : typing || ((p - TYPE_AT) % 0.9) < 0.45 ? '1' : '0';
  });
}

let t0 = -1;
document.fonts.ready.then(() => {
  layout();
  t0 = performance.now();
});
function frame(nowMs) {
  render(t0 < 0 ? 0 : Math.max(0, (nowMs - t0) / 1000));
  requestAnimationFrame(frame);
}
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
