/**
 * Silent-letter ghost. Three words — knight, lamb, island — stand set solid; then each
 * letter nobody sounds dims to a pale ghost while its retirement papers (a dated tag in
 * the margin, joined by a leader line) arrive. Leaders are measured from the live letter
 * boxes after the fonts are ready; in an entry with two silent letters both leaders share
 * one lane above the word, so they never cross each other or the glyphs. The chip counts
 * the letters the retirement has touched, taken from the drawing itself.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORD = '#e9ecdd';
const GHOST = '#4e6056';
const DIM_AT = 1.5; // s the first silent letter starts to dim
const DIM_STEP = 0.15; // s between successive letters
const DIM = 1.5; // s one letter takes to fade to its ghost state
const LEADER = 0.4; // s a leader line takes to draw
const HOLD = 2.6; // s the labelled board holds before it fades
const FADE = 0.45; // s the fade out takes
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const svg = document.querySelector('[data-leaders]');
const marked = document.querySelector('[data-marked]');
const sils = gsap.utils.toArray('.silent');
const LOOP = DIM_AT + (sils.length - 1) * DIM_STEP + DIM + LEADER + HOLD + FADE;

function buildLeaders() {
  svg.innerHTML = '';
  svg.setAttribute('width', Math.max(8, board.offsetWidth));
  svg.setAttribute('height', Math.max(8, board.offsetHeight));
  const b = board.getBoundingClientRect();
  gsap.utils.toArray('[data-entry]').forEach((entry) => {
    const letters = entry.querySelectorAll('.silent');
    [...letters].forEach((span, i) => {
      const tag = document.querySelector(`[data-for="${span.dataset.sil}"]`);
      if (!tag) return;
      const r = span.getBoundingClientRect();
      const t = tag.getBoundingClientRect();
      const cx = r.left - b.left + r.width / 2;
      const top = r.top - b.top;
      const tagX = t.left - b.left - 14 - i * 26;
      const tagY = t.top - b.top + t.height / 2;
      const dotY = top + Math.min(30, r.height * 0.24);
      const laneY = Math.max(8, top - 10);
      const points =
        letters.length > 1
          ? [
              [tagX, tagY],
              [tagX, laneY],
              [cx, laneY],
              [cx, dotY],
            ]
          : [
              [t.left - b.left - 14, tagY],
              [cx, dotY],
            ];
      let len = 0;
      for (let i = 1; i < points.length; i++) {
        len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      }
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      poly.setAttribute('points', points.map((p) => `${p[0]},${p[1]}`).join(' '));
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', '#d2694a');
      poly.setAttribute('stroke-width', '1.4');
      poly.setAttribute('stroke-opacity', '0.9');
      poly.setAttribute('stroke-dasharray', `${len}`);
      poly.setAttribute('stroke-dashoffset', `${len}`);
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', cx);
      dot.setAttribute('cy', dotY);
      dot.setAttribute('r', '0');
      dot.setAttribute('fill', '#d2694a');
      svg.append(poly, dot);
      span._leader = { line: poly, dot, len };
    });
  });
}

document.fonts.ready.then(() => {
  buildLeaders();

  let started = 0;
  let settled = false;
  const chip = () => {
    marked.textContent =
      settled && started >= sils.length
        ? `retired ${sils.length} / ${sils.length}`
        : `retiring ${started} / ${sils.length}`;
  };

  const tl = gsap.timeline({ repeat: -1 });

  tl.set(board, { autoAlpha: 1 }, 0);
  tl.set(sils, { opacity: 1, color: WORD }, 0);
  tl.set(svg, { autoAlpha: 0 }, 0);
  tl.set('.tag', { autoAlpha: 0, y: 10 }, 0);
  tl.call(() => {
    started = 0;
    settled = false;
    chip();
  }, null, 0);

  tl.from('.word', { yPercent: 55, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.12 }, 0.05);

  sils.forEach((span, i) => {
    const dimAt = DIM_AT + i * DIM_STEP;
    const at = dimAt + DIM;
    const tag = document.querySelector(`[data-for="${span.dataset.sil}"]`);
    tl.to(span, { color: GHOST, duration: DIM, ease: 'power2.inOut' }, dimAt);
    tl.call(() => {
      started += 1;
      chip();
    }, null, dimAt + 0.02);
    tl.fromTo(
      span._leader.line,
      { strokeDashoffset: span._leader.len },
      { strokeDashoffset: 0, duration: LEADER, ease: 'power2.out' },
      at
    );
    tl.to(span._leader.dot, { attr: { r: 3.2 }, duration: 0.16, ease: 'power2.out' }, at + LEADER - 0.1);
    tl.fromTo(tag, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, at);
  });

  tl.call(() => {
    settled = true;
    chip();
  }, null, DIM_AT + (sils.length - 1) * DIM_STEP + DIM);
  tl.set(svg, { autoAlpha: 1 }, DIM_AT - 0.05);
  tl.to(board, { autoAlpha: 0, duration: FADE, ease: 'power1.in' }, LOOP - FADE);
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(buildLeaders, 200);
});
