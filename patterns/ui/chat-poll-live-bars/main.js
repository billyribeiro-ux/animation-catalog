/**
 * Live poll bars. A timer lands weighted votes on the options; each bar eases toward its
 * share of the current leader, counts tick up with a small pop, and the leading option
 * holds the amber accent until another overtakes it. Runs forever so the poll feels live.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_VOTES = [412, 386, 251, 168]; // votes each option opens with
const WEIGHTS = [0.36, 0.29, 0.21, 0.14]; // chance a landed vote goes to each option
const VOTE_MIN = 100; // fastest gap between single votes, ms
const VOTE_MAX = 260; // slowest gap between single votes, ms
const VOTE_CHUNK = [2, 5]; // votes a single landing carries, so bars move visibly
const SURGE_MIN = 18; // shortest burst of votes on one option
const SURGE_MAX = 42; // longest burst of votes on one option
const SURGE_GAP_MIN = 1.8; // seconds between bursts
const SURGE_GAP_MAX = 2.8;
const BAR_TWEEN = 0.5; // seconds a bar takes to ease to its new share
const CLOSE_START = 312; // seconds left on the poll clock when the page opens
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('.opt')];
const state = rows.map((row, i) => ({
  row,
  fill: row.querySelector('.fill'),
  pct: row.querySelector('.pct'),
  count: row.querySelector('.count'),
  votes: START_VOTES[i],
}));

const fmt = (n) => n.toLocaleString('en-US');
const totalEl = document.querySelector('[data-total]');

function render(popIndex = -1) {
  const total = state.reduce((sum, option) => sum + option.votes, 0);
  const max = Math.max(...state.map((option) => option.votes));
  const leader = state.findIndex((option) => option.votes === max);
  state.forEach((option, i) => {
    gsap.to(option.fill, { scaleX: option.votes / max, duration: BAR_TWEEN, ease: 'power2.out', overwrite: 'auto' });
    option.pct.textContent = Math.round((option.votes / total) * 100) + '%';
    option.count.textContent = `${fmt(option.votes)} votes`;
    option.row.classList.toggle('lead', i === leader);
  });
  totalEl.textContent = fmt(total);
  if (popIndex >= 0) {
    const option = state[popIndex];
    gsap.fromTo(option.count, { y: -5, autoAlpha: 0.4 }, { y: 0, autoAlpha: 1, duration: 0.32, ease: 'power2.out' });
    gsap.fromTo(option.fill, { opacity: 0.55 }, { opacity: 1, duration: 0.45, ease: 'power1.out' });
  }
}

const pick = () => {
  let rest = Math.random();
  for (let i = 0; i < WEIGHTS.length; i++) {
    rest -= WEIGHTS[i];
    if (rest <= 0) return i;
  }
  return 0;
};

function landVote(index, count = 1) {
  state[index].votes += count;
  render(index);
}

// A solid +N chip that rises off the count, so each burst has a bright, unmistakable mark.
function floater(option, count) {
  const chip = document.createElement('span');
  chip.className = 'float';
  chip.textContent = `+${count}`;
  option.row.appendChild(chip);
  gsap.fromTo(
    chip,
    { y: 8, autoAlpha: 0 },
    {
      y: -18,
      autoAlpha: 1,
      duration: 0.3,
      ease: 'power1.out',
      onComplete: () => gsap.to(chip, { autoAlpha: 0, duration: 0.35, onComplete: () => chip.remove() }),
    }
  );
}

const chunk = () => VOTE_CHUNK[0] + Math.floor(Math.random() * (VOTE_CHUNK[1] - VOTE_CHUNK[0] + 1));

// A steady stream of single votes, plus a louder burst on a rotating option so the bars
// visibly jump and the lead can change hands.
(function tick() {
  setTimeout(() => {
    landVote(pick(), chunk());
    tick();
  }, VOTE_MIN + Math.random() * (VOTE_MAX - VOTE_MIN));
})();

let surgeTarget = 1;
(function surge() {
  const gap = (SURGE_GAP_MIN + Math.random() * (SURGE_GAP_MAX - SURGE_GAP_MIN)) * 1000;
  setTimeout(() => {
    const burst = SURGE_MIN + Math.floor(Math.random() * (SURGE_MAX - SURGE_MIN + 1));
    for (let k = 0; k < burst; k++) {
      setTimeout(
        () => {
          const count = 1 + Math.floor(Math.random() * 3);
          landVote(surgeTarget, count);
          if (k % 2 === 0) floater(state[surgeTarget], count);
        },
        k * 70
      );
    }
    surgeTarget = (surgeTarget + 1) % state.length;
    surge();
  }, gap);
})();

let secondsLeft = CLOSE_START;
const timerEl = document.querySelector('[data-timer]');
setInterval(() => {
  secondsLeft = secondsLeft > 0 ? secondsLeft - 1 : CLOSE_START;
  timerEl.textContent = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;
}, 1000);

let viewers = 1204;
const viewersEl = document.querySelector('[data-viewers]');
setInterval(() => {
  viewers += 1 + Math.floor(Math.random() * 4);
  viewersEl.textContent = fmt(viewers);
}, 1900);

render();
