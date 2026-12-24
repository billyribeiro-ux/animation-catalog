/**
 * Cable comb dress: one click sends a cable comb sweeping across a 6-lane network rack patch
 * field. Behind the comb, loose braided cables snap straight into parallel lanes, blue velcro
 * wraps cinch with an elastic snap, mono thermal label flags print at each lane's end, and
 * green link LEDs light up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PASS_DURATION = 1.65; // seconds for the comb to sweep all six lanes
const LANE_COUNT = 6; // number of patch cable lanes
const TIE_SNAP_DURATION = 0.26; // seconds for a velcro wrap to cinch tight
const LABEL_PRINT_DURATION = 0.28; // seconds for a mono label flag to print out
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const btn = document.querySelector('[data-dress-btn]');
const btnLabel = document.querySelector('[data-btn-label]');
const lanesReadout = document.querySelector('[data-lanes-readout]');
const statusReadout = document.querySelector('[data-status-readout]');

const railHolesG = document.querySelector('[data-rail-holes]');
const backplaneG = document.querySelector('[data-backplane-grid]');
const portsG = document.querySelector('[data-ports]');
const cablesG = document.querySelector('[data-cables]');
const velcroG = document.querySelector('[data-velcro]');
const labelsG = document.querySelector('[data-labels]');
const combG = document.querySelector('[data-comb]');

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

// Rack mounting rail cage-nut slots
for (let y = 26; y <= 562; y += 28) {
  railHolesG.appendChild(el('rect', { x: 17, y, width: 12, height: 10, rx: 2, fill: '#0b0d11', stroke: '#27303e', 'stroke-width': 1 }));
  railHolesG.appendChild(el('rect', { x: 1179, y, width: 12, height: 10, rx: 2, fill: '#0b0d11', stroke: '#27303e', 'stroke-width': 1 }));
}

// Subtle backplane perforated grid
for (let x = 90; x <= 1120; x += 34) {
  backplaneG.appendChild(el('line', { x1: x, y1: 124, x2: x, y2: 468, stroke: '#2c3647', 'stroke-width': 1, 'stroke-dasharray': '3 7' }));
}

// Six lanes spaced evenly across the rack bay
const LANE_XS = [180, 344, 508, 672, 836, 1000];
const TOP_Y = 104;
const BOT_Y = 486;
const TIE_YS = [233, 373];

// Organic loose-cable control point offsets (dx1, dy1, dx2, dy2) for each lane
const LOOSE_CURVES = [
  [128, 120, -110, -80],
  [-142, 95, 148, -115],
  [156, 145, -138, -70],
  [-118, 110, 152, -125],
  [136, 85, -150, -105],
  [-130, 130, 118, -90],
];

const lanes = LANE_XS.map((x, i) => {
  const num = String(i + 1).padStart(2, '0');
  const tag = `TRK-${num}`;

  // Top switch RJ45 port housing + boot + LED
  portsG.appendChild(el('rect', { x: x - 22, y: 62, width: 44, height: 34, rx: 4, fill: '#0b0d11', stroke: '#384252', 'stroke-width': 1.2 }));
  portsG.appendChild(el('rect', { x: x - 14, y: 70, width: 28, height: 18, rx: 2, fill: '#151a22' }));
  portsG.appendChild(el('text', {
    x: x - 22, y: 57, fill: '#6c7789',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace', 'font-size': 10,
  })).textContent = `SW-${num}`;

  const topLed = el('circle', { cx: x + 15, cy: 54, r: 4.5, fill: '#2b3340' });
  portsG.appendChild(topLed);

  // Bottom patch panel jack + LED
  portsG.appendChild(el('rect', { x: x - 22, y: 492, width: 44, height: 34, rx: 4, fill: '#0b0d11', stroke: '#384252', 'stroke-width': 1.2 }));
  portsG.appendChild(el('rect', { x: x - 14, y: 500, width: 28, height: 18, rx: 2, fill: '#151a22' }));
  const botLed = el('circle', { cx: x + 15, cy: 536, r: 4.5, fill: '#2b3340' });
  portsG.appendChild(botLed);

  // Cable: outer dark jacket + inner highlight + plug boots
  const shadowPath = el('path', { fill: 'none', stroke: 'rgba(0,0,0,0.65)', 'stroke-width': 16, 'stroke-linecap': 'round' });
  const jacketPath = el('path', { fill: 'none', stroke: '#3a4659', 'stroke-width': 12, 'stroke-linecap': 'round' });
  const sheenPath = el('path', { fill: 'none', stroke: '#6c809e', 'stroke-width': 2.5, 'stroke-linecap': 'round', opacity: 0.7 });
  cablesG.appendChild(shadowPath);
  cablesG.appendChild(jacketPath);
  cablesG.appendChild(sheenPath);

  // Blue strain-relief boots at top and bottom jacks
  cablesG.appendChild(el('rect', { x: x - 7, y: 94, width: 14, height: 16, rx: 3, fill: '#1f6feb' }));
  cablesG.appendChild(el('rect', { x: x - 7, y: 478, width: 14, height: 16, rx: 3, fill: '#1f6feb' }));

  // Two blue velcro wraps per lane (open flaps -> cinched strap)
  const ties = TIE_YS.map((ty) => {
    const g = el('g', { transform: `translate(${x}, ${ty})` });
    // Open loose strap tail (fades out when cinched)
    const looseTail = el('path', {
      d: 'M -24 -5 Q -8 -12 24 -4',
      fill: 'none', stroke: '#1f6feb', 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.38,
    });
    // Cinched tight wrap band
    const cinch = el('g', { opacity: 0 });
    cinch.appendChild(el('rect', { x: -16, y: -6, width: 32, height: 12, rx: 3, fill: '#1f6feb', stroke: '#7bb5ff', 'stroke-width': 1.2 }));
    cinch.appendChild(el('line', { x1: -10, y1: 0, x2: 10, y2: 0, stroke: '#b8d7ff', 'stroke-width': 1.2, 'stroke-dasharray': '3 2' }));
    g.appendChild(looseTail);
    g.appendChild(cinch);
    velcroG.appendChild(g);
    return { g, looseTail, cinch };
  });

  // Mono thermal label flag attached near the bottom of each lane
  const labelGroup = el('g', { transform: `translate(${x + 8}, 434)` });
  const flag = el('g', { opacity: 0 });
  flag.appendChild(el('rect', { x: 0, y: 0, width: 70, height: 24, rx: 3, fill: '#eceae0', stroke: '#b5b0a2', 'stroke-width': 1 }));
  flag.appendChild(el('rect', { x: 0, y: 0, width: 6, height: 24, rx: 1, fill: '#1f6feb' }));
  const flagText = el('text', {
    x: 13, y: 16, fill: '#111317',
    'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace', 'font-size': 11.5, 'font-weight': 700, 'letter-spacing': 0.5,
  });
  flagText.textContent = tag;
  flag.appendChild(flagText);
  labelGroup.appendChild(flag);
  labelsG.appendChild(labelGroup);

  return {
    index: i,
    x,
    tag,
    curve: LOOSE_CURVES[i],
    shadowPath,
    jacketPath,
    sheenPath,
    ties,
    flag,
    topLed,
    botLed,
    straightness: 0,
    cinched: false,
    labeled: false,
  };
});

function buildCablePath(lane, s) {
  // s = 0 loose tangled curve, s = 1 laser-straight dressed lane
  const k = 1 - s;
  const [dx1, dy1, dx2, dy2] = lane.curve;
  const c1x = lane.x + dx1 * k;
  const c1y = TOP_Y + 95 + dy1 * k;
  const c2x = lane.x + dx2 * k;
  const c2y = BOT_Y - 95 + dy2 * k;
  return `M ${lane.x} ${TOP_Y} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${lane.x} ${BOT_Y}`;
}

function renderLaneCable(lane) {
  const d = buildCablePath(lane, lane.straightness);
  lane.shadowPath.setAttribute('d', d);
  lane.jacketPath.setAttribute('d', d);
  lane.sheenPath.setAttribute('d', d);
}

function setLed(led, on) {
  if (on) {
    led.setAttribute('fill', '#2fe874');
    led.setAttribute('filter', 'url(#ledGlow)');
  } else {
    led.setAttribute('fill', '#2b3340');
    led.removeAttribute('filter');
  }
}

function resetLoom() {
  lanes.forEach((lane) => {
    lane.straightness = 0;
    lane.cinched = false;
    lane.labeled = false;
    renderLaneCable(lane);
    setLed(lane.topLed, false);
    setLed(lane.botLed, false);
    lane.ties.forEach(({ looseTail, cinch }) => {
      gsap.set(looseTail, { opacity: 0.38 });
      gsap.set(cinch, { opacity: 0, scaleX: 1.55, transformOrigin: 'center center' });
    });
    gsap.set(lane.flag, { opacity: 0, scaleX: 0.15, transformOrigin: 'left center' });
  });
  gsap.set(combG, { attr: { transform: 'translate(88, 254)' } });
  lanesReadout.textContent = `0 / ${LANE_COUNT}`;
  statusReadout.textContent = 'UNDRESSED';
  statusReadout.classList.remove('is-lit');
  btn.classList.remove('is-done');
  btnLabel.textContent = 'Dress loom';
}

let dressed = false;
let activeTimeline = null;

function dressLoom() {
  if (activeTimeline) activeTimeline.kill();

  if (dressed) {
    dressed = false;
    resetLoom();
    return;
  }

  dressed = true;
  statusReadout.textContent = 'COMBING...';
  btnLabel.textContent = 'Combing loom...';

  if (reduced) {
    lanes.forEach((lane) => {
      lane.straightness = 1;
      renderLaneCable(lane);
      lane.ties.forEach(({ looseTail, cinch }) => {
        gsap.set(looseTail, { opacity: 0 });
        gsap.set(cinch, { opacity: 1, scaleX: 1 });
      });
      gsap.set(lane.flag, { opacity: 1, scaleX: 1 });
      setLed(lane.topLed, true);
      setLed(lane.botLed, true);
    });
    gsap.set(combG, { attr: { transform: 'translate(1098, 254)' } });
    lanesReadout.textContent = `${LANE_COUNT} / ${LANE_COUNT}`;
    statusReadout.textContent = 'LINK UP · DRESSED';
    statusReadout.classList.add('is-lit');
    btn.classList.add('is-done');
    btnLabel.textContent = 'Reset loom';
    return;
  }

  const sweep = { x: 88 };
  const tl = gsap.timeline({
    onComplete() {
      lanesReadout.textContent = `${LANE_COUNT} / ${LANE_COUNT}`;
      statusReadout.textContent = 'LINK UP · DRESSED';
      statusReadout.classList.add('is-lit');
      btn.classList.add('is-done');
      btnLabel.textContent = 'Reset loom';
    },
  });

  // Comb sweeps from left staging rail (x=88) to right park dock (x=1098).
  // At 50% of PASS_DURATION (~0.82s), comb sits at x=593 (mid-rack, between lane 3 and 4).
  tl.to(sweep, {
    x: 1098,
    duration: PASS_DURATION,
    ease: 'none',
    onUpdate() {
      const cx = sweep.x + 21;
      combG.setAttribute('transform', `translate(${sweep.x.toFixed(1)}, 254)`);

      let countDone = 0;
      lanes.forEach((lane) => {
        // Straighten smoothly as the comb passes across each lane
        const local = Math.max(0, Math.min(1, (cx - (lane.x - 42)) / 62));
        if (local !== lane.straightness) {
          lane.straightness = local;
          renderLaneCable(lane);
        }

        if (local >= 0.96 && !lane.cinched) {
          lane.cinched = true;
          lane.ties.forEach(({ looseTail, cinch }, idx) => {
            gsap.to(looseTail, { opacity: 0, duration: 0.14 });
            gsap.to(cinch, {
              opacity: 1,
              scaleX: 1,
              duration: TIE_SNAP_DURATION,
              delay: idx * 0.05,
              ease: 'back.out(2.2)',
            });
          });
        }

        if (local >= 0.99 && !lane.labeled) {
          lane.labeled = true;
          gsap.to(lane.flag, {
            opacity: 1,
            scaleX: 1,
            duration: LABEL_PRINT_DURATION,
            ease: 'power3.out',
          });
          setLed(lane.topLed, true);
          setLed(lane.botLed, true);
        }

        if (lane.cinched) countDone++;
      });

      lanesReadout.textContent = `${countDone} / ${LANE_COUNT}`;
    },
  });

  activeTimeline = tl;
}

resetLoom();
btn.addEventListener('click', dressLoom);
