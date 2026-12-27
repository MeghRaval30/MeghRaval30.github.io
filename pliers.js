/* Compliant pliers: two mirrored four-bar linkages cut from one part.
   Drawn closed (q = 1, jaws on the bolt). Printed open (q = 0), so that is the pose with no strain.
   A: handle on the body. B: handle to link. C: link to jaw. D: jaw on the body. 1 unit = 20 mm. */
const PL = {A: [.93, .02], B: [.37, .36], C: [.84, 1.26], D: [.25, 1.42], OPEN: .27};
const plR = (p, o, a) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] - o[0], y = p[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
const plA = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]), plD = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
function plSolve(q) { // handle angle in, everything else from the loop closing
  const {A, B, C, D} = PL, th = (1 - q) * PL.OPEN, b = plR(B, A, th), l = plD(B, C), r = plD(D, C), d = plD(D, b);
  const k = (r * r - l * l + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r * r - k * k)), ux = (b[0] - D[0]) / d, uy = (b[1] - D[1]) / d;
  const c1 = [D[0] + k * ux - h * uy, D[1] + k * uy + h * ux], c2 = [D[0] + k * ux + h * uy, D[1] + k * uy - h * ux];
  const c = plD(c1, C) < plD(c2, C) ? c1 : c2; return {th, B: b, C: c, ln: plA(b, c) - plA(B, C), jw: plA(D, c) - plA(D, C)};
}
const PL0 = plSolve(0);
const plStrain = s => { const K = 4; return {A: K * (PL0.th - s.th), B: K * ((s.ln - PL0.ln) - (s.th - PL0.th)), C: K * ((s.jw - PL0.jw) - (s.ln - PL0.ln)), D: K * (s.jw - PL0.jw)}; }; // % = t / 2L x bend, with t = 0.8 mm and L = 10 mm
const plTip = s => plR([.25, 2.55], PL.D, s.jw);
const PLB = {
  body: [[0, -.2], [.16, -.2], [.3, -.1], [.8, -.07], [.8, .11], [.34, .11], [.2, .24], [.15, .5], [.15, 1.0], [.2, 1.18], [.35, 1.26], [.35, 1.34], [.15, 1.34], [.1, 1.5], [0, 1.56]],
  bodyHole: [[0, .12], [.06, .2], [.06, 1.14], [0, 1.24]],
  handle: [[.45, .27], [.45, .45], [.72, .56], [1.02, .5], [1.2, .32], [1.27, .05], [1.31, -.55], [1.25, -1.25], [1.08, -1.95], [.98, -2.04], [.86, -1.97], [.95, -1.25], [1.03, -.55], [1.05, -.1], [1.05, .12], [.95, .25], [.75, .31]],
  handleHoles: [[[1.14, .16], [1.18, -.5], [1.12, -.5], [1.1, .0]], [[1.17, -.66], [1.13, -1.2], [1.06, -1.2], [1.11, -.66]], [[1.11, -1.36], [1.02, -1.78], [.96, -1.78], [1.04, -1.36]], [[.62, .37], [.76, .45], [.96, .4], [.8, .38]]],
  jaw: [[.13, 1.6], [.18, 1.5], [.42, 1.5], [.62, 1.36], [.95, 1.36], [1.03, 1.52], [1.0, 1.86], [.84, 2.26], [.62, 2.64], [.42, 2.9], [.3, 2.95], [.25, 2.9], [.25, 2.82], [.3, 2.78], [.25, 2.74], [.3, 2.69], [.25, 2.65], [.3, 2.6], [.25, 2.56], [.3, 2.51], [.25, 2.47], [.3, 2.42], [.25, 2.38], [.25, 2.28], [.36, 2.14], [.36, 1.92], [.27, 1.8], [.13, 1.72]],
  jawHoles: [[[.62, 1.54], [.88, 1.48], [.88, 1.72], [.5, 1.68]], [[.5, 1.8], [.86, 1.84], [.76, 2.1], [.48, 2.0]], [[.47, 2.12], [.7, 2.22], [.42, 2.62], [.4, 2.3]]]
};
/* pt maps drawing units to the canvas; o: colours, o.band(strain) for the flexures, o.pins for the hinged version */
function drawPliers(c, pt, u, q, o) {
  const s = plSolve(q), e = plStrain(s), {A, D} = PL, path = (pts, f) => { pts.forEach((p, i) => { const z = pt(...f(p)); i ? c.lineTo(...z) : c.moveTo(...z); }); c.closePath(); };
  const fill = (outer, holes, f, col) => { c.beginPath(); path(outer, f); holes.forEach(h => path(h, f)); c.fillStyle = col; c.fill('evenodd'); if (o.line) { c.strokeStyle = o.line; c.lineWidth = Math.max(1, u * .012); c.stroke(); } };
  if (o.bolt) { const oct = (r, col) => { c.beginPath(); for (let i = 0; i < 8; i++) { const z = pt(r * Math.cos(.3927 + i * .7854), 2.6 + r * Math.sin(.3927 + i * .7854)); i ? c.lineTo(...z) : c.moveTo(...z); } c.closePath(); c.fillStyle = col; c.fill(); }; oct(.262, o.bolt); oct(.12, o.boltIn || o.bolt); }
  for (const m of [1, -1]) {
    const id = p => [p[0] * m, p[1]], H = p => id(plR(p, A, s.th)), J = p => id(plR(p, D, s.jw));
    const lu = plA(s.B, s.C), lp = (a, b) => [s.B[0] + Math.cos(lu) * a - Math.sin(lu) * b, s.B[1] + Math.sin(lu) * a + Math.cos(lu) * b], L = plD(s.B, s.C), K = p => id(p);
    fill(PLB.handle, PLB.handleHoles, H, o.part); fill(PLB.jaw, PLB.jawHoles, J, o.part);
    fill([lp(.1, -.05), lp(.24, -.11), lp(L - .24, -.11), lp(L - .1, -.05), lp(L - .1, .05), lp(L - .24, .11), lp(.24, .11), lp(.1, .05)], [[lp(.28, -.04), lp(L - .28, -.04), lp(L - .28, .04), lp(.28, .04)]], K, o.part);
    // joints: [from, through, to, strain]
    const js = [[id([.78, .02]), id(A), H([1.07, .02]), e.A], [H([.47, .36]), id(s.B), K(lp(.12, 0)), e.B], [K(lp(L - .12, 0)), id(s.C), J([.84, 1.38]), e.C], [id([.25, 1.32]), id(D), J([.25, 1.52]), e.D]];
    js.forEach(([a, b, d, x]) => { const P = pt(...a), Q = pt(...b), R = pt(...d);
      if (o.pins) { c.strokeStyle = o.part; c.lineWidth = u * .13; c.beginPath(); c.moveTo(...P); c.lineTo(...Q); c.lineTo(...R); c.stroke(); c.beginPath(); c.arc(Q[0], Q[1], u * .085, 0, 7); c.fillStyle = o.pin; c.fill(); c.strokeStyle = o.part; c.lineWidth = u * .03; c.stroke(); }
      else for (const [w, col] of (o.line ? [[.088, o.line], [.056, o.band(x)]] : [[.085, o.band(x)]])) { c.strokeStyle = col; c.lineWidth = Math.max(o.line ? 1.6 : 0, u * w); c.lineCap = 'butt'; c.beginPath(); c.moveTo(...P); c.quadraticCurveTo(...Q, ...R); c.stroke(); } });
  }
  // the body last, both halves as one shape
  const full = PLB.body.concat(PLB.body.slice().reverse().map(p => [-p[0], p[1]])), hole = PLB.bodyHole.concat(PLB.bodyHole.slice().reverse().map(p => [-p[0], p[1]])); fill(full, [hole], p => p, o.part);
  return {s, e, gap: Math.max(0, plTip(s)[0] * 2 * 20)};
}
