// The record, one Blender brush stroke per shot. Strokes come from every side as the page scrolls and
// write the 正 marks in counting order. Everything is a function of the scroll position, so it also runs backwards.
import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2 } from 'three';

const FLIGHT = .24;                                        // share of the scroll one stroke spends in the air
const hash = n => { const x = Math.sin(n * 91.7 + 4.1) * 43758.5453; return x - Math.floor(x); };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const leaves = (i, total) => .02 + .70 * (i / total) + .04 * hash(i + .5);

const VERT = `
  attribute vec2 aCell; attribute vec4 aSeed; attribute float aLeave;
  uniform vec2 wall, view; uniform float D, q, em, time;
  varying vec3 vN, vP; varying vec2 vUv; varying float vAir, vFlash;
  mat3 turn(vec3 a, float r) { float c = cos(r), s = sin(r), k = 1. - c;
    return mat3(a.x*a.x*k+c, a.x*a.y*k+a.z*s, a.x*a.z*k-a.y*s, a.x*a.y*k-a.z*s, a.y*a.y*k+c, a.y*a.z*k+a.x*s, a.x*a.z*k+a.y*s, a.y*a.z*k-a.x*s, a.z*a.z*k+c); }
  void main() {
    float u = (q - aLeave) / ${FLIGHT.toFixed(2)}, f = clamp(u, 0., 1.);
    float air = pow(1. - f, 2.4);                           // fast out of the dark, slow onto the wall
    vec2 cell = wall + aCell;
    vec3 home = vec3(cell.x - view.x * .5, view.y * .5 - cell.y, 0.);
    float a = aSeed.x * 6.2832, far = max(view.x, view.y) * (.62 + .5 * aSeed.y);
    vec3 start = vec3(cos(a) * far, sin(a) * far * .8, mix(-1.4, .72, aSeed.z) * D);
    float swing = sin(3.1416 * sqrt(f)) * (1. - f);
    vec3 at = mix(home, start, air) + vec3(-sin(a), cos(a), 0.) * swing * view.y * (aSeed.w - .5) * .9;
    float size = em * (1. + air * (1.8 + 5.5 * aSeed.y * aSeed.y)) * smoothstep(0., .10, u);
    vec3 axis = normalize(vec3(aSeed.yz - .5, aSeed.w - .35) + .001);
    mat3 r = turn(axis, air * (5. + 7. * aSeed.w));
    float settle = max(u - 1., 0.);
    vFlash = step(1., u) * exp(-settle * 5.) ; vAir = air; vUv = uv;
    vec4 p = viewMatrix * vec4(at + r * position * size, 1.);
    vP = p.xyz; vN = mat3(viewMatrix) * (r * normal);
    gl_Position = projectionMatrix * p;
  }`;
const FRAG = `
  precision highp float; varying vec3 vN, vP; varying vec2 vUv; varying float vAir, vFlash;
  void main() {
    vec3 v = normalize(-vP), n = normalize(gl_FrontFacing ? vN : -vN);
    float key = clamp(dot(n, normalize(vec3(-.45, .75, .55))), 0., 1.), rim = pow(1. - clamp(dot(n, v), 0., 1.), 2.5);
    vec3 r = reflect(-v, n);
    float strip = smoothstep(.10, 0., abs(r.y - .55 + r.x * .2));
    float hairs = .90 + .10 * sin(vUv.y * 88. + sin(vUv.x * 9.) * 2.);          // bristle marks along the stroke
    vec3 lacquer = vec3(.80, .20, .12) * (.35 + .9 * key) * hairs + vec3(1., .62, .40) * strip * .42 + vec3(1., .30, .12) * rim * .35;
    // On the wall the stroke is plain ink, as bright as the printed mark it replaces.
    vec3 c = mix(vec3(.957, .502, .416) * (.90 + .14 * key), lacquer, clamp(vAir * 5., 0., 1.));
    c += vec3(.55, .40, .24) * vFlash;
    gl_FragColor = vec4(min(c, 1.), 1.);
  }`;

export function makeTally(parts, scene) {
  const section = document.querySelector('.tally'), hold = document.querySelector('.tally-hold'), pin = document.querySelector('.tally-pin'), wall = document.querySelector('.tally-wall'), count = document.querySelector('.tally-count');
  if (!section || !wall || !hold) return null;
  const text = wall.firstChild, marks = text.length, total = Number(wall.dataset.shots);
  const uniforms = {wall:{value:new Vector2()}, view:{value:new Vector2()}, D:{value:1}, q:{value:0}, em:{value:20}, time:{value:0}};
  const material = new ShaderMaterial({vertexShader:VERT, fragmentShader:FRAG, uniforms, side:DoubleSide});
  const cells = [], meshes = [];
  for (let s = 0; s < 5; s++) {
    const ids = []; for (let i = s; i < total; i += 5) ids.push(i);
    const g = new InstancedBufferGeometry(), src = parts['stroke' + s];
    for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, src.getAttribute(k));
    g.setIndex(src.index); g.instanceCount = ids.length;
    const cell = new InstancedBufferAttribute(new Float32Array(ids.length * 2), 2);
    g.setAttribute('aCell', cell);
    g.setAttribute('aSeed', new InstancedBufferAttribute(Float32Array.from({length:ids.length * 4}, (_, k) => hash(ids[k >> 2] * 4 + k % 4 + .31)), 4));
    g.setAttribute('aLeave', new InstancedBufferAttribute(Float32Array.from(ids, i => leaves(i, total)), 1));
    const m = new Mesh(g, material); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; scene.add(m);
    cells.push({ids, cell}); meshes.push(m);
  }
  const landed = Float32Array.from({length:total}, (_, i) => leaves(i, total) + FLIGHT * .9).sort();
  let shown = -1;
  const say = n => { if (count && n !== shown) { shown = n; count.textContent = n.toLocaleString('en-US'); } };

  function measure() {
    const range = document.createRange(), base = wall.getBoundingClientRect(), at = [];
    for (let i = 0; i < marks; i++) { range.setStart(text, i); range.setEnd(text, i + 1); const r = range.getBoundingClientRect(); at.push(r.left + r.width / 2 - base.left, r.top + r.height / 2 - base.top); }
    uniforms.em.value = parseFloat(getComputedStyle(wall).fontSize) * .96;
    const spacing = parseFloat(getComputedStyle(wall).letterSpacing) || 0;
    for (const {ids, cell} of cells) { ids.forEach((i, k) => { const m = Math.floor(i / 5); cell.array[k * 2] = at[m * 2] - spacing / 2; cell.array[k * 2 + 1] = at[m * 2 + 1]; }); cell.needsUpdate = true; }
  }
  // The row is pinned on wide screens and only the wall on phones. Either way: q = 0 as it rises into view, 1 shortly before it lets go.
  function update(W, H, D, t) {
    const area = section.getBoundingClientRect(), near = area.top < H * 1.1 && area.bottom > -H * .1;
    for (const m of meshes) m.visible = near;
    if (!near) { say(total); return false; }
    const phone = getComputedStyle(hold).position !== 'sticky', outer = phone ? pin : section, inner = phone ? wall : hold;
    const o = outer.getBoundingClientRect(), i = inner.getBoundingClientRect(), from = H * (phone ? .92 : .62), stick = parseFloat(getComputedStyle(inner).top) || 0;
    const q = clamp((from - o.top) / Math.max(H * .5, from - stick + (o.height - i.height) * .86));
    const w = inner === wall ? i : wall.getBoundingClientRect();
    uniforms.wall.value.set(w.left, w.top); uniforms.view.value.set(W, H); uniforms.D.value = D; uniforms.q.value = q * 1.02; uniforms.time.value = t;
    let lo = 0, hi = total; while (lo < hi) { const mid = (lo + hi) >> 1; if (landed[mid] <= q * 1.02) lo = mid + 1; else hi = mid; }
    // On phones the number has scrolled away by the time the wall fills, so there it always reads the full count.
    say(q >= .999 || phone ? total : lo);
    return true;
  }
  return {measure, update};
}
