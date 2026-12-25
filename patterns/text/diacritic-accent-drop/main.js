/**
 * Diacritic accent drop. Four accent marks wait on a rail above a menu card. As the scroll
 * localizes the room to French, each mark lifts off the rail, travels a lane clear of the set
 * text, drops onto its bare letter and snaps home: the plain letter is swapped for its
 * accented self at the moment of landing, a small ring marks the strike, faint echoes trail
 * the fall, and the locale chip turns FR once every mark is in place.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = [0.08, 0.2, 0.42, 0.6]; // lift-off progress: acute, circumflex, cedilla, grave
const FALLS = [0.13, 0.26, 0.16, 0.2]; // drop progress per mark, shared out over its route
const LIFT = 0.05; // progress to rise off the rail
const LOCALE_FLIP = 0.88; // progress where the chip turns FR and the card is stamped
const PULSE_TO = 1.85; // scale the landing ring reaches as it fades
const RING_TIME = 0.13; // landing ring pulse time
const SLOT_X = [0.13, 0.37, 0.7, 0.85]; // rail slots, left to right
const MARK_SCALE = 2.4; // mark size as a share of its letter's font size
const DOCK_SCALE = 0.52; // mark scale as it settles onto its letter
const ECHOES = [ // faint trailing copies of each falling mark: scale, opacity, time lag
  { scale: 0.72, alpha: 0.45, lag: 0.03 },
  { scale: 0.52, alpha: 0.28, lag: 0.06 },
];
// Flight lanes, so no mark crosses set text: the circumflex glides left over the tray, dives
// down the card's left padding margin and slides right under dish one; the grave descends
// between the columns, then glides left above the headline. The others drop straight. Each
// stop's `share` cuts the mark's fall time; 'corridor'/'gap' name the two clear lanes.
const ROUTES = [
  [],
  [
    { x: 'corridor', share: 0.23 },
    { y: 'dock', share: 0.385 },
    { x: 'dock', share: 0.385 },
  ],
  [],
  [
    { x: 'gap', y: 'dock', share: 0.5 },
    { x: 'dock', share: 0.5 },
  ],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rail = document.querySelector('[data-rail]');
const railFill = document.querySelector('[data-rail-fill]');
const chip = document.querySelector('[data-locale]');
const meterFill = document.querySelector('[data-meter]');
const accentsEl = document.querySelector('[data-accents]');
const menuEl = document.querySelector('.menu');
const targets = [...document.querySelectorAll('.tgt')].sort(
  (a, b) => Number(a.dataset.drop) - Number(b.dataset.drop)
);

let timeline = null;
let rig = [];

// ink metrics of a mark glyph, so it can be seated and landed by its ink, not its box
const ink = document.createElement('canvas').getContext('2d');
function inkMetrics(char, fontPx) {
  ink.font = `${fontPx}px "Lora Var", serif`;
  const m = ink.measureText(char);
  return {
    a: m.actualBoundingBoxAscent || fontPx * 0.5,
    d: m.actualBoundingBoxDescent || fontPx * 0.02,
  };
}

function clear() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
    timeline = null;
  }
  rig.forEach((m) => {
    m.tgt.textContent = m.plain;
    m.tgt.classList.remove('landed');
    const dish = m.tgt.closest('.dish');
    if (dish) dish.classList.remove('localized');
    m.mark.remove();
    m.ring.remove();
    m.echoes.forEach((e) => e.remove());
  });
  rig = [];
  chip.textContent = 'EN';
  chip.classList.remove('fr');
  if (menuEl) menuEl.classList.remove('fr');
  if (meterFill) meterFill.style.transform = 'scaleX(0)';
  if (railFill) railFill.style.transform = 'scaleX(0)';
  if (accentsEl) accentsEl.textContent = '0 / 4 accents';
}

function build() {
  clear();
  const stageRect = stage.getBoundingClientRect();
  const railRect = rail.getBoundingClientRect();
  const menuRect = document.querySelector('.menu').getBoundingClientRect();
  // the two lanes clear of set text: inside the card's left padding margin, and the gap
  // between the card and the intro column
  const corridorX = menuRect.left - stageRect.left + 18;
  const gapX = menuRect.left - stageRect.left - 12;

  rig = targets.map((tgt) => {
    const r = tgt.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(tgt).fontSize);
    const mf = Math.round(Math.min(fs * MARK_SCALE, 112));
    const mark = document.createElement('span');
    mark.className = 'mark';
    mark.textContent = tgt.dataset.mark;
    mark.style.fontSize = `${mf}px`;
    stage.appendChild(mark);
    const ring = document.createElement('span');
    ring.className = 'ring';
    stage.appendChild(ring);
    const echoes = ECHOES.map(() => {
      const e = document.createElement('span');
      e.className = 'mark echo';
      e.textContent = tgt.dataset.mark;
      e.style.fontSize = `${mf}px`;
      e.setAttribute('aria-hidden', 'true');
      stage.appendChild(e);
      return e;
    });
    return {
      tgt,
      plain: tgt.textContent,
      accented: tgt.dataset.accent,
      mark,
      ring,
      echoes,
      mf,
      im: inkMetrics(tgt.dataset.mark, mf),
      rect: {
        cx: r.left + r.width / 2 - stageRect.left,
        cy: r.top + r.height / 2 - stageRect.top,
        w: r.width,
        h: r.height,
        fs,
      },
      land: 0,
      base: { cx: 0, cy: 0 },
    };
  });

  rig.forEach((m, i) => {
    // seat the mark so its ink rests on the rail, centred on its slot
    const cx = railRect.left - stageRect.left + railRect.width * SLOT_X[i];
    const baseline = railRect.top - stageRect.top + 1 - m.im.d;
    const cy = baseline - m.mf * 0.3;
    m.mark.style.left = `${cx - m.mark.offsetWidth / 2}px`;
    m.mark.style.top = `${cy - m.mark.offsetHeight / 2}px`;
    m.base = { cx, cy };
    m.echoes.forEach((e) => {
      e.style.left = m.mark.style.left;
      e.style.top = m.mark.style.top;
    });
    // park the landing ring over the letter
    const d = m.rect.h * 1.48;
    m.ring.style.width = `${d}px`;
    m.ring.style.height = `${d}px`;
    m.ring.style.left = `${m.rect.cx - d / 2}px`;
    m.ring.style.top = `${m.rect.cy - d / 2}px`;
  });

  const apply = (time) => {
    let landedCount = 0;
    rig.forEach((m) => {
      const landed = time >= m.land - 0.004;
      if (landed) landedCount++;
      const next = landed ? m.accented : m.plain;
      if (m.tgt.textContent !== next) m.tgt.textContent = next;
      m.tgt.classList.toggle('landed', landed);
      const dish = m.tgt.closest('.dish');
      if (dish) dish.classList.toggle('localized', landed);
    });
    const fr = time >= LOCALE_FLIP;
    const label = fr ? 'FR' : 'EN';
    if (chip.textContent !== label) chip.textContent = label;
    chip.classList.toggle('fr', fr);
    if (menuEl) menuEl.classList.toggle('fr', fr);
    if (meterFill) meterFill.style.transform = `scaleX(${Math.max(0, Math.min(1, time))})`;
    if (railFill) railFill.style.transform = `scaleX(${Math.max(0, Math.min(1, time))})`;
    if (accentsEl) accentsEl.textContent = `${landedCount} / ${rig.length} accents`;
  };

  timeline = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.8,
      onUpdate(self) {
        apply(self.progress);
      },
    },
  });

  rig.forEach((m, i) => {
    const t0 = START[i] !== undefined ? START[i] : 0.6;
    const fall = FALLS[i] !== undefined ? FALLS[i] : 0.14;
    m.land = t0 + LIFT + fall;
    const under = m.tgt.dataset.side === 'under';
    const dir = under ? 1 : -1;
    const endCx = m.rect.cx + m.rect.fs * 0.02;
    // vertical offset of the mark's ink inside its box, so the ink — not the box — docks on
    // the accent position; scaled by the dock scale the mark has shrunk to when it lands
    const inkOffset = m.mf * 0.3 + (m.im.d - m.im.a) / 2;
    const accentY = m.rect.cy + dir * (m.rect.h / 2 + m.rect.fs * 0.16);
    const endCy = accentY - inkOffset * DOCK_SCALE;
    // resolve the route into stops between the lift and the dock, in stage coordinates
    const plan = ROUTES[i] && ROUTES[i].length ? ROUTES[i] : [{ x: 'dock', y: 'dock', share: 1 }];
    const stops = plan.map((seg) => ({
      x:
        seg.x === 'dock' ? endCx : seg.x === 'corridor' ? corridorX : seg.x === 'gap' ? gapX : seg.x,
      y: seg.y === 'dock' ? endCy : seg.y,
      dur: seg.share * fall,
      ease: plan.length > 1 ? 'power1.inOut' : 'power1.in',
    }));
    const fly = (el, shift) => {
      let at = t0 + LIFT + shift;
      stops.forEach((s) => {
        const vars = { duration: s.dur, ease: s.ease };
        if (s.x !== undefined) vars.x = s.x - m.base.cx;
        if (s.y !== undefined) vars.y = s.y - m.base.cy;
        timeline.to(el, vars, at);
        at += s.dur;
      });
    };

    timeline.to(m.mark, { y: -26, duration: LIFT, ease: 'power1.out' }, t0);
    fly(m.mark, 0);
    timeline
      .fromTo(
        m.mark,
        { scale: 1 },
        { scale: DOCK_SCALE, duration: fall * 0.6, ease: 'power1.inOut', immediateRender: false },
        t0 + LIFT
      )
      .to(m.mark, { autoAlpha: 0, duration: 0.02, ease: 'none' }, m.land - 0.012)
      .fromTo(
        m.ring,
        { scale: 0.45, autoAlpha: 0.9 },
        {
          scale: PULSE_TO,
          autoAlpha: 0,
          duration: RING_TIME,
          ease: 'power1.out',
          immediateRender: false,
        },
        m.land
      );

    m.echoes.forEach((e, k) => {
      const cfg = ECHOES[k];
      timeline
        .to(e, { y: -26, duration: LIFT, ease: 'power1.out' }, t0 + cfg.lag)
        .fromTo(e, { autoAlpha: 0 }, { autoAlpha: cfg.alpha, duration: 0.02, ease: 'none' }, t0 + cfg.lag)
        .fromTo(
          e,
          { scale: cfg.scale },
          { scale: cfg.scale * DOCK_SCALE, duration: m.land - t0 - cfg.lag, ease: 'power1.inOut' },
          t0 + cfg.lag
        )
        .fromTo(
          e,
          { autoAlpha: cfg.alpha },
          { autoAlpha: 0, duration: 0.06, ease: 'none', immediateRender: false },
          m.land - 0.015
        );
      fly(e, cfg.lag);
    });
  });

  const stampEl = document.querySelector('[data-stamp]');
  if (stampEl) {
    timeline.fromTo(
      stampEl,
      { scale: 1.5, rotation: -18, autoAlpha: 0 },
      { scale: 1, rotation: -8, autoAlpha: 0.95, duration: 0.07, ease: 'power3.out', immediateRender: false },
      LOCALE_FLIP
    );
  }

  // hold the settled card for the rest of the scroll, so START/FALLS read as scroll progress
  const tailEnd = Math.max(LOCALE_FLIP + 0.07, ...rig.map((m) => m.land + RING_TIME));
  timeline.to({ v: 0 }, { v: 1, duration: Math.max(1 - tailEnd, 0), ease: 'none' }, tailEnd);

  apply(0);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.fonts.ready.then(() => {
  build();
  if (reduced && timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
    timeline = null;
  }
});

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(build, 200);
});
