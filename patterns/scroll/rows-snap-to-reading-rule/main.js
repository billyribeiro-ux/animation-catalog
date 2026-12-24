/**
 * Rows snap to a fixed reading rule set in the upper third of the page. Each row's passage is
 * one scroll-scrubbed state: it bows toward the line as it nears, springs flat onto it and
 * grows to display size as real type — never scaled rasterised text — its baseline seated on
 * the rule, its number lit — holds while the
 * scroll advances, then lets go, shrinking back to a 44px ghost as the next row bows in from
 * below. The row before and the row after the seated one stay visible as ghosts above and
 * below the rule, so every frame still shows the list being read. The counter beside the rule
 * names the row actually seated on it.
 */
import gsap from 'gsap';

// --- Tunables ------------------------------------------------------------------------------
const RULE_SHARE = 0.3;   // viewport line the reading rule holds (the upper third)
const DEAD = 32;          // px of scroll a row holds exactly on the rule
const FAR = 430;          // px beyond which the slots ease back into the plain flow
const BOW_FROM = 70;      // distance from the rule where a row's bow has fully snapped
const BOW_SPAN = 290;     // px of approach over which the bow rises and springs flat
const ARCH = 64;          // px the middle of a title rises toward the rule at full bow
const SPRING = 2.4;       // back ease of the snap; higher arches deeper before seating
const SEAT_STATE = 45;    // px around the rule that counts as seated (lit + counted)
const GHOST_DIM = 0.22;   // opacity of a resting ghost row
const NEXT_DIM = 0.24;    // opacity of the row bowing in from below
const GHOST_MAX = 110;    // distance beyond which a row is fully ghost-sized
const BAND_FADE = 470;    // distance beyond which a row's panel band fades out
const HERO_NO = 1.75;     // the seated row's number grows to this multiple
const HERO_MIN = 96;      // display size of the seated title, never smaller than this
const HERO_VW = 0.081;    // ... growing with the viewport width
// -------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('.row')];
const counter = document.querySelector('[data-count]');
const easeOut = gsap.parseEase('power1.out');
const backIn = gsap.parseEase(`back.in(${SPRING})`);
const smooth = (t) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

function splitChars(el) {
  const text = el.textContent;
  el.textContent = '';
  const chars = [];
  text.split(' ').forEach((word, i, all) => {
    const wrap = document.createElement('span');
    wrap.style.whiteSpace = 'nowrap';
    for (const ch of word) {
      const span = document.createElement('span');
      span.className = 'char';
      span.textContent = ch;
      wrap.appendChild(span);
      chars.push(span);
    }
    el.appendChild(wrap);
    if (i < all.length - 1) el.appendChild(document.createTextNode(' '));
  });
  return chars;
}

let cache = [];

// Where a row sits relative to the rule. The seated row holds the line itself; a row at rest
// one step out holds a ghost slot above or below the line; far from the rule the slots
// rejoin the plain flow, so the list still scrolls like a list.
const slotOf = (d) => {
  const a = Math.abs(d);
  if (a <= DEAD) return 0;
  const u = Math.min(1, (a - DEAD) / FAR);
  return Math.sign(d) * (a - DEAD * (1 - u * u * (3 - 2 * u)));
};

// The bow: zero far below the rule, rising to full arch through the approach, then snapping
// flat onto the line with a small over-arch just before the row seats.
const bendAt = (d) => {
  if (d <= BOW_FROM || d >= BOW_FROM + BOW_SPAN) return 0;
  const a = 1 - (d - BOW_FROM) / BOW_SPAN;
  return a < 0.6 ? easeOut(a / 0.6) : 1 - backIn((a - 0.6) / 0.4);
};

// The seated row reads at full strength; ghost rows sit at their dim colour; far rows fade out.
const opacityAt = (v) => {
  const a = Math.abs(v);
  const dim = v > 0 ? NEXT_DIM : GHOST_DIM;
  if (a <= 40) return 1;
  if (a <= GHOST_MAX) return 1 - (1 - dim) * ((a - 40) / (GHOST_MAX - 40));
  if (a <= 400) return dim;
  if (a <= 560) return dim - (dim - 0.06) * ((a - 400) / 160);
  return 0;
};

// The panel band under a row holds until the row is a few steps out, then hands back to the
// plain charcoal page.
const bandAt = (v) => {
  const a = Math.abs(v);
  if (a <= BAND_FADE) return 1;
  if (a <= BAND_FADE + 170) return 1 - (a - BAND_FADE) / 170;
  return 0;
};

function build() {
  const ghostFont = parseFloat(getComputedStyle(rows[0].querySelector('.title')).fontSize);
  const heroFont = Math.max(HERO_MIN, Math.round(window.innerWidth * HERO_VW));

  // Measure from the plain flow: undo what the last render drew.
  rows.forEach((row) => {
    row.style.transform = '';
    row.style.setProperty('--band-o', '');
    row.querySelectorAll('.title, .no, .meta, .char').forEach((el) => {
      el.style.transform = '';
      el.style.opacity = '';
      el.style.fontSize = '';
    });
  });

  const ctx = document.createElement('canvas').getContext('2d');
  // The baseline's offset inside an element's line box, so titles can stand on the rule.
  const baselineIn = (el) => {
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    const line = parseFloat(cs.lineHeight);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`;
    const m = ctx.measureText('Hg');
    const asc = m.fontBoundingBoxAscent ?? size * 0.8;
    const desc = m.fontBoundingBoxDescent ?? size * 0.2;
    return (line - asc - desc) / 2 + asc;
  };

  cache = rows.map((row) => {
    const title = row.querySelector('.title');
    if (!title._chars) title._chars = splitChars(title);
    const ends = [row.querySelector('.no'), row.querySelector('.meta')];

    // The seated title must stay on one line at display size: shrink its hero scale until the
    // longest titles fit their grid track.
    title.style.fontSize = `${heroFont}px`;
    title.style.whiteSpace = 'nowrap';
    const fit = Math.min(1, title.clientWidth / title.scrollWidth);
    title.style.fontSize = '';
    title.style.whiteSpace = '';

    const box = row.getBoundingClientRect();
    const charX = title._chars.map((c) => c.getBoundingClientRect().left + c.offsetWidth / 2 - box.left);
    const endX = ends.map((e) => e.getBoundingClientRect().left + e.offsetWidth / 2 - box.left);
    const lineH = parseFloat(getComputedStyle(title).lineHeight);
    const baseIn = baselineIn(title);
    const noEl = ends[0];
    const noLine = parseFloat(getComputedStyle(noEl).lineHeight);
    const noBaseIn = baselineIn(noEl);
    // The number scales about its own baseline. Its grid box stretches to the title's line
    // box, whose height now follows the seating ramp, so hold the origin at the ghost track
    // height, in whole pixels, instead of a percentage of a box that moves.
    noEl.style.transformOrigin = `0px ${((noBaseIn / noLine) * lineH).toFixed(2)}px`;

    // The seated title renders at real type size rather than scaled rasterised text, so the
    // line metrics are measured at display size too; the ramp interpolates between the two.
    title.style.fontSize = `${heroFont * fit}px`;
    const heroLineH = parseFloat(getComputedStyle(title).lineHeight);
    const heroBaseIn = baselineIn(title);
    title.style.fontSize = '';
    return {
      row,
      title,
      chars: title._chars,
      ends,
      charX,
      endX,
      centreDoc: box.top + window.scrollY + row.offsetHeight / 2,
      textCentre: (charX[0] + charX[charX.length - 1]) / 2,
      textHalf: Math.max(40, (charX[charX.length - 1] - charX[0]) / 2),
      ghostFont,
      heroScale: (heroFont / ghostFont) * fit,
      nudgeT: baseIn - lineH / 2,
      nudgeHero: heroBaseIn - heroLineH / 2,
      deltaHero: (heroLineH - lineH) / 2,
      nudgeEnd: ends.map((e) => baselineIn(e) - parseFloat(getComputedStyle(e).lineHeight) / 2),
      bend: 0,
    };
  });
  render();
}

function render() {
  if (!cache.length) return;
  const ry = window.innerHeight * RULE_SHARE;
  const sy = window.scrollY;
  let seated = -1;
  let best = Infinity;
  cache.forEach((c, i) => {
    const d = c.centreDoc - sy - ry;
    const v = slotOf(d);
    const av = Math.abs(v);
    c.row.style.transform = `translate3d(0, ${(v - d).toFixed(2)}px, 0)`;
    c.row.style.setProperty('--band-o', bandAt(v).toFixed(3));
    const o = opacityAt(v).toFixed(3);
    const ramp = av >= GHOST_MAX ? 0 : av <= 20 ? 1 : smooth((GHOST_MAX - av) / (GHOST_MAX - 20));
    // The title renders at real type size on the seating ramp instead of scaling rasterised
    // type: a composited layer scaled up from its ghost raster reads soft once the row
    // settles on the rule. The baseline nudge and the row's re-centring shift are measured
    // at both ends of the ramp and interpolated, so the type still seats exactly on the line.
    const fr = 1 + (c.heroScale - 1) * ramp;
    const noScale = 1 + (HERO_NO - 1) * ramp;
    const shift = c.deltaHero * ramp;
    c.title.style.opacity = o;
    c.title.style.fontSize = `${(c.ghostFont * fr).toFixed(2)}px`;
    c.title.style.transform = `translate3d(0, ${(-c.nudgeT + (c.nudgeT - c.nudgeHero) * ramp).toFixed(2)}px, 0)`;
    const b = bendAt(d);
    c.bend = b;
    // The title bows over its own span (0 at its ends, ARCH at its middle); the row's ends
    // hang slightly below the line, the way a flexed strip does.
    const lift = (x) => {
      const q = Math.abs((x - c.textCentre) / c.textHalf);
      const k = q <= 1 ? 1 - q * q : -0.18 * Math.min(1.4, (q - 1) * 2.2);
      return -b * ARCH * k;
    };
    c.chars.forEach((ch, k) => {
      // The arch rides inside the title's own size change, as the scale it replaced did; and
      // when the bow is flat the spans carry no transform at all, so the seated title is one
      // plain, crisply rasterised block of text rather than a stack of composited layers.
      ch.style.transform = b === 0 ? '' : `translate3d(0, ${(lift(c.charX[k]) * fr).toFixed(2)}px, 0)`;
    });
    c.ends.forEach((e, k) => {
      e.style.opacity = o;
      e.style.transform = k === 0
        // the number also grows when its row seats, from its own left baseline
        ? `translate3d(0, ${(-c.nudgeEnd[0] + lift(c.endX[0]) + shift).toFixed(2)}px, 0) scale(${noScale.toFixed(4)})`
        : `translate3d(0, ${(-c.nudgeEnd[1] + lift(c.endX[1]) + shift).toFixed(2)}px, 0)`;
    });
    const off = Math.abs(d);
    const lit = off < SEAT_STATE;
    if (lit && off < best) {
      best = off;
      seated = i;
    }
    c.row.classList.toggle('is-seated', lit);
  });
  // The counter follows the row that is on the rule — the same row whose number is lit — not
  // the number of seated rows.
  counter.textContent = seated < 0 ? '00' : String(seated + 1).padStart(2, '0');
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 200);
});
window.addEventListener('scroll', render, { passive: true });

build();
document.fonts.ready.then(build);
