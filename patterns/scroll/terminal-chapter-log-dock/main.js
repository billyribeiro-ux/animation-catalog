/**
 * Terminal chapter log dock.
 *
 * A fixed dock tails a fictional build log. Four scroll chapters each carry a timestamped
 * line: when a chapter crosses the middle of the viewport the line is appended to the
 * transcript and typed out character by character behind a blinking block caret. The caret
 * keeps blinking while the dock idles, which is why the page never fully settles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TYPE_SPEED = 55; // characters per second while a line types
const BLINK_SECONDS = 0.53; // half period of the caret blink
const MAX_LINES = 7; // transcript rows kept in the dock body
const BOOT_DELAY = 0.15; // seconds after load before the boot line types
const BOOT_LINE = { ts: '00:00.512', tag: 'boot', text: 'session attached · log open' };
const CHAPTER_LINES = [
  { ts: '00:04.117', tag: 'ch.01', text: 'scaffold mounted · layout locked', ms: '4117 ms' },
  { ts: '00:09.845', tag: 'ch.02', text: 'typography streamed · 3 weights cached', ms: '9845 ms' },
  { ts: '00:16.502', tag: 'ch.03', text: 'imagery decoded · 2.4 MB in 812 ms', ms: '16502 ms' },
  { ts: '00:22.318', tag: 'ch.04', text: 'checksum ok · release signed', ms: '22318 ms' },
];
// ---------------------------------------------------------------------------------------------

const logBody = document.querySelector('[data-log]');
const chapterReadout = document.querySelector('[data-chapter-readout]');
const clockReadout = document.querySelector('[data-clock]');
const caret = document.createElement('span');
caret.className = 'caret';
caret.style.animationDuration = `${BLINK_SECONDS * 2}s`;

let activeTween = null;
let currentChapter = -1;

const pad = (value, width) => String(value).padStart(width, '0');

function finishActive() {
  if (activeTween) {
    activeTween.progress(1).kill();
    activeTween = null;
  }
}

function appendLine(entry) {
  const rows = logBody.querySelectorAll('.log-line');
  if (rows.length >= MAX_LINES) rows[0].remove();
  const row = document.createElement('div');
  row.className = 'log-line';
  const ts = document.createElement('span');
  ts.className = 'ts';
  ts.textContent = `[${entry.ts}]`;
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = entry.tag;
  const msg = document.createElement('span');
  msg.className = 'msg';
  row.append(ts, tag, msg, caret);
  logBody.appendChild(row);
  return msg;
}

function typeLine(entry) {
  finishActive();
  const msg = appendLine(entry);
  const proxy = { n: 0 };
  activeTween = gsap.to(proxy, {
    n: entry.text.length,
    duration: entry.text.length / TYPE_SPEED,
    ease: 'none',
    onUpdate() {
      msg.textContent = entry.text.slice(0, Math.round(proxy.n));
    },
    onComplete() {
      activeTween = null;
    },
  });
}

function activateChapter(index) {
  if (index === currentChapter) return;
  currentChapter = index;
  const entry = CHAPTER_LINES[index];
  typeLine(entry);
  chapterReadout.textContent = `chapter ${pad(index + 1, 2)}/04 · ${entry.ms}`;
}

const chapters = gsap.utils.toArray('[data-chapter]');
chapters.forEach((section, index) => {
  ScrollTrigger.create({
    trigger: section,
    start: 'top 58%',
    end: 'bottom 58%',
    onEnter: () => activateChapter(index),
    onEnterBack: () => activateChapter(index),
  });
});

gsap.delayedCall(BOOT_DELAY, () => typeLine(BOOT_LINE));

// Wall-clock timestamp in the dock footer so the transcript feels live.
gsap.ticker.add((time) => {
  const whole = Math.floor(time);
  const tenths = Math.floor((time - whole) * 1000);
  clockReadout.textContent = `${pad(Math.floor(whole / 60), 2)}:${pad(whole % 60, 2)}.${pad(tenths, 3)}`;
});
