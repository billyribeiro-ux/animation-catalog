/**
 * Yo-yo sleeper and recall. A click (or the auto replay) throws the lacquered yo-yo down
 * its string, it sleeps spinning at the full length with a wood-grain blur and a spinning
 * halo, a tug on the glove recalls it, and it is caught with a squash back at the hand.
 * The whole cycle is a pure function of the clock since the throw, so it loops and
 * restarts cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ANCHOR_F = 0.155; // glove height, fraction of the viewport
const REST_F = 0.3; // yo-yo hanging at the glove
const FULL_F = 0.785; // yo-yo sleeping at full string length
const DROP_T = 0.55; // seconds of the throw down
const SLEEP_END = 1.75; // when the tug happens
const TUG_END = 1.92;
const RECALL_END = 2.48; // back at the glove
const CATCH_END = 2.66; // squash settles
const CYCLE_END = 3.8; // hold, then the yo-yo throws itself again
const SPIN = 54; // radians per second at full sleep (~515 rpm)
const YOYO_HALF = 95; // half the yo-yo box in px
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const cord = document.querySelector('[data-cord]');
const yoyo = document.querySelector('[data-yoyo]');
const halo = document.querySelector('[data-halo]');
const shadow = document.querySelector('[data-shadow]');
const floorglow = document.querySelector('[data-floorglow]');
const streak = document.querySelector('[data-streak]');
const hand = document.querySelector('[data-hand]');
const stateEl = document.querySelector('[data-state]');
const rpmEl = document.querySelector('[data-rpm]');

const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;
const inQuad = (t) => t * t;
const outCubic = (t) => 1 - Math.pow(1 - t, 3);

let cycleStart = Number.POSITIVE_INFINITY; // rest at the glove until the first press
let rot = 0;
let speed = 0;
let lastT = 0;
let lastState = '';

stage.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  cycleStart = performance.now() / 1000;
});

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, t - lastT));
  lastT = t;

  let tc = t - cycleStart;
  if (tc >= CYCLE_END) cycleStart = Number.POSITIVE_INFINITY; // rest at the glove until the next press
  tc = Math.max(-0.001, t - cycleStart);

  const H = stage.clientHeight;
  const u = Math.min(stage.clientWidth / 1280, H / 720);
  const anchorY = ANCHOR_F * H;
  const restY = REST_F * H;
  const fullY = FULL_F * H;

  let y = restY;
  let sq = 1;
  let dip = 0;
  let wob = 0;
  let label = 'resting';
  let sleepQ = 0;
  let streakTop = y;
  let streakA = 0;

  if (tc < 0) {
    y = restY + Math.sin(t * 1.6) * 3 * u;
  } else if (tc < DROP_T) {
    const q = seg(tc, 0, DROP_T);
    y = lerp(restY, fullY, inQuad(q));
    speed = lerp(0, SPIN, q);
    label = 'dropping';
    streakTop = y + 30 * u;
    streakA = 0.7 * (1 - q * 0.4);
  } else if (tc < SLEEP_END) {
    y = fullY + Math.sin(t * 5) * 3.5 * u;
    speed = SPIN;
    wob = Math.sin(t * 3.1) * 7 * u;
    sleepQ = 1;
    label = 'sleeping';
  } else if (tc < TUG_END) {
    const q = seg(tc, SLEEP_END, TUG_END);
    y = fullY;
    speed = SPIN;
    sleepQ = 1 - q;
    dip = Math.sin(Math.PI * q) * 16 * u;
    label = 'tug';
  } else if (tc < RECALL_END) {
    const q = seg(tc, TUG_END, RECALL_END);
    y = lerp(fullY, restY, outCubic(q));
    speed = lerp(SPIN, 0, q);
    streakTop = y - 230 * u;
    streakA = 0.7 * q;
    label = 'recalling';
  } else if (tc < CATCH_END) {
    const q = seg(tc, RECALL_END, CATCH_END);
    y = restY + Math.sin(Math.PI * q) * 10 * u;
    sq = 1 - 0.14 * Math.sin(Math.PI * q);
    speed = 0;
    label = 'caught';
  } else {
    y = restY + Math.sin(t * 1.8) * 3 * u;
    speed = 0;
    rot += Math.sin(t * 1.3) * 0.02;
  }

  rot += speed * dt;
  const rpm = Math.round((speed * 60) / (Math.PI * 2));

  yoyo.style.transform = `translateY(${(y - YOYO_HALF).toFixed(1)}px) translateX(${wob.toFixed(1)}px) rotate(${((rot * 180) / Math.PI).toFixed(1)}deg) scaleY(${sq.toFixed(3)})`;
  halo.style.transform = `translateY(${(y - 150).toFixed(1)}px) translateX(${wob.toFixed(1)}px) rotate(${((rot * 0.25 * 180) / Math.PI).toFixed(1)}deg)`;
  halo.style.opacity = sleepQ > 0 ? (0.9 * sleepQ).toFixed(2) : '0';
  floorglow.style.opacity = (0.9 * sleepQ).toFixed(2);
  const liftQ = Math.max(0, Math.min(1, (y - restY) / (fullY - restY)));
  shadow.style.opacity = (0.85 * liftQ * (0.35 + 0.65 * sleepQ)).toFixed(2);
  shadow.style.transform = `translateX(-50%) scaleX(${(0.6 + 0.4 * liftQ).toFixed(2)})`;
  streak.style.top = `${streakTop.toFixed(1)}px`;
  streak.style.height = `${(190 * u).toFixed(1)}px`;
  streak.style.opacity = streakA.toFixed(2);

  const cordTop = anchorY + dip;
  cord.style.top = `${cordTop.toFixed(1)}px`;
  cord.style.height = `${Math.max(0, y - YOYO_HALF - cordTop).toFixed(1)}px`;
  hand.style.transform = `translate(-50%, calc(-86% + ${dip.toFixed(1)}px))`;

  if (label !== lastState) {
    stateEl.textContent = label;
    lastState = label;
  }
  rpmEl.textContent = rpm;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
