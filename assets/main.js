/* 1. Hero graph: a toy cooperative graph neural network (arXiv:2310.01267).
   A message goes from u to v only if u broadcasts and v listens. */
{
  const ACTIONS = [
    { k: 'S', name: 'listens and broadcasts', hear: 1, send: 1 },
    { k: 'L', name: 'only listens', hear: 1, send: 0 },
    { k: 'B', name: 'only broadcasts', hear: 0, send: 1 },
    { k: 'I', name: 'is isolated', hear: 0, send: 0 },
  ];
  const VIRIDIS = [[72, 40, 120], [62, 74, 137], [49, 104, 142], [38, 130, 142], [31, 158, 137], [53, 183, 121], [109, 205, 89], [180, 222, 44], [253, 231, 37]];
  const N = 24, STEP = 2200, NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('graph');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const START = 'SSLSBSSISSLSSBSSSLSSISBS';
  let W, H, nodes = [], edges = [], dots = [], t0 = 0, raf = 0;
  let paused = still.matches;

  // Small seeded generator, so that every visitor sees the same graph.
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const el = (tag, at, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const a in at) e.setAttribute(a, at[a]);
    parent.append(e);
    return e;
  };
  const colour = x => {
    const p = Math.max(0, Math.min(.9999, x)) * (VIRIDIS.length - 1), i = Math.floor(p), f = p - i;
    return VIRIDIS[i].map((c, j) => Math.round(c + (VIRIDIS[i + 1][j] - c) * f));
  };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function build() {
    W = svg.clientWidth; H = svg.clientHeight;
    if (!W || !H) return;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.textContent = '';
    seed = 11;
    const old = nodes, pad = 38;
    nodes = [];
    for (let i = 0; i < N; i++) {
      let best, far = -1;
      for (let c = 0; c < 40; c++) {
        const p = { x: pad + rnd() * (W - 2 * pad), y: pad + rnd() * (H - 2 * pad) };
        const d = nodes.length ? Math.min(...nodes.map(n => dist(n, p))) : 1;
        if (d > far) { far = d; best = p; }
      }
      nodes.push(best);
    }
    // Input features vary smoothly across the picture, plus some noise.
    nodes.forEach((n, i) => {
      n.x0 = Math.max(0, Math.min(1, .75 * (n.x / W) + .35 * (1 - n.y / H) + (rnd() - .5) * .5));
      n.h = n.from = old[i] ? old[i].h : n.x0;
      n.a = old[i] ? old[i].a : 'SLBI'.indexOf(START[i]);
    });
    // Gabriel graph: connect two nodes if no third node lies in the circle between them.
    edges = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = nodes[i], b = nodes[j], m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, r = dist(a, b) / 2;
      if (nodes.every((n, k) => k === i || k === j || dist(n, m) >= r)) edges.push({ i, j });
    }
    const gE = el('g', {}, svg), gD = el('g', {}, svg), gN = el('g', {}, svg);
    edges.forEach(e => {
      const a = nodes[e.i], b = nodes[e.j];
      e.line = el('line', { class: 'edge', x1: a.x, y1: a.y, x2: b.x, y2: b.y }, gE);
      e.tip = el('path', { fill: '#fff', d: 'M-5-5L5 0L-5 5z' }, gE);
      e.dots = [el('circle', { r: 3.5 }, gD), el('circle', { r: 3.5 }, gD)];
    });
    nodes.forEach((n, i) => {
      n.g = el('g', { class: 'node', tabindex: 0, role: 'button', transform: `translate(${n.x} ${n.y})` }, gN);
      el('circle', { r: 23, fill: 'transparent' }, n.g);
      el('circle', { class: 'ring', r: 21 }, n.g);
      n.c = el('circle', { r: 16 }, n.g);
      n.t = el('text', { y: 1 }, n.g);
      const next = () => { n.a = (n.a + 1) % 4; wire(); if (paused) settle(); };
      n.g.addEventListener('click', next);
      n.g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); next(); } });
    });
    wire();
    settle();
  }

  // Which edges carry messages, given everyone's choice.
  function wire() {
    nodes.forEach((n, i) => {
      n.t.textContent = ACTIONS[n.a].k;
      n.g.setAttribute('aria-label', `Node ${i + 1} ${ACTIONS[n.a].name}. Press to change.`);
    });
    edges.forEach(e => {
      const a = nodes[e.i], b = nodes[e.j], A = ACTIONS[a.a], B = ACTIONS[b.a];
      e.ab = A.send && B.hear; e.ba = B.send && A.hear;
      const on = e.ab || e.ba, one = on && !(e.ab && e.ba);
      e.line.setAttribute('stroke-opacity', on ? .5 : .16);
      e.line.setAttribute('stroke-width', on ? 1.75 : 1);
      e.line.setAttribute('stroke-dasharray', on ? '' : '3 5');
      const deg = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + (e.ab ? 0 : 180);
      e.tip.setAttribute('transform', `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${deg})`);
      e.tip.setAttribute('opacity', one ? .85 : 0);
    });
  }

  // One layer: mix the input feature, the node's state and the mean message.
  function layer() {
    const sum = nodes.map(() => [0, 0]);
    edges.forEach(e => {
      if (e.ab) { sum[e.j][0] += nodes[e.i].h; sum[e.j][1]++; }
      if (e.ba) { sum[e.i][0] += nodes[e.j].h; sum[e.i][1]++; }
    });
    nodes.forEach((n, i) => { n.from = n.h; n.h = sum[i][1] ? .35 * n.x0 + .65 * sum[i][0] / sum[i][1] : n.x0; });
  }
  function paint(n, x) {
    const c = colour(x);
    n.c.setAttribute('fill', `rgb(${c})`);
    n.c.setAttribute('stroke', x < .35 ? '#ffffff80' : 'none');
    n.t.setAttribute('fill', .3 * c[0] + .59 * c[1] + .11 * c[2] > 125 ? '#22122b' : '#fff');
  }
  function settle() {
    if (paused) for (let i = 0; i < 12; i++) layer();
    nodes.forEach(n => { paint(n, n.h); });
    if (paused) edges.forEach(e => e.dots.forEach(d => d.setAttribute('opacity', 0)));
  }
  function frame(t) {
    raf = 0;
    if (paused) return;
    if (!t0) t0 = t;
    let p = (t - t0) / STEP;
    if (p >= 1) { layer(); t0 = t; p = 0; }
    const travel = p * p * (3 - 2 * p);
    nodes.forEach(n => paint(n, n.from + (n.h - n.from) * Math.min(1, p * 3)));
    edges.forEach(e => {
      const a = nodes[e.i], b = nodes[e.j];
      [[e.ab, a, b], [e.ba, b, a]].forEach(([on, s, d], k) => {
        const c = e.dots[k];
        c.setAttribute('opacity', on ? Math.min(1, 6 * p * (1 - p)) : 0);
        c.setAttribute('cx', s.x + (d.x - s.x) * travel);
        c.setAttribute('cy', s.y + (d.y - s.y) * travel);
        c.setAttribute('fill', `rgb(${colour(Math.max(.3, s.h))})`);
      });
    });
    go();
  }
  let seen = true;
  const go = () => { if (!raf && !paused && seen) raf = requestAnimationFrame(frame); };

  const play = document.getElementById('play');
  const label = () => { play.textContent = paused ? 'Play' : 'Pause'; };
  play.addEventListener('click', () => { paused = !paused; t0 = 0; label(); paused ? settle() : go(); });
  document.getElementById('reset').addEventListener('click', () => {
    nodes.forEach((n, i) => { n.a = 'SLBI'.indexOf(START[i]); n.h = n.from = n.x0; });
    t0 = 0; wire(); settle();
  });
  label();
  let size = '';
  const ro = new ResizeObserver(() => {
    const s = svg.clientWidth + 'x' + svg.clientHeight;
    if (s !== size) { size = s; build(); t0 = 0; go(); }
  });
  ro.observe(svg);
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; t0 = 0; go(); });
  io.observe(svg);
}

/* 2. Publication filters. */
{
  const buttons = [...document.querySelectorAll('.filters button')];
  const show = topic => {
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.topic === topic));
    document.querySelectorAll('.year').forEach(y => {
      const pubs = [...y.querySelectorAll('.pub')];
      pubs.forEach(p => { p.hidden = topic !== 'all' && !p.dataset.topics.split(' ').includes(topic); p.classList.remove('first'); });
      const first = pubs.find(p => !p.hidden);
      if (first) first.classList.add('first');
      y.hidden = !first;
    });
  };
  buttons.forEach(b => b.addEventListener('click', () => show(b.dataset.topic)));
}

/* 3. Copy buttons (BibTeX and email). */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const text = b.dataset.copy || b.previousElementSibling.textContent;
  const was = b.dataset.label || (b.dataset.label = b.textContent);
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; }
  catch { b.textContent = 'Select the text to copy'; }
  setTimeout(() => { b.textContent = was; }, 1800);
});

/* 4. Visitor counter and map. Stays hidden until GoatCounter is set up and has visits (see README). */
(async () => {
  const get = f => fetch(f, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
  const data = await get('assets/visitors.json');
  if (!data) return;
  if (/^[a-z0-9-]+$/i.test(data.code || '')) {
    const s = document.createElement('script');
    s.async = true;
    s.dataset.goatcounter = `https://${data.code}.goatcounter.com/count`;
    s.src = 'https://gc.zgo.at/count.js';
    document.body.append(s);
  }
  const seen = Object.entries(data.countries || {}).sort((a, b) => b[1] - a[1]);
  if (!seen.length) return;
  const world = await get('assets/world.json');
  if (!world) return;
  const svg = document.getElementById('map'), NS = 'http://www.w3.org/2000/svg';
  const add = (tag, at, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in at) e.setAttribute(k, at[k]);
    return parent.appendChild(e);
  };
  svg.setAttribute('viewBox', `0 0 ${world.w} ${world.h}`);
  add('path', { class: 'land', d: world.land }, svg);
  const n = x => x.toLocaleString('en');
  const placed = seen.filter(([c]) => world.at[c]), max = seen[0][1];
  placed.forEach(([c, count]) => {
    const [cx, cy, name] = world.at[c];
    const dot = add('circle', { cx, cy, r: (5 + 17 * Math.sqrt(count / max)).toFixed(1) }, svg);
    add('title', {}, dot).textContent = `${name}: ${n(count)}`;
  });
  const total = seen.reduce((s, x) => s + x[1], 0);
  const top = placed.slice(0, 5).map(([c, k]) => `${world.at[c][2]} (${n(k)})`).join(', ');
  document.getElementById('visits').textContent =
    `${n(total)} ${total === 1 ? 'visit' : 'visits'} from ${placed.length} ${placed.length === 1 ? 'country' : 'countries'}. Most from ${top}.`;
  document.getElementById('visitors').hidden = false;
})();
