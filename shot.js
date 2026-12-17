// Shot of the Day. Blender rendered the glass empty, and full of four test drinks (black and white, opaque and clear);
// light adds up, so any drink the bar names is a mix of those (blender/shot_of_day.py). Here it is poured, layer by layer.
import frame from './preview/assets/shot/frame.json';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const BOX = frame.box, AXIS = frame.axis, RIM = frame.rim;
const GAIN = Math.pow(2, frame.exposure);

// The drink, from the bar's data: colours in linear light, where each layer ends, and how clear it is
export function recipe(layers) {
  let top = 0;
  const list = layers.slice(0, 4).map(l => {
    const share = clamp(+l.share || 0, 0, 1);
    const from = top; top = Math.min(1, top + share);
    return {color:lin(/^#[0-9a-f]{6}$/i.test(l.color) ? l.color : '#7a3a1a'), clear:clamp(+l.clear || 0), from, to:top, share:top - from};
  }).filter(l => l.share > .005);
  const fill = top || 1, avg = [0, 0, 0, 0];
  list.forEach(l => { const w = l.share / fill; l.color.forEach((c, i) => avg[i] += c * w); avg[3] += l.clear * w; });
  return {list, fill, avg};
}

// Where the middle of the drink's surface is on the picture, at a level from 0 to 1
const axisAt = h => { const f = clamp(h) * (AXIS.length - 1), i = Math.min(AXIS.length - 2, Math.floor(f)), t = f - i; return [0, 1].map(k => AXIS[i][k] + (AXIS[i + 1][k] - AXIS[i][k]) * t); };

const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D empty, drink, depth; uniform float level, fill, time; uniform vec4 lay[4], avg, stream; uniform float tops[4]; uniform int count;
const vec4 BOX = vec4(${BOX.map(v => v.toFixed(5))});
const vec3 WHITE = vec3(${frame.white.map(v => v.toFixed(5))}), CLEAR = vec3(${frame.clear.map(v => v.toFixed(5))});
vec3 un(vec3 c) { return c * c * c; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 agx(vec3 x) {
  const mat3 m = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  vec3 v = clamp((log2(max(m * x * ${GAIN.toFixed(5)}, 1e-10)) + 12.47393) / 16.5, 0., 1.), a = v * v, b = a * a;
  v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  v = pow(clamp(v, 0., 1.), vec3(${frame.power.toFixed(3)})); v = mix(vec3(dot(v, vec3(.2126, .7152, .0722))), v, ${frame.sat.toFixed(3)});
  return clamp(inverse(m) * v, 0., 1.);
}
// the drink at a height: each layer's colour, blended over the width of a pixel at the seams
vec4 at(float h, float w) {
  vec4 c = lay[0];
  for (int i = 1; i < 4; i++) if (i < count) c = mix(c, lay[i], smoothstep(tops[i - 1] - w, tops[i - 1] + w, h));
  return c;
}
vec3 look(vec4 c, vec3 l0, vec3 l1, vec3 c0, vec3 c1) { return mix(l0 + c.rgb * (l1 - l0), c0 + c.rgb * (c1 - c0), c.a); }
void main() {
  vec3 sum = un(texture(empty, uv).rgb) * ${frame.empty.toFixed(5)};
  vec2 q = (uv - BOX.xy) / BOX.zw;
  if (all(greaterThan(q, vec2(0))) && all(lessThan(q, vec2(1)))) {
    vec3 d = texture(depth, q).rgb; float hf = d.r, m = d.g, hb = d.b;
    vec2 a = q * .5; float s = ${frame.drink.toFixed(5)};
    vec3 l0 = un(texture(drink, a).rgb) * s, l1 = un(texture(drink, a + vec2(.5, 0)).rgb) * s, c0 = un(texture(drink, a + vec2(0, .5)).rgb) * s, c1 = un(texture(drink, a + .5).rgb) * s;
    vec2 e = min(q, 1. - q); float edge = smoothstep(0., .07, min(e.x, e.y));
    // the drink's light outside it, on the rim and the counter, comes up as the glass fills
    sum = mix(sum, look(avg, l0, l1, c0, c1), clamp(level / fill, 0., 1.) * edge * (1. - m));
    float w = max(fwidth(hf) * 1.2, .003), side = step(hf, level + .0005), top = (1. - side) * step(hb, level);
    vec4 c = at(side > .5 ? hf : level - .004, w);
    vec3 liquid = look(c, l0, l1, c0, c1);
    // where the surface meets the front of the glass it catches the light in a thin line, while it is still rising
    liquid += WHITE * .32 * exp(-pow((hf - level) / .007, 2.)) * step(level, fill - .01) * mix(c.rgb, vec3(1), .5);
    liquid *= 1. - .14 * top;
    sum = mix(sum, liquid, m * max(side, top));
  }
  // the pour: a twisting thread from above, the colour of the layer being poured, a little foam where it lands
  if (stream.y > stream.x) {
    float y = uv.y, land = stream.w;
    if (y > stream.x && y < min(stream.y, land + .004)) {
      float wob = (noise(vec2(y * 18. - time * 7., 3.)) - .5) * .004 + (noise(vec2(y * 70. - time * 26., 9.)) - .5) * .0016;
      float tw = .0042 + .0012 * noise(vec2(y * 40. - time * 20., 5.)), n = (uv.x - ${axisAt(0)[0].toFixed(5)} - wob * smoothstep(0., .3, y)) / tw;
      float cover = smoothstep(1., .55, abs(n)) * smoothstep(stream.x, stream.x + .02, y);
      vec4 c = lay[int(stream.z)];
      float body = .45 + .55 * sqrt(max(0., 1. - n * n)), shine = exp(-pow((n + .38) / .2, 2.));
      vec3 col = mix(c.rgb * WHITE * body * 1.05, c.rgb * CLEAR * (.55 + .45 * body), c.a) + WHITE * shine * mix(.35, .7, c.a);
      if (y > ${RIM[1].toFixed(5)}) col *= .9;
      sum = mix(sum, col, cover * mix(1., .8, c.a));
    }
    vec2 p = (uv - vec2(${axisAt(0)[0].toFixed(5)}, land)) / vec2(.016, .006);
    float foam = exp(-dot(p, p)) * (.6 + .4 * noise(uv * 300. + time * 30.)) * step(land - .02, stream.y);
    sum += lay[int(stream.z)].rgb * WHITE * foam * .5 + WHITE * foam * .15;
  }
  o = vec4(agx(sum) + (hash(gl_FragCoord.xy + fract(time) * 61.) - .5) / 90., 1.);
}`;
const VERT = `#version 300 es
in vec2 p; out vec2 uv; uniform vec4 view; void main() { uv = view.xy + vec2(p.x * .5 + .5, .5 - p.y * .5) * view.zw; gl_Position = vec4(p, 0., 1.); }`;

// Decoded off the main thread, straight from the file, so nothing waits for the page to paint
async function bitmap(url) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(await (await fetch(url)).blob(), {colorSpaceConversion:'none', premultiplyAlpha:'none'}); } catch {}
  }
  const img = new Image(); img.src = url; await img.decode(); return img;
}

// The square picture fills the canvas, cropped from the top and sides first, so the glass and its foot stay in view
function crop(w, h) {
  const r = w / h;
  if (r >= 1) { const dv = 1 / r; return [0, clamp(.62 - dv / 2, 0, 1 - dv), 1, dv]; }
  return [.5 - r / 2, 0, r, 1];
}

// The pour: each layer in turn, its own length by its size, a breath between them; then the surface settles.
function timeline(drink) {
  let t = .15; const steps = drink.list.map(l => { const s = {...l, at:t, dur:.34 + 1.05 * l.share}; t += s.dur + .14; return s; });
  return {steps, end:t + .9};
}
function stateAt(plan, drink, t) {
  let level = 0, stream = [0, 0, 0, 0];
  plan.steps.forEach((s, i) => {
    const p = clamp((t - s.at) / s.dur);
    if (t >= s.at) level = s.from + s.share * (1 - Math.pow(1 - p, 1.7));
    const fall = .13, land = axisAt(Math.max(level, .01))[1];
    if (t > s.at - fall && t < s.at + s.dur + fall) {
      const head = clamp((t - s.at + fall) / fall) * land, tail = clamp((t - s.at - s.dur) / fall) * land;
      stream = [tail, head, i, land];
    }
  });
  const last = plan.steps[plan.steps.length - 1], after = last ? t - last.at - last.dur : 0;
  if (after > 0) level = drink.fill + .005 * Math.exp(-after * 6) * Math.sin(after * 27);
  return {level:Math.min(level, 1), stream};
}

export function pourShot({canvas, root, drink, reduced, onLevel, onReady, onFail}) {
  const gl = canvas.getContext('webgl2', {antialias:false, alpha:false, powerPreference:'low-power'});
  if (!gl) throw new Error('no webgl2');
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(program, n);
  ['empty', 'drink', 'depth'].forEach((n, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(u(n), i);
  });
  let alive = true, raf = 0, start = 0, shown = reduced ? 1e3 : 0, ready = false;
  const set = d => {
    const list = d.list.length ? d.list : [{color:[.5, .2, .05], clear:0, to:1}];
    gl.uniform4fv(u('lay'), new Float32Array([0, 1, 2, 3].flatMap(i => { const l = list[Math.min(i, list.length - 1)]; return [...l.color, l.clear]; })));
    gl.uniform1fv(u('tops'), new Float32Array([0, 1, 2, 3].map(i => (list[i] || list[list.length - 1]).to)));
    gl.uniform1i(u('count'), list.length); gl.uniform4fv(u('avg'), new Float32Array(d.avg)); gl.uniform1f(u('fill'), d.fill);
  };
  let plan = timeline(drink); set(drink);
  function size() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.uniform4fv(u('view'), new Float32Array(crop(w, h)));
  }
  function draw(t) {
    const s = stateAt(plan, drink, t);
    gl.uniform1f(u('level'), s.level); gl.uniform4fv(u('stream'), new Float32Array(s.stream)); gl.uniform1f(u('time'), t);
    gl.drawArrays(gl.TRIANGLES, 0, 3); onLevel?.(s.level, drink);
    return t < plan.end;
  }
  const tick = now => {
    if (!alive) return;
    const t = (now - start) / 1000;
    raf = draw(t) ? requestAnimationFrame(tick) : 0;
    if (!raf) shown = t;
  };
  const resize = new ResizeObserver(() => { if (!ready) return; size(); if (!raf) draw(shown); });
  resize.observe(canvas);
  Promise.all([['empty', 'empty.webp'], ['drink', 'drink.webp'], ['depth', 'depth.webp']].map(async ([n, f], i) => {
    const b = await bitmap(root + f); if (!alive || gl.isContextLost()) return;
    gl.activeTexture(gl.TEXTURE0 + i); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, b);
  })).then(() => { if (!alive) return; ready = true; size(); draw(shown); onReady?.(); }, e => onFail?.(e));
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); onFail?.(new Error('context lost')); });
  return {
    pour() { if (!ready || !alive) return; cancelAnimationFrame(raf); start = performance.now(); raf = requestAnimationFrame(tick); },
    fill() { if (!ready || !alive) return; cancelAnimationFrame(raf); raf = 0; shown = 1e3; draw(shown); },
    change(d) { drink = d; plan = timeline(d); set(d); if (ready && !raf) draw(shown); },
    get ready() { return ready; },
    dispose() { alive = false; cancelAnimationFrame(raf); resize.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

// Without WebGL2: the same sum, done once on the processor, with the glass full
export async function stillShot({canvas, root, drink}) {
  const [e, d, z] = await Promise.all(['empty.webp', 'drink.webp', 'depth.webp'].map(f => bitmap(root + f)));
  const S = frame.size, px = img => { const c = new OffscreenCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height); };
  const E = px(e), Dk = px(d), Z = px(z), bw = Z.width, bh = Z.height, bx = Math.round(BOX[0] * S), by = Math.round(BOX[1] * S);
  canvas.width = S; canvas.height = S; const ctx = canvas.getContext('2d'), out = ctx.createImageData(S, S);
  const un = v => Math.pow(v / 255, 3), mix = (a, b, t) => a + (b - a) * t;
  const list = drink.list.length ? drink.list : [{color:[.5, .2, .05], clear:0, to:1}];
  const at = h => { let c = [...list[0].color, list[0].clear]; for (let i = 1; i < list.length; i++) { const t = clamp((h - list[i - 1].to + .003) / .006); c = c.map((v, k) => mix(v, k < 3 ? list[i].color[k] : list[i].clear, t)); } return c; };
  const M = [[.842479062253094, .0784335999999992, .0792237451477643], [.0423282422610123, .878468636469772, .0791661274605434], [.0423756549057051, .0784336, .879142973793104]];
  const inv = (() => { const [a, b, c] = M, det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    return [[(b[1] * c[2] - b[2] * c[1]) / det, (a[2] * c[1] - a[1] * c[2]) / det, (a[1] * b[2] - a[2] * b[1]) / det], [(b[2] * c[0] - b[0] * c[2]) / det, (a[0] * c[2] - a[2] * c[0]) / det, (a[2] * b[0] - a[0] * b[2]) / det], [(b[0] * c[1] - b[1] * c[0]) / det, (a[1] * c[0] - a[0] * c[1]) / det, (a[0] * b[1] - a[1] * b[0]) / det]]; })();
  const agx = x => {
    let v = M.map(r => r[0] * x[0] * GAIN + r[1] * x[1] * GAIN + r[2] * x[2] * GAIN).map(c => clamp((Math.log2(Math.max(c, 1e-10)) + 12.47393) / 16.5));
    v = v.map(c => { const a = c * c, b = a * a; return Math.pow(clamp(15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232), frame.power); });
    const g = .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; v = v.map(c => g + frame.sat * (c - g));
    return inv.map(r => clamp(r[0] * v[0] + r[1] * v[1] + r[2] * v[2]));
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4; let sum = [0, 1, 2].map(k => un(E.data[i + k]) * frame.empty);
    const qx = x - bx, qy = y - by;
    if (qx >= 0 && qy >= 0 && qx < bw && qy < bh) {
      const j = (qy * bw + qx) * 4, hf = Z.data[j] / 255, m = Z.data[j + 1] / 255, hb = Z.data[j + 2] / 255;
      const g = (ox, oy) => { const k = ((qy + oy) * Dk.width + qx + ox) * 4; return [0, 1, 2].map(n => un(Dk.data[k + n]) * frame.drink); };
      const l0 = g(0, 0), l1 = g(bw, 0), c0 = g(0, bh), c1 = g(bw, bh);
      const look = c => [0, 1, 2].map(k => mix(l0[k] + c[k] * (l1[k] - l0[k]), c0[k] + c[k] * (c1[k] - c0[k]), c[3]));
      const edge = clamp(Math.min(qx / bw, qy / bh, 1 - qx / bw, 1 - qy / bh) / .07), around = look(drink.avg);
      sum = sum.map((v, k) => mix(v, around[k], edge * (1 - m)));
      const side = hf <= drink.fill + .0005, top = !side && hb < drink.fill;
      if (side || top) { const l = look(at(side ? hf : drink.fill - .004)); sum = sum.map((v, k) => mix(v, l[k] * (top ? .86 : 1), m)); }
    }
    const c = agx(sum); out.data[i] = c[0] * 255 + .5; out.data[i + 1] = c[1] * 255 + .5; out.data[i + 2] = c[2] * 255 + .5; out.data[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
}
