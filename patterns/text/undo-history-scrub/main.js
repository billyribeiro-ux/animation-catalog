import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  totalRevs: 12,
};

// Ordered from REV 12 (latest published, index 0) down to REV 01 (raw draft, index 11)
const REVISIONS = [
  { rev: 12, time: '14:42', op: 'publish proof' },
  { rev: 11, time: '14:18', op: 'balance pull-quote' },
  { rev: 10, time: '13:54', op: 'add clerestory fig' },
  { rev: 9, time: '13:20', op: 'set 2-col spread' },
  { rev: 8, time: '12:48', op: 'tighten lead clause' },
  { rev: 7, time: '12:11', op: 'trim draft notes' },
  { rev: 6, time: '11:36', op: 'cut "too bright"' },
  { rev: 5, time: '11:02', op: 'swap mono -> serif' },
  { rev: 4, time: '10:34', op: 'capitalize title' },
  { rev: 3, time: '10:05', op: 'remove TODO tags' },
  { rev: 2, time: '09:39', op: 'draft opening line' },
  { rev: 1, time: '09:14', op: 'first rough draft' },
];

const sheet = document.getElementById('sheet');
const draftRules = document.getElementById('draft-rules');
const statePill = document.getElementById('state-pill');
const tlRetained = document.getElementById('tl-retained');
const tlHead = document.getElementById('tl-head');
const tlTicks = document.getElementById('tl-ticks');
const revNum = document.getElementById('rev-num');
const revTime = document.getElementById('rev-time');
const undoCount = document.getElementById('undo-count');
const stackIdx = document.getElementById('stack-idx');
const stackList = document.getElementById('stack-list');

const kickerLeft = document.getElementById('kicker-left');
const kickerRight = document.getElementById('kicker-right');
const docTitle = document.getElementById('doc-title');
const docByline = document.getElementById('doc-byline');
const docProse = document.getElementById('doc-prose');
const docAside = document.getElementById('doc-aside');
const figureBox = document.getElementById('figure-box');
const figureSvg = document.getElementById('figure-svg');
const figurePlaceholder = document.getElementById('figure-placeholder');
const figureCaption = document.getElementById('figure-caption');
const pullquote = document.getElementById('pullquote');
const footLeft = document.getElementById('foot-left');
const footRight = document.getElementById('foot-right');

// Populate timeline tick marks
for (let i = 0; i < CONFIG.totalRevs; i++) {
  const tick = document.createElement('span');
  tick.className = 'tl-tick' + (i % 3 === 0 || i === CONFIG.totalRevs - 1 ? ' major' : '');
  tlTicks.appendChild(tick);
}
const tickEls = Array.from(tlTicks.children);

// Populate undo history stack list
REVISIONS.forEach((r) => {
  const row = document.createElement('div');
  row.className = 'stack-item';
  row.innerHTML = `<span>${r.op}</span><span>${r.time}</span>`;
  stackList.appendChild(row);
});
const stackRows = Array.from(stackList.children);

function untype(str, keepRatio) {
  const len = Math.max(0, Math.round(str.length * Math.max(0, Math.min(1, keepRatio))));
  return str.slice(0, len);
}

const proxy = { p: 0 };

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));

  // Scrub moves timeline from right (1.0 = final) backward to left (0.0 = raw draft)
  const historyPos = 1 - p;
  const revFloat = 1 + historyPos * (CONFIG.totalRevs - 1);
  const currentRev = Math.round(revFloat);
  const undoSteps = CONFIG.totalRevs - currentRev;
  const activeMeta = REVISIONS.find((r) => r.rev === currentRev) || REVISIONS[0];

  tlRetained.style.transform = `scaleX(${historyPos.toFixed(4)})`;
  tlHead.style.left = `${(historyPos * 100).toFixed(2)}%`;
  tickEls.forEach((el, idx) => {
    el.classList.toggle('active', idx < currentRev);
  });

  revNum.textContent = String(currentRev).padStart(2, '0');
  revTime.textContent = activeMeta.time;
  undoCount.textContent = `⌘Z × ${undoSteps}`;
  stackIdx.textContent = `${String(currentRev).padStart(2, '0')}/12`;

  stackRows.forEach((row, idx) => {
    const rowRev = CONFIG.totalRevs - idx;
    row.classList.toggle('active', rowRev === currentRev);
    row.classList.toggle('undone', rowRev > currentRev);
  });

  if (p < 0.22) {
    // ─── STATE 1: FINISHED PUBLISHED PAGE ───
    statePill.textContent = 'Published';
    statePill.className = 'file-pill';

    sheet.classList.remove('is-draft');
    sheet.style.background = '#f8f4ec';
    draftRules.style.opacity = '0';

    kickerLeft.textContent = 'Monograph Issue 07  ·  Spatial Studies';
    kickerRight.textContent = 'Final Proof';
    docTitle.textContent = 'Light Across Raw Concrete';
    docByline.innerHTML = '<span>Hannah Vermeer</span><span>·</span><span>Revised 14 October</span>';

    docAside.style.display = 'flex';
    docAside.style.opacity = '1';
    figureBox.classList.remove('wireframe');
    figureSvg.style.opacity = '1';
    figurePlaceholder.style.opacity = '0';
    figureCaption.textContent = 'Fig. 01 — Afternoon Clerestory Section';
    pullquote.style.opacity = '1';
    pullquote.style.display = 'block';

    docProse.innerHTML = `
      <p class="dropcap">Morning enters the reading room along a single high slot, turning poured concrete from cold gray to warm chalk within twenty minutes. No ornament asks for attention; only the board-formed seams register each hour.</p>
      <p>Architects who built for overcast climates treated shadow as a structural material. By recessing the glazing forty centimeters behind the parapet, glare softens before it reaches the long oak tables below.</p>
      <p>By late afternoon, the room reverses itself: bright floor, deep ceiling, and quiet geometry held in balance until dusk closes the window.</p>
    `;

    footLeft.textContent = 'Editorial Layout · Two-Column Grid';
    footRight.textContent = 'Page 14';
  } else if (p < 0.78) {
    // ─── STATE 2: MID-REWIND (untyping words, ghosted deletions, wireframe figure) ───
    const t = (p - 0.22) / 0.56; // 0..1 across mid-rewind band
    statePill.textContent = 'Rewinding';
    statePill.className = 'file-pill rewinding';

    sheet.classList.remove('is-draft');
    const r = Math.round(248 - t * 6);
    const g = Math.round(244 - t * 8);
    const b = Math.round(236 - t * 18);
    sheet.style.background = `rgb(${r}, ${g}, ${b})`;
    draftRules.style.opacity = (t * 0.42).toFixed(2);

    kickerLeft.textContent = t < 0.5 ? 'Monograph Issue 07  ·  Copy Edit' : 'notes / draft-06.md';
    kickerRight.textContent = `UNDOING · REV ${String(currentRev).padStart(2, '0')}`;
    docTitle.textContent = t < 0.58 ? 'Light Across Raw Concrete' : untype('Light Across Raw Concrete', 0.88);
    docByline.innerHTML = '<span>Hannah Vermeer</span><span>·</span><span class="ghost">autosaved 11:36</span>';

    docAside.style.display = 'flex';
    docAside.style.opacity = (1 - t * 0.12).toFixed(2);
    figureBox.classList.add('wireframe');
    figureSvg.style.opacity = (0.34 * (1 - t * 0.5)).toFixed(2);
    figurePlaceholder.style.opacity = '1';
    figureCaption.textContent = '[caption pending — north vs south slot?]';
    pullquote.style.opacity = (0.68 - t * 0.2).toFixed(2);
    pullquote.style.display = 'block';

    // Untyped ending of paragraph 3 + ghosted deleted phrases resurfacing
    const tailStr = untype('quiet geometry held in balance until dusk closes the window.', Math.max(0.2, 1 - t * 0.68));

    docProse.innerHTML = `
      <p>Morning enters the reading room along a single high slot, turning poured concrete <span class="ghost ghost-del">almost painfully bright</span> from cold gray to warm chalk within twenty minutes. <span class="ghost">[check timing — 20 or 35?]</span></p>
      <p>Architects who built for overcast climates treated shadow as a structural material. By recessing the glazing <span class="ghost ghost-del">way too far back?</span> behind the parapet, glare softens before it reaches the tables below.</p>
      <p>By late afternoon, the room reverses itself: bright floor, deep ceiling, and ${tailStr}<span class="caret"></span></p>
    `;

    footLeft.textContent = 'Layout Restoring · Grid → Single Column';
    footRight.textContent = `−${undoSteps} edits`;
  } else {
    // ─── STATE 3: RAW FIRST DRAFT ───
    statePill.textContent = 'Raw Draft';
    statePill.className = 'file-pill draft';

    sheet.classList.add('is-draft');
    sheet.style.background = '#efe8d4';
    draftRules.style.opacity = '1';

    kickerLeft.textContent = 'untitled-notes.txt · scratchpad';
    kickerRight.textContent = '09:14 AM';
    docTitle.textContent = '# concrete light notes (v1?)';
    docByline.innerHTML = '<span>h.v.</span><span>·</span><span>do not send yet</span>';

    docAside.style.display = 'none';

    docProse.innerHTML = `
      <p>morning light hits the top slot in the reading room and the wall goes pale white instead of gray <span class="todo-chip">[check ceiling height ~4.2m]</span></p>
      <p><span class="ghost ghost-del">maybe open with the quote about rain?</span> no keep it simple: concrete just shows the sky outside. cold? stark? ask marta about the 1968 rotterdam photos <span class="todo-chip">[photo ref?]</span></p>
      <p>afternoon flips the whole room — bright floor, dark ceiling. write more on recessed glass + glare before friday<span class="caret"></span></p>
    `;

    footLeft.textContent = 'Plain Text · Unstyled First Draft';
    footRight.textContent = 'rev 01 of 12';
  }
}

render(0);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(self.progress);
    },
  });
}
