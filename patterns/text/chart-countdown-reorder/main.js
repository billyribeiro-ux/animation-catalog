import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const ROW_STEP = 63; // 55px row height + 8px crisp gutter

// Authentic fictional editorial chart entries (#01-#08 of Top 40)
const TRACKS = [
  { id: 'solaris', title: 'Solaris Drift', artist: 'Kora & The Pines', prev: 4, next: 1, ptsPrev: 7420, ptsNext: 9840, wks: 4, isNewOne: true },
  { id: 'glass', title: 'Glass Harbor', artist: 'Theo Vance', prev: 3, next: 2, ptsPrev: 7860, ptsNext: 8910, wks: 6 },
  { id: 'copper', title: 'Copper Rain', artist: 'Eli Navarro', prev: 6, next: 3, ptsPrev: 6480, ptsNext: 8420, wks: 5 },
  { id: 'velvet', title: 'Velvet Static', artist: 'Mara Solis', prev: 1, next: 4, ptsPrev: 8950, ptsNext: 7980, wks: 9 },
  { id: 'midnight', title: 'Midnight Terminal', artist: 'Northline', prev: 2, next: 5, ptsPrev: 8490, ptsNext: 7540, wks: 12 },
  { id: 'afterglow', title: 'Afterglow FM', artist: 'Hana Sato', prev: 7, next: 6, ptsPrev: 6120, ptsNext: 7160, wks: 7 },
  { id: 'nighttrain', title: 'Night Train East', artist: 'Devon Park', prev: 8, next: 7, ptsPrev: 5840, ptsNext: 6810, wks: 8 },
  { id: 'paper', title: 'Paper Satellites', artist: 'June Okafor', prev: 5, next: 8, ptsPrev: 6990, ptsNext: 6190, wks: 14 },
];

const rowsStage = document.getElementById('rows-stage');
const swapRails = document.getElementById('swap-rails');
const issueLabel = document.getElementById('issue-label');
const statusPill = document.getElementById('status-pill');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const progressBar = document.getElementById('progress-bar');
const footerNote = document.getElementById('footer-note');

const spotlight = document.getElementById('spotlight');
const spotGlow = document.getElementById('spot-glow');
const spotWeek = document.getElementById('spot-week');
const spotCrown = document.getElementById('spot-crown');
const spotNum = document.getElementById('spot-num');
const spotTitle = document.getElementById('spot-title');
const spotArtist = document.getElementById('spot-artist');
const spotPrev = document.getElementById('spot-prev');
const spotDelta = document.getElementById('spot-delta');
const spotFooter = document.getElementById('spot-footer');

function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smooth(a, b, v) {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
}

// Build DOM rows & background swap trajectory curves
const NS = 'http://www.w3.org/2000/svg';
const railEls = [];

const rowModels = TRACKS.map((tr) => {
  const el = document.createElement('div');
  el.className = 'chart-row';
  el.innerHTML = `
    <span class="rank-cell">0${tr.prev}</span>
    <span class="delta-badge">— 0</span>
    <div class="track-cell">
      <div class="track-title-line">
        <span class="track-name">${tr.title}</span>
        ${tr.isNewOne ? '<span class="new-one-tag">New #1</span>' : ''}
      </div>
      <span class="track-artist">${tr.artist} · ${tr.wks} wks</span>
    </div>
    <div class="meter-cell">
      <div class="meter-track"><div class="meter-fill"></div></div>
      <span class="meter-label"></span>
    </div>
    <div class="pts-cell">
      <span class="pts-val"></span>
      <span class="pts-sub">LW #0${tr.prev}</span>
    </div>
  `;
  rowsStage.appendChild(el);

  const path = document.createElementNS(NS, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke-width', tr.isNewOne ? '2.8' : '1.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-dasharray', tr.isNewOne ? 'none' : '3 4');
  const y1 = (tr.prev - 1) * ROW_STEP + 27.5;
  const y2 = (tr.next - 1) * ROW_STEP + 27.5;
  const laneX = tr.isNewOne ? 26 : tr.next < tr.prev ? 17 : 8;
  path.setAttribute('d', `M ${laneX} ${y1} L ${laneX} ${y2}`);
  path.setAttribute('stroke', tr.isNewOne ? '#f0be45' : tr.next < tr.prev ? '#2ed47a' : '#f0524f');
  swapRails.appendChild(path);
  railEls.push({ path, tr });

  return {
    tr,
    el,
    rankEl: el.querySelector('.rank-cell'),
    badgeEl: el.querySelector('.delta-badge'),
    meterFill: el.querySelector('.meter-fill'),
    meterLabel: el.querySelector('.meter-label'),
    ptsVal: el.querySelector('.pts-val'),
    newTag: el.querySelector('.new-one-tag'),
    delta: tr.prev - tr.next, // positive = climber
  };
});

function render(t) {
  progressBar.style.transform = `scaleX(${t.toFixed(4)})`;

  // Global motion envelopes
  const activeColor = smooth(0.12, 0.34, t);
  const swapEnergy = Math.sin(clamp((t - 0.1) / 0.8) * Math.PI); // peaks cleanly at t = 0.5!
  const settleGold = smooth(0.58, 0.9, t);

  // Subtle swap rails visible during reshuffle
  railEls.forEach(({ path, tr }) => {
    const baseOp = tr.isNewOne ? 0.92 : 0.55;
    path.setAttribute('opacity', (swapEnergy * baseOp).toFixed(3));
  });

  // First pass: compute positions so we can derive strictly unique live ranks 01..08!
  const STAGGER = {
    velvet: 0.24,    // 1 -> 4 (lingers slightly high so mid-frame shows top swap clearly)
    glass: 0.04,     // 3 -> 2 (already rising past slot 2)
    solaris: 0.16,   // 4 -> 1 (boldly climbing right behind/over slot 2->1)
    midnight: 0.22,  // 2 -> 5 (sinking down mid-pack)
    copper: 0.08,    // 6 -> 3 (climbing strongly mid-pack)
    paper: 0.12,     // 5 -> 8 (dropping cleanly near bottom)
    afterglow: 0.18, // 7 -> 6
    nighttrain: 0.20 // 8 -> 7
  };
  const positions = rowModels.map((m) => {
    const { tr, delta } = m;
    const staggerStart = STAGGER[tr.id] ?? 0.12;
    const localRaw = clamp((t - staggerStart) / 0.68);
    const localE = easeInOutCubic(localRaw);
    const yStart = (tr.prev - 1) * ROW_STEP;
    const yEnd = (tr.next - 1) * ROW_STEP;
    const y = yStart + (yEnd - yStart) * localE;
    return { m, localRaw, localE, y, isUp: delta > 0 };
  });

  const sortedByY = [...positions].sort((a, b) => a.y - b.y);
  const rankMap = new Map();
  sortedByY.forEach((item, rankIdx) => rankMap.set(item.m.tr.id, rankIdx + 1));

  // Update every row position, elevation, passing offset, opaque surface, color & numbers
  positions.forEach(({ m, localRaw, localE, y, isUp }) => {
    const { tr, el, rankEl, badgeEl, meterFill, meterLabel, ptsVal, newTag, delta } = m;

    // Passing arc horizontally + lift scale right at mid-swap (kept cleanly inside margin!)
    const arc = Math.sin(localRaw * Math.PI);
    const xPass = isUp ? arc * (tr.isNewOne ? 14 : 9) : arc * -10;
    const scale = 1 + arc * (tr.isNewOne ? 0.022 : isUp ? 0.012 : -0.012);
    const rot = isUp ? -arc * (tr.isNewOne ? 0.65 : 0.25) : arc * 0.25;

    el.style.transform = `translate3d(${xPass.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotate(${rot.toFixed(2)}deg)`;

    // Layering: climbers always pass cleanly over fallers, New #1 crowns above all!
    const zBase = tr.isNewOne ? 30 : isUp ? 16 : 6;
    el.style.zIndex = String(arc > 0.02 ? zBase + Math.round(arc * 10) : tr.isNewOne && t > 0.65 ? 25 : 9 - tr.next);

    // Shadow separation while floating mid-swap
    if (tr.isNewOne && t > 0.35) {
      el.style.boxShadow = `0 ${Math.round(8 + arc * 22)}px ${Math.round(24 + arc * 26)}px rgba(0,0,0,0.72), 0 0 ${Math.round(14 + settleGold * 24)}px rgba(240,190,69,${(0.16 + settleGold * 0.22).toFixed(3)})`;
    } else if (arc > 0.05) {
      el.style.boxShadow = `0 ${Math.round(arc * 16)}px ${Math.round(arc * 30)}px rgba(0,0,0,0.72)`;
    } else {
      el.style.boxShadow = 'none';
    }

    // 100% OPAQUE surface tint + border highlight so crossing rows NEVER bleed text through!
    if (tr.isNewOne) {
      const gMix = smooth(0.28, 0.85, t);
      el.style.background = `linear-gradient(90deg, rgba(240,190,69,${(0.08 + gMix * 0.22).toFixed(3)}) 0%, rgba(240,190,69,0.03) 58%, rgba(240,190,69,${(0.04 + gMix * 0.1).toFixed(3)}) 100%), #1a1813`;
      el.style.borderColor = `rgba(240,190,69,${(0.18 + gMix * 0.72).toFixed(3)})`;
      rankEl.style.color = gMix > 0.35 ? '#ffd972' : '#f4f0e8';
    } else if (isUp) {
      const u = activeColor;
      el.style.background = `linear-gradient(90deg, rgba(46,212,122,${(u * 0.14).toFixed(3)}) 0%, rgba(46,212,122,0) 52%), #151a1d`;
      el.style.borderColor = `rgba(46,212,122,${(0.1 + u * (0.22 + arc * 0.35)).toFixed(3)})`;
      rankEl.style.color = '#f4f0e8';
    } else {
      const d = activeColor;
      el.style.background = `linear-gradient(90deg, rgba(240,82,79,${(d * 0.12).toFixed(3)}) 0%, rgba(240,82,79,0) 52%), #15161e`;
      el.style.borderColor = `rgba(240,82,79,${(0.1 + d * (0.2 + arc * 0.26)).toFixed(3)})`;
      rankEl.style.color = d > 0.5 ? '#c7cbd3' : '#f4f0e8';
    }

    // Strictly unique live rank number derived from sorted Y order
    rankEl.textContent = `0${rankMap.get(tr.id)}`;

    // Delta arrow badge
    if (activeColor < 0.08) {
      badgeEl.textContent = '— 0';
      badgeEl.style.background = 'rgba(255,255,255,0.06)';
      badgeEl.style.color = '#8f95a1';
    } else if (tr.isNewOne) {
      badgeEl.textContent = `▲ +${delta}`;
      if (settleGold > 0.45) {
        badgeEl.style.background = 'rgba(240,190,69,0.24)';
        badgeEl.style.color = '#ffd972';
      } else {
        badgeEl.style.background = 'rgba(46,212,122,0.18)';
        badgeEl.style.color = '#3ee68a';
      }
    } else if (isUp) {
      badgeEl.textContent = `▲ +${delta}`;
      badgeEl.style.background = 'rgba(46,212,122,0.15)';
      badgeEl.style.color = '#3ee68a';
    } else {
      badgeEl.textContent = `▼ ${Math.abs(delta)}`;
      badgeEl.style.background = 'rgba(240,82,79,0.15)';
      badgeEl.style.color = '#ff726e';
    }

    if (newTag) {
      newTag.style.opacity = smooth(0.42, 0.78, t).toFixed(3);
    }

    // Points & airplay meter bar
    const pts = Math.round(tr.ptsPrev + (tr.ptsNext - tr.ptsPrev) * localE);
    ptsVal.textContent = pts.toLocaleString('en-US');
    const pct = clamp((pts - 4800) / 5200, 0.14, 1) * 100;
    meterFill.style.width = `${pct.toFixed(1)}%`;
    meterLabel.textContent = `${Math.round(pct)}% peak index`;

    if (tr.isNewOne && t > 0.35) {
      meterFill.style.background = 'linear-gradient(90deg, #e0a629, #ffe082)';
    } else if (isUp && activeColor > 0.25) {
      meterFill.style.background = '#2ed47a';
    } else if (!isUp && activeColor > 0.25) {
      meterFill.style.background = '#f0524f';
    } else {
      meterFill.style.background = 'rgba(244,240,232,0.58)';
    }
  });

  // Update Left Spotlight card & masthead state
  if (t < 0.24) {
    issueLabel.textContent = 'Week 417 · Prior Ranking';
    statusText.textContent = 'Prior Board';
    statusDot.style.background = '#8f95a1';
    statusPill.style.borderColor = 'rgba(255,255,255,0.16)';
    footerNote.textContent = 'Showing contenders #01–#08 of 40 · Scroll to trigger the Week 418 results reshuffle.';

    spotlight.style.borderColor = 'rgba(255,255,255,0.085)';
    spotGlow.style.opacity = '0';
    spotWeek.textContent = 'Week 417 Leader';
    spotCrown.textContent = 'HOLD #1';
    spotCrown.style.background = 'rgba(255,255,255,0.08)';
    spotCrown.style.color = '#f4f0e8';
    spotNum.textContent = '01';
    spotNum.style.color = '#f4f0e8';
    spotTitle.textContent = 'Velvet Static';
    spotArtist.textContent = 'Mara Solis';
    spotPrev.textContent = '#01';
    spotDelta.textContent = '— 0';
    spotDelta.style.color = '#f4f0e8';
    spotFooter.textContent = 'Nine weeks on chart · broadcast tally locks at the top of the hour.';
  } else if (t < 0.72) {
    issueLabel.textContent = 'Week 418 · Tally In Progress';
    statusText.textContent = 'Tallying · Live';
    statusDot.style.background = '#2ed47a';
    statusPill.style.borderColor = 'rgba(46,212,122,0.45)';
    footerNote.textContent = 'Climbers advance on green lanes while fallers yield downward — Solaris Drift overtaking #1.';

    spotlight.style.borderColor = 'rgba(240,190,69,0.4)';
    spotGlow.style.opacity = (0.35 + swapEnergy * 0.35).toFixed(3);
    spotWeek.textContent = 'Live Overtake';
    spotCrown.textContent = 'CLIMBING';
    spotCrown.style.background = 'rgba(46,212,122,0.2)';
    spotCrown.style.color = '#4be993';
    spotNum.textContent = `0${rankMap.get('solaris')}`;
    spotNum.style.color = '#f0be45';
    spotTitle.textContent = 'Solaris Drift';
    spotArtist.textContent = 'Kora & The Pines';
    spotPrev.textContent = '#04';
    spotDelta.textContent = '▲ +3';
    spotDelta.style.color = '#4be993';
    spotFooter.textContent = 'Surging +2,420 broadcast points past Velvet Static and Midnight Terminal.';
  } else {
    issueLabel.textContent = 'Week 418 · Final Certified';
    statusText.textContent = 'New #1 Crowned';
    statusDot.style.background = '#f0be45';
    statusPill.style.borderColor = 'rgba(240,190,69,0.6)';
    footerNote.textContent = 'Week 418 locked · Solaris Drift jumps from #04 to #01 in its fourth week on chart.';

    spotlight.style.borderColor = 'rgba(240,190,69,0.68)';
    spotGlow.style.opacity = '0.92';
    spotWeek.textContent = 'Week 418 Leader';
    spotCrown.textContent = '★ NEW #1';
    spotCrown.style.background = '#ffd972';
    spotCrown.style.color = '#171104';
    spotNum.textContent = '01';
    spotNum.style.color = '#ffd972';
    spotTitle.textContent = 'Solaris Drift';
    spotArtist.textContent = 'Kora & The Pines';
    spotPrev.textContent = '#04';
    spotDelta.textContent = '▲ +3';
    spotDelta.style.color = '#ffd972';
    spotFooter.textContent = 'First chart-topper for Kora & The Pines · 9,840 certified broadcast points.';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { t: 0 };

if (reduced) {
  render(1);
} else {
  render(0);
  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.t),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
