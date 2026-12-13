// The photo walk: prints in frames built like the bar's door, hanging along a corridor. Scrolling walks past them.
// The corridor is pinned by CSS; this module only reads where it is and hangs the frames.
import { CylinderGeometry, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Texture, Vector2, Vector3 } from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const VERT = `varying vec3 vN, vP; varying vec2 vUv;
  void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalize(normalMatrix * normal); vUv = uv; gl_Position = projectionMatrix * p; }`;
const HEAD = `precision highp float; varying vec3 vN, vP; varying vec2 vUv; uniform vec3 lamp; uniform vec2 curtain; uniform float power, reach;
  vec3 film(vec3 x) { return pow(1. - exp(-x), vec3(1. / 2.2)); }
  // The text column stays in the dark, whatever swings through it.
  float dim() { return mix(.16, 1., smoothstep(curtain.x, curtain.y, gl_FragCoord.x)); }
  float pool() { vec2 d = (vP.xy - lamp.xy) / reach; return exp(-dot(d, d) * .55); }
  vec3 room(vec3 r) { float s = smoothstep(.10, .0, abs(r.x - .30 - r.y * .22)) * smoothstep(-.3, .5, r.y);
    return vec3(.05, .018, .012) + vec3(.30, .11, .05) * smoothstep(-.2, 1., r.y) + vec3(1., .66, .38) * s * 1.6; }`;
const WOOD = HEAD + `uniform sampler2D wood, bumps;
  void main() {
    vec3 n = normalize(vN), v = normalize(-vP), px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
    float k = ux.x * uy.y - ux.y * uy.x; vec3 t = normalize(px * uy.y - py * ux.y + 1e-6) * sign(k), b = normalize(py * ux.x - px * uy.x + 1e-6) * sign(k);
    vec3 d = texture2D(bumps, vUv).xyz * 2. - 1.; n = normalize(t * d.x + b * d.y + n * max(d.z, .3));
    vec3 c = texture2D(wood, vUv).rgb; c = c * c * .36;
    vec3 l = normalize(lamp - vP); float diff = clamp(dot(n, l), 0., 1.), f = .04 + .96 * pow(1. - clamp(dot(n, v), 0., 1.), 5.);
    float spec = pow(clamp(dot(n, normalize(l + v)), 0., 1.), 42.);
    vec3 o = c * (vec3(.16, .09, .07) + vec3(1., .74, .48) * diff * pool() * 4.6 * power) + (vec3(1., .70, .42) * spec * .55 * pool() * power + room(reflect(-v, n)) * f * .5 * (.25 + power));
    gl_FragColor = vec4(film(o * 1.5 * dim()), 1.);
  }`;
const BRASS = HEAD + `uniform vec3 base; uniform float cord;
  void main() {
    vec3 n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(-vP), l = normalize(lamp - vP);
    float spec = pow(clamp(dot(n, normalize(l + v)), 0., 1.), 26.), diff = clamp(dot(n, l), 0., 1.);
    gl_FragColor = vec4(film(base * (room(reflect(-v, n)) * (.35 + power) * 1.7 + vec3(1., .74, .45) * (spec * 3.2 + diff * .45) * power * pool()) * dim()), cord > 0. ? (1. - smoothstep(0., .16, vUv.y)) * .9 : 1.);
  }`;
const PRINT = HEAD + `uniform sampler2D photo; uniform float ready;
  void main() {
    vec3 n = normalize(vN), v = normalize(-vP), r = reflect(-v, n);
    vec3 c = texture2D(photo, vUv).rgb; vec2 e = min(vUv, 1. - vUv) * vec2(1.5, 1.);
    float shade = mix(.62, 1., smoothstep(0., .035, min(e.x, e.y)));                       // the frame's shadow on the print
    c = mix(vec3(.05, .02, .018), c, ready) * shade * mix(.10, 1., power);
    float glass = smoothstep(.16, 0., abs(r.x * .9 + r.y * .35 - .46)) * .10 + pow(1. - clamp(dot(n, v), 0., 1.), 4.) * .30;
    gl_FragColor = vec4(c + vec3(1., .62, .38) * glass * (.25 + .75 * power), 1.); gl_FragColor.rgb *= mix(.3, 1., dim());
  }`;

async function picture(url) {
  const img = new Image(); img.src = url; await img.decode();
  const t = new Texture(img); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export function makeWalk(parts, maps, scene) {
  const section = document.querySelector('.gallery.walk'), stage = section?.querySelector('.walk-stage'), place = section?.querySelector('.gallery-frame'), intro = section?.querySelector('.gallery-intro');
  if (!section || !stage || !place) return null;
  const files = [...section.querySelectorAll('[data-photo]')].map(n => n.dataset.photo), count = files.length;
  const lamp = {value:new Vector3()}, reach = {value:1}, curtain = {value:new Vector2(-2, -1)}, blank = new Texture();
  const print = new PlaneGeometry(1.5, 1), cord = new CylinderGeometry(.0032, .0032, 3, 5);
  const frames = files.map(file => {
    const power = {value:0}, ready = {value:0}, photo = {value:blank}, shared = {lamp, reach, curtain, power};
    const make = (fragmentShader, uniforms, geometry) => new Mesh(geometry, new ShaderMaterial({vertexShader:VERT, fragmentShader, side:DoubleSide, uniforms:{...shared, ...uniforms}}));
    const g = new Group(), brass = make(BRASS, {base:{value:new Vector3(.80, .50, .20)}, cord:{value:0}}, parts.brass), sheet = make(PRINT, {photo, ready}, print);
    sheet.position.z = -.012; g.add(make(WOOD, {wood:{value:maps[0]}, bumps:{value:maps[1]}}, parts.wood), brass, sheet);
    for (const x of [-.56, .56]) { const c = make(BRASS, {base:{value:new Vector3(.16, .09, .06)}, cord:{value:1}}, cord); c.material.transparent = true; c.material.depthWrite = false; c.position.set(x, .592 + .034 + 1.5, 0); g.add(c); }
    g.traverse(m => { m.frustumCulled = false; m.renderOrder = 2; }); g.visible = false; scene.add(g);
    return {g, power, ready, photo, file, asked:false, roll:0, spin:0};
  });
  let last = 0;

  // Where a print hangs, o steps ahead of the reader (negative: already passed).
  function pose(o, W, H, at) {
    const tall = W / H < .82, w = at.width;
    if (o >= 0) return {x:at.x + w * (tall ? .80 : .72) * o / (1 + .42 * o), y:at.y - o * H * .012, s:1 / (1 + .78 * o), yaw:-1.02 * smooth(0, 1, o), power:mix(1, .16, smooth(0, .95, o)) * (1 - smooth(1.9, 2.6, o)), on:o < 2.6};
    const b = -o; return {x:at.x - w * .66 * b, y:at.y, s:1 + .55 * b, yaw:1.52 * smooth(0, .92, b), power:1 - smooth(.03, .42, b), on:b < .93};
  }
  function update(W, H, D, t, dt, look) {
    const area = section.getBoundingClientRect(), near = area.top < H * 1.6 && area.bottom > -H * .6;
    if (!near) { for (const f of frames) f.g.visible = false; return false; }
    const s = stage.getBoundingClientRect(), r = place.getBoundingClientRect();
    const raw = clamp(-area.top / Math.max(1, area.height - s.height)) * (count - 1), base = Math.min(count - 2, Math.floor(raw));
    const p = base + smooth(.20, .80, raw - base);                                          // each print holds still for a moment
    const step = clamp((p - last) * 60 * dt * 10, -1, 1); last = p;
    const at = {x:r.left + r.width / 2, y:r.top + r.height / 2, width:r.width}, lit = smooth(.85, .35, s.top / H) * smooth(-.75, -.2, s.top / H + 0);
    lamp.value.set(at.x - W / 2, H / 2 - at.y + r.height * .95, -D + r.width * .62); reach.value = r.width * 1.15;
    const dpr = scene.userData.dpr || 1, text = intro.getBoundingClientRect(), beside = text.right < r.left + 4;
    curtain.value.set(beside ? text.right * dpr - 60 * dpr : -2, beside ? r.left * dpr : -1);
    for (let i = 0; i < count; i++) {
      const f = frames[i], a = pose(i - p, W, H, at);
      if (!f.asked && Math.abs(i - p) < 2.2) { f.asked = true; picture(f.file).then(x => { f.photo.value = x; f.ready.to = 1; }, () => {}); }
      if (f.ready.to) f.ready.value = mix(f.ready.value, 1, .09);
      f.g.visible = a.on && s.top < H * 1.3 && s.bottom > -H * .3; if (!f.g.visible) continue;
      f.spin += (-34 * f.roll - 3.2 * f.spin + step * -5.5 + Math.sin(t * .7 + i * 2) * .03) * dt; f.roll = clamp(f.roll + f.spin * dt, -.16, .16);
      const z = D * (1 - 1 / a.s), k = (D - z) / D, size = at.width / 1.5;
      f.g.position.set((a.x - W / 2) * k, (H / 2 - a.y) * k, z); f.g.scale.setScalar(size);
      f.g.rotation.set(-look.y * .10, a.yaw + look.x * .16, f.roll);
      f.power.value = a.power * lit;
    }
    return true;
  }
  return {update};
}
