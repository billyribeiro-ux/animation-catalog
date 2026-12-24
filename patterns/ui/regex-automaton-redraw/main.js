/**
 * Live Regex Automaton Redraw.
 *
 * Typing a regex tokenizes the pattern into states, quantifiers, and named capture groups,
 * springs new nodes into the SVG blueprint diagram, smoothly re-routes transition arcs,
 * tints matching spans in the adjacent log text, and populates named group chips.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const NODE_SPRING_DURATION = 0.44; // seconds for a newly added node to spring in
const LAYOUT_DURATION = 0.36; // seconds for existing nodes & arcs to re-route
const NODE_RADIUS = 26; // px radius of each state circle in SVG units
const LOOP_HEIGHT = 68; // px height of self-loop quantifier arcs
const SVG_NS = 'http://www.w3.org/2000/svg';
// ---------------------------------------------------------------------------------------------

const SAMPLE_LINES = [
  'v4.2  2026-04  core-engine   stable',
  'v4.1  2025-11  parser-dfa    tagged',
  'v4.0  2025-06  arc-router    verified',
  'v3.9  2024-08  group-table   archived',
  'v3.8  2024-02  token-lexer   archived',
  'next  2026-12  release-rc1   pending',
];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const input = document.querySelector('#regex-input');
const stateReadout = document.querySelector('[data-state-readout]');
const matchReadout = document.querySelector('[data-match-readout]');
const tokenReadout = document.querySelector('[data-token-readout]');
const groupChips = document.querySelector('[data-group-chips]');
const sampleBody = document.querySelector('[data-sample-body]');
const sampleSummary = document.querySelector('[data-sample-summary]');
const layerGroups = document.querySelector('[data-layer-groups]');
const layerEdges = document.querySelector('[data-layer-edges]');
const layerNodes = document.querySelector('[data-layer-nodes]');

const prevCoords = new Map();

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

/**
 * Parses a regex string into a linear sequence of visual state tokens so even half-typed
 * patterns (with unclosed groups or trailing quantifiers) produce a clean partial automaton.
 */
function parsePattern(src) {
  const tokens = [];
  const groups = [];
  let i = 0;
  let activeGroup = null;

  while (i < src.length) {
    const ch = src[i];

    // Named group start (?<name>...)
    if (ch === '(' && src[i + 1] === '?' && src[i + 2] === '<') {
      const closeAngle = src.indexOf('>', i + 3);
      if (closeAngle !== -1) {
        const name = src.slice(i + 3, closeAngle).trim() || `g${groups.length + 1}`;
        activeGroup = { name, startIdx: tokens.length, endIdx: tokens.length - 1 };
        groups.push(activeGroup);
        i = closeAngle + 1;
        continue;
      }
      break;
    }

    if (ch === '(') {
      activeGroup = { name: `g${groups.length + 1}`, startIdx: tokens.length, endIdx: tokens.length - 1 };
      groups.push(activeGroup);
      i += 1;
      continue;
    }

    if (ch === ')') {
      if (activeGroup) {
        activeGroup.endIdx = tokens.length - 1;
        activeGroup = null;
      }
      i += 1;
      continue;
    }

    let label = '';
    let kind = 'lit';
    if (ch === '\\' && i + 1 < src.length) {
      label = src.slice(i, i + 2);
      kind = 'class';
      i += 2;
    } else if (ch === '[') {
      const close = src.indexOf(']', i + 1);
      if (close !== -1) {
        label = src.slice(i, close + 1);
        kind = 'class';
        i = close + 1;
      } else {
        label = src.slice(i);
        kind = 'class';
        i = src.length;
      }
    } else if ('+*?'.includes(ch) && tokens.length > 0) {
      tokens[tokens.length - 1].quant = ch;
      i += 1;
      continue;
    } else if (ch === '{' && tokens.length > 0) {
      const close = src.indexOf('}', i + 1);
      if (close !== -1) {
        tokens[tokens.length - 1].quant = src.slice(i, close + 1);
        i = close + 1;
        continue;
      }
      break;
    } else {
      label = ch;
      kind = ch === '-' || ch === '/' || ch === ':' ? 'sep' : 'lit';
      i += 1;
    }

    if (label) {
      tokens.push({
        id: `t${tokens.length}`,
        label,
        kind,
        quant: null,
        group: activeGroup ? activeGroup.name : null,
      });
      if (activeGroup) activeGroup.endIdx = tokens.length - 1;
    }
  }

  return { tokens, groups: groups.filter((g) => g.endIdx >= g.startIdx) };
}

function buildGraph(src) {
  const { tokens, groups } = parsePattern(src);
  const nodes = [];
  const edges = [];

  if (tokens.length === 0) {
    nodes.push({ id: 'q0', label: 'q0', sub: 'START', x: 350, y: 195, type: 'start' });
    return { nodes, edges, groups };
  }

  const totalNodes = tokens.length + 2; // q0 + token states + qF
  const marginX = 76;
  const usableW = 700 - marginX * 2;
  const stepX = usableW / Math.max(1, totalNodes - 1);
  const baseY = 205;

  nodes.push({
    id: 'q0',
    label: 'q0',
    sub: 'START',
    x: marginX,
    y: baseY,
    type: 'start',
  });

  tokens.forEach((tok, idx) => {
    const wave = idx % 2 === 0 ? -18 : 18;
    nodes.push({
      id: `q${idx + 1}`,
      label: `q${idx + 1}`,
      sub: tok.label,
      quant: tok.quant,
      group: tok.group,
      x: marginX + stepX * (idx + 1),
      y: baseY + wave,
      type: tok.kind === 'class' ? 'class' : 'lit',
    });
  });

  nodes.push({
    id: 'qF',
    label: 'qF',
    sub: 'ACCEPT',
    x: marginX + stepX * (totalNodes - 1),
    y: baseY,
    type: 'accept',
  });

  for (let idx = 0; idx < nodes.length - 1; idx++) {
    const from = nodes[idx];
    const to = nodes[idx + 1];
    const tok = tokens[idx];
    edges.push({
      id: `e-${from.id}-${to.id}`,
      from,
      to,
      label: tok ? tok.label : 'ε',
      accent: Boolean(tok && tok.group),
    });
  }

  return { nodes, edges, groups };
}

function edgePathD(from, to, r) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const sx = from.x + ux * (r + 2);
  const sy = from.y + uy * (r + 2);
  const ex = to.x - ux * (r + 6);
  const ey = to.y - uy * (r + 6);
  const mx = (sx + ex) * 0.5;
  const my = (sy + ey) * 0.5 - 22;
  return { d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, lx: mx, ly: my - 8 };
}

function renderDiagram(src) {
  const { nodes, edges, groups } = buildGraph(src);

  layerGroups.innerHTML = '';
  layerEdges.innerHTML = '';
  layerNodes.innerHTML = '';

  // Draw group bounding frames behind nodes
  groups.forEach((g) => {
    const firstNode = nodes[g.startIdx + 1];
    const lastNode = nodes[g.endIdx + 1];
    if (!firstNode || !lastNode) return;
    const x1 = firstNode.x - 54;
    const x2 = lastNode.x + 54;
    const y1 = Math.min(firstNode.y, lastNode.y) - 122;
    const y2 = Math.max(firstNode.y, lastNode.y) + 60;

    const grp = svgEl('g');
    const rect = svgEl('rect', {
      x: x1,
      y: y1,
      width: x2 - x1,
      height: y2 - y1,
      rx: 12,
      fill: 'rgba(245, 158, 11, 0.07)',
      stroke: '#d97706',
      'stroke-width': 1.4,
      'stroke-dasharray': '5 4',
    });
    const tagBg = svgEl('rect', {
      x: x1 + 10,
      y: y1 - 11,
      width: Math.max(46, g.name.length * 8 + 24),
      height: 20,
      rx: 5,
      fill: '#fef3c7',
      stroke: '#d97706',
      'stroke-width': 1.2,
    });
    const tagTxt = svgEl('text', {
      x: x1 + 22,
      y: y1 + 3,
      fill: '#b45309',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'font-size': 11,
      'font-weight': 700,
    });
    tagTxt.textContent = `<${g.name}>`;
    grp.append(rect, tagBg, tagTxt);
    layerGroups.appendChild(grp);

    if (!reduced) {
      gsap.from(grp, { opacity: 0, duration: LAYOUT_DURATION, ease: 'power2.out' });
    }
  });

  // Entry arrow to q0
  const q0 = nodes[0];
  const entry = svgEl('path', {
    d: `M ${(q0.x - 54).toFixed(1)} ${q0.y.toFixed(1)} L ${(q0.x - NODE_RADIUS - 6).toFixed(1)} ${q0.y.toFixed(1)}`,
    fill: 'none',
    stroke: '#1b4b9c',
    'stroke-width': 2,
    'marker-end': 'url(#arrow-blue)',
  });
  layerEdges.appendChild(entry);

  // Transition edges
  edges.forEach((edge) => {
    const { d, lx, ly } = edgePathD(edge.from, edge.to, NODE_RADIUS);
    const path = svgEl('path', {
      d,
      fill: 'none',
      stroke: edge.accent ? '#d97706' : '#1b4b9c',
      'stroke-width': 2,
      'marker-end': edge.accent ? 'url(#arrow-amber)' : 'url(#arrow-blue)',
    });
    const lbl = svgEl('text', {
      x: lx.toFixed(1),
      y: ly.toFixed(1),
      'text-anchor': 'middle',
      fill: edge.accent ? '#b45309' : '#1b4b9c',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'font-size': 12,
      'font-weight': 700,
    });
    lbl.textContent = edge.label;
    layerEdges.append(path, lbl);

    if (!reduced) {
      const len = path.getTotalLength();
      gsap.fromTo(
        path,
        { strokeDasharray: len, strokeDashoffset: len },
        { strokeDashoffset: 0, duration: LAYOUT_DURATION, ease: 'power2.out' }
      );
    }
  });

  // Nodes + quantifier self-loops
  nodes.forEach((node) => {
    const prev = prevCoords.get(node.id);
    const g = svgEl('g', { transform: `translate(${node.x.toFixed(1)}, ${node.y.toFixed(1)})` });

    if (node.quant) {
      const loop = svgEl('path', {
        d: `M -12 ${-NODE_RADIUS + 2} C -26 ${-NODE_RADIUS - LOOP_HEIGHT}, 26 ${-NODE_RADIUS - LOOP_HEIGHT}, 14 ${-NODE_RADIUS - 3}`,
        fill: 'none',
        stroke: '#d97706',
        'stroke-width': 1.8,
        'marker-end': 'url(#arrow-amber)',
      });
      const qLbl = svgEl('text', {
        x: 0,
        y: -NODE_RADIUS - LOOP_HEIGHT + 12,
        'text-anchor': 'middle',
        fill: '#b45309',
        'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
        'font-size': 12,
        'font-weight': 700,
      });
      qLbl.textContent = node.quant;
      g.append(loop, qLbl);
    }

    const fill =
      node.type === 'accept'
        ? '#fef3c7'
        : node.type === 'start'
          ? '#e7effc'
          : '#ffffff';
    const stroke = node.type === 'accept' || node.group ? '#d97706' : '#1b4b9c';

    const outer = svgEl('circle', {
      cx: 0,
      cy: 0,
      r: NODE_RADIUS,
      fill,
      stroke,
      'stroke-width': 2.2,
    });
    g.appendChild(outer);

    if (node.type === 'accept') {
      const inner = svgEl('circle', {
        cx: 0,
        cy: 0,
        r: NODE_RADIUS - 5.5,
        fill: 'none',
        stroke: '#d97706',
        'stroke-width': 1.6,
      });
      g.appendChild(inner);
    }

    const title = svgEl('text', {
      x: 0,
      y: 4,
      'text-anchor': 'middle',
      fill: '#0f2957',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'font-size': 13,
      'font-weight': 700,
    });
    title.textContent = node.label;

    const sub = svgEl('text', {
      x: 0,
      y: NODE_RADIUS + 18,
      'text-anchor': 'middle',
      fill: node.group ? '#b45309' : '#4e73b3',
      'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
      'font-size': 11,
      'font-weight': 600,
    });
    sub.textContent = node.sub;

    g.append(title, sub);
    layerNodes.appendChild(g);

    if (!reduced) {
      if (!prev) {
        gsap.fromTo(
          g,
          { scale: 0.35, opacity: 0, transformOrigin: 'center center' },
          { scale: 1, opacity: 1, duration: NODE_SPRING_DURATION, ease: 'back.out(1.9)' }
        );
      } else if (Math.hypot(prev.x - node.x, prev.y - node.y) > 1) {
        const proxy = { x: prev.x, y: prev.y };
        gsap.to(proxy, {
          x: node.x,
          y: node.y,
          duration: LAYOUT_DURATION,
          ease: 'power2.out',
          onUpdate() {
            g.setAttribute('transform', `translate(${proxy.x.toFixed(1)}, ${proxy.y.toFixed(1)})`);
          },
        });
      }
    }
    prevCoords.set(node.id, { x: node.x, y: node.y });
  });

  // Update header readouts
  if (nodes.length === 1) {
    stateReadout.textContent = '1 STATE · IDLE';
    tokenReadout.textContent = 'Waiting for pattern';
  } else {
    stateReadout.textContent = `${nodes.length} STATES · ${edges.length} ARCS`;
    tokenReadout.textContent = `${nodes.length - 2} tokens compiled`;
  }
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderMatches(src) {
  let regex = null;
  if (src.length > 0) {
    try {
      regex = new RegExp(src, 'g');
    } catch {
      regex = null;
    }
  }

  let matchCount = 0;
  const capturedGroups = new Map();

  const html = SAMPLE_LINES.map((line) => {
    if (!regex) return `<div class="sample-line">${escapeHtml(line)}</div>`;
    regex.lastIndex = 0;
    let out = '';
    let last = 0;
    let m;
    while ((m = regex.exec(line)) !== null) {
      if (m[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      matchCount += 1;
      out += escapeHtml(line.slice(last, m.index));
      out += `<mark class="match-span">${escapeHtml(m[0])}</mark>`;
      last = m.index + m[0].length;
      if (m.groups) {
        for (const [k, v] of Object.entries(m.groups)) {
          if (v !== undefined && !capturedGroups.has(k)) {
            capturedGroups.set(k, v);
          }
        }
      }
    }
    out += escapeHtml(line.slice(last));
    return `<div class="sample-line">${out}</div>`;
  }).join('');

  sampleBody.innerHTML = html;
  matchReadout.textContent = `${matchCount} ${matchCount === 1 ? 'MATCH' : 'MATCHES'}`;
  sampleSummary.textContent = `${matchCount} spans matched`;

  // Named group chips
  groupChips.innerHTML = '';
  if (capturedGroups.size === 0) {
    const empty = document.createElement('span');
    empty.className = 'group-empty';
    empty.textContent = src.length ? 'No named groups matched' : 'None captured yet';
    groupChips.appendChild(empty);
  } else {
    for (const [name, sampleVal] of capturedGroups.entries()) {
      const chip = document.createElement('span');
      chip.className = 'group-chip';
      chip.innerHTML = `<span class="g-name">?&lt;${escapeHtml(name)}&gt;</span><span class="g-val">${escapeHtml(sampleVal)}</span>`;
      groupChips.appendChild(chip);
      if (!reduced) {
        gsap.fromTo(chip, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2)' });
      }
    }
  }
}

function update() {
  const src = input.value;
  renderDiagram(src);
  renderMatches(src);
}

input.addEventListener('input', update);

// Initial idle render (single start node, untinted sample log)
update();
