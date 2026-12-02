/**
 * List add. A new row unfolds at the top of the feed: its height opens from zero while its
 * content slides in from the left and a highlight fades from it, so the rows below are pushed
 * down rather than jumping. The last row folds away to keep the feed the same height.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 0.8; // seconds for the new row to unfold
const SLIDE = 28; // px the row's content starts to the left of its place
const FLASH = 1.6; // seconds the highlight takes to fade from the new row
const TINT = 'rgb(92 200 255 / 0.26)'; // colour of that highlight
const MAX_ROWS = 5; // rows kept in the feed
const BUILD_FOR = 4; // seconds before a new deploy's status settles
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const template = document.querySelector('[data-template]');

const SEED = [
  { msg: 'Fix cart totals rounding', hash: 'a1f9c2e', env: 'production', who: 'RM', when: '2m ago' },
  { msg: 'Enable edge caching for assets', hash: '9b3d710', env: 'staging', who: 'JK', when: '18m ago' },
  { msg: 'Bump checkout to 2.14.0', hash: '4c8e2f1', env: 'production', who: 'AT', when: '1h ago' },
  { msg: 'Add SSO to the docs portal', hash: '77a0b3c', env: 'staging', who: 'LO', when: '3h ago' },
  { msg: 'Drop moment from the bundle', hash: 'e5d1a90', env: 'production', who: 'RM', when: 'Yesterday' },
];
const QUEUE = [
  { msg: 'Tune CDN cache headers', hash: 'c3f10ab', env: 'production', who: 'AT' },
  { msg: 'Ship dark-mode toggles', hash: '8d2f4e6', env: 'staging', who: 'JK' },
  { msg: 'Patch webhook retries', hash: '51b9c07', env: 'production', who: 'RM' },
];
let cursor = 0;

// Under reduced motion every move takes no time, so rows still arrive and leave.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

function build(data, fresh) {
  const row = template.content.firstElementChild.cloneNode(true);
  const field = (name) => row.querySelector(`[data-${name}]`);
  field('msg').textContent = data.msg;
  field('hash').textContent = data.hash;
  field('env').textContent = data.env;
  field('who').textContent = data.who;
  field('when').textContent = fresh ? 'just now' : data.when;
  row.classList.toggle('is-building', fresh);
  return row;
}

SEED.forEach((data) => list.append(build(data, false)));

function add() {
  const row = build(QUEUE[cursor++ % QUEUE.length], true);
  const overflow = list.children[MAX_ROWS]; // the last row, about to fall off the end
  list.append(row);
  setTimeout(() => row.classList.remove('is-building'), BUILD_FOR * 1000);

  gsap
    .timeline({ onComplete: () => gsap.set(row, { clearProps: 'height,backgroundColor' }) })
    .from(row, { height: 0, duration: seconds(OPEN), ease: EASE }, 0)
    .from(row.firstElementChild, { x: -SLIDE, autoAlpha: 0, duration: seconds(OPEN), ease: EASE }, 0.06)
    .from(row, { backgroundColor: TINT, duration: seconds(FLASH), ease: 'power2.out' }, 0);

  if (overflow) {
    gsap
      .timeline({ onComplete: () => overflow.remove() })
      .to(overflow.firstElementChild, { autoAlpha: 0, y: 10, duration: seconds(0.35), ease: 'power2.in' }, 0)
      .to(overflow, { height: 0, duration: seconds(OPEN * 0.9), ease: 'power3.inOut' }, 0.08);
  }
}

document.querySelector('[data-add]').addEventListener('click', add);
