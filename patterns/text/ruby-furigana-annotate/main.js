/**
 * Ruby furigana annotation. A brush reading line travels down each column of a vertical
 * (tategaki) poem, right column first; as it passes a kanji, the small red furigana beside
 * that character glide in from the glyph and hold. After the last column a reading seal
 * stamps below the poem. Column paths and ruby times are measured from the laid-out glyphs.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 0.36;  // px per ms the brush line travels down a column
const ENTER = 380;   // ms before the brush line enters the first column
const LEAD = 120;    // ms the line needs to fade in at a column head
const GLIDE = 300;   // ms a ruby takes to glide into place
const JUMP = 220;    // ms the line spends moving between columns
const SETTLE = 140;  // ms after the last column before the reading seal stamps
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const brush = document.querySelector('[data-brush]');
const seal = document.querySelector('[data-seal]');
const countEl = document.querySelector('[data-count]');
let read = 0;
const bump = () => {
  read += 1;
  countEl.textContent = `${read} / 7`;
};

document.fonts.ready.then(() => {
  requestAnimationFrame(() => {
    const wr = wrap.getBoundingClientRect();
    // Columns read right to left in tategaki, so sort them by descending x.
    const colEls = [...document.querySelectorAll('.col')]
      .sort((a, b) => b.getBoundingClientRect().left - a.getBoundingClientRect().left);
    const rubies = [...document.querySelectorAll('ruby')].map((r) => {
      const b = r.querySelector('.rb').getBoundingClientRect();
      return {
        kana: r.querySelector('.kana'),
        x: b.left - wr.left,
        mid: b.top - wr.top + b.height / 2,
      };
    });

    const tl = gsap.timeline();
    let t = ENTER;
    colEls.forEach((col, ci) => {
      // Glyph extent of the column, from the rendered text itself.
      const range = document.createRange();
      range.selectNodeContents(col);
      const rects = [...range.getClientRects()];
      const gLeft = Math.min(...rects.map((r) => r.left)) - wr.left;
      const gTop = Math.min(...rects.map((r) => r.top)) - wr.top;
      const gBot = Math.max(...rects.map((r) => r.bottom)) - wr.top;
      const colTop = gTop - 40;
      const colBot = gBot + 44;
      const items = rubies
        .filter((it) => Math.abs(it.x - gLeft) < 4)
        .sort((a, b) => a.mid - b.mid);
      const travel = (colBot - colTop) / SPEED; // ms
      const at = t / 1000;
      tl.set(brush, { left: gLeft - 11, y: colTop }, at);
      tl.fromTo(brush, { opacity: 0 }, { opacity: 1, duration: LEAD / 1000, immediateRender: false }, at);
      tl.to(brush, { y: colBot, duration: travel / 1000, ease: 'none' }, at + LEAD / 1000);
      items.forEach((it) => {
        const tR = (t + LEAD + (it.mid - colTop) / SPEED) / 1000;
        tl.to(it.kana, { opacity: 1, duration: 0.12, ease: 'power1.out' }, tR);
        tl.to(it.kana, { x: 0, duration: GLIDE / 1000, ease: 'power2.out' }, tR);
        tl.call(bump, [], tR + 0.15);
      });
      t += LEAD + travel;
      const last = ci === colEls.length - 1;
      if (last) {
        tl.to(brush, { opacity: 0.35, duration: 0.3 }, t / 1000 + 0.05);
        tl.fromTo(seal, { opacity: 0, scale: 1.55, rotation: 0 }, { opacity: 1, scale: 1, rotation: -7, duration: 0.26, ease: 'power3.in' }, (t + SETTLE) / 1000);
      } else {
        tl.to(brush, { opacity: 0, duration: JUMP / 2000 }, t / 1000);
        t += JUMP;
      }
    });
  });
});
