/* Megh Raval. The page logic: moving scenes, demos, and the walk between pages. */
{
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const BANDS = ['#3f9f98', '#7fb58c', '#cfc67c', '#f0b84a', '#e97a24', '#d02c1f']; // 0–2.4 % in 0.4 % steps
const LK_HTML = '<div class="tbar"><span>Drag it, or use the slider</span><div class="seg"><button data-m="rigid" aria-pressed="false">With pins</button><button data-m="flex" aria-pressed="true">In one piece</button></div></div>' +
  '<canvas aria-label="Four-bar linkage simulation. Drag to drive the input link."></canvas>' +
  '<div class="ctl"><button class="pp">Pause</button><input type="range" min="0" max="1000" value="500" aria-label="Input angle"><span class="th">θ = 0°</span></div>' +
  '<div class="ro"><div><small>Input angle</small><b class="r-th">0°</b></div><div><small>Pen point P, mm</small><b class="r-p">0, 0</b></div><div><small>Peak strain, estimated</small><b class="r-e">0.00 %</b><div class="legend">' + BANDS.map(c => '<span style="background:' + c + '"></span>').join('') + '</div><small>0 to 2.4 %</small></div><div><small>Strain by joint</small><div class="bars">' + 'ABCD'.split('').map(j => '<i>' + j + '<s><u data-j="' + j + '"></u></s></i>').join('') + '</div></div></div>';

const L = {a: 1, b: 3.1, c: 2.5, d: 3, u: 1.55, v: 1.25, mm: 20}; // model units; 1 unit = 20 mm
const TH0 = 0.6, ARC = 0.62, K = 3.4; // compliant rest angle, half-arc (rad), % strain per rad of flexure bend
function solve(q) {
  const Bx = L.a * Math.cos(q), By = L.a * Math.sin(q), dx = L.d - Bx, dy = -By, r = Math.hypot(dx, dy);
  const k = (L.b * L.b - L.c * L.c + r * r) / (2 * r), h = Math.sqrt(Math.max(0, L.b * L.b - k * k)), ex = dx / r, ey = dy / r;
  const Cx = Bx + k * ex - h * ey, Cy = By + k * ey + h * ex, bx = (Cx - Bx) / L.b, by = (Cy - By) / L.b;
  return {A: [0, 0], B: [Bx, By], C: [Cx, Cy], D: [L.d, 0], P: [Bx + L.u * bx - L.v * by, By + L.u * by + L.v * bx]};
}
const ang = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
const add = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s];
const dir = a => [Math.cos(a), Math.sin(a)];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const R0 = solve(TH0), A0 = {c: ang(R0.A, R0.B), k: ang(R0.B, R0.C), r: ang(R0.D, R0.C)};

const sims = [];
function Linkage(root) {
  root.innerHTML = LK_HTML;
  const cv = $('canvas', root), ctx = cv.getContext('2d'), rng = $('input', root), pp = $('.pp', root);
  const out = {th: $('.r-th', root), p: $('.r-p', root), e: $('.r-e', root), t: $('.th', root), j: Object.fromEntries('ABCD'.split('').map(j => [j, $('[data-j="' + j + '"]', root)]))};
  let mode = 'flex', play = !reduce, th = TH0, t = 0, drag = false, W = 0, H = 0, S = 1, ox = 0, oy = 0, trail = [], hover = null;
  function fit() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height; if (!W) return;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let x0 = -0.7, x1 = L.d + 0.7, y0 = -1.05, y1 = 0;
    for (let i = 0; i < 120; i++) { const s = solve(i / 120 * 6.2832); [s.B, s.C, s.P].forEach(q => { x0 = Math.min(x0, q[0] - .2); x1 = Math.max(x1, q[0] + .2); y1 = Math.max(y1, q[1] + .25); }); }
    S = Math.min((W - 40) / (x1 - x0), (H - 50) / (y1 - y0));
    ox = (W - (x1 - x0) * S) / 2 - x0 * S; oy = 30 + y1 * S + ((H - 50) - (y1 - y0) * S) / 2; trail = [];
  }
  const ro = new ResizeObserver(fit); ro.observe(cv);
  const X = p => ox + p[0] * S, Y = p => oy - p[1] * S;
  function poly(pts, fill, stroke, lw) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); } }
  function bar(p, q, w, fill) { const a = ang(p, q), n = [-Math.sin(a), Math.cos(a)]; poly([add(p, n, w), add(q, n, w), add(q, n, -w), add(p, n, -w)], fill, '#04100f', 1.5); }
  function band(e) { return BANDS[Math.min(5, Math.floor(Math.abs(e) / 0.4))]; }
  function flexure(p, dp, q, dq, e) { // p end (tangent dp), q start (tangent dq)
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.6;
    const c1 = add(p, dp, l), c2 = add(q, dq, -l);
    ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(X(p), Y(p)); ctx.bezierCurveTo(X(c1), Y(c1), X(c2), Y(c2), X(q), Y(q));
    ctx.strokeStyle = '#04100f'; ctx.lineWidth = Math.max(6, S * .085); ctx.stroke();
    ctx.strokeStyle = band(e); ctx.lineWidth = Math.max(3.5, S * .05); ctx.stroke();
  }
  function grid() {
    ctx.fillStyle = '#0b2425'; ctx.fillRect(0, 0, W, H);
    const g = S / 4; ctx.lineWidth = 1;
    for (let x = ((ox % g) + g) % g, i = 0; x < W; x += g, i++) { ctx.strokeStyle = Math.round((x - ox) / g) % 4 === 0 ? '#1c4546' : '#123335'; ctx.beginPath(); ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, H); ctx.stroke(); }
    for (let y = ((oy % g) + g) % g; y < H; y += g) { ctx.strokeStyle = Math.round((y - oy) / g) % 4 === 0 ? '#1c4546' : '#123335'; ctx.beginPath(); ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(W, Math.round(y) + .5); ctx.stroke(); }
  }
  function draw() {
    if (!W) return;
    const s = solve(th), PLA = '#f8e6c0', lf = 0.42, w = 0.12;
    grid();
    // reference path over the mode's input range
    ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(240,160,60,.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
    const lo = mode === 'flex' ? TH0 - ARC : 0, hi = mode === 'flex' ? TH0 + ARC : 6.2832;
    for (let i = 0; i <= 140; i++) { const P = solve(lo + (hi - lo) * i / 140).P; i ? ctx.lineTo(X(P), Y(P)) : ctx.moveTo(X(P), Y(P)); }
    ctx.stroke(); ctx.setLineDash([]);
    trail.push(s.P); if (trail.length > 260) trail.shift();
    ctx.strokeStyle = '#f0a03c'; ctx.lineWidth = 3; ctx.beginPath(); trail.forEach((P, i) => i ? ctx.lineTo(X(P), Y(P)) : ctx.moveTo(X(P), Y(P))); ctx.stroke();

    const ac = ang(s.A, s.B), ak = ang(s.B, s.C), ar = ang(s.D, s.C);
    const eps = {A: K * wrap(ac - A0.c), B: K * wrap((ak - ac) - (A0.k - A0.c)), C: K * wrap((ar - ak) - (A0.r - A0.k)), D: K * wrap(ar - A0.r)};
    // base slab, one piece with the ground anchors
    const by = -0.62;
    poly([[-0.62, by], [L.d + 0.62, by], [L.d + 0.62, by - 0.34], [-0.62, by - 0.34]], PLA, '#04100f');
    for (let i = 0; i < 9; i++) { const x = -0.5 + i * (L.d + 1) / 8.6; poly([[x, by - 0.34], [x + .06, by - 0.34], [x - .06, by - .46], [x - .12, by - .46]], '#2f605c'); }
    if (mode === 'flex') {
      const dA = dir(A0.c), dD = dir(A0.r), nA = [-dA[1], dA[0]], nD = [-dD[1], dD[0]];
      const a0 = add(s.A, dA, -lf / 2), d0 = add(s.D, dD, -lf / 2);
      poly([[-0.26, by], [0.26, by], add(a0, nA, -w * 1.3), add(a0, nA, w * 1.3)], PLA, '#04100f');
      poly([[L.d - 0.26, by], [L.d + 0.26, by], add(d0, nD, w * 1.3), add(d0, nD, -w * 1.3)], PLA, '#04100f');
      // ghost rigid skeleton
      ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(248,230,192,.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); [s.A, s.B, s.C, s.D].forEach((p, i) => i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))); ctx.stroke(); ctx.setLineDash([]);
      const uc = dir(ac), uk = dir(ak), ur = dir(ar);
      const c0 = add(s.A, uc, lf / 2), c1 = add(s.B, uc, -lf / 2), k0 = add(s.B, uk, lf / 2), k1 = add(s.C, uk, -lf / 2), r0 = add(s.D, ur, lf / 2), r1 = add(s.C, ur, -lf / 2);
      bar(c0, c1, w, PLA); bar(r0, r1, w, PLA);
      const nk = [-uk[1], uk[0]], cen = [(s.B[0] + s.C[0] + s.P[0]) / 3, (s.B[1] + s.C[1] + s.P[1]) / 3];
      const pd = [s.P[0] - cen[0], s.P[1] - cen[1]], pl = Math.hypot(...pd), pe = add(s.P, [pd[0] / pl, pd[1] / pl], .2);
      poly([add(k0, nk, -w), add(k1, nk, -w), add(k1, nk, w), pe, add(k0, nk, w)], PLA, '#04100f');
      const ce = [(k0[0] + k1[0] + pe[0]) / 3, (k0[1] + k1[1] + pe[1]) / 3], sh = q => [ce[0] + (q[0] - ce[0]) * .42, ce[1] + (q[1] - ce[1]) * .42];
      poly([sh(k0), sh(k1), sh(pe)], '#0b2425', '#04100f');
      flexure(a0, dA, c0, uc, eps.A); flexure(c1, uc, k0, uk, eps.B); flexure(k1, uk, r1, [-ur[0], -ur[1]], eps.C); flexure(d0, dD, r0, ur, eps.D);
    } else {
      poly([[-0.2, by], [0.2, by], [0.12, -0.12], [-0.12, -0.12]], '#cdbd93', '#04100f');
      poly([[L.d - 0.2, by], [L.d + 0.2, by], [L.d + 0.12, -0.12], [L.d - 0.12, -0.12]], '#cdbd93', '#04100f');
      bar(s.A, s.B, w, '#dccb9f'); bar(s.D, s.C, w, '#dccb9f');
      const ak2 = ang(s.B, s.C), nk = [-Math.sin(ak2), Math.cos(ak2)];
      const cen = [(s.B[0] + s.C[0] + s.P[0]) / 3, (s.B[1] + s.C[1] + s.P[1]) / 3], pd = [s.P[0] - cen[0], s.P[1] - cen[1]], pl = Math.hypot(...pd);
      poly([add(s.B, nk, -w), add(s.C, nk, -w), add(s.C, nk, w), add(s.P, [pd[0] / pl, pd[1] / pl], .2), add(s.B, nk, w)], '#dccb9f', '#04100f');
      [s.A, s.B, s.C, s.D].forEach(p => { ctx.beginPath(); ctx.arc(X(p), Y(p), Math.max(5, S * .07), 0, 6.2832); ctx.fillStyle = '#0b2425'; ctx.fill(); ctx.strokeStyle = '#f8e6c0'; ctx.lineWidth = 2.5; ctx.stroke(); });
    }
    // pen hole at P
    const hs = Math.max(5, S * .06); ctx.fillStyle = '#0b2425'; ctx.fillRect(X(s.P) - hs, Y(s.P) - hs, hs * 2, hs * 2);
    ctx.strokeStyle = '#f0a03c'; ctx.lineWidth = 2; ctx.strokeRect(X(s.P) - hs - 4, Y(s.P) - hs - 4, hs * 2 + 8, hs * 2 + 8);
    // annotations
    ctx.font = '16px Alegreya, serif'; ctx.fillStyle = '#b9c6ad';
    ctx.fillText('A', X(s.A) - 24, Y(s.A) + 4); ctx.fillText('D', X(s.D) + 16, Y(s.D) + 4);
    ctx.fillText('B', X(s.B) - 18, Y(s.B) - 10); ctx.fillText('C', X(s.C) + 12, Y(s.C) - 10);
    ctx.fillStyle = '#f0a03c'; ctx.fillText('P', X(s.P) + hs + 10, Y(s.P) - hs - 6);
    // scale bar: 1 unit = 20 mm
    const sx = 16, sy = H - 16; ctx.fillStyle = '#f8e6c0'; ctx.fillRect(sx, sy - 4, S, 4); ctx.fillRect(sx, sy - 10, 2, 10); ctx.fillRect(sx + S - 2, sy - 10, 2, 10);
    ctx.fillStyle = '#b9c6ad'; ctx.fillText('20 mm', sx + S + 8, sy);
    ctx.fillText(mode === 'flex' ? 'one piece, four flexures' : 'four pins', 16, 22);
    if (hover) { ctx.strokeStyle = 'rgba(248,230,192,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hover[0] + .5, 0); ctx.lineTo(hover[0] + .5, H); ctx.moveTo(0, hover[1] + .5); ctx.lineTo(W, hover[1] + .5); ctx.stroke(); }
    // readouts
    const deg = Math.round(((th * 180 / Math.PI) % 360 + 360) % 360);
    out.th.textContent = deg + '°'; out.t.textContent = 'θ = ' + deg + '°';
    out.p.textContent = (s.P[0] * L.mm).toFixed(1) + ', ' + (s.P[1] * L.mm).toFixed(1);
    if (mode === 'flex') {
      const m = Math.max(...Object.values(eps).map(Math.abs)); out.e.textContent = m.toFixed(2) + ' %'; out.e.style.color = band(m);
      for (const j in eps) { const e = Math.abs(eps[j]); out.j[j].style.width = Math.min(100, e / 2.4 * 100) + '%'; out.j[j].style.background = band(e); }
    } else { out.e.textContent = 'none, it has pins'; out.e.style.color = '#b9c6ad'; for (const j in out.j) out.j[j].style.width = '0%'; }
  }
  function step() {
    if (play && !drag) { t += 0.016; th = mode === 'flex' ? TH0 + ARC * Math.sin(t * 1.5) : th + 0.02; syncRange(); }
    draw();
  }
  function syncRange() { rng.value = mode === 'flex' ? Math.round(((th - (TH0 - ARC)) / (2 * ARC)) * 1000) : Math.round((((th % 6.2832) + 6.2832) % 6.2832) / 6.2832 * 1000); }
  rng.addEventListener('input', () => { const v = rng.value / 1000; th = mode === 'flex' ? TH0 - ARC + v * 2 * ARC : v * 6.2832; play = false; pp.textContent = 'Play'; draw(); });
  pp.addEventListener('click', () => { play = !play; pp.textContent = play ? 'Pause' : 'Play'; });
  if (!play) pp.textContent = 'Play';
  $$('.seg button', root).forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.m; $$('.seg button', root).forEach(x => x.setAttribute('aria-pressed', x === b)); trail = []; t = 0;
    if (mode === 'flex') th = Math.max(TH0 - ARC, Math.min(TH0 + ARC, wrap(th))); syncRange(); draw();
  }));
  const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function steer(e) { const p = pt(e); let q = Math.atan2(oy - p[1], p[0] - ox); if (mode === 'flex') q = Math.max(TH0 - ARC, Math.min(TH0 + ARC, q)); th = q; syncRange(); }
  cv.addEventListener('pointerdown', e => { drag = true; cv.setPointerCapture(e.pointerId); steer(e); draw(); });
  cv.addEventListener('pointermove', e => { hover = pt(e); if (drag) steer(e); if (!play || drag) draw(); });
  cv.addEventListener('pointerup', () => { drag = false; });
  cv.addEventListener('pointerleave', () => { hover = null; if (!play) draw(); });
  fit(); draw();
  return {el: root, step, fit};
}
$$('[data-linkage]').forEach(el => sims.push(Linkage(el)));

/* ---------- CoreXY ---------- */
function CoreXY(root) {
  const cv = $('canvas', root), ctx = cv.getContext('2d'), btn = $('#xyPlay');
  let W = 0, H = 0, play = !reduce, s = 0, done = [];
  // toolpath: letters M R in a 250 × 250 mm field
  const M = [[40, 70], [40, 180], [80, 120], [120, 180], [120, 70]], Rr = [[150, 70], [150, 180], [195, 180], [210, 165], [210, 140], [195, 125], [150, 125], [210, 70]];
  const path = [[20, 20], ...M, [150, 70], ...Rr, [230, 20], [20, 20]];
  const seg = []; let tot = 0; for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(l); tot += l; }
  const drawPen = i => !(i === 0 || i === M.length || i === path.length - 2 || i === path.length - 1 ) ;
  function fit() { const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; if (!W) return; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  const ro = new ResizeObserver(fit); ro.observe(cv);
  function at(d) { let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } const a = path[i], b = path[i + 1], f = Math.min(1, d / seg[i]); return {p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], i}; }
  function draw() {
    if (!W) return;
    ctx.fillStyle = '#0b2425'; ctx.fillRect(0, 0, W, H);
    const sc = Math.min((W - 80) / 290, (H - 70) / 290), fx = (W - 290 * sc) / 2, fy = 26 + (H - 70 - 290 * sc) / 2;
    const X = x => fx + (20 + x) * sc, Y = y => fy + (270 - y) * sc;
    const {p, i: si} = at(s);
    // bed grid
    ctx.strokeStyle = '#173c3d'; ctx.lineWidth = 1;
    for (let g = 0; g <= 250; g += 25) { ctx.beginPath(); ctx.moveTo(X(g), Y(0)); ctx.lineTo(X(g), Y(250)); ctx.moveTo(X(0), Y(g)); ctx.lineTo(X(250), Y(g)); ctx.stroke(); }
    // finished toolpath
    ctx.strokeStyle = '#f0a03c'; ctx.lineWidth = 3; ctx.lineJoin = 'miter';
    let acc = 0; ctx.beginPath(); let pen = false;
    for (let i = 0; i < seg.length; i++) {
      const a = path[i], b = path[i + 1]; const end = Math.min(seg[i], s - acc); if (end <= 0) break;
      if (drawPen(i)) { if (!pen) { ctx.moveTo(X(a[0]), Y(a[1])); pen = true; } const f = end / seg[i]; ctx.lineTo(X(a[0] + (b[0] - a[0]) * f), Y(a[1] + (b[1] - a[1]) * f)); } else pen = false;
      acc += seg[i];
    }
    ctx.stroke();
    // frame
    const L0 = -20, R0 = 270, T0 = 270, B0 = -20;
    ctx.strokeStyle = '#f8e6c0'; ctx.lineWidth = 3; ctx.strokeRect(X(L0), Y(T0), (R0 - L0) * sc, (T0 - B0) * sc);
    // belts (schematic): A from top-left motor, B from top-right motor, crossing at the carriage
    const gy = p[1], cx = p[0];
    const TL = [L0 + 8, T0 - 8], TR = [R0 - 8, T0 - 8], BL = [L0 + 8, B0 + 8], BR = [R0 - 8, B0 + 8];
    function belt(pts, col) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1]))); ctx.stroke(); }
    belt([TL, [L0 + 8, gy + 6], [cx - 10, gy + 6], [cx + 10, gy - 6], [R0 - 8, gy - 6], BR, BL, TL], '#f8e6c0');
    belt([TR, [R0 - 8, gy + 6], [cx + 10, gy + 6], [cx - 10, gy - 6], [L0 + 8, gy - 6], BL], '#df5a2c');
    belt([BL, BR, TR], 'rgba(255,154,31,.0)');
    // gantry
    ctx.fillStyle = '#2f605c'; ctx.fillRect(X(L0 + 14), Y(gy + 6), (R0 - L0 - 28) * sc, 12 * sc);
    ctx.fillStyle = '#f8e6c0'; ctx.fillRect(X(L0 + 4), Y(gy + 10), 14 * sc, 20 * sc); ctx.fillRect(X(R0 - 18), Y(gy + 10), 14 * sc, 20 * sc);
    // carriage + tool
    ctx.fillStyle = '#f8e6c0'; ctx.fillRect(X(cx - 14), Y(gy + 14), 28 * sc, 28 * sc);
    ctx.fillStyle = '#0b2425'; ctx.fillRect(X(cx - 5), Y(gy + 5), 10 * sc, 10 * sc);
    ctx.fillStyle = '#f0a03c'; ctx.fillRect(X(cx) - 3, Y(gy) - 3, 6, 6);
    // motors with rotating index
    const mA = cx + gy, mB = cx - gy;
    [[TL, mA, 'A'], [TR, mB, 'B']].forEach(([q, v, n]) => {
      const x = X(q[0]), y = Y(q[1]), r = 16 * sc;
      ctx.fillStyle = '#f8e6c0'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.strokeStyle = '#0b2425'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); const a = v / 12; ctx.lineTo(x + Math.cos(a) * r * .85, y + Math.sin(a) * r * .85); ctx.stroke();
      ctx.fillStyle = '#b9c6ad'; ctx.font = '16px Alegreya, serif'; ctx.fillText('motor ' + n, n === 'A' ? x - r : x - r - 18, y - r - 8);
    });
    [BL, BR].forEach(q => { ctx.beginPath(); ctx.arc(X(q[0]), Y(q[1]), 7 * sc, 0, 6.2832); ctx.strokeStyle = '#f8e6c0'; ctx.lineWidth = 2; ctx.stroke(); });
    $('#xyX').textContent = cx.toFixed(1); $('#xyY').textContent = gy.toFixed(1);
    $('#xyA').textContent = (cx + gy).toFixed(1); $('#xyB').textContent = (cx - gy).toFixed(1);
  }
  function step() { if (play) { s += 2.2; if (s > tot + 120) s = 0; } draw(); }
  btn.addEventListener('click', () => { play = !play; btn.textContent = play ? 'Pause' : 'Play'; btn.setAttribute('aria-pressed', play); });
  if (!play) { s = tot; btn.textContent = 'Play'; btn.setAttribute('aria-pressed', 'false'); }
  fit();
  return {el: root, step, fit};
}
sims.push(CoreXY($('#xy')));

/* ---------- LIBS spectrum stages ---------- */
function Spectrum(root) {
  const cv = $('canvas', root), ctx = cv.getContext('2d');
  const LINES = [['Mg', 285.2, .55], ['Si', 288.2, .35], ['Al', 309.3, .4], ['Cu', 324.8, .7], ['Cu', 327.4, .45], ['Ca', 393.4, 1], ['Ca', 396.8, .8], ['Fe', 404.6, .5], ['Fe', 438.4, .3]];
  const N = 560, x0 = 260, x1 = 460; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const xs = Array.from({length: N}, (_, i) => x0 + (x1 - x0) * i / (N - 1));
  const lines = xs.map(x => LINES.reduce((a, [, c, h]) => a + h / (1 + ((x - c) / 0.55) ** 2), 0));
  const base = xs.map(x => 0.32 * Math.exp(-(((x - 370) / 95) ** 2)) + 0.06);
  const noise = xs.map(() => (rnd() - .5) * 0.07);
  const ST = [xs.map((_, i) => lines[i] + base[i] + noise[i]), xs.map((_, i) => lines[i] + noise[i] * .9), xs.map((_, i) => lines[i] + noise[i] * .25)];
  const TXT = ['Straight off the spectrometer. Noise, a big hump of background, and the useful lines sitting on top.', 'The hump is estimated and taken away, so every peak starts from zero.', 'Noise smoothed, peaks found, and each one matched to a known emission line.', 'Peaks added up by element. Bar heights are only for show here.'];
  let stage = 0, from = ST[0], cur = ST[0].slice(), k = 1, W = 0, H = 0;
  function fit() { const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; if (!W) return; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  const ro = new ResizeObserver(fit); ro.observe(cv);
  function draw() {
    if (!W) return;
    ctx.fillStyle = '#0b2425'; ctx.fillRect(0, 0, W, H);
    const pl = 54, pr = 20, pt = 24, pb = 40, X = x => pl + (x - x0) / (x1 - x0) * (W - pl - pr), Y = v => H - pb - v / 1.45 * (H - pt - pb);
    ctx.font = '16px Alegreya, serif'; ctx.fillStyle = '#b9c6ad'; ctx.strokeStyle = '#173c3d'; ctx.lineWidth = 1;
    for (let x = 280; x <= 460; x += 20) { ctx.beginPath(); ctx.moveTo(X(x) + .5, pt); ctx.lineTo(X(x) + .5, H - pb); ctx.stroke(); ctx.fillText(x, X(x) - 12, H - pb + 18); }
    ctx.fillText('wavelength, nm', W - pr - 110, H - 6); ctx.save(); ctx.translate(18, pt + 120); ctx.rotate(-Math.PI / 2); ctx.fillText('intensity, a.u.', 0, 0); ctx.restore();
    ctx.strokeStyle = '#f8e6c0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(pl, pt); ctx.lineTo(pl, H - pb); ctx.lineTo(W - pr, H - pb); ctx.stroke();
    if (stage < 3 || k < 1) {
      if (stage === 0) { ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(240,160,60,.9)'; ctx.beginPath(); base.forEach((v, i) => i ? ctx.lineTo(X(xs[i]), Y(v)) : ctx.moveTo(X(xs[i]), Y(v))); ctx.stroke(); ctx.setLineDash([]); }
      ctx.strokeStyle = '#f8e6c0'; ctx.lineWidth = 1.5; ctx.beginPath(); cur.forEach((v, i) => i ? ctx.lineTo(X(xs[i]), Y(v)) : ctx.moveTo(X(xs[i]), Y(v))); ctx.stroke();
      if (stage === 2) LINES.forEach(([el, c, h], j) => { const x = X(c), y = Y(h + .02); ctx.fillStyle = '#f0a03c'; ctx.fillRect(x - 4, y - 14, 8, 8); ctx.fillStyle = '#f8e6c0'; [1, 4, 6].includes(j) ? ctx.fillText(el + ' ' + c, x + 9, y - 6) : ctx.fillText(el + ' ' + c, x - 26, y - 20); });
    } else {
      const el = {}; LINES.forEach(([e, , h]) => el[e] = (el[e] || 0) + h); const ks = Object.keys(el), mx = Math.max(...Object.values(el));
      const bw = (W - pl - pr) / ks.length;
      ks.forEach((e, i) => { const v = el[e] / mx, x = pl + i * bw + bw * .18, y = Y(v * 1.25); ctx.fillStyle = i % 2 ? '#f8e6c0' : '#f0a03c'; ctx.fillRect(x, y, bw * .64, H - pb - y); ctx.fillStyle = '#f8e6c0'; ctx.font = '700 19px Alegreya, serif'; ctx.fillText(e, x, y - 10); });
    }
  }
  let raf = 0;
  function go(n) {
    stage = n; $('#spT').textContent = TXT[n]; $$('#spSeg button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === n));
    if (n === 3) { k = 1; draw(); return; }
    from = cur.slice(); k = 0; const to = ST[n]; cancelAnimationFrame(raf);
    const anim = () => { k = Math.min(1, k + (reduce ? 1 : .06)); const e = 1 - (1 - k) ** 3; cur = from.map((v, i) => v + (to[i] - v) * e); draw(); if (k < 1) raf = requestAnimationFrame(anim); };
    anim();
  }
  $$('#spSeg button').forEach(b => b.addEventListener('click', () => go(+b.dataset.s)));
  fit();
  return {el: root, step: () => {}, fit};
}
sims.push(Spectrum($('#sp')));


sims.push({el: $('#throw'), ...(function () { // the MeRa sample, stepped with the same numbers
  const cv = $('#throw'), c = cv.getContext('2d'); let P, V, path, W = 0, H = 0, all = [];
  { let p = [0, 10], v = [2, 5]; while (p[1] > 0) { v = [v[0], v[1] - 9.8 * .01]; p = [p[0] + v[0] * .01, p[1] + v[1] * .01]; all.push(p); } }
  let k = reduce ? all.length : 0; const mx = all[all.length - 1][0], my = Math.max(...all.map(q => q[1]));
  function fit() { const r = cv.getBoundingClientRect(), dp = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; if (!W) return; cv.width = W * dp; cv.height = H * dp; c.setTransform(dp, 0, 0, dp, 0, 0); }
  new ResizeObserver(() => { fit(); draw(); }).observe(cv);
  function draw() { if (!W) return; c.clearRect(0, 0, W, H); const X = x => 58 + x / mx * (W - 110), Y = y => H - 34 - y / my * (H - 62);
    c.fillStyle = '#2f605c'; c.fillRect(20, Y(0), W - 40, 3); c.font = '16px Alegreya, serif'; c.fillStyle = '#b9c6ad'; c.fillText('10 m', 12, Y(10) + 5); c.fillText('ground', 20, H - 10);
    c.strokeStyle = '#f0a03c'; c.lineWidth = 3; c.beginPath(); all.slice(0, k).forEach((q, i) => i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1]))); c.stroke();
    const q = all[Math.max(0, Math.min(all.length, k) - 1)], x = X(q[0]), y = Y(q[1]); c.fillStyle = '#ffe7ae'; c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(x + 10 * Math.cos(.39 + i * .785), y + 10 * Math.sin(.39 + i * .785)); c.fill();
    if (k >= all.length) { c.fillStyle = '#ffe7ae'; c.textAlign = 'right'; c.fillText('lands after ' + (all.length * .01).toFixed(2) + ' s, ' + mx.toFixed(2) + ' m away', W - 16, 24); c.textAlign = 'left'; } }
  $('#again').addEventListener('click', () => { k = reduce ? all.length : 0; draw(); });
  return {fit, step() { if (k < all.length) { k += 2; draw(); } }}; })()});

/* ---------- shadows in the light: each project as a moving silhouette, drawn in a -1..1 space ---------- */
const poly = (c, a) => { c.beginPath(); a.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); };
const rod = (c, a, b, w) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]), n = [-Math.sin(t) * w, Math.cos(t) * w]; poly(c, [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]); };
const SHADOW = [
  (c, t, ink, hot) => { const k = .4, m = q => [(q[0] - 1.42) * k, .56 - q[1] * k], th = TH0 + ARC * Math.sin(t * 1.15);
    c.strokeStyle = hot; c.lineWidth = .022; c.beginPath(); for (let i = 0; i <= 50; i++) { const P = m(solve(TH0 - ARC + 2 * ARC * i / 50).P); i ? c.lineTo(...P) : c.moveTo(...P); } c.stroke();
    const s = solve(th), A = m(s.A), B = m(s.B), C = m(s.C), D = m(s.D), P = m(s.P); c.fillStyle = ink; c.strokeStyle = ink;
    poly(c, [[A[0] - .13, .74], [D[0] + .13, .74], [D[0] + .13, .85], [A[0] - .13, .85]]); poly(c, [[A[0] - .1, .75], [A[0] + .1, .75], [A[0] + .04, .61], [A[0] - .04, .61]]); poly(c, [[D[0] - .1, .75], [D[0] + .1, .75], [D[0] + .04, .61], [D[0] - .04, .61]]);
    const mid = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; c.lineWidth = .026;
    [[A, B], [D, C]].forEach(([a, b]) => { rod(c, mid(a, b, .2), mid(a, b, .82), .05); c.beginPath(); c.moveTo(a[0], a[1] + .06); c.quadraticCurveTo(a[0], a[1], ...mid(a, b, .25)); c.stroke(); c.beginPath(); c.moveTo(...mid(a, b, .78)); c.lineTo(...b); c.stroke(); });
    const b2 = mid(B, C, .09), c2 = mid(B, C, .91); poly(c, [b2, c2, P]); c.beginPath(); c.moveTo(...B); c.lineTo(...b2); c.moveTo(...c2); c.lineTo(...C); c.stroke();
    c.fillStyle = hot; c.beginPath(); c.arc(P[0], P[1], .042, 0, 7); c.fill(); },
  (c, t, ink, hot) => { const M = [[-.42, .3], [-.42, -.28], [-.22, .05], [-.02, -.28], [-.02, .3]], Rr = [[.12, .3], [.12, -.28], [.34, -.28], [.42, -.2], [.42, -.08], [.34, .0], [.12, .0], [.42, .3]];
    const seq = [...M.map((q, i) => [q, i > 0]), ...Rr.map((q, i) => [q, i > 0])]; let len = [], tot = 0; for (let i = 1; i < seq.length; i++) { const l = Math.hypot(seq[i][0][0] - seq[i - 1][0][0], seq[i][0][1] - seq[i - 1][0][1]); len.push(l); tot += l; }
    let s = (t * .55) % (tot + 1), head = seq[0][0]; c.strokeStyle = hot; c.lineWidth = .05; c.lineJoin = 'miter'; c.beginPath();
    for (let i = 0; i < len.length; i++) { const a = seq[i][0], b = seq[i + 1][0], u = Math.min(1, s / len[i]); if (s <= 0) break; head = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; if (seq[i + 1][1]) { c.moveTo(...a); c.lineTo(...head); } s -= len[i]; } c.stroke();
    c.fillStyle = ink; [[-.68, -.62, 1.36, .07], [-.68, .55, 1.36, .07], [-.68, -.62, .07, 1.24], [.61, -.62, .07, 1.24]].forEach(q => c.fillRect(...q)); c.fillRect(-.76, -.7, .2, .2); c.fillRect(.56, -.7, .2, .2);
    c.fillRect(-.64, head[1] - .13, 1.28, .05); c.fillRect(head[0] - .09, head[1] - .19, .18, .16); poly(c, [[head[0] - .045, head[1] - .04], [head[0] + .045, head[1] - .04], [head[0], head[1] + .01]]); },
  (c, t, ink, hot) => { const pk = [[-.58, .34], [-.42, .22], [-.24, .5], [-.02, .95], [.07, .7], [.3, .42], [.5, .24]]; const swp = ((t * .28) % 1.5) * 1.6 - .8;
    c.fillStyle = ink; c.beginPath(); c.moveTo(-.76, .5); for (let i = 0; i <= 260; i++) { const x = -.76 + 1.52 * i / 260; let y = .04 + .09 * Math.exp(-((x / .5) ** 2)); pk.forEach(([p, h]) => y += h / (1 + ((x - p) / .011) ** 2)); c.lineTo(x, .5 - y); } c.lineTo(.76, .5); c.fill(); c.fillRect(-.8, .5, 1.6, .06);
    pk.forEach(([p, h]) => { if (p < swp) { c.fillStyle = hot; poly(c, [[p, .5 - h - .2], [p + .04, .5 - h - .15], [p, .5 - h - .1], [p - .04, .5 - h - .15]]); } }); if (swp < .78) { c.fillStyle = hot; c.fillRect(swp - .008, -.62, .016, 1.12); } },
  (c, t, ink, hot) => { const n = [[0, -.56], [-.4, -.1], [.4, -.1], [-.62, .4], [-.2, .4], [.2, .4], [.62, .4]], e = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]], on = Math.floor(t * 1.4) % 9;
    c.strokeStyle = ink; c.lineWidth = .035; e.forEach(([a, b]) => { const y = (n[a][1] + n[b][1]) / 2; c.beginPath(); c.moveTo(...n[a]); c.lineTo(n[a][0], y); c.lineTo(n[b][0], y); c.lineTo(...n[b]); c.stroke(); });
    const order = [3, 4, 1, 5, 6, 2, 0]; n.forEach(([x, y], i) => { const lit = order.indexOf(i) < on, w = i ? .125 : .17, h = i ? .095 : .12; c.fillStyle = ink; c.fillRect(x - w, y - h, w * 2, h * 2); if (lit) { c.fillStyle = hot; c.fillRect(x - w + .035, y - h + .035, w * 2 - .07, h * 2 - .07); } }); },
  (c, t, ink, hot) => { const tw = 1.6 * Math.sin(t * .8), n = 34; c.fillStyle = ink; c.fillRect(-.82, -.24, .2, .48); c.fillRect(.62, -.24, .2, .48); // a square bar, twisted
    for (let i = 0; i < n; i++) { const u = i / n, x = -.62 + 1.24 * u, a = tw * (u - .5) * 2; for (let f = 0; f < 4; f++) { const y0 = Math.sin(a + f * Math.PI / 2 + .785) * .17, y1 = Math.sin(a + (f + 1) * Math.PI / 2 + .785) * .17, z = Math.cos(a + f * Math.PI / 2 + 1.57); if (z > 0) { c.fillStyle = f % 2 ? ink : hot; c.fillRect(x, Math.min(y0, y1), 1.24 / n + .004, Math.abs(y1 - y0)); } } } }
];
const cast = (m, t, dim = 1) => (c, L, p) => { c.save(); c.translate(L.x, L.y); c.scale(L.r * .92, L.r * .92); c.globalAlpha = dim; SHADOW[m](c, t, mix(p[0], p[3], .12), '#c2411c'); c.restore(); };

/* ---------- scenes ---------- */
const scenes = []; let mx = 0, my = 0, tx = 0, ty = 0;
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; } }, {passive: true});
function Scene(cv, draw, fps = 60) { const c = cv.getContext('2d'); const o = {cv, W: 0, H: 0, on: false, last: 0,
    fit() { const r = cv.getBoundingClientRect(), dp = Math.min(devicePixelRatio || 1, r.width > 900 ? 1.5 : 2); o.W = r.width; o.H = r.height; if (!o.W) return; cv.width = o.W * dp; cv.height = o.H * dp; c.setTransform(dp, 0, 0, dp, 0, 0); o.paint(performance.now()); },
    paint(ms) { if (o.W) draw(c, o.W, o.H, reduce ? 1.2 : ms / 1000); },
    tick(ms) { if (o.on && ms - o.last > 1000 / fps - 3) { o.last = ms; o.paint(ms); } }};
  new ResizeObserver(() => o.fit()).observe(cv); new IntersectionObserver(e => o.on = e[e.length - 1].isIntersecting).observe(cv); scenes.push(o); return o; }

/* home: scroll and you walk down */
const hero = $('.hero'), words = $('.hero .words'), name = $('.hero h1'), low = $('.hero .low'), picks = $$('.pick a'); let shown = 0, was = 0, swap = -9, held = false, turn = performance.now();
const choose = i => { if (i === shown) return; was = shown; shown = i; swap = performance.now() / 1000; picks.forEach((a, k) => a.classList.toggle('on', k === i)); };
picks.forEach((a, i) => { const go = () => { held = true; choose(i); }; a.addEventListener('mouseenter', go); a.addEventListener('focus', go); a.addEventListener('mouseleave', () => { held = false; turn = performance.now(); }); }); picks[0].classList.add('on');
Scene($('#well'), (c, W, H, t) => { const tall = W < 760, run = hero.offsetHeight - H, k = Math.max(0, Math.min(1, scrollY / Math.max(1, run))), e = k * k * (3 - 2 * k), cam = reduce ? 0 : e * 6.6;
  if (!held && !reduce && performance.now() - turn > 6500) { turn = performance.now(); choose((shown + 1) % 4); }
  const f = Math.min(1, (performance.now() / 1000 - swap) / .5);
  const v = drawWell(c, W, H, {pal: 'night', vy: tall ? .54 : .55, beam: tall ? .35 : .31, sill: tall ? .27 : .19, cam, mx, my, t, inLight: (c, L, p) => { if (f < 1) cast(was, t, 1 - f)(c, L, p); cast(shown, t, f)(c, L, p); }});
  const s = Math.min(9, v.scale), o = Math.max(0, 1 - k * 3.2); for (const el of [name, low]) { el.style.transformOrigin = `${v.vx - el.offsetLeft}px ${v.vy - el.offsetTop}px`; el.style.transform = `scale(${s})`; el.style.opacity = o; } words.style.visibility = o ? '' : 'hidden'; });

/* the top of every other page */
$$('.band canvas').forEach(cv => { const m = cv.dataset.m; Scene(cv, (c, W, H, t) => { const tall = W < 760; drawWell(c, W, H, {pal: cv.dataset.pal, vx: tall ? .5 : .73, vy: tall ? .44 : .5, span: tall ? .8 : .37, beam: tall ? .22 : .12, sill: tall ? .31 : .13, d: 1.3, mx, my, t, inLight: m === '' ? null : cast(+m, t)}); }, 30); });

/* little windows in the project list */
$$('canvas[data-thumb]').forEach(cv => Scene(cv, (c, W, H, t) => { const p = PAL.night, x = W / 2, y = H / 2, R = Math.min(W, H) * .53, oct = (r, col, dy = 0) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(x + r * Math.cos(.3927 + i * .7854), y + dy + r * Math.sin(.3927 + i * .7854)); c.fill(); };
  c.clearRect(0, 0, W, H); [[1.0, .12], [.92, .26], [.84, .4], [.78, .66]].forEach(([k, u]) => oct(R * k, ramp(p, u))); oct(R * .75, mix(p[7], '#ffffff', .3)); cast(+cv.dataset.thumb, t)(c, {x, y, r: R * .7}, p); }, 40));

/* the water at the bottom. touch it */
const rip = []; const pool = $('#pool'); let pg = null;
const drop = (x, y) => { if (pg) rip.push({x: Math.max(-.7, Math.min(.7, (x - pg.wx) / pg.rw)), y: Math.max(-.7, Math.min(.7, (y - pg.wy) / pg.rw)), t: performance.now() / 1000}); if (rip.length > 6) rip.shift(); };
pool.addEventListener('pointerdown', e => { const r = pool.getBoundingClientRect(); drop(e.clientX - r.left, e.clientY - r.top); });
let lastRip = 0; Scene(pool, (c, W, H, t) => { const tall = W < 900; if (!reduce && t - lastRip > 4.5 && pg) { lastRip = t; rip.push({x: Math.sin(t) * .5, y: Math.cos(t * 1.7) * .5, t}); if (rip.length > 6) rip.shift(); } pg = drawPool(c, W, H, {pal: 'dusk', vx: tall ? .5 : .73, vy: tall ? .74 : .5, size: tall ? .62 : .8, mx, my, t, rip}); });

/* ---------- pages ---------- */
const views = Object.fromEntries($$('[data-view]').map(m => [m.dataset.view, m])), ALIAS = {work: 'home', projects: 'home'}, blade = $('#blade'), [b1, b2] = $$('#blade i'); let current = null;
function show(id, raw) { for (const k in views) views[k].hidden = k !== id; document.body.dataset.page = id; document.body.dataset.scene = views[id].dataset.scene; document.title = id === 'home' ? 'Megh Raval' : views[id].dataset.title + ', by Megh Raval';
  $$('.bar nav a').forEach(a => { const h = a.getAttribute('href').slice(1), on = h === id || (h === 'work' && ['cmtool', 'cnc', 'libs', 'mera'].includes(id)); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (current !== null && !ALIAS[raw]) $('h1', views[id]).focus({preventScroll: true}); current = id; document.documentElement.style.scrollBehavior = 'auto'; ALIAS[raw] ? $('#work').scrollIntoView() : scrollTo(0, 0); document.documentElement.style.scrollBehavior = ''; requestAnimationFrame(() => sims.forEach(s => s.fit())); }
const LEFT = 'polygon(0 0,0 0,-30% 100%,-30% 100%)', FULL = 'polygon(0 0,130% 0,100% 100%,-30% 100%)', RIGHT = 'polygon(130% 0,130% 0,100% 100%,100% 100%)';
function route() { const raw = location.hash.slice(1) || 'home', id = views[raw] ? raw : ALIAS[raw] || 'home';
  if (raw === 'content') return; if (id === current) { ALIAS[raw] ? $('#work').scrollIntoView() : scrollTo(0, 0); return; }
  if (current === null || reduce) return show(id, raw);
  blade.style.visibility = 'visible'; const E = 'cubic-bezier(.7,0,.2,1)', a = (el, k, d, dl) => el.animate({clipPath: k}, {duration: d, delay: dl, easing: E, fill: 'both'});
  a(b1, [LEFT, FULL], 300, 0); a(b2, [LEFT, FULL], 300, 70).onfinish = () => { show(id, raw); a(b1, [FULL, RIGHT], 10, 0); a(b2, [FULL, RIGHT], 380, 60).onfinish = () => blade.style.visibility = 'hidden'; }; }
addEventListener('hashchange', route); route();

function loop(ms) { mx += (tx - mx) * .06; my += (ty - my) * .06; scenes.forEach(s => s.tick(ms)); sims.forEach(s => { if (s.el.offsetParent !== null) s.step(); }); requestAnimationFrame(loop); }
if (reduce) { sims.forEach(s => s.step()); } else requestAnimationFrame(loop);
document.fonts.ready.then(() => { sims.forEach(s => s.fit()); scenes.forEach(s => s.fit()); });
}
