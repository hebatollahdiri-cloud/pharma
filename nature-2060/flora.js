'use strict';
// Geometry builders. Every plant is one geometry with colour, glow and sway per vertex.
let seed = 2060;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h);

class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; }  // e = glow, sway
  v(p, n, c, glow = 0, sway = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.e.push(glow, sway); }
  tube(pts, r0, r1, c, seg = 6, glow = 0, sway = 0) {
    const rings = pts.map((p, i) => {
      const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
      const a = Math.abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), u = a.cross(d).normalize(), w = d.clone().cross(u);
      const k = i / (pts.length - 1), r = r0 + (r1 - r0) * Math.pow(k, .8);
      return Array.from({ length: seg + 1 }, (_, j) => { const t = j / seg * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); return [p.clone().addScaledVector(n, r), n, k]; });
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++)
      for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]) { const [p, n, k] = rings[a][b]; this.v(p, n, c, glow, sway * k); }
    return this;
  }
  // folded diamond leaf, lit as part of the round clump it belongs to
  leaf(at, dir, size, n, c, glow, sway) {
    const s = V(rnd() - .5, rnd() - .5, rnd() - .5).cross(dir).normalize().multiplyScalar(size * .27);
    const tip = at.clone().addScaledVector(dir, size), mid = at.clone().addScaledVector(dir, size * .45);
    const a = mid.clone().add(s), b = mid.clone().sub(s);
    for (const q of [at, a, tip, at, tip, b]) this.v(q, n, c, glow, sway);
  }
  clump(ctr, r, squash, count, cols, size, glow, sway) {
    for (let i = 0; i < count; i++) {
      const n = V(rr(-1, 1), rr(-.75, 1), rr(-1, 1)).normalize(), k = Math.pow(rnd(), .35);
      const at = ctr.clone().add(V(n.x * r * k, n.y * r * squash * k, n.z * r * k));
      const c = cols[0].clone().lerp(cols[1], Math.min(1, Math.max(0, .5 + n.y * .5 * k + rr(-.2, .2))));
      const dir = V(n.x + rr(-.7, .7), n.y * .5 + rr(-.6, .4), n.z + rr(-.7, .7)).normalize();
      this.leaf(at, dir, size * rr(.7, 1.3), n.clone().add(V(0, .35, 0)).normalize(), c, glow * rr(.2, 1), sway);
    }
  }
  lathe(prof, seg, c0, c1, glow = 0, at = V(0, 0, 0)) {
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < seg; j++) {
      const q = (a, b) => { const [r, y] = prof[a], t = b / seg * Math.PI * 2; const A = prof[Math.max(a - 1, 0)], B = prof[Math.min(a + 1, prof.length - 1)];
        const dr = B[0] - A[0], dy = B[1] - A[1], n = V(Math.cos(t) * dy, -dr, Math.sin(t) * dy).normalize();
        this.v(V(Math.cos(t) * r, y, Math.sin(t) * r).add(at), n, c0.clone().lerp(c1, a / (prof.length - 1)), glow); };
      for (const [a, b] of [[i, j], [i + 1, j], [i, j + 1], [i, j + 1], [i + 1, j], [i + 1, j + 1]]) q(a, b);
    }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aE', new THREE.Float32BufferAttribute(this.e, 2));
    return g;
  }
}

const BARK = C('#6b4a3a'), PALE = C('#c9bda6');
const Flora = {
  broad(cols, bark, k, glow = 0) {
    const b = new Build(), top = V(rr(-.4, .4), 5, rr(-.4, .4));
    b.tube([V(0, -.6, 0), V(.12, 1.2, 0), V(-.1, 3, .15), top], .46, .2, bark, 7);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + rr(-.3, .3), R = rr(1.7, 2.8), e = V(Math.cos(a) * R, rr(5, 6.9), Math.sin(a) * R);
      b.tube([V(0, rr(2.4, 3.6), 0), V(e.x * .45, e.y * .78, e.z * .45), e], .17, .05, bark, 4);
      b.clump(e, rr(1.5, 2), .72, 170 * k | 0, cols, k < 1 ? .95 : .62, glow, .1);
    }
    b.clump(V(0, 7.3, 0), 2.1, .75, 230 * k | 0, cols, k < 1 ? .95 : .62, glow, .13);
    return b.done();
  },
  pine(k) {
    const b = new Build(), cols = [C('#0f4a44'), C('#3f8f73')];
    b.tube([V(0, -.6, 0), V(0, 5, 0), V(0, 11, 0)], .32, .04, BARK, 6);
    for (let y = 1.8; y < 11; y += .62) {
      const R = (11.3 - y) * .3, n = (10 + R * 9) * k | 0;
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283, q = R * rr(.15, .8), d = V(Math.cos(a), -.42, Math.sin(a)).normalize();
        b.leaf(V(Math.cos(a) * q, y - q * .3 + rr(-.15, .15), Math.sin(a) * q), d, rr(.7, 1.1) * (k < 1 ? 1.3 : 1), V(Math.cos(a), .7, Math.sin(a)).normalize(), cols[0].clone().lerp(cols[1], q / R * rr(.6, 1.2)), 0, .015 * y);
      }
    }
    return b.done();
  },
  // tall parasol tree with glowing hanging threads
  parasol(k) {
    const b = new Build(), teal = C('#5ff2dc'), cap = [C('#0e6f73'), C('#46c7b4')];
    b.tube([V(0, -.6, 0), V(.5, 3, .1), V(.2, 7, -.2), V(0, 11, 0)], .5, .16, PALE, 8);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, R = rr(3, 4.4); b.tube([V(.1, 8.8, 0), V(Math.cos(a) * R * .5, 10.7, Math.sin(a) * R * .5), V(Math.cos(a) * R, 11.1, Math.sin(a) * R)], .12, .03, PALE, 4); }
    for (let i = 0; i < 1000 * k; i++) { const a = rnd() * 6.283, R = 4.8 * Math.sqrt(rnd()), y = 11.7 - R * R * .045 + rr(-.25, .25); b.leaf(V(Math.cos(a) * R, y, Math.sin(a) * R), V(Math.cos(a) + rr(-.5, .5), rr(-.35, .15), Math.sin(a) + rr(-.5, .5)).normalize(), rr(.6, 1), V(Math.cos(a) * R * .13, 1, Math.sin(a) * R * .13).normalize(), cap[0].clone().lerp(cap[1], rnd()), rr(0, .35), .12); }
    for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, R = rr(1.6, 4.6), l = rr(1, 4.2), p = V(Math.cos(a) * R, 11.2 - R * R * .045, Math.sin(a) * R); b.tube([p, p.clone().add(V(.05, -l, 0))], .03, .014, teal, 3, 1.6, .35); b.lathe([[0, -.1], [.075, 0], [0, .1]], 4, teal, teal, 2.4, p.clone().add(V(.05, -l, 0))); }
    return b.done();
  },
  shroom(c0, c1) {
    const b = new Build(), st = C('#d8efe2');
    for (const [x, z, s] of [[0, 0, 1], [.55, .25, .62], [-.35, .5, .45]]) {
      b.tube([V(x, -.2, z), V(x + .05, .5 * s, z), V(x, s, z)], .1 * s, .06 * s, st, 6, .25);
      b.lathe([[.06, 0], [.4, -.03], [.52, .02], [.45, .2], [.26, .34], [0, .4]].map(([r, y]) => [r * s, y * s]), 12, c0, c1, 1.1, V(x, s * .95, z));
    }
    return b.done();
  },
  flower() {
    const b = new Build(), g = C('#3c8a55'), w = C('#ffffff'), y = C('#ffd777');
    b.tube([V(0, -.1, 0), V(.03, .3, 0), V(0, .56, .03)], .013, .01, g, 3, 0, .06);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, d = V(Math.cos(a), .32, Math.sin(a)), s = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.055), o = V(0, .56, .03), t = o.clone().addScaledVector(d, .16), m = o.clone().addScaledVector(d, .09); for (const q of [o, m.clone().add(s), t, o, t, m.clone().sub(s)]) b.v(q, V(0, 1, 0), w, .3, .06); }
    b.lathe([[.035, .56], [.03, .6], [0, .61]], 5, y, y, .5, V(0, 0, .03));
    return b.done();
  },
  tuft() {
    const b = new Build(), lo = C('#2c7046'), hi = C('#8fc85f');
    for (let i = 0; i < 16; i++) { const a = rnd() * 6.283, r = rr(0, .45), o = V(Math.cos(a) * r, -.04, Math.sin(a) * r), s = V(Math.sin(a * 3), 0, Math.cos(a * 3)).multiplyScalar(.028), t = o.clone().add(V(rr(-.18, .18), rr(.35, .75), rr(-.18, .18))), up = V(0, 1, 0); b.v(o.clone().add(s), up, lo); b.v(o.clone().sub(s), up, lo); b.v(t, up, hi, 0, .16); }
    return b.done();
  },
  crystal(c0, c1) {
    const b = new Build();
    for (let i = 0; i < 7; i++) {
      const h = i ? rr(.8, 2.2) : 3.4, r = h * .13, a = i * 1.1, tilt = i ? rr(.2, .55) : .08, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.sin(a) * tilt, a, Math.cos(a) * tilt)); m.setPosition(Math.cos(a) * (i ? .45 : 0), -.3, Math.sin(a) * (i ? .45 : 0));
      const pr = [[r * .8, 0], [r, h * .7], [0, h]];
      for (let s = 0; s < 2; s++) for (let j = 0; j < 6; j++) {
        const q = (k, jj) => V(Math.cos(jj * 1.0472) * pr[k][0], pr[k][1], Math.sin(jj * 1.0472) * pr[k][0]).applyMatrix4(m);
        const A = q(s, j), B = q(s, j + 1), D = q(s + 1, j), E = q(s + 1, j + 1), n = D.clone().sub(A).cross(B.clone().sub(A)).normalize();
        const mixc = k => c0.clone().lerp(c1, k / 2);
        for (const [p, k] of [[A, s], [D, s + 1], [B, s], [B, s], [D, s + 1], [E, s + 1]]) b.v(p, n, mixc(k), .25 + .35 * k + (j % 2) * .15);
      }
    }
    return b.done();
  },
  rock() {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, b = new Build(), q = V();
    const f = v => { const s = 1 + .22 * Math.sin(v.x * 3.1 + v.y * 2) + .14 * Math.sin(v.z * 5 + v.x * 4); return V(v.x * s, v.y * s * .68, v.z * s); };
    for (let i = 0; i < p.count; i += 3) { const t = [0, 1, 2].map(k => f(q.fromBufferAttribute(p, i + k))), n = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).normalize(); for (const v of t) b.v(v, n, C('#77827c').lerp(C('#4d7a62'), Math.max(0, n.y) * .6)); }
    return b.done();
  },
  // space manta: wide wings, thin tail, glowing spots
  manta() {
    const b = new Build(), top = C('#1f6673'), tip = C('#ff9a7c'), N = 16, M = 5;
    const P = (i, j, s) => { const u = i / N * 2 - 1, a = Math.abs(u), v = j / M, ch = 1.9 * Math.pow(1 - a, .7) + .08, th = .32 * Math.exp(-a * a * 9) * Math.sin(Math.PI * Math.min(v + .08, 1)); return V(u * 3.4, s * (th + .025), .9 - a * a * -1.1 - 1.2 + (v - .25) * ch * 1.5); };
    for (const s of [1, -1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = Math.abs((i + .5) / N * 2 - 1), c = top.clone().lerp(tip, a * a * a), gl = .3 + a * a * 1.2 + ((i * 7 + j * 3) % 5 ? 0 : .3);
      for (const [x, y] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) b.v(P(i + x, j + y, s), V(0, s, 0), s > 0 ? c : c.clone().lerp(C('#dff5ea'), .4), gl, 1);
    }
    return b.tube([V(0, 0, 1.6), V(0, 0, 3.4), V(0, .1, 5.4)], .1, .01, top, 5, .5).done();
  },
  bird() {
    const b = new Build(), c = C('#f4f7ee');
    for (const s of [1, -1]) for (const q of [V(0, 0, -.25), V(s * .55, 0, -.1), V(0, 0, .25), V(s * .55, 0, -.1), V(s * 1.15, 0, .2), V(0, 0, .25)]) b.v(q, V(0, 1, 0), c, 0, 1);
    return b.done();
  }
};
