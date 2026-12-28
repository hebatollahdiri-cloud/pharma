'use strict';
{
const $ = id => document.getElementById(id);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const TOUCH = matchMedia('(pointer:coarse)').matches, CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const Q = TOUCH ? .5 : 1;                                   // detail level

/* ---------- land ---------- */
const SIZE = 720, N = 256, LAKE = [0, -25], CRATER = [-118, 62], DOME = [104, 28], TOWER = [-46, -158], GROVE = [62, 98];
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), f), mix(hash(i, j + 1), hash(i + 1, j + 1), f), g); };
const fbm = (x, y, o = 5) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); [x, y] = [x * 1.6 - y * 1.2 + 5, x * 1.2 + y * 1.6 + 9]; a *= .5; } return s; };
const flat = (h, x, z, c, r0, r1, to) => mix(to, h, step(r0, r1, Math.hypot(x - c[0], z - c[1])));
function land(x, z) {
  let h = 3 + (fbm(x * .011 + 40, z * .011 + 7) - .38) * 26 + (fbm(x * .05, z * .05, 3) - .4) * 2.4;
  const far = Math.hypot(x, z), m = step(185, 330, far);
  h = Math.max(h, 1.6 + noise(x * .04, z * .04)) + m * (22 + Math.pow(fbm(x * .013 + 3, z * .013), 1.6) * 190);
  h = flat(h, x, z, DOME, 17, 34, 5); h = flat(h, x, z, TOWER, 15, 40, 7); h = flat(h, x, z, GROVE, 22, 50, 4);
  const c = Math.hypot(x - CRATER[0], z - CRATER[1]);
  h = mix(2.2 + c * c * .004, h, step(24, 44, c)) + 5.5 * Math.exp(-Math.pow((c - 31) / 6, 2));
  const a = Math.atan2(z - LAKE[1], x - LAKE[0]), R = 66 + 11 * Math.sin(a * 2 + 1) + 7 * Math.sin(a * 5) + 3 * Math.sin(a * 9);
  const d = Math.hypot(x - LAKE[0], z - LAKE[1]) - R;
  return d < 0 ? mix(.25, -8, step(0, -38, d)) : mix(.25, h, step(-6, 30, d));
}
const HT = new Float32Array((N + 1) ** 2);
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) HT[j * (N + 1) + i] = land((i / N - .5) * SIZE, (j / N - .5) * SIZE);
function H(x, z) {
  const u = clamp((x / SIZE + .5) * N, 0, N - .001), v = clamp((z / SIZE + .5) * N, 0, N - .001), i = u | 0, j = v | 0, f = u - i, g = v - j, w = N + 1;
  return mix(mix(HT[j * w + i], HT[j * w + i + 1], f), mix(HT[(j + 1) * w + i], HT[(j + 1) * w + i + 1], f), g);
}
const slope = (x, z) => Math.hypot(H(x + 2, z) - H(x - 2, z), H(x, z + 2) - H(x, z - 2)) / 4;

/* ---------- floating islands ---------- */
const ISLES = [[-34, 40, -62, 17], [-6, 66, -82, 13], [-84, 62, -18, 14], [92, 48, -96, 19], [-70, 88, -128, 11], [128, 70, 84, 15]].map(([x, y, z, r], k) => ({ x, y, z, r, k }));
const isleR = (s, a) => s.r * (1 + .13 * Math.sin(a * 3 + s.k) + .08 * Math.sin(a * 5 + s.k * 2));
const isleTop = (s, x, z) => { const dx = x - s.x, dz = z - s.z, q = Math.hypot(dx, dz) / isleR(s, Math.atan2(dz, dx)); return q > 1 ? -1e9 : s.y + 1.8 * (1 - q * q) + noise(x * .2, z * .2) * .5 * (1 - q); };
const ground = (x, z, y) => { let g = H(x, z); for (const s of ISLES) { const t = isleTop(s, x, z); if (y > t - 1.6) g = Math.max(g, t); } return g; };

/* ---------- renderer ---------- */
let R;
try { R = new THREE.WebGLRenderer({ canvas: $('view'), antialias: !TOUCH, powerPreference: 'high-performance' }); }
catch (e) { $('enter').textContent = 'المتصفح ما بيدعم WebGL'; throw e; }
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
let ratio = Math.min(devicePixelRatio || 1, TOUCH ? 1.25 : 1.5);
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, .002);
const cam = new THREE.PerspectiveCamera(68, 1, .1, 3000); cam.rotation.order = 'YXZ';
const resize = () => { R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 78 : 66; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const sunL = new THREE.DirectionalLight(0xffffff, 3); sunL.castShadow = true;
sunL.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
Object.assign(sunL.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 320 }); sunL.shadow.bias = -.0006; sunL.shadow.normalBias = .12;
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(sunL, sunL.target, hemi);

const half = new Uint16Array(HT.length); HT.forEach((h, i) => { half[i] = THREE.DataUtils.toHalfFloat(h); });
const hTex = new THREE.DataTexture(half, N + 1, N + 1, THREE.RedFormat, THREE.HalfFloatType); hTex.minFilter = hTex.magFilter = THREE.LinearFilter; hTex.needsUpdate = true;
const u = v => ({ value: v }), v3 = () => u(V(0, 0, 0));
const U = { uSun: v3(), uZen: v3(), uHor: v3(), uGlow: v3(), uFogC: v3(), uCloudL: v3(), uCloudD: v3(), uTime: u(0), uNight: u(0), uCloud: u(.2), uAurora: u(0), uFlash: u(0), uBow: u(0), uHaze: u(.12),
  uH: u(hTex), uSize: u(SIZE), uGrid: u(N), uRain: u(0), uWind: u(.3), uFogD: u(.002), uLight: u(1), uSnow: u(0), uWet: u(0), uCam: v3() };

/* ---------- materials ---------- */
const HEAD = 'uniform float uTime,uWind,uSnow,uNight,uWet;varying vec3 vWN,vWP;varying float vGl;';
function plant(opt = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aE;' + HEAD)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip=vec3(0.);mat3 iMx=mat3(1.);
        #ifdef USE_INSTANCING
          ip=instanceMatrix[3].xyz;iMx=mat3(instanceMatrix);
        #endif
        vGl=aE.x;vWN=normalize(iMx*normal);
        ${opt.flap ? `transformed.y+=sin(uTime*${opt.flap.toFixed(1)}+ip.x*3.-abs(position.x)*${opt.flap > 5 ? '.6' : '.9'})*abs(position.x)*${opt.flap > 5 ? '.55' : '.3'};`
          : `float w=(.25+uWind)*aE.y;transformed.x+=w*(sin(uTime*1.4+ip.x*.13+ip.z*.1)+.4*sin(uTime*4.+position.x*3.+position.y*2.));transformed.z+=w*.7*cos(uTime*1.1+ip.z*.15+position.y);`}
        vWP=iMx*transformed+ip;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${opt.flap ? '' : 'diffuseColor.rgb*=1.-.3*uWet;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.9,.96),uSnow*smoothstep(.25,.75,vWN.y)*(1.-min(vGl,1.)*.6));'}`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + (opt.flap ? '' : 'normal=normalize(vNormal);'))
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor*vGl*(.1+.62*uNight);');
  };
  m.customProgramCacheKey = () => 'plant' + (opt.flap || 0);
  return m;
}
const leafMat = plant();

/* ---------- ground mesh ---------- */
{
  const g = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) p.setY(i, HT[i]);
  g.computeVertexNormals();
  const nr = g.attributes.normal, sand = C('#d9c49a'), bed = C('#4f7a70'), g1 = C('#2f7350'), g2 = C('#6fae5c'), rock = C('#7d8480'), peak = C('#dfeaea'), moss = C('#4a9484');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * .06 + 9, z * .06), c = g1.clone().lerp(g2, n);
    c.lerp(moss, step(.5, .8, noise(x * .025, z * .025 + 30)) * .7);
    c.lerp(sand, step(1.3, .5, y + n * .5)); c.lerp(bed, step(-.3, -3, y));
    c.lerp(rock, Math.max(step(.86, .7, nr.getY(i)), step(38, 60, y + n * 10))); c.lerp(peak, step(62, 80, y + n * 14));
    c.lerp(C('#3b5d68'), step(26, 14, Math.hypot(x - CRATER[0], z - CRATER[1])) * .85);
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;vWN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vP,vWN;uniform float uSnow,uWet,uTime,uNight;
      float hq(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float nq(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hq(i),hq(i+vec2(1,0)),f.x),mix(hq(i+vec2(0,1)),hq(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float a=nq(vP.xz*2.3+vP.y),b=nq(vP.xz*9.+vP.y*3.),c=nq(vP.xz*.35+vP.y*.2);
      diffuseColor.rgb*=.62+.3*a+.25*b+.25*c;
      diffuseColor.rgb*=1.-.38*uWet;
      float sn=smoothstep(.55,.85,vWN.y)*smoothstep(.0,.6,vP.y)*smoothstep(1.-uSnow*1.25,1.25-uSnow*1.25,.55*c+.3*a+.15*b);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.88,.95)*(.93+.1*b),sn);
      // light ripples under shallow water
      if(vP.y<0.){float k=abs(nq(vP.xz*1.1+uTime*.4)-nq(vP.xz*1.3-uTime*.35));diffuseColor.rgb*=1.+.9*smoothstep(.12,.0,k)*smoothstep(-6.,-.2,vP.y)*(1.-uNight);}`);
  };
  const t = new THREE.Mesh(g, m); t.receiveShadow = true; scene.add(t);

  // island bodies share the ground material
  for (const s of ISLES) {
    const b = new Build(), seg = 44, top = [], und = [];
    for (let i = 0; i <= 7; i++) top.push(Array.from({ length: seg + 1 }, (_, j) => { const a = j % seg / seg * 6.28318, r = isleR(s, a) * i / 7 * .995; const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; return V(x, isleTop(s, x, z), z); }));
    for (let i = 0; i <= 9; i++) { const k = i / 9; und.push(Array.from({ length: seg + 1 }, (_, j) => { const a = j % seg / seg * 6.28318, w = noise(Math.cos(a) * 2.4 + s.k * 9, Math.sin(a) * 2.4 + k * 5) - .5, r = isleR(s, a) * .995 * Math.pow(1 - k, .75) * (1 + w * .75 * Math.sin(k * 3.14)); return V(s.x + Math.cos(a) * r, isleTop(s, s.x + Math.cos(a) * isleR(s, a) * .99, s.z + Math.sin(a) * isleR(s, a) * .99) - k * s.r * 1.25 - (i > 0 && i < 9 ? w * 3.5 : 0), s.z + Math.sin(a) * r); })); }
    const skin = (rows, up, col) => { for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) for (const t of [[[i, j], [i, j + 1], [i + 1, j]], [[i, j + 1], [i + 1, j + 1], [i + 1, j]]]) {
      const q = t.map(([a, c]) => rows[a][c]); if (up) q.reverse(); const n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])); if (n.lengthSq() < 1e-9) continue; n.normalize();
      for (const v of q) b.v(v, up ? V(n.x, n.y, n.z) : n, col(v, i / rows.length)); } };
    top.reverse(); skin(top, false, v => g1.clone().lerp(g2, noise(v.x * .2, v.z * .2)));
    if (b.n[1] < 0) { for (let i = 0; i < b.n.length; i++) b.n[i] *= -1; for (let i = 0; i < b.p.length; i += 9) for (let k = 0; k < 3; k++) [b.p[i + k], b.p[i + 6 + k]] = [b.p[i + 6 + k], b.p[i + k]]; }
    skin(und, false, (v, k) => C('#8a7a6c').lerp(C('#4c6a72'), k).lerp(g1, step(.12, 0, k)));
    const mesh = new THREE.Mesh(b.done(), m); mesh.receiveShadow = true; m.side = THREE.DoubleSide; scene.add(mesh);
  }
}

/* ---------- grass: one patch that follows the walker ---------- */
{
  const count = 62000 * (TOUCH ? .38 : 1) | 0, RAD = 40, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -.7, .5, 0, .7, .5, 0, 0, 1, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0, 1, 0]).flat(), 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const a = new Float32Array(count * 4); for (let i = 0; i < count; i++) a.set([rnd() * 2 * RAD, rnd() * 2 * RAD, rnd(), rnd()], i * 4);
  g.setAttribute('aG', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = count;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aG;uniform vec3 uCam;uniform sampler2D uH;uniform float uSize,uGrid,uTime,uWind;varying vec3 vC;varying float vT;
      float gh(vec2 p){return texture2D(uH,((p/uSize+.5)*uGrid+.5)/(uGrid+1.)).r;}`)
      .replace('#include <begin_vertex>', `
      vec2 c=mod(aG.xy-uCam.xz,${(RAD * 2).toFixed(1)})-${RAD.toFixed(1)}+uCam.xz;float y=gh(c);
      float sl=length(vec2(gh(c+vec2(1.5,0.))-y,gh(c+vec2(0.,1.5))-y));
      float pt=sin(c.x*.13+sin(c.y*.09)*2.)*sin(c.y*.11+1.);
      float k=(.45+.55*aG.z)*(.8+.35*pt)*smoothstep(${RAD.toFixed(1)},${(RAD * .65).toFixed(1)},distance(c,uCam.xz))*smoothstep(.75,1.5,y)*smoothstep(1.5,.9,sl)*smoothstep(44.,36.,y);
      k*=smoothstep(20.,26.,distance(c,vec2(${CRATER})))*smoothstep(13.,14.,distance(c,vec2(${TOWER})));
      float t=position.y,an=aG.w*6.283;vec2 d=vec2(cos(an),sin(an));
      float wv=sin(uTime*1.7+c.x*.22+c.y*.16)*.5+sin(uTime*3.3+c.x*.6)*.22;
      vec2 bd=(d.yx*.25*(aG.z-.3)+vec2(.55,.35)*(wv+.4)*(.18+uWind))*t*t;
      vec3 transformed=vec3(c.x+d.x*position.x*.028+bd.x*k,y-.03+t*k*(.82-.25*length(bd)),c.y+d.y*position.x*.028+bd.y*k);
      vT=t;vC=mix(vec3(.045,.17,.085),mix(vec3(.24,.46,.13),vec3(.16,.47,.33),smoothstep(-.4,.7,pt)),t)*(.75+.5*aG.w);
      vC=mix(vC,vec3(.7,.5,.32),step(.965,aG.z)*t);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;varying float vT;uniform float uSnow,uWet;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vC*(1.-.25*uWet),vec3(.8,.88,.95),uSnow*(.45+.5*vT));')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = !TOUCH; scene.add(mesh);
}

/* ---------- planting ---------- */
const trunks = [];
function scatter(geo, spots, shadow = true, tint) {
  const m = new THREE.InstancedMesh(geo, leafMat, spots.length), o = new THREE.Object3D();
  spots.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(s.tx || 0, rnd() * 6.283, s.tz || 0); o.scale.set(s.s, s.s * rr(.9, 1.12), s.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (tint) m.setColorAt(i, C(tint[rnd() * tint.length | 0])); if (s.t) trunks.push([s.x, s.z, s.t * s.s, s.y]); });
  m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m;
}
function spots(n, area, ok, s0, s1, t = 0, sink = 0) {
  const out = [];
  for (let k = 0; k < n * 30 && out.length < n; k++) {
    const [x, z] = area(), y = H(x, z);
    if (y < 1.1 || slope(x, z) > .75 || !ok(x, z, y)) continue;
    if (t && (Math.hypot(x - DOME[0], z - DOME[1]) < 21 || Math.hypot(x - TOWER[0], z - TOWER[1]) < 17 || (!ok.pit && Math.hypot(x - CRATER[0], z - CRATER[1]) < 25) || Math.hypot(x - 9, z - 62) < 9 || (z < 66 && z > 0 && x > -12 - (62 - z) * .5 && x < 26 + (62 - z) * .9) || out.some(o => Math.hypot(o.x - x, o.z - z) < 3.6))) continue;
    out.push({ x, y: y - sink, z, s: rr(s0, s1), t });
  }
  return out;
}
const wide = () => { const a = rnd() * 6.283, r = 235 * Math.sqrt(rnd()); return [Math.cos(a) * r, Math.sin(a) * r]; };
const near = (c, r) => () => { const a = rnd() * 6.283, q = r * Math.sqrt(rnd()); return [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q]; };
const pit = Object.assign(() => true, { pit: true });
const wood = (x, z) => noise(x * .022 + 60, z * .022);
const onIsle = (n, s0, s1, t = 0, k = .75) => ISLES.flatMap(s => Array.from({ length: n }, () => { const a = rnd() * 6.283, r = s.r * k * Math.sqrt(rnd()), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; return { x, y: isleTop(s, x, z) - .05, z, s: rr(s0, s1), t }; }));
const K = TOUCH ? .45 : 1, lots = n => n * (TOUCH ? .6 : 1) | 0;
scatter(Flora.broad([C('#1f6b45'), C('#8ccf5e')], BARK, K), [...spots(lots(95), wide, (x, z) => wood(x, z) > .48, .8, 1.45, .5), ...onIsle(2, .5, .8, .5)]);
scatter(Flora.broad([C('#d9587a'), C('#ffc4b8')], C('#54414a'), K, .1), [...spots(lots(46), near(LAKE, 125), (x, z, y) => y < 12, .7, 1.15, .5), ...onIsle(1, .5, .75, .5)]);
scatter(Flora.pine(K), spots(lots(120), wide, (x, z, y) => wood(x, z) < .5 && y > 5, .8, 1.7, .4));
scatter(Flora.parasol(K), [...spots(lots(30), near(GROVE, 46), () => true, .8, 1.35, .5), ...spots(lots(16), wide, () => true, .8, 1.3, .5), { x: DOME[0], y: 4.9, z: DOME[1], s: .95, t: .5 }]);
const damp = (x, z) => noise(x * .05, z * .05 + 80) > .5;
scatter(Flora.shroom(C('#27b7a6'), C('#8bffe0')), [...spots(lots(230), near(GROVE, 50), () => true, .5, 1.5), ...spots(lots(150), wide, damp, .5, 1.3), ...near5(34), ...onIsle(4, .5, 1)], false);
scatter(Flora.shroom(C('#ff7f66'), C('#ffd3a8')), [...spots(lots(120), near(GROVE, 50), damp, .4, 1.1), ...spots(lots(90), wide, damp, .4, 1)], false);
function near5(n) { return Array.from({ length: n }, () => { const [x, z] = near(DOME, 13)(); return { x, y: H(x, z), z, s: rr(.5, 1.6) }; }); }
scatter(Flora.flower(), [...spots(lots(1500), near([9, 62], 48), damp, .8, 1.7), ...spots(lots(1900), near(LAKE, 150), damp, .8, 1.8), ...onIsle(36, .8, 1.5, 0, .85)], false, ['#ffffff', '#ff9d8a', '#ffd06b', '#8fe8e0', '#ff7aa0']);
scatter(Flora.tuft(), onIsle(lots(420), .7, 1.4, 0, .97), false);
scatter(Flora.crystal(C('#0f8f95'), C('#a8fff0')), [...spots(26, near(CRATER, 23), pit, .5, 2.1, .7), ...onIsle(1, .5, .9)]);
scatter(Flora.crystal(C('#e0553f'), C('#ffd0a0')), [...spots(18, near(CRATER, 24), pit, .4, 1.6, .7), ...spots(12, wide, () => true, .4, .9, .7)]);
scatter(Flora.rock(), [...spots(lots(120), wide, () => true, .4, 1.9, .9, .2), ...Array.from({ length: 40 }, () => { const a = rnd() * 6.283; let r = 40; while (H(LAKE[0] + Math.cos(a) * r, LAKE[1] + Math.sin(a) * r) < -.5 && r < 110) r++; const x = LAKE[0] + Math.cos(a) * r, z = LAKE[1] + Math.sin(a) * r; return { x, y: H(x, z) - .1, z, s: rr(.4, 1.5), t: .9 }; })]);

/* ---------- things people built ---------- */
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffffff80'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const glow = (col, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.scale.setScalar(s); scene.add(m); return m; };
const pods = [];
{ // space elevator
  const b = new Build(), w = C('#f3f6ee'), lt = C('#ffb58a'), at = V(TOWER[0], 6.5, TOWER[1]);
  b.lathe([[13, 0], [13, .9], [11.5, 1.1], [7, 1.6], [4.4, 5], [3, 13], [2.2, 26], [1.7, 44], [1.9, 58], [4.2, 62], [4.4, 63.5], [2, 66], [.6, 74], [.25, 90]], 40, w, w, 0, at);
  for (const [r, y] of [[13.05, .5], [3.1, 13], [2.25, 26], [1.8, 44], [4.45, 62.8]]) b.lathe([[r, y - .16], [r + .1, y], [r, y + .16]], 40, lt, lt, 2.4, at);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.tube([V(Math.cos(a) * 11, .5, Math.sin(a) * 11).add(at), V(Math.cos(a) * 7.5, 9, Math.sin(a) * 7.5).add(at), V(Math.cos(a) * 2.6, 20, Math.sin(a) * 2.6).add(at)], .55, .2, w, 6); }
  const t = new THREE.Mesh(b.done(), leafMat); t.castShadow = t.receiveShadow = true; scene.add(t);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1900, 6), new THREE.MeshBasicMaterial({ color: '#eaf5ee', fog: false, transparent: true, opacity: .65 })); cable.position.set(TOWER[0], 1010, TOWER[1]); scene.add(cable);
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 2.4, 6, 14), new THREE.MeshLambertMaterial({ color: '#f6f3e6', emissive: '#ff9a6a', emissiveIntensity: .35 })); scene.add(m); pods.push({ m, g: glow('#ffb080', 12), k: i / 4 }); }
}
{ // glass dome
  const ico = new THREE.IcosahedronGeometry(16.5, 3), e = new THREE.EdgesGeometry(ico, .5).attributes.position, rods = [], o = new THREE.Object3D(), a = V(), b = V();
  for (let i = 0; i < e.count; i += 2) { a.fromBufferAttribute(e, i); b.fromBufferAttribute(e, i + 1); if (Math.max(a.y, b.y) < -.5 || (a.z > 12.5 && Math.min(a.y, b.y) < 4 && Math.abs(a.x) < 5)) continue; o.position.copy(a).add(b).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); o.scale.set(1, a.distanceTo(b), 1); o.updateMatrix(); rods.push(o.matrix.clone()); }
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.055, .055, 1, 5), new THREE.MeshLambertMaterial({ color: '#f4f7ee' }), rods.length); rods.forEach((r, i) => m.setMatrixAt(i, r)); m.position.set(DOME[0], 5, DOME[1]); m.castShadow = true; scene.add(m);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(16.4, 48, 24, 0, 6.2832, 0, 1.6), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n,w;void main(){n=normal;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: 'uniform vec3 uHor,uGlow,uSun;varying vec3 n,w;void main(){vec3 v=normalize(w-cameraPosition),k=normalize(n);float f=pow(1.-abs(dot(v,k)),3.);float s=pow(max(dot(reflect(v,k),uSun),0.),120.);gl_FragColor=vec4(mix(uHor,vec3(1.),.35)+s*uGlow,.05+.55*f+s*.7);}' }));
  glass.position.copy(m.position); glass.renderOrder = 6; scene.add(glass);
}

/* ---------- waterfalls ---------- */
{
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 q;varying vec3 w;uniform float uTime,uWind;void main(){q=uv;vec3 p=position;float d=1.-uv.y;p.xz*=1.+d*.7;p.x+=sin(uTime*.6+p.y*.05)*d*d*uWind*5.;vec4 a=modelMatrix*vec4(p,1.);w=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}',
    fragmentShader: `uniform float uTime,uLight,uFogD,uNight;uniform vec3 uFogC;varying vec2 q;varying vec3 w;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float d=1.-q.y,s=n(vec2(q.x*13.,q.y*9.+uTime*2.2))*.6+n(vec2(q.x*34.,q.y*22.+uTime*4.))*.4;float a=smoothstep(.12+d*.35,.75,s+.25)*smoothstep(0.,.18,q.x)*smoothstep(1.,.82,q.x)*smoothstep(1.,.55,d);
      vec3 c=mix(vec3(.25,.6,.68),vec3(.93,1.,.99),mix(.25+.35*s,1.,uLight))+uNight*vec3(0.,.12,.12);float f=exp(-pow(distance(w,cameraPosition)*uFogD,2.));gl_FragColor=vec4(mix(uFogC,c,f),a*.85);}` });
  for (const [k, a] of [[0, .9], [1, 2.2], [2, .4], [3, 2.3]]) {
    const s = ISLES[k], r = isleR(s, a), L = s.y * .92, g = new THREE.CylinderGeometry(2.4, 2.4, L, 14, 24, true, -1.1, 2.2); g.translate(0, -L / 2, -1.6);
    const m = new THREE.Mesh(g, mat); m.position.set(s.x + Math.cos(a) * r, isleTop(s, s.x + Math.cos(a) * r * .98, s.z + Math.sin(a) * r * .98) + .1, s.z + Math.sin(a) * r); m.rotation.y = Math.PI / 2 - a; m.renderOrder = 5; m.frustumCulled = false; scene.add(m);
  }
}

/* ---------- creatures ---------- */
const flapM = plant({ flap: 1.5 }), birdM = plant({ flap: 9 });
const mantas = [[2.6, 0, -70, 80, 46, 30], [1.7, 2, -40, 60, 60, 44], [3.4, 4, -60, 120, 30, 66], [1.5, 1, 40, 60, 50, 26], [2.1, 5, -10, 100, 80, 52]].map(([s, ph, z, ax, az, y]) => { const m = new THREE.Mesh(Flora.manta(), flapM); m.scale.setScalar(s); scene.add(m); return { m, ph, z, ax, az, y }; });
const birds = new THREE.InstancedMesh(Flora.bird(), birdM, 36); birds.frustumCulled = false; scene.add(birds);
const birdO = Array.from({ length: 36 }, (_, i) => ({ f: i % 3, a: rr(-6, 6), b: rr(-2.5, 2.5), c: rr(-7, 7) }));
const path = (m, t) => V(Math.sin(t * .05 + m.ph) * m.ax, m.y + Math.sin(t * .13 + m.ph) * 7, m.z + Math.cos(t * .061 + m.ph * 2) * m.az);

/* ---------- sky and lake ---------- */
const def = `#define OCT ${TOUCH ? 4 : 5}\n#define AUR ${TOUCH ? 6 : 12}\n`, defW = '#define OCT 3\n#define AUR 4\n';
const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VERT, fragmentShader: def + SKY_FRAG, side: THREE.BackSide, depthWrite: false }));
dome.renderOrder = 1; dome.frustumCulled = false; scene.add(dome);
const lake = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2).translate(LAKE[0], 0, LAKE[1]), new THREE.ShaderMaterial({ uniforms: U, vertexShader: WATER_VERT, fragmentShader: defW + WATER_FRAG, transparent: true, side: THREE.DoubleSide }));
lake.renderOrder = 3; lake.frustumCulled = false; scene.add(lake);

/* ---------- falling and floating particles ---------- */
const wrapV = (S, body) => `attribute vec4 aR;uniform vec3 uCam;uniform float uTime,uWind,uAmt,uPx;varying float vA;varying vec4 vR;
  void main(){vR=aR;vec3 p=aR.xyz*${S};float t=uTime;${body}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);`;
function cloud(count, verts, S, body, tail, frag, add, lines) {
  const a = new Float32Array(count * verts * 4), g = new THREE.BufferGeometry(), e = new Float32Array(count * verts * 3);
  for (let i = 0; i < count; i++) { const r = [rnd(), rnd(), rnd(), rnd()]; for (let k = 0; k < verts; k++) { a.set(r, (i * verts + k) * 4); e[(i * verts + k) * 3] = k; } }
  g.setAttribute('position', new THREE.BufferAttribute(e, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uAmt: u(0), uPx: u(1) }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: wrapV(S, body) + tail + '}', fragmentShader: `varying float vA;varying vec4 vR;uniform float uLight,uTime;uniform vec3 uFogC;void main(){${frag}}` });
  const o = new (lines ? THREE.LineSegments : THREE.Points)(g, m); o.frustumCulled = false; o.renderOrder = 7; scene.add(o); return o;
}
const box = (S, sy) => `p=mod(p-uCam+${S / 2}.,vec3(${S}.))-${S / 2}.+uCam;`;
const rain = cloud(9000 * Q | 0, 2, '44.', `p.y-=t*(24.+aR.w*8.);p.x+=t*uWind*7.;${box(44)}p+=position.x*vec3(-uWind*.22,.85,0.);`, 'vA=step(aR.w,uAmt)*(1.-position.x*.8);', 'if(vA<.01)discard;gl_FragColor=vec4(mix(uFogC,vec3(.85,.97,1.),.6),vA*.42);', false, true);
const snow = cloud(9000 * Q | 0, 1, '40.', `p.y-=t*(1.3+aR.w*1.2);p.x+=t*uWind*2.5+sin(t*.8+aR.w*40.)*.6;p.z+=cos(t*.6+aR.w*30.)*.6;${box(40)}`, 'vA=step(aR.w,uAmt);gl_PointSize=uPx*(.05+.06*aR.x)/max(gl_Position.w,.4);', 'float l=length(gl_PointCoord-.5);if(vA<.01||l>.5)discard;gl_FragColor=vec4(mix(uFogC,vec3(1.),.35+.65*uLight),smoothstep(.5,.15,l)*.9);');
const flies = cloud(900 * Q | 0, 1, '56.', `p+=vec3(sin(t*.5+aR.w*50.),sin(t*.7+aR.w*70.),cos(t*.4+aR.w*60.))*1.6;p.xz=mod(p.xz-uCam.xz+28.,vec2(56.))-28.+uCam.xz;p.y=max(0.,uCam.y-1.)+aR.y*7.-1.;`, 'vA=uAmt*(.25+.75*pow(.5+.5*sin(t*(1.+aR.w*2.)+aR.x*90.),3.));gl_PointSize=uPx*.16/max(gl_Position.w,.6);', 'float l=length(gl_PointCoord-.5);if(l>.5)discard;float g=smoothstep(.5,0.,l);gl_FragColor=vec4(mix(vec3(.45,1.,.8),vec3(1.,.75,.45),step(.6,vR.w))*g*g*vA*1.6,1.);', true);

const meteors = Array.from({ length: 9 }, () => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -1, 1, 0, -1, -1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([1, .5, 0, 1, 0, 0], 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { k: u(0) }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float k;void main(){float a=pow(q.x,3.);gl_FragColor=vec4(mix(vec3(.3,.9,.85),vec3(1.,.9,.75),a)*a*k*1.5,1.);}' }));
  m.visible = false; m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return { m, t: 9, life: 1, p: V(), d: V() };
});
const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#e6fff8', fog: false, side: THREE.DoubleSide, transparent: true })); bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt);
function strike() {
  const a = rnd() * 6.283, r = rr(110, 210), b = new Build(), w = C('#ffffff'), run = (p, y1, wd) => { const pts = [p]; let q = p.clone(); while (q.y > y1) { q = q.clone().add(V(rr(-9, 9), -rr(7, 14), rr(-9, 9))); pts.push(q); if (wd > .5 && rnd() < .25) run(q, q.y - 35, wd * .4); } b.tube(pts, wd, wd * .5, w, 3); };
  run(V(cam.position.x + Math.cos(a) * r, 170, cam.position.z + Math.sin(a) * r), 4, .8);
  bolt.geometry.dispose(); bolt.geometry = b.done(); bolt.visible = true; S.flash = CALM ? .25 : .85; Sound.thunder(r / 160);
}

/* ---------- weather and time ---------- */
//          name          temp  cloud rain snow fog    wind aur met storm haze
const WX = { clear:  ['صافي', 24, .22, 0, 0, .0016, .25, 0, 0, 0, .13], clouds: ['غيوم', 19, .62, 0, 0, .0022, .45, 0, 0, 0, .2],
  rain:   ['مطر', 14, .88, .65, 0, .005, .6, 0, 0, 0, .42], storm:  ['عاصفة رعدية', 11, 1, 1, 0, .0065, 1.25, 0, 0, 1, .5],
  fog:    ['ضباب', 12, .5, 0, 0, .021, .12, 0, 0, 0, 1.1], snow:   ['ثلج', -3, .82, 0, .9, .007, .35, 0, 0, 0, .55],
  aurora: ['شفق قطبي', 4, .1, 0, 0, .0016, .2, 1, .12, 0, .1], meteor: ['زخّة شهب', 16, .06, 0, 0, .0014, .2, 0, 1, 0, .09] };
const KEYS = ['temp', 'cloud', 'rain', 'snow', 'fog', 'wind', 'aurora', 'meteor', 'storm', 'haze'];
const target = k => Object.fromEntries(KEYS.map((n, i) => [n, WX[k][i + 1]]));
const S = { time: 17.35, goal: null, wx: 'clear', w: target('clear'), auto: true, flow: true, next: 70, cover: 0, wet: 0, flash: 0, t: 0, x: 9, y: 0, z: 62, yaw: -.27, pitch: .14, vy: 0, vx: 0, vz: 0, on: false };
const PAL = { // night, dusk, day
  zen: ['#04182a', '#2c6187', '#2b8fc6'], hor: ['#124652', '#ffa383', '#c3ebea'], glow: ['#1d6068', '#ffcb80', '#fff2cf'],
  cl: ['#3a6470', '#ffc4a6', '#ffffff'], cd: ['#0c2733', '#7d6f8c', '#a3c3cf'], sun: ['#8fd6dc', '#ffb27a', '#fff1d6'], sky: ['#2f7484', '#c7b3bf', '#bfe6f2'], gnd: ['#0f3032', '#6d6a55', '#6f8f5e'] };
for (const k in PAL) PAL[k] = PAL[k].map(h => { const n = parseInt(h.slice(1), 16); return V(n >> 16, n >> 8 & 255, n & 255).divideScalar(255); });
const tint = (k, w, out = V()) => out.set(0, 0, 0).addScaledVector(PAL[k][0], w[0]).addScaledVector(PAL[k][1], w[1]).addScaledVector(PAL[k][2], w[2]);
const setRGB = (c, v) => c.setRGB(v.x, v.y, v.z, THREE.SRGBColorSpace);
const PLANET = V(.3336, .4170, -.8455), GREY = V(.42, .53, .56);

function weather(dt) {
  const g = target(S.wx), k = 1 - Math.exp(-dt / 3.2), w = S.w; for (const n of KEYS) w[n] += (g[n] - w[n]) * k;
  S.cover = clamp(S.cover + dt * (w.snow > .3 ? .045 * w.snow : -.03)); S.wet = clamp(S.wet + dt * (w.rain > .2 ? .12 : -.016));
  if (S.goal !== null) { let d = ((S.goal - S.time + 36) % 24) - 12; if (Math.abs(d) < .05) S.goal = null; else S.time += Math.sign(d) * Math.min(Math.abs(d), dt * 2.6); }
  else if (S.flow) S.time += dt * .04;                       // a full day in ten minutes
  S.time = (S.time + 24) % 24;
  if (S.auto && S.on && (S.next -= dt) < 0) { const dark = S.time > 19.5 || S.time < 4.5, o = ['clear', 'clear', 'clouds', 'rain', 'storm', 'fog', 'snow', ...(dark ? ['aurora', 'aurora', 'meteor', 'meteor'] : [])].filter(x => x !== S.wx); setWx(o[Math.random() * o.length | 0]); }

  const a = (S.time - 6) / 12 * Math.PI, sun = U.uSun.value.set(Math.cos(a), Math.sin(a) * .95, -.62).normalize(), y = sun.y;
  const day = step(.06, .42, y), night = step(.02, -.24, y), W = [night, Math.max(0, 1 - day - night), day], light = 1 - night;
  const dull = clamp(w.cloud - .35) * 1.25 * (1 - w.storm * -.15), lum = mix(.13, 1, light), gray = GREY.clone().multiplyScalar(lum * (1 - .38 * w.storm));
  const f = (key, amt) => tint(key, W).lerp(gray, amt);
  U.uZen.value.copy(f('zen', dull * .75)); U.uHor.value.copy(f('hor', dull * .72)); U.uGlow.value.copy(tint('glow', W)).multiplyScalar(1 - dull * .7);
  U.uCloudL.value.copy(f('cl', dull * .5)); U.uCloudD.value.copy(f('cd', dull * .6)).multiplyScalar(1 - .35 * w.storm);
  const fogc = U.uFogC.value.copy(U.uHor.value).lerp(U.uZen.value, .18); fogc.addScalar(S.flash * .16);
  setRGB(scene.fog.color, fogc); scene.fog.density = U.uFogD.value = w.fog;
  U.uNight.value = night; U.uCloud.value = w.cloud; U.uAurora.value = w.aurora; U.uHaze.value = w.haze; U.uFlash.value = S.flash; U.uRain.value = w.rain; U.uWind.value = w.wind; U.uLight.value = clamp(light * (1 - dull * .45) + S.flash * .4); U.uSnow.value = S.cover; U.uWet.value = S.wet;
  U.uBow.value = step(.25, .7, S.wet) * step(.35, .08, w.rain) * step(.02, .12, y) * step(.85, .6, y) * (1 - w.cloud * .5);
  // by day the sun lights the land, by night the planet does
  const sunny = y > -.06; const at = V(Math.round(cam.position.x / 4) * 4, Math.round(cam.position.y / 4) * 4, Math.round(cam.position.z / 4) * 4);
  sunL.position.copy(at).addScaledVector(sunny ? V(sun.x, Math.max(sun.y, .1), sun.z).normalize() : PLANET, 150); sunL.target.position.copy(at);
  sunL.intensity = (sunny ? step(-.05, .16, y) * 3.5 : step(-.07, -.2, y) * .85) * (1 - dull * .82);
  setRGB(sunL.color, sunny ? tint('sun', [0, W[1] + W[0], W[2]]) : PAL.sun[0]); setRGB(hemi.color, tint('sky', W)); setRGB(hemi.groundColor, tint('gnd', W));
  hemi.intensity = mix(2.6, 1.9, light) * (1 - .3 * w.storm) + S.flash * 3 + w.aurora * night * .5;
  S.flash *= Math.exp(-dt * 5); if (S.flash < .04) bolt.visible = false; bolt.material.opacity = clamp(S.flash * 2);
  if (w.storm > .6 && Math.random() < dt * .16) strike();
  rain.material.uniforms.uAmt.value = w.rain; rain.visible = w.rain > .02; snow.material.uniforms.uAmt.value = w.snow; snow.visible = w.snow > .02;
  flies.material.uniforms.uAmt.value = clamp(night + .12) * (1 - w.rain) * (1 - w.snow * .7);
  return { night, light };
}
function setWx(k, byHand) {
  S.wx = k; S.next = rr(55, 95); if (byHand && (k === 'aurora' || k === 'meteor') && S.time > 5 && S.time < 20) S.goal = 22;
  $('wname').textContent = WX[k][0]; for (const b of $('wlist').children) b.setAttribute('aria-pressed', b.dataset.k === k);
}

/* ---------- moving about ---------- */
const key = {}, joy = { id: null, x: 0, y: 0 }, look = { id: null }; let flyHeld = false, hintT;
const PLACES = [['شاطئ البحيرة', 'الكوكب وحلقاته فوق المي', 9, 62, -.27, .14], ['الغابة المضيّة', 'أشجار خيوطها بتضوي بالليل', 42, 104, -1.75, .14], ['فوهة البلورات', 'بلورات نزلت مع نيزك قديم', -98, 66, 1.45, .02], ['القبّة الزجاجية', 'حديقة جوّا قبّة', 104, 53, 0, .12], ['المصعد الفضائي', 'بيطلع من الأرض للحلقة المدارية', -28, -128, .55, .42], ['الجزيرة الطائرة', 'شلال بينزل على البحيرة', -31, -53, 2.75, -.12, 0]];
function hint(t, ms = 5000) { $('hint').textContent = t; $('hint').hidden = false; clearTimeout(hintT); hintT = setTimeout(() => { $('hint').hidden = true; }, ms); }
function go([, , x, z, yaw, pitch, isle]) { $('fade').classList.add('on'); setTimeout(() => { Object.assign(S, { x, z, yaw, pitch, vx: 0, vz: 0, vy: 0, y: isle === undefined ? H(x, z) : isleTop(ISLES[isle], x, z) }); $('fade').classList.remove('on'); }, 360); }
let bob = 0;
function move(dt) {
  let f = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) - joy.y, r = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0) + joy.x;
  const l = Math.hypot(f, r); if (l > 1) { f /= l; r /= l; }
  const up = key.Space || flyHeld, floor = Math.max(ground(S.x, S.z, S.y), -.75), air = S.y > floor + .25, wading = floor < -.2 && !air;
  const sp = (key.ShiftLeft || key.ShiftRight ? 13 : Math.hypot(joy.x, joy.y) > .96 ? 9 : 5.2) * (air ? 1.9 : wading ? .6 : 1), sn = Math.sin(S.yaw), cs = Math.cos(S.yaw), e = 1 - Math.exp(-dt * (air ? 2.5 : 9));
  S.vx += ((-sn * f + cs * r) * sp - S.vx) * e; S.vz += ((-cs * f - sn * r) * sp - S.vz) * e;
  S.vy = up ? Math.min(S.vy + dt * 22, 13) : Math.max(S.vy - dt * 9, -8);  // soft gravity: letting go is a glide
  S.x += S.vx * dt; S.z += S.vz * dt; S.y = Math.min(S.y + S.vy * dt, 150);
  const d = Math.hypot(S.x, S.z); if (d > 270) { S.x *= 270 / d; S.z *= 270 / d; }
  for (const [x, z, t, y] of trunks) { const dx = S.x - x, dz = S.z - z, q = Math.hypot(dx, dz), m = t + .35; if (q < m && q > .001 && S.y > y - 1 && S.y < y + 7 * t / .5) { S.x = x + dx / q * m; S.z = z + dz / q * m; } }
  const g = Math.max(ground(S.x, S.z, S.y), -.75); if (S.y <= g || (!up && !air && S.y < g + .5 && S.vy <= 0)) { S.y = g; S.vy = Math.max(S.vy, 0); }
  const v = Math.hypot(S.vx, S.vz); if (!air && !CALM) bob += dt * v * 1.5;
  cam.position.set(S.x, S.y + 1.7 + (CALM ? 0 : Math.sin(bob) * .045 + (wading ? Math.sin(S.t * 1.5) * .08 : 0)), S.z); cam.rotation.set(S.pitch, S.yaw, 0);
}
const turn = (dx, dy, k) => { S.yaw -= dx * k; S.pitch = clamp(S.pitch - dy * k, -1.45, 1.5); };
const view = $('view');
addEventListener('keydown', e => { if (!S.on || e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.matches?.('input,button') && ['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return; key[e.code] = true; if (/^(Space|Arrow)/.test(e.code)) e.preventDefault(); if (e.code === 'Escape') panel(null); });
addEventListener('keyup', e => { key[e.code] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; flyHeld = false; });
view.addEventListener('contextmenu', e => e.preventDefault());
view.addEventListener('pointerdown', e => {
  if (!S.on) return; panel(null); view.focus({ preventScroll: true }); try { view.setPointerCapture(e.pointerId); } catch (_) {}
  if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && joy.id === null) { Object.assign(joy, { id: e.pointerId, ox: e.clientX, oy: e.clientY }); $('stick').hidden = false; $('stick').style.left = e.clientX + 'px'; $('stick').style.top = e.clientY + 'px'; $('stick').firstChild.style.transform = ''; }
  else if (look.id === null) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
});
view.addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) { let x = (e.clientX - joy.ox) / 50, y = (e.clientY - joy.oy) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; $('stick').firstChild.style.transform = `translate(${x * 40}px,${y * 40}px)`; }
  else if (e.pointerId === look.id) { turn(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'touch' ? .0052 : .0036); look.x = e.clientX; look.y = e.clientY; }
});
const lift = e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; $('stick').hidden = true; } if (e.pointerId === look.id) look.id = null; };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
$('fly').addEventListener('pointerdown', e => { flyHeld = true; try { $('fly').setPointerCapture(e.pointerId); } catch (_) {} });
for (const n of ['pointerup', 'pointercancel']) $('fly').addEventListener(n, () => { flyHeld = false; }); $('fly').addEventListener('contextmenu', e => e.preventDefault());

/* ---------- panels ---------- */
function panel(id) { for (const [p, b] of [['pWeather', 'bWeather'], ['pPlaces', 'bPlaces']]) { const o = p === id && $(p).hidden; $(p).hidden = !o; $(b).setAttribute('aria-expanded', o); } }
for (const k in WX) { const b = document.createElement('button'); b.textContent = WX[k][0]; b.dataset.k = k; b.onclick = () => setWx(k, true); $('wlist').append(b); }
for (const p of PLACES) { const b = document.createElement('button'), s = document.createElement('small'); s.textContent = p[1]; b.append(p[0], s); b.onclick = () => { panel(null); go(p); view.focus(); if (p[6] !== undefined) hint('اقفز عن الحافة، بتنزل على مهلك'); }; $('pPlaces').append(b); }
$('bWeather').onclick = () => panel('pWeather'); $('bPlaces').onclick = () => panel('pPlaces');
$('bSound').onclick = () => { const on = Sound.toggle(); $('bSound').setAttribute('aria-pressed', on); $('bSound').textContent = on ? 'الصوت شغّال' : 'الصوت مطفي'; };
$('auto').onchange = e => { S.auto = e.target.checked; S.next = 20; }; $('flow').onchange = e => { S.flow = e.target.checked; };
$('time').oninput = e => { S.goal = null; S.time = +e.target.value % 24; };
function enter() { S.on = true; $('intro').classList.add('gone'); $('intro').inert = true; setTimeout(() => { $('intro').hidden = true; }, 600); $('hud').hidden = false; $('fly').hidden = !TOUCH; view.focus(); }
$('enter').onclick = () => { Sound.start(); enter(); hint(TOUCH ? 'اضغط مطوّلاً على «طيران» لتطلع للجزر' : 'اضغط Space مطوّلاً لتطير للجزر', 7000); };

/* ---------- loop ---------- */
const clock = new THREE.Clock(), o3 = new THREE.Object3D(); let nth = 0, hudT = 0, slow = 0, frames = 0, span = 0;
function tick(dt) {
  S.t += dt; U.uTime.value = S.t;
  if (S.on) move(dt); else { const a = CALM ? 0 : Math.sin(S.t * .07); cam.position.set(9 + a * 5, H(9, 62) + 2.6, 62); cam.rotation.set(.13, -.27 + a * .1, 0); }
  const L = weather(dt); U.uCam.value.copy(cam.position);
  for (const o of [snow, flies]) o.material.uniforms.uPx.value = R.domElement.height;
  for (const m of mantas) { m.m.position.copy(path(m, S.t)); m.m.lookAt(path(m, S.t - 1)); }
  birdO.forEach((b, i) => { const t = S.t * .1 + b.f * 2.1, r = 48 + b.f * 26; o3.position.set(Math.cos(t) * r + b.a, 22 + b.f * 9 + b.b + Math.sin(S.t * .5 + i) * 1.2, -20 + Math.sin(t) * r + b.c); o3.rotation.set(0, -t, 0); o3.scale.setScalar(L.night > .6 || S.w.storm > .5 ? .001 : .8); o3.updateMatrix(); birds.setMatrixAt(i, o3.matrix); }); birds.instanceMatrix.needsUpdate = true;
  for (const p of pods) { const k = (p.k + S.t * .009) % 1, y = 78 + 620 * k * k; p.m.position.set(TOWER[0], y, TOWER[1]); p.g.position.copy(p.m.position); p.g.material.opacity = .15 + .75 * L.night; }
  for (const m of meteors) {
    m.t += dt; if (m.t > m.life) { m.m.visible = false; if (Math.random() < dt * (S.w.meteor * 1.1 + L.night * .012) * L.night) { const a = rr(-1.5, 1.5) + (S.on ? S.yaw : 0); m.p.set(-Math.sin(a) * 700, rr(330, 620), -Math.cos(a) * 700); m.d.set(rr(-1, 1), -rr(.35, .8), rr(-.4, .4)).normalize(); m.t = 0; m.life = rr(.8, 1.7); m.m.visible = true; } }
    else { const k = m.t / m.life, p = m.p.clone().addScaledVector(m.d, m.t * 330), v = p.clone().normalize(), n = v.clone().cross(m.d).normalize(); m.m.matrixAutoUpdate = false; m.m.matrix.makeBasis(m.d.clone().multiplyScalar(170 * Math.sin(Math.min(1, k * 1.6) * 1.57)), n.multiplyScalar(2.4), v).setPosition(p.add(cam.position)); m.m.material.uniforms.k.value = Math.sin(k * Math.PI) * (1 - S.w.cloud * .7); }
  }
  if ((hudT -= dt) < 0) { hudT = .25; const m = Math.floor(S.time * 12) * 5; $('clock').textContent = String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); $('temp').textContent = '\u2066' + Math.round(S.w.temp - 5 * L.night) + '°\u2069'; if (document.activeElement !== $('time') || S.goal !== null) $('time').value = S.time;
    const h = H(S.x, S.z); if (S.on) Sound.update(S.t, S.w, L.light, step(3.5, .2, h) * step(12, 2, S.y), S.y - h); }
  if (nth++ % 3 === 0) R.shadowMap.needsUpdate = true;      // shadows refresh every third frame
  R.render(scene, cam);
}
function loop() {
  requestAnimationFrame(loop); const raw = clock.getDelta(); tick(Math.min(raw, .05));
  // keep it smooth: lower or raise the resolution to suit the device
  if (raw < .3) { span += raw; if (++frames >= 60) { const ms = span / frames * 1000; if (ms > 26 && ratio > .6) { ratio *= .85; resize(); } else if (ms > 40 && ++slow > 2) sunL.castShadow = false; frames = span = 0; } }
}
const hot = window.claude?.hot, boot = d => {
  if (d?.on) { for (const k of ['time', 'wx', 'auto', 'flow', 'x', 'y', 'z', 'yaw', 'pitch']) if (k in d && (k !== 'wx' || WX[d[k]])) S[k] = d[k]; S.w = target(S.wx); $('auto').checked = S.auto; $('flow').checked = S.flow; enter(); }
  setWx(S.wx); tick(.016); $('enter').disabled = false; $('enter').textContent = 'ادخل العالم'; loop();
};
hot?.snapshot?.(() => { const { on, time, wx, auto, flow, x, y, z, yaw, pitch } = S; return { on, time, wx, auto, flow, x, y, z, yaw, pitch }; });
window.nature = { S, setWx, tick, target, go, PLACES, info: () => R.info.render };
if (hot?.ready) hot.ready(boot); else setTimeout(() => boot(hot?.data), 30);
}
