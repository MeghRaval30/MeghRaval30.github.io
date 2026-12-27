/* The stepwell: every scene on this site is drawn here, live, from flat shapes. */
const PAL = {
  night:  ['#050f11','#082023','#0d3436','#16504e','#2d7465','#d0853c','#f6b95a','#ffe7ae'],
  palace: ['#12030a','#2b060d','#4d0a12','#7c1417','#ab2b1c','#dd6a27','#f6ab4a','#ffe3a6'],
  dusk:   ['#0d0716','#1d0f2e','#361a4b','#5b2759','#8f3a5c','#d8695a','#f5a866','#ffe6b6']
};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const ramp = (p, t) => { t = Math.max(0, Math.min(.9999, t)) * (p.length - 1); const i = t | 0; return mix(p[i], p[i + 1], t - i); };

/* ---- walking down: portals in one-point perspective ---- */
function drawWell(c, W, H, o) {
  const p = PAL[o.pal || 'night'], cam = o.cam || 0, N = 5, z0 = 5, d = o.d || 1.35, tall = H > W;
  const ow = 3, f = W * (o.span || (tall ? .84 : .60)) / 2 / ow * z0;
  const vx = W * (o.vx || .5) + (o.mx || 0) * W * -.012, vy = H * (o.vy || .5) + (o.my || 0) * H * -.012;
  const s0 = f / z0, up = vy / s0, dn = (H - vy) / s0;               // world half-heights at the first portal
  const beam = o.beam || .3, sill = o.sill || .2;                    // share of the height used by lintel and plinth
  const yT = -up + (H / s0) * beam, yF = dn - (H / s0) * sill;       // underside of lintel, top of the first step
  const zs = i => z0 + i * d - cam, S = z => f / Math.max(z, .15);
  const X = (x, z) => vx + (x - (o.mx || 0) * .22) * S(z), Y = (y, z) => vy + (y - (o.my || 0) * .12) * S(z);
  const quad = (a, col) => { c.beginPath(); a.forEach(([x, y, z], i) => i ? c.lineTo(X(x, z), Y(y, z)) : c.moveTo(X(x, z), Y(y, z))); c.closePath(); c.fillStyle = col; c.fill(); };
  const zE = zs(N) + .2;
  // the light at the end
  c.fillStyle = ramp(p, .8); c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(vx, vy, 0, vx, vy, Math.max(W, H) * .42); g.addColorStop(0, p[7]); g.addColorStop(.3, p[6]); g.addColorStop(1, p[4]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const cy0 = (yT + yF) / 2 + .36, R = Math.min((yF - yT) * .68, 2.75) * S(zE);
  const L = {x: X(0, zE), y: Y(cy0, zE), r: R};
  c.fillStyle = p[7]; c.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; c.lineTo(L.x + Math.cos(a) * R * 1.08, L.y + Math.sin(a) * R * 1.08); } c.closePath(); c.fill();
  c.fillStyle = mix(p[7], '#ffffff', .35); c.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; c.lineTo(L.x + Math.cos(a) * R * .97, L.y + Math.sin(a) * R * .97); } c.closePath(); c.fill();
  if (o.inLight) o.inLight(c, L, p);
  for (let i = N - 1; i >= 0; i--) {
    const z = zs(i), zn = zs(i + 1); if (zn < .35) continue;
    const t = o.near !== undefined ? o.near + (.60 - o.near) * i / (N - 1) : .60 * i / (N - 1);
    const zc = Math.max(z, .3), base = ramp(p, t), dark = ramp(p, t - .09), rim = ramp(p, Math.min(1, t + (i ? .27 : .34))), lit = ramp(p, Math.min(1, t + .42));
    // side walls and ceiling of this bay
    for (const q of [-1, 1]) {
      quad([[q * 5.4, -9, zc], [q * 5.4, -9, zn], [q * 5.4, 9, zn], [q * 5.4, 9, zc]], ramp(p, t + .05));
      const zz = zc + (zn - zc) * .5; quad([[q * 5.4, yT + .5, zz - .35], [q * 5.4, yT + .15, zz], [q * 5.4, yT + .5, zz + .35], [q * 5.4, yF - .7, zz + .35], [q * 5.4, yF - .7, zz - .35]], ramp(p, t + .16));
    }
    quad([[-5.4, yT - .2, zc], [5.4, yT - .2, zc], [5.4, yT - .2, zn], [-5.4, yT - .2, zn]], ramp(p, t + .09));
    for (const x of [-2.2, 0, 2.2]) quad([[x - .16, yT - .1, zc], [x + .16, yT - .1, zc], [x + .16, yT - .1, zn], [x - .16, yT - .1, zn]], dark);
    // steps, each lower and further than the last
    const st = 4, drop = .3 * (i === 0 ? 1 : 1);
    for (let k = st - 1; k >= 0; k--) {
      const a = zc + (zn - zc) * k / st, b = zc + (zn - zc) * (k + 1) / st, y = yF + i * drop + k * drop / st;
      quad([[-5.4, y, a], [5.4, y, a], [5.4, y, b], [-5.4, y, b]], ramp(p, t + .06 + k * .025));
      quad([[-1.5, y, a], [1.5, y, a], [1.35, y, b], [-1.35, y, b]], ramp(p, t + .24 + k * .03));        // light on the stairs
      quad([[-5.4, y, b - .02], [5.4, y, b - .02], [5.4, y + .035, b], [-5.4, y + .035, b]], dark);
    }
    if (z < .4) continue;
    portal(i, z, t, base, dark, rim, lit);
  }
  function portal(i, z, t, base, dark, rim, lit) {
    const fl = yF + i * .3, r = (x, y, w, h, col) => { c.fillStyle = col; const x0 = X(x, z), y0 = Y(y, z); c.fillRect(x0 - .3, y0 - .3, w * S(z) + .6, h * S(z) + .6); };
    const poly = (pts, col) => { c.beginPath(); pts.forEach(([x, y], k) => k ? c.lineTo(X(x, z), Y(y, z)) : c.moveTo(X(x, z), Y(y, z))); c.closePath(); c.fillStyle = col; c.fill(); };
    // lintel and everything above it
    r(-40, yT - 30, 80, 30, base); r(-5.6, yT - .16, 11.2, .16, dark); r(-5.6, yT, 11.2, .05, rim);
    if (i > 0) { // carved frieze: a row of little arches
      const n = 22, w = 11 / n; for (let k = 0; k < n; k++) { const x = -5.5 + k * w, y = yT - .3; poly([[x + w * .18, y], [x + w * .18, y - .36], [x + w * .5, y - .6], [x + w * .82, y - .36], [x + w * .82, y]], dark); poly([[x + w * .18, y], [x + w * .18, y - .05], [x + w * .82, y - .05], [x + w * .82, y]], rim); }
      r(-5.6, yT - .98, 11.2, .1, dark); r(-5.6, yT - .88, 11.2, .035, rim);
    }
    // hanging pendants under the lintel
    { const n = 28, w = 5.0 / n; for (let k = 0; k < n; k++) { const x = -2.5 + k * w; poly([[x + w * .12, yT + .04], [x + w * .88, yT + .04], [x + w * .5, yT + .04 + (k % 2 ? .1 : .19)]], base); } }
    r(-40, fl, 80, 30, base); r(-5.6, fl, 11.2, .055, lit); r(-5.6, fl + .055, 11.2, .05, dark);
    for (const q of [-1, 1]) {
      const m = (x, y, w, h, col) => r(q > 0 ? x : -x - w, y, w, h, col), pm = (pts, col) => poly(pts.map(([x, y]) => [q * x, y]), col);
      m(4.7, yT, 36, 40, base);
      const x = 3.42, h = fl - yT;
      // brackets stepping out to carry the beam
      pm([[x - 1.02, yT], [x + 1.02, yT], [x + 1.02, yT + .1], [x + .74, yT + .16], [x + .74, yT + .27], [x + .5, yT + .34], [x + .5, yT + .46], [x - .5, yT + .46], [x - .5, yT + .34], [x - .74, yT + .27], [x - .74, yT + .16], [x - 1.02, yT + .1]], base);
      pm([[x - 1.02, yT + .1], [x - .74, yT + .16], [x - .74, yT + .27], [x - .5, yT + .34], [x - .5, yT + .46], [x - .44, yT + .46], [x - .44, yT + .3], [x - .68, yT + .23], [x - .68, yT + .12], [x - .96, yT + .06], [x - 1.02, yT + .06]], rim);
      m(x - .42, yT + .46, .84, .1, dark); m(x - .36, yT + .56, .72, .12, base);
      // shaft: three facets, lit from inside the well
      const s1 = yT + .68, s2 = fl - .66;
      m(x - .3, s1, .6, s2 - s1, base); m(x - .3, s1, .075, s2 - s1, rim); m(x + .1, s1, .2, s2 - s1, dark);
      for (const u of [.22, .5, .78]) { const y = s1 + (s2 - s1) * u; m(x - .37, y - .07, .74, .14, base); m(x - .37, y - .07, .09, .14, lit); m(x - .37, y + .07, .74, .03, dark); }
      for (const u of [.36, .64]) { const y = s1 + (s2 - s1) * u, e = Math.min(.17, h * .04); pm([[x - .1, y - e], [x + .02, y], [x - .1, y + e], [x - .2, y]], rim); }
      // stepped base
      m(x - .38, s2, .76, .16, base); m(x - .38, s2, .09, .16, rim); m(x - .48, s2 + .16, .96, .2, base); m(x - .48, s2 + .16, .1, .2, rim); m(x - .6, s2 + .36, 1.2, .3, base); m(x - .6, s2 + .36, .1, .3, rim); m(x - .6, s2 + .36, 1.2, .035, dark);
      // a lamp on the step
      if (i < 4) { const lx = 2.28, ly = fl - .02, fk = 1 + .12 * Math.sin((o.t || 0) * 7 + i * 2.1 + q); pm([[lx - .2, ly - .12], [lx + .2, ly - .12], [lx + .1, ly], [lx - .1, ly]], dark);
        const gx = X(q * lx, z), gy = Y(ly - .24, z), gr = .85 * S(z) * fk, G = c.createRadialGradient(gx, gy, 0, gx, gy, gr); G.addColorStop(0, 'rgba(255,196,96,.5)'); G.addColorStop(1, 'rgba(255,150,50,0)'); c.fillStyle = G; c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
        pm([[lx - .065, ly - .15], [lx, ly - .15 - .3 * fk], [lx + .065, ly - .15], [lx, ly - .1]], '#ffd77e'); pm([[lx - .03, ly - .14], [lx, ly - .15 - .16 * fk], [lx + .03, ly - .14]], '#fffbe6'); }
    }
  }
  return {lintel: [0, Y(yT - 12, zs(0)), Y(yT, zs(0))], plinth: Y(yF, zs(0)), light: L, scale: z0 / zs(0), vx, vy};
}

/* ---- the bottom: looking straight down the octagonal shaft at the water ---- */
function drawPool(c, W, H, o) {
  const p = PAL[o.pal || 'dusk'], cx = W * (o.vx || .5), cy = H * (o.vy || .5), R = Math.max(W, H) * (o.size || .84), n = 7, t = o.t || 0;
  c.fillStyle = p[0]; c.fillRect(0, 0, W, H);
  const pt = (r, k, dep) => { const a = Math.PI / 8 + k * Math.PI / 4; return [cx + (o.mx || 0) * -26 * dep + Math.cos(a) * r, cy + (o.my || 0) * -26 * dep + Math.sin(a) * r]; };
  const poly = (a, col) => { c.beginPath(); a.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = col; c.fill(); };
  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  for (let i = 0; i < n; i++) {
    const r0 = R * Math.pow(.74, i), r1 = r0 * .80, r2 = R * Math.pow(.74, i + 1), e0 = i / n * 2, e1 = (i + .6) / n * 2, e2 = (i + 1) / n * 2;
    for (let k = 0; k < 8; k++) {
      const shade = .5 + .5 * Math.cos((k + .5) * Math.PI / 4 - Math.PI * .72), tt = .06 + i * .062 + shade * .17;
      const a = pt(r0, k, e0), b = pt(r0, k + 1, e0), C = pt(r1, k + 1, e1), D = pt(r1, k, e1), E = pt(r2, k + 1, e2), F = pt(r2, k, e2);
      poly([a, b, C, D], ramp(p, tt));
      const m = 5; for (let j = 0; j < m; j++) { // niches cut into each wall
        const u0 = (j + .22) / m, u1 = (j + .78) / m, um = (j + .5) / m, q = (u, v) => lerp(lerp(a, b, u), lerp(D, C, u), v);
        poly([q(u0, .84), q(u0, .42), q(um, .16), q(u1, .42), q(u1, .84)], ramp(p, tt - .1));
        poly([q(u0, .84), q(u0, .78), q(u1, .78), q(u1, .84)], ramp(p, tt + .14));
      }
      poly([D, C, E, F], ramp(p, tt + .12)); poly([D, C, lerp(C, E, .12), lerp(D, F, .12)], ramp(p, tt + .3));
    }
  }
  const rw = R * Math.pow(.74, n), w = Array.from({length: 8}, (_, k) => pt(rw, k, 2)), wx = cx + (o.mx || 0) * -52, wy = cy + (o.my || 0) * -52;
  c.save(); c.beginPath(); w.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fillStyle = ramp(p, .14); c.fill(); c.clip();
  const mr = rw * .56, mx = wx + rw * .1, my = wy - rw * .04; // the moon, broken up by the water
  c.fillStyle = p[7]; const bands = 15; for (let j = 0; j < bands; j++) { const v = (j + .5) / bands * 2 - 1, hw = Math.sqrt(1 - v * v) * mr, sh = Math.sin(t * 1.3 + j * .9) * mr * .05 * (1 + Math.abs(v)); c.fillStyle = j % 3 ? p[7] : p[6]; c.fillRect(mx - hw + sh, my + v * mr - mr / bands, hw * 2, mr * 2 / bands * .84); }
  (o.rip || []).forEach(q => { const a = t - q.t; if (a > 3.2) return; for (let j = 0; j < 3; j++) { const r = (a - j * .28) * rw * .55; if (r <= 0) continue; c.strokeStyle = p[7]; c.globalAlpha = Math.max(0, .75 - a * .24); c.lineWidth = 2; c.beginPath(); c.ellipse(wx + q.x * rw, wy + q.y * rw, r, r * .94, 0, 0, 6.2832); c.stroke(); } c.globalAlpha = 1; });
  c.restore();
  return {wx, wy, rw};
}
